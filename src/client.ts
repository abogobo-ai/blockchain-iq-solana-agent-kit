import { createKeyPairSignerFromBytes } from "@solana/kit";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactSvmScheme, toClientSvmSigner } from "@x402/svm";
import bs58 from "bs58";
import { SOLANA_MAINNET_CAIP2, DEFAULT_MAX_PAYMENT_ATOMIC } from "./constants.js";
import { solanaOnlyPolicy } from "./payment.js";

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Build an x402-paying fetch for Solana mainnet USDC.
 *
 * Flow (x402 v2): plain GET -> HTTP 402 + PAYMENT-REQUIRED header ->
 * ExactSvmScheme builds/signs a USDC transferChecked transaction ->
 * retry with PAYMENT-SIGNATURE header -> 200 + PAYMENT-RESPONSE header
 * carrying the settlement transaction signature.
 *
 * The secret never leaves this process and is never logged. Accepts a
 * base58 64-byte keypair (Phantom/Solflare export) or raw bytes.
 */
export async function createPaidFetch(opts: {
  secretKey: string | Uint8Array;
  maxPaymentAtomic?: bigint;
  baseFetch?: typeof fetch;
}): Promise<{ fetchWithPayment: FetchFn; payerAddress: string }> {
  const bytes = typeof opts.secretKey === "string" ? bs58.decode(opts.secretKey.trim()) : opts.secretKey;
  if (bytes.length !== 64) {
    throw new Error(`SOLANA_PRIVATE_KEY must decode to a 64-byte keypair (got ${bytes.length} bytes). Export the full keypair as base58, not just the 32-byte seed.`);
  }
  const keyPairSigner = await createKeyPairSignerFromBytes(bytes);
  const svmSigner = toClientSvmSigner(keyPairSigner);
  const client = new x402Client();
  client.register(SOLANA_MAINNET_CAIP2, new ExactSvmScheme(svmSigner));
  // Hard guardrail: Solana USDC rail only, capped per call (default $0.05).
  client.registerPolicy(solanaOnlyPolicy(opts.maxPaymentAtomic ?? DEFAULT_MAX_PAYMENT_ATOMIC) as never);
  const wrapped = wrapFetchWithPayment(opts.baseFetch ?? fetch, client);
  return { fetchWithPayment: wrapped as FetchFn, payerAddress: String(svmSigner.address) };
}

export function secretKeyFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const key = env.SOLANA_PRIVATE_KEY?.trim();
  if (!key) throw new Error("SOLANA_PRIVATE_KEY is not set. Copy .env.example to .env and set a base58 64-byte keypair for a wallet holding a little USDC + SOL on Solana mainnet. Never commit .env.");
  return key;
}
