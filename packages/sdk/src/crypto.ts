import { ed25519 } from "@noble/curves/ed25519.js";
import { canonicalBytes } from "./canonical.js";
import type { Receipt, UnsignedReceipt } from "./types.js";

const HASH_PREFIX = "sha256:";
const SIG_PREFIX = "ed25519:";
const PUB_PREFIX = "ed25519-pub:";
const PRIV_PREFIX = "ed25519-priv:";

export const GENESIS_HASH = `${HASH_PREFIX}${"0".repeat(64)}`;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array {
  if (!/^[0-9a-f]+$/.test(value) || value.length % 2 !== 0) {
    throw new TypeError("Expected lowercase hexadecimal");
  }
  return Uint8Array.from(value.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)));
}

function strip(value: string, prefix: string, bytes: number): Uint8Array {
  if (!value.startsWith(prefix)) throw new TypeError(`Expected ${prefix} encoding`);
  const decoded = fromHex(value.slice(prefix.length));
  if (decoded.length !== bytes) throw new TypeError(`Expected ${bytes} bytes`);
  return decoded;
}

export async function sha256Bytes(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

export async function hashValue(value: unknown): Promise<string> {
  return `${HASH_PREFIX}${toHex(await sha256Bytes(canonicalBytes(value)))}`;
}

export async function hashReceipt(receipt: UnsignedReceipt): Promise<string> {
  return hashValue(receipt);
}

export function generateKeyPair(): { privateKey: string; publicKey: string } {
  const privateBytes = ed25519.utils.randomSecretKey();
  const publicBytes = ed25519.getPublicKey(privateBytes);
  return {
    privateKey: `${PRIV_PREFIX}${toHex(privateBytes)}`,
    publicKey: `${PUB_PREFIX}${toHex(publicBytes)}`,
  };
}

export function publicKeyFromPrivate(privateKey: string): string {
  return `${PUB_PREFIX}${toHex(ed25519.getPublicKey(strip(privateKey, PRIV_PREFIX, 32)))}`;
}

export function signHash(hash: string, privateKey: string): string {
  const hashBytes = strip(hash, HASH_PREFIX, 32);
  const keyBytes = strip(privateKey, PRIV_PREFIX, 32);
  return `${SIG_PREFIX}${toHex(ed25519.sign(hashBytes, keyBytes))}`;
}

export function verifyHashSignature(hash: string, signature: string, publicKey: string): boolean {
  try {
    return ed25519.verify(
      strip(signature, SIG_PREFIX, 64),
      strip(hash, HASH_PREFIX, 32),
      strip(publicKey, PUB_PREFIX, 32),
    );
  } catch {
    return false;
  }
}

export async function signReceipt(
  receipt: UnsignedReceipt,
  privateKey: string,
): Promise<Receipt> {
  const hash = await hashReceipt(receipt);
  return { ...receipt, hash, signature: signHash(hash, privateKey) };
}

export function unsignedPart(receipt: Receipt): UnsignedReceipt {
  const { hash: _hash, signature: _signature, ...unsigned } = receipt;
  return unsigned;
}

export async function verifyReceipt(
  receipt: Receipt,
  publicKey: string,
): Promise<{ valid: boolean; reason?: "INVALID_HASH" | "INVALID_SIGNATURE" }> {
  const recomputed = await hashReceipt(unsignedPart(receipt));
  if (recomputed !== receipt.hash) return { valid: false, reason: "INVALID_HASH" };
  if (!verifyHashSignature(receipt.hash, receipt.signature, publicKey)) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }
  return { valid: true };
}
