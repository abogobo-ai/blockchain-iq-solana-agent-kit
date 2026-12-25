import { readFileSync, existsSync } from "node:fs";
import { fetchBriefDigest, fetchSample } from "./brief.js";
import { createPaidFetch, secretKeyFromEnv } from "./client.js";
import { renderDigestMarkdown } from "./digest.js";

// Minimal .env loader (KEY=VALUE lines) so judges need no extra tooling.
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const cmd = process.argv[2] ?? "brief";
try {
  if (cmd === "sample") {
    const sample = await fetchSample();
    console.log(JSON.stringify(sample, null, 2));
  } else if (cmd === "brief") {
    const { fetchWithPayment, payerAddress } = await createPaidFetch({ secretKey: secretKeyFromEnv() });
    console.log(`Payer wallet: ${payerAddress}`);
    console.log("Requesting paid brief ($0.01 USDC on Solana via x402)...");
    const { digest, payment } = await fetchBriefDigest(fetchWithPayment);
    console.log(renderDigestMarkdown(digest));
    console.log(`\nPayment transaction (tx hash / signature): ${payment.transaction ?? "(not reported in PAYMENT-RESPONSE header)"}`);
    if (payment.transaction) console.log(`Explorer: https://solscan.io/tx/${payment.transaction}`);
    console.log(`Payment network: ${payment.network ?? "solana mainnet"}  payer: ${payment.payer ?? payerAddress}`);
  } else {
    console.error(`Unknown command "${cmd}". Use: sample | brief`);
    process.exit(2);
  }
} catch (e) {
  console.error(`Error: ${(e as Error).message}`);
  process.exit(1);
}
