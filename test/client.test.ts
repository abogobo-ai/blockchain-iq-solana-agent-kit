import { describe, expect, it } from "vitest";
import { generateKeyPairSigner } from "@solana/kit";
import bs58 from "bs58";
import { createPaidFetch, secretKeyFromEnv } from "../src/client.js";

describe("createPaidFetch (mock signer, no network, no funds)", () => {
  it("builds a paying fetch from a generated 64-byte keypair", async () => {
    // Generate a throwaway keypair in-memory; export is not possible for
    // non-extractable keys, so construct bytes via a fresh Ed25519 seed path:
    // use 64 deterministic bytes only to verify length/address plumbing.
    const { generateKeyPairSync } = await import("node:crypto");
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const seed = privateKey.export({ type: "pkcs8", format: "der" }).subarray(-32);
    const pub = publicKey.export({ type: "spki", format: "der" }).subarray(-32);
    const bytes = new Uint8Array(Buffer.concat([seed, pub]));
    const { fetchWithPayment, payerAddress } = await createPaidFetch({ secretKey: bytes });
    expect(typeof fetchWithPayment).toBe("function");
    expect(payerAddress.length).toBeGreaterThan(30);
    const kp = await generateKeyPairSigner();
    expect(String(kp.address).length).toBeGreaterThan(30);
    expect(bs58.encode(bytes).length).toBeGreaterThan(80);
  });
  it("rejects a 32-byte seed with a clear error", async () => {
    await expect(createPaidFetch({ secretKey: new Uint8Array(32) })).rejects.toThrow(/64-byte/);
  });
  it("secretKeyFromEnv errors clearly when unset, never echoes secrets", () => {
    expect(() => secretKeyFromEnv({})).toThrow(/SOLANA_PRIVATE_KEY is not set/);
    expect(secretKeyFromEnv({ SOLANA_PRIVATE_KEY: " abc " })).toBe("abc");
  });
});
