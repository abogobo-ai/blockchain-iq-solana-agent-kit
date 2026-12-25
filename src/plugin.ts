import { z } from "zod";
import type { Action, Plugin } from "solana-agent-kit";
import { fetchBriefDigest } from "./brief.js";
import { createPaidFetch, secretKeyFromEnv, type FetchFn } from "./client.js";
import { renderDigestMarkdown } from "./digest.js";

export interface BlockchainIqPluginOptions {
  /** Base58 64-byte keypair. Defaults to process.env.SOLANA_PRIVATE_KEY at call time. */
  secretKey?: string;
  /** Inject a (mock) paying fetch — used by tests; skips signer creation. */
  fetchWithPayment?: FetchFn;
  baseUrl?: string;
  maxPaymentAtomic?: bigint;
}

async function resolveFetch(opts: BlockchainIqPluginOptions): Promise<FetchFn> {
  if (opts.fetchWithPayment) return opts.fetchWithPayment;
  const { fetchWithPayment } = await createPaidFetch({
    secretKey: opts.secretKey ?? secretKeyFromEnv(),
    maxPaymentAtomic: opts.maxPaymentAtomic,
  });
  return fetchWithPayment;
}

/**
 * Solana Agent Kit v2 plugin: one action, `BLOCKCHAIN_IQ_BRIEF`, that pays
 * $0.01 USDC on Solana via x402 for Blockchain IQ's market brief and returns
 * a structured digest (headline signals, risk flags, next catalysts) plus
 * the settlement transaction signature. Deterministic — no LLM key needed.
 *
 * Usage:
 *   const agent = new SolanaAgentKit(wallet, rpcUrl, config)
 *     .use(createBlockchainIqPlugin());
 *   await agent.methods.getBlockchainIqBrief();
 */
export function createBlockchainIqPlugin(opts: BlockchainIqPluginOptions = {}): Plugin {
  const getBrief = async () => {
    const fetchFn = await resolveFetch(opts);
    const { digest, payment } = await fetchBriefDigest(fetchFn, opts.baseUrl);
    return {
      status: "success" as const,
      headline: digest.headline,
      digest,
      markdown: renderDigestMarkdown(digest),
      payment: {
        transaction: payment.transaction,
        network: payment.network,
        payer: payment.payer,
        explorerUrl: payment.transaction ? `https://solscan.io/tx/${payment.transaction}` : null,
      },
    };
  };

  const action: Action = {
    name: "BLOCKCHAIN_IQ_BRIEF",
    similes: ["blockchain iq brief", "market brief", "paid market digest", "crypto market signals"],
    description:
      "Pay $0.01 USDC on Solana via x402 to Blockchain IQ for its market brief (coin prices/moves, upcoming catalysts, risk flags) and return a structured digest with headline signals, risk flags, next catalysts, and the payment transaction signature.",
    examples: [[
      { input: {}, output: { status: "success", headline: "BTC $82,655 (+0.21% 24h...)" },
        explanation: "Fetches and digests the paid Blockchain IQ brief" },
    ]],
    schema: z.object({}),
    handler: async () => {
      try { return await getBrief(); }
      catch (e) { return { status: "error", message: (e as Error).message }; }
    },
  };

  return {
    name: "blockchain-iq-brief",
    methods: { getBlockchainIqBrief: getBrief },
    actions: [action],
    initialize: () => {},
  };
}
