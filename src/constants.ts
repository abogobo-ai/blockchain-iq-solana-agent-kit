/** Blockchain IQ x402 API (catalog: GET https://www.blockchainiq.co/api/x402/v1). */
export const BIQ_BASE_URL = "https://www.blockchainiq.co";
export const BRIEF_PATH = "/api/x402/v1/brief";      // $0.01 paid
export const CALENDAR_PATH = "/api/x402/v1/calendar"; // $0.03 paid (optional)
export const SAMPLE_PATH = "/api/x402/v1/sample";     // free

/** Solana mainnet CAIP-2 id used by x402 v2 payment requirements. */
export const SOLANA_MAINNET_CAIP2 = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
/** USDC mint on Solana mainnet (6 decimals). */
export const USDC_MINT_SOLANA = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** Blockchain IQ Solana payTo from the public catalog (informational; the
 *  authoritative value always comes from the server's 402 response). */
export const BIQ_SOLANA_PAY_TO = "HJF8qQWbgwHM3yzVSnsGDupTaZ2mfpjwwyzUfgqwvZUu";
/** Hard spend cap per call: $0.05 USDC in atomic units. Brief costs $0.01. */
export const DEFAULT_MAX_PAYMENT_ATOMIC = 50_000n;
