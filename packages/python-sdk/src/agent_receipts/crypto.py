import os
from typing import Any

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

from .canonical import hash_value

GENESIS_HASH = "sha256:" + ("0" * 64)


def _decode(value: str, prefix: str, size: int) -> bytes:
    if not value.startswith(prefix):
        raise ValueError(f"Expected {prefix} encoding")
    raw = bytes.fromhex(value[len(prefix) :])
    if len(raw) != size:
        raise ValueError(f"Expected {size} bytes")
    return raw


def generate_key_pair() -> dict[str, str]:
    return key_pair_from_seed(os.urandom(32))


def key_pair_from_seed(seed: bytes) -> dict[str, str]:
    private = Ed25519PrivateKey.from_private_bytes(seed)
    public = private.public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw
    )
    return {
        "privateKey": "ed25519-priv:" + seed.hex(),
        "publicKey": "ed25519-pub:" + public.hex(),
    }


def public_key_from_private(private_key: str) -> str:
    seed = _decode(private_key, "ed25519-priv:", 32)
    private = Ed25519PrivateKey.from_private_bytes(seed)
    public = private.public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw
    )
    return "ed25519-pub:" + public.hex()


def sign_receipt(unsigned: dict[str, Any], private_key: str) -> dict[str, Any]:
    receipt_hash = hash_value(unsigned)
    private = Ed25519PrivateKey.from_private_bytes(
        _decode(private_key, "ed25519-priv:", 32)
    )
    signature = private.sign(_decode(receipt_hash, "sha256:", 32))
    return {
        **unsigned,
        "hash": receipt_hash,
        "signature": "ed25519:" + signature.hex(),
    }


def verify_receipt(receipt: dict[str, Any], public_key: str) -> tuple[bool, str | None]:
    unsigned = {
        key: value for key, value in receipt.items() if key not in ("hash", "signature")
    }
    recomputed = hash_value(unsigned)
    if recomputed != receipt.get("hash"):
        return False, "INVALID_HASH"
    try:
        public = Ed25519PublicKey.from_public_bytes(
            _decode(public_key, "ed25519-pub:", 32)
        )
        public.verify(
            _decode(receipt["signature"], "ed25519:", 64),
            _decode(receipt["hash"], "sha256:", 32),
        )
        return True, None
    except (ValueError, KeyError):
        return False, "INVALID_SIGNATURE"
