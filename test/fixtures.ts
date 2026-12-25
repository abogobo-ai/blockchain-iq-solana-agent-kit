// Shape taken from the public catalog example for GET /api/x402/v1/brief.
export const briefPayload = {
  source: "Blockchain IQ",
  disclaimer: "Market data and analysis, not investment advice.",
  flagCount: 1, eventCount: 2,
  data: {
    asOf: "2026-10-10T07:10:24.000Z",
    coins: [
      { coinId: "bitcoin", symbol: "btc", price: 82655, change24h: 0.21, change7d: -4.1, change30d: -8.7, marketCapRank: 1, priceSource: "biq" },
      { coinId: "ethereum", symbol: "eth", price: 2900, change24h: -6.2, change7d: -9.5, change30d: -12, marketCapRank: 2, priceSource: "biq" },
      { coinId: "solana", symbol: "sol", price: 180, change24h: 3.4, change7d: 1.2, change30d: null, marketCapRank: 5, priceSource: "biq" },
    ],
    events: [
      { date: "2026-10-10", time: "08:30", title: "Producer Price Index (PPI)", category: "Macro", importance: 3 },
      { date: "2026-10-12", time: null, title: "Token unlock", category: "Crypto", importance: 1 },
    ],
    flags: ["1 high-importance event in the next 48h: Producer Price Index (PPI) (2026-10-10 08:30 ET)"],
  },
};
export const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64");
