import type { BriefData, Digest } from "./types.js";

const pct = (xs: Array<number | null>): number | null => {
  const v = xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  return v.length ? Math.round((v.filter((x) => x > 0).length / v.length) * 1000) / 10 : null;
};
const fmtPct = (x: number | null) => (x === null ? "n/a" : `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`);

/**
 * Deterministic digest of a Blockchain IQ market brief. No LLM key needed:
 * breadth, rank leaders, 24h movers, server risk flags plus derived flags,
 * and the next high-importance catalysts. Pure function — fully unit-tested.
 */
export function buildDigest(data: BriefData, disclaimer = "Market data and analysis, not investment advice."): Digest {
  const coins = Array.isArray(data.coins) ? data.coins : [];
  const events = Array.isArray(data.events) ? data.events : [];
  const flags = Array.isArray(data.flags) ? [...data.flags] : [];

  const byRank = [...coins].sort((a, b) => (a.marketCapRank ?? 1e9) - (b.marketCapRank ?? 1e9));
  const movers = coins
    .filter((c): c is typeof c & { change24h: number } => typeof c.change24h === "number")
    .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h))
    .slice(0, 5)
    .map((c) => ({ symbol: c.symbol.toUpperCase(), change24h: c.change24h }));

  const pctUp24h = pct(coins.map((c) => c.change24h));
  const pctUp7d = pct(coins.map((c) => c.change7d));

  // Derived risk flags (thresholds documented, deterministic).
  for (const sym of ["btc", "eth"]) {
    const c = coins.find((x) => x.symbol?.toLowerCase() === sym);
    if (c && typeof c.change7d === "number" && c.change7d <= -5)
      flags.push(`${sym.toUpperCase()} down ${fmtPct(c.change7d)} over 7d — trend risk`);
    if (c && typeof c.change24h === "number" && Math.abs(c.change24h) >= 5)
      flags.push(`${sym.toUpperCase()} moved ${fmtPct(c.change24h)} in 24h — volatility risk`);
  }
  if (pctUp7d !== null && pctUp7d < 40) flags.push(`Weak breadth: only ${pctUp7d}% of tracked coins up over 7d`);
  const high = events.filter((e) => e.importance >= 3);
  if (high.length) flags.push(`${high.length} high-importance catalyst(s) ahead: ${high.slice(0, 3).map((e) => e.title).join(", ")}`);

  const nextCatalysts = [...events]
    .sort((a, b) => b.importance - a.importance || a.date.localeCompare(b.date))
    .slice(0, 5);

  const lead = byRank[0];
  const headline = lead
    ? `${lead.symbol.toUpperCase()} ${lead.price === null ? "n/a" : "$" + lead.price.toLocaleString("en-US")} (${fmtPct(lead.change24h)} 24h, ${fmtPct(lead.change7d)} 7d); breadth ${pctUp24h ?? "n/a"}% up 24h across ${coins.length} tracked coins; ${flags.length} risk flag(s), ${nextCatalysts.length} catalyst(s) in view.`
    : `No coins in brief as of ${data.asOf}; ${flags.length} risk flag(s).`;

  return {
    asOf: data.asOf, headline,
    breadth: {
      tracked: coins.length,
      up24h: coins.filter((c) => (c.change24h ?? 0) > 0).length,
      up7d: coins.filter((c) => (c.change7d ?? 0) > 0).length,
      pctUp24h, pctUp7d,
    },
    topByRank: byRank.slice(0, 5).map((c) => ({
      symbol: c.symbol.toUpperCase(), price: c.price,
      change24h: c.change24h, change7d: c.change7d, rank: c.marketCapRank,
    })),
    movers24h: movers, riskFlags: flags, nextCatalysts, disclaimer,
  };
}

export function renderDigestMarkdown(d: Digest): string {
  const lines = [
    `# Blockchain IQ market brief digest`, ``,
    `As of: ${d.asOf}`, ``, `**Headline:** ${d.headline}`, ``,
    `## Leaders by market-cap rank`,
    ...d.topByRank.map((c) => `- #${c.rank ?? "?"} ${c.symbol}: ${c.price === null ? "n/a" : "$" + c.price.toLocaleString("en-US")} (24h ${fmtPct(c.change24h)}, 7d ${fmtPct(c.change7d)})`),
    ``, `## Biggest 24h movers`,
    ...(d.movers24h.length ? d.movers24h.map((m) => `- ${m.symbol}: ${fmtPct(m.change24h)}`) : ["- none reported"]),
    ``, `## Risk flags`,
    ...(d.riskFlags.length ? d.riskFlags.map((f) => `- ${f}`) : ["- none"]),
    ``, `## Next catalysts`,
    ...(d.nextCatalysts.length
      ? d.nextCatalysts.map((e) => `- ${e.date}${e.time ? " " + e.time + " ET" : ""} [${e.category}, importance ${e.importance}] ${e.title}`)
      : ["- none reported"]),
    ``, `_${d.disclaimer} Source: Blockchain IQ._`,
  ];
  return lines.join("\n");
}
