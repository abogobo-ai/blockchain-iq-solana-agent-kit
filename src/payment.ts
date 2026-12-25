import { SOLANA_MAINNET_CAIP2, USDC_MINT_SOLANA, DEFAULT_MAX_PAYMENT_ATOMIC } from "./constants.js";
import type { PaymentInfo } from "./types.js";

/** Minimal shape of an x402 v2 PaymentRequirements entry (subset we filter on). */
export interface PaymentRequirementLike {
  scheme?: string; network?: string; asset?: string;
  amount?: string; maxAmountRequired?: string; payTo?: string;
  [k: string]: unknown;
}

/**
 * Spend policy: keep ONLY the Solana-mainnet USDC rail, exact scheme,
 * amount at or under the cap. Blockchain IQ also offers Base/Polygon rails;
 * this plugin must never silently pay on another chain or above budget.
 * Registered with x402Client.registerPolicy and unit-tested directly.
 */
export function solanaOnlyPolicy(
  maxAtomic: bigint = DEFAULT_MAX_PAYMENT_ATOMIC,
): (_version: number, requirements: PaymentRequirementLike[]) => PaymentRequirementLike[] {
  return (_version, requirements) =>
    (requirements ?? []).filter((r) => {
      if (r.network !== SOLANA_MAINNET_CAIP2) return false;
      if (r.scheme && r.scheme !== "exact") return false;
      if (r.asset && r.asset !== USDC_MINT_SOLANA) return false;
      const raw = r.amount ?? r.maxAmountRequired;
      if (raw === undefined) return false;
      try { return BigInt(raw) > 0n && BigInt(raw) <= maxAtomic; } catch { return false; }
    });
}

/** Decode a base64 JSON header (PAYMENT-REQUIRED / PAYMENT-RESPONSE). */
export function decodeBase64Json(header: string | null): Record<string, unknown> | null {
  if (!header) return null;
  try {
    const json = Buffer.from(header, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch { return null; }
}

/** Extract settlement info (tx signature) from a paid response. */
export function paymentInfoFromResponse(res: Response): PaymentInfo {
  const raw =
    decodeBase64Json(res.headers.get("payment-response")) ??
    decodeBase64Json(res.headers.get("x-payment-response"));
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    transaction: str(raw?.transaction) ?? str(raw?.txHash) ?? str(raw?.signature),
    network: str(raw?.network),
    payer: str(raw?.payer),
    success: typeof raw?.success === "boolean" ? raw.success : null,
    raw,
  };
}
