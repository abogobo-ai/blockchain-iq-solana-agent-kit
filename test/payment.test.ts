import { describe, expect, it } from "vitest";
import { solanaOnlyPolicy, paymentInfoFromResponse, decodeBase64Json } from "../src/payment.js";
import { SOLANA_MAINNET_CAIP2, USDC_MINT_SOLANA } from "../src/constants.js";
import { b64 } from "./fixtures.js";

const rails = [
  { scheme: "exact", network: "eip155:8453", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", amount: "10000", payTo: "0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e" },
  { scheme: "exact", network: SOLANA_MAINNET_CAIP2, asset: USDC_MINT_SOLANA, amount: "10000", payTo: "HJF8qQWbgwHM3yzVSnsGDupTaZ2mfpjwwyzUfgqwvZUu" },
  { scheme: "exact", network: "eip155:137", asset: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", amount: "10000", payTo: "0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e" },
];

describe("solanaOnlyPolicy (rail selection + spend cap)", () => {
  it("selects only the Solana USDC rail from a multi-rail 402", () => {
    const kept = solanaOnlyPolicy()(2, rails);
    expect(kept).toHaveLength(1);
    expect(kept[0].network).toBe(SOLANA_MAINNET_CAIP2);
    expect(kept[0].payTo).toBe("HJF8qQWbgwHM3yzVSnsGDupTaZ2mfpjwwyzUfgqwvZUu");
  });
  it("rejects amounts above the $0.05 cap and zero/garbage amounts", () => {
    const over = [{ ...rails[1], amount: "1000000" }];
    expect(solanaOnlyPolicy()(2, over)).toHaveLength(0);
    expect(solanaOnlyPolicy()(2, [{ ...rails[1], amount: "0" }])).toHaveLength(0);
    expect(solanaOnlyPolicy()(2, [{ ...rails[1], amount: "abc" }])).toHaveLength(0);
  });
  it("rejects wrong asset / scheme on Solana", () => {
    expect(solanaOnlyPolicy()(2, [{ ...rails[1], asset: "So11111111111111111111111111111111111111112" }])).toHaveLength(0);
    expect(solanaOnlyPolicy()(2, [{ ...rails[1], scheme: "upto" }])).toHaveLength(0);
  });
});

describe("payment headers", () => {
  it("decodes PAYMENT-RESPONSE settlement incl. tx signature", () => {
    const res = new Response("{}", { headers: { "payment-response": b64({ success: true, transaction: "5xSigExample", network: SOLANA_MAINNET_CAIP2, payer: "Payer111" }) } });
    expect(paymentInfoFromResponse(res)).toMatchObject({ transaction: "5xSigExample", success: true, payer: "Payer111" });
  });
  it("tolerates missing/garbage headers", () => {
    expect(paymentInfoFromResponse(new Response("{}")).transaction).toBeNull();
    expect(decodeBase64Json("!!!not-base64-json!!!")).toBeNull();
    expect(decodeBase64Json(null)).toBeNull();
  });
});
