import { BIQ_BASE_URL, BRIEF_PATH, SAMPLE_PATH } from "./constants.js";
import { buildDigest } from "./digest.js";
import { decodeBase64Json, paymentInfoFromResponse } from "./payment.js";
import type { FetchFn } from "./client.js";
import type { BriefResponse, Digest, PaymentInfo } from "./types.js";

export class BiqApiError extends Error {
  constructor(message: string, readonly status: number, readonly body?: string) { super(message); this.name = "BiqApiError"; }
}
export class PaymentRequiredError extends BiqApiError {
  constructor(readonly requirements: Record<string, unknown> | null, body?: string) {
    super("HTTP 402: payment still required after x402 attempt — check USDC/SOL balance, the Solana rail, and the spend cap.", 402, body);
    this.name = "PaymentRequiredError";
  }
}

async function readJson(res: Response, what: string): Promise<unknown> {
  const text = await res.text();
  if (res.status === 402) {
    throw new PaymentRequiredError(decodeBase64Json(res.headers.get("payment-required")), text.slice(0, 500));
  }
  if (!res.ok) throw new BiqApiError(`${what} failed: HTTP ${res.status}`, res.status, text.slice(0, 500));
  try { return JSON.parse(text); }
  catch { throw new BiqApiError(`${what} returned non-JSON body`, res.status, text.slice(0, 500)); }
}

export interface BriefResult { digest: Digest; payment: PaymentInfo; raw: BriefResponse; }

/**
 * Fetch the paid market brief ($0.01) through an x402-paying fetch and
 * digest it. `fetchFn` is injectable so tests mock the whole
 * 402 -> pay -> retry flow without touching the network or real funds.
 */
export async function fetchBriefDigest(fetchFn: FetchFn, baseUrl = BIQ_BASE_URL): Promise<BriefResult> {
  let res: Response;
  try { res = await fetchFn(`${baseUrl}${BRIEF_PATH}`); }
  catch (e) { throw new BiqApiError(`Network error calling Blockchain IQ brief: ${(e as Error).message}`, 0); }
  const payment = paymentInfoFromResponse(res);
  const json = (await readJson(res, "Blockchain IQ brief")) as BriefResponse;
  if (!json?.data || !Array.isArray(json.data.coins)) {
    throw new BiqApiError("Blockchain IQ brief: unexpected payload shape (missing data.coins)", res.status);
  }
  return { digest: buildDigest(json.data, json.disclaimer), payment, raw: json };
}

/** Free sample endpoint — no payment, for smoke-testing connectivity. */
export async function fetchSample(fetchFn: FetchFn = fetch as FetchFn, baseUrl = BIQ_BASE_URL): Promise<unknown> {
  let res: Response;
  try { res = await fetchFn(`${baseUrl}${SAMPLE_PATH}`); }
  catch (e) { throw new BiqApiError(`Network error calling Blockchain IQ sample: ${(e as Error).message}`, 0); }
  return readJson(res, "Blockchain IQ sample");
}
