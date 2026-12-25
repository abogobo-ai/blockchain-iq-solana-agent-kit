# Blockchain IQ Brief — Solana Agent Kit plugin (x402)

A [Solana Agent Kit](https://github.com/sendaifun/solana-agent-kit) v2 plugin
that pays **$0.01 USDC on Solana mainnet** via the
[x402](https://www.x402.org) protocol for Blockchain IQ's paid **market
brief** (`GET /api/x402/v1/brief`) and turns it into a structured agent
digest: headline signals, market breadth, biggest movers, risk flags, and
next catalysts — deterministically, with **no LLM API key required**.

Built for the Blockchain IQ Happy Holidays Build Contest, **Solana Agent Kit**
slot. Catalog: <https://www.blockchainiq.co/api/x402/v1>

## How payment works

1. Plain `GET /api/x402/v1/brief` → HTTP `402` + `PAYMENT-REQUIRED` header
   listing rails (Base, Solana, Polygon).
2. `@x402/fetch` + `@x402/svm` `ExactSvmScheme` builds and signs a USDC
   `transferChecked` transaction on Solana (USDC mint
   `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, payTo from the 402).
3. Retry with `PAYMENT-SIGNATURE` header → `200` + brief JSON +
   `PAYMENT-RESPONSE` header carrying the settlement transaction signature.

Safety guardrails in code (`src/payment.ts`, unit-tested):

- **Solana rail only** — Base/Polygon requirements are filtered out by a
  registered x402 spend policy; the agent can never silently pay on another chain.
- **Hard cap $0.05/call** (brief is $0.01) — over-cap, zero, or malformed
  amounts are refused before signing.
- Secret key is read from the environment only, never logged, never committed
  (`.env` is gitignored).
- Leftover `402`, HTTP errors, non-JSON, and malformed payloads raise typed
  errors with the status and a truncated body.

## Quick start (clean clone)

Requires Node.js >= 20 and a Solana mainnet wallet with **>= $0.05 USDC**
plus a tiny amount of SOL for fees.

```bash
git clone <this-repo-url>
cd blockchain-iq-solana-agent-kit
npm install

# 1) Free smoke test — no payment, no key needed:
npm run sample

# 2) Configure the paying wallet:
cp .env.example .env
#    edit .env: SOLANA_PRIVATE_KEY=<base58 64-byte keypair>

# 3) Make the paid call ($0.01 USDC on Solana):
npm run brief
```

Expected output (values will differ):

```
Payer wallet: <your Solana address>
Requesting paid brief ($0.01 USDC on Solana via x402)...
# Blockchain IQ market brief digest

As of: 2026-12-25T...
**Headline:** BTC $... (+x.xx% 24h, ...); breadth ...% up 24h across N tracked coins; ...

## Leaders by market-cap rank
- #1 BTC: $... (24h ..., 7d ...)
...
## Risk flags
- ...
## Next catalysts
- 2026-.. ..:.. ET [Macro, importance 3] ...

Payment transaction (tx hash / signature): <Solana tx signature>
Explorer: https://solscan.io/tx/<signature>
Payment network: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp  payer: <your address>
```

## Use as a Solana Agent Kit plugin

```ts
import { SolanaAgentKit, KeypairWallet } from "solana-agent-kit";
import { createBlockchainIqPlugin } from "blockchain-iq-solana-agent-kit";

const agent = new SolanaAgentKit(wallet, rpcUrl, config)
  .use(createBlockchainIqPlugin()); // reads SOLANA_PRIVATE_KEY from env

const result = await agent.methods.getBlockchainIqBrief();
// { status, headline, digest, markdown, payment: { transaction, explorerUrl, ... } }
// The BLOCKCHAIN_IQ_BRIEF action is also registered for LLM tool routing
// (createVercelAITools / createLangchainTools / createOpenAITools).
```

Options: `createBlockchainIqPlugin({ secretKey, maxPaymentAtomic, baseUrl })`.
For tests, inject `fetchWithPayment` to mock the whole 402 → pay → retry flow.

## Tests

```bash
npm test          # vitest, fully mocked — no network, no funds
npm run typecheck
npm run build
```

21 tests cover: digest parsing/breadth/movers/risk-flag derivation, Solana
rail selection from a multi-rail 402, spend-cap rejection, payment-header
decoding, mocked 402 → pay → retry with payment header + tx signature,
leftover-402 / 500 / non-JSON / bad-shape / network error handling, plugin
action success + error paths, and signer construction from a generated keypair.

## Layout

| File | What |
|---|---|
| `src/plugin.ts` | Solana Agent Kit plugin + `BLOCKCHAIN_IQ_BRIEF` action |
| `src/client.ts` | x402 paying fetch (`@x402/fetch`, `@x402/svm`, `@solana/kit`) |
| `src/payment.ts` | Solana-only spend policy, payment header decoding |
| `src/brief.ts` | Brief/sample fetching, typed errors |
| `src/digest.ts` | Deterministic digest + markdown rendering |
| `src/cli.ts` | `npm run sample` / `npm run brief` |
| `test/` | Vitest suite (mocked fetch + signer) |

## Notes

- Prices/moves are Blockchain IQ's own figures; the digest is market data
  and analysis, **not investment advice**.
- The authoritative price, asset, and payTo always come from the server's
  402 response — nothing payment-critical is hardcoded except the rail
  filter and spend cap.
- Optional next step: the $0.03 `/api/x402/v1/calendar` resource fits the
  same client/policy unchanged (raise the cap if combining calls).

## License

MIT — see [LICENSE](LICENSE).
