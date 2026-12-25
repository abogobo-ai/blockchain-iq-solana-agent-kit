export interface BriefCoin {
  coinId: string; symbol: string; price: number | null;
  change24h: number | null; change7d: number | null; change30d: number | null;
  marketCapRank: number | null; priceSource?: string;
}
export interface BriefEvent {
  date: string; time: string | null; title: string;
  category: string; importance: number;
}
export interface BriefData {
  asOf: string; coins: BriefCoin[]; events: BriefEvent[]; flags: string[];
}
export interface BriefResponse {
  source?: string; disclaimer?: string; flagCount?: number; eventCount?: number;
  data: BriefData;
}
export interface PaymentInfo {
  /** Solana transaction signature / tx hash of the settlement, if reported. */
  transaction: string | null;
  network: string | null;
  payer: string | null;
  success: boolean | null;
  raw: Record<string, unknown> | null;
}
export interface Digest {
  asOf: string;
  headline: string;
  breadth: { tracked: number; up24h: number; up7d: number; pctUp24h: number | null; pctUp7d: number | null };
  topByRank: Array<{ symbol: string; price: number | null; change24h: number | null; change7d: number | null; rank: number | null }>;
  movers24h: Array<{ symbol: string; change24h: number }>;
  riskFlags: string[];
  nextCatalysts: BriefEvent[];
  disclaimer: string;
}
