import { describe, expect, it, vi } from "vitest";
import { fetchBriefDigest, fetchSample, PaymentRequiredError, BiqApiError } from "../src/brief.js";
import { createBlockchainIqPlugin } from "../src/plugin.js";
import { briefPayload, b64 } from "./fixtures.js";

/** Simulates an x402-paying fetch: 402 first, then retry carrying a
 *  PAYMENT-SIGNATURE header, then 200 + PAYMENT-RESPONSE. No network. */
function mockPayingFetch() {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const signer = { sign: vi.fn(async () => "mock-signed-payment") };
  const fetchFn = async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, headers });
    if (!headers["PAYMENT-SIGNATURE"]) {
      // Server demands payment: retry through the (mock) signer, like wrapFetchWithPayment.
      const sig = await signer.sign();
      return fetchFn(url, { ...init, headers: { ...headers, "PAYMENT-SIGNATURE": sig } });
    }
    return new Response(JSON.stringify(briefPayload), {
      status: 200,
      headers: { "content-type": "application/json", "payment-response": b64({ success: true, transaction: "MockTxSignature111", network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", payer: "MockPayer" }) },
    });
  };
  return { fetchFn, calls, signer };
}

describe("fetchBriefDigest (mocked 402 -> pay -> retry)", () => {
  it("pays once, retries with payment header, returns digest + tx signature", async () => {
    const { fetchFn, calls, signer } = mockPayingFetch();
    const { digest, payment } = await fetchBriefDigest(fetchFn);
    expect(signer.sign).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain("/api/x402/v1/brief");
    expect(calls[1].headers["PAYMENT-SIGNATURE"]).toBe("mock-signed-payment");
    expect(digest.headline).toContain("BTC");
    expect(payment.transaction).toBe("MockTxSignature111");
  });
  it("surfaces a leftover 402 as PaymentRequiredError with parsed requirements", async () => {
    const fetchFn = async () => new Response("payment required", {
      status: 402, headers: { "payment-required": b64({ x402Version: 2, accepts: [{ network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", amount: "10000" }] }) },
    });
    await expect(fetchBriefDigest(fetchFn)).rejects.toBeInstanceOf(PaymentRequiredError);
    await expect(fetchBriefDigest(fetchFn)).rejects.toMatchObject({ status: 402 });
  });
  it("handles HTTP 500, non-JSON, bad shape, and network failure", async () => {
    await expect(fetchBriefDigest(async () => new Response("boom", { status: 500 }))).rejects.toBeInstanceOf(BiqApiError);
    await expect(fetchBriefDigest(async () => new Response("<html>", { status: 200 }))).rejects.toThrow(/non-JSON/);
    await expect(fetchBriefDigest(async () => Response.json({ data: {} }))).rejects.toThrow(/unexpected payload/);
    await expect(fetchBriefDigest(async () => { throw new Error("socket hangup"); })).rejects.toThrow(/Network error/);
  });
  it("free sample path needs no payment header", async () => {
    const fetchFn = vi.fn(async () => Response.json({ data: { chain: "btc" } }));
    await expect(fetchSample(fetchFn as never)).resolves.toMatchObject({ data: { chain: "btc" } });
    expect(fetchFn.mock.calls[0][0]).toContain("/api/x402/v1/sample");
  });
});

describe("Solana Agent Kit plugin/action", () => {
  it("exposes plugin shape and action handler returns digest + payment", async () => {
    const { fetchFn } = mockPayingFetch();
    const plugin = createBlockchainIqPlugin({ fetchWithPayment: fetchFn });
    expect(plugin.name).toBe("blockchain-iq-brief");
    expect(plugin.actions[0].name).toBe("BLOCKCHAIN_IQ_BRIEF");
    const out = await plugin.actions[0].handler({} as never, {});
    expect(out.status).toBe("success");
    expect(out.payment.transaction).toBe("MockTxSignature111");
    expect(out.markdown).toContain("Risk flags");
    const viaMethod = await plugin.methods.getBlockchainIqBrief();
    expect(viaMethod.status).toBe("success");
  });
  it("handler converts failures to status:error instead of throwing", async () => {
    const plugin = createBlockchainIqPlugin({ fetchWithPayment: async () => new Response("no", { status: 503 }) });
    const out = await plugin.actions[0].handler({} as never, {});
    expect(out.status).toBe("error");
    expect(out.message).toContain("503");
  });
});
