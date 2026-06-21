import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { normalizePrismaWriteError } from "./prisma-store.js";

describe("Prisma write errors", () => {
  it.each([
    [["hash"], "DUPLICATE_HASH"],
    [["id"], "DUPLICATE_RECEIPT"],
    [["chainIndex"], "INDEX_CONFLICT"],
  ])("maps unique target %j to %s", (target, expected) => {
    const error = new Prisma.PrismaClientKnownRequestError("duplicate", {
      code: "P2002",
      clientVersion: "6.19.3",
      meta: { target },
    });
    expect(normalizePrismaWriteError(error).message).toBe(expected);
  });
});
