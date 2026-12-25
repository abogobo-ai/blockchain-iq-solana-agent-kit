import { describe, expect, it } from "vitest";
import { buildDigest, renderDigestMarkdown } from "../src/digest.js";
import { briefPayload } from "./fixtures.js";

describe("buildDigest", () => {
  const d = buildDigest(briefPayload.data as never, briefPayload.disclaimer);
  it("headline leads with rank-1 coin and breadth", () => {
    expect(d.headline).toContain("BTC $82,655");
    expect(d.headline).toContain("66.7% up 24h");
  });
  it("breadth counts", () => {
    expect(d.breadth).toMatchObject({ tracked: 3, up24h: 2, up7d: 1, pctUp7d: 33.3 });
  });
  it("movers sorted by absolute 24h move", () => {
    expect(d.movers24h.map((m) => m.symbol)).toEqual(["ETH", "SOL", "BTC"]);
  });
  it("keeps server flags and derives risk flags", () => {
    expect(d.riskFlags[0]).toContain("high-importance event in the next 48h");
    expect(d.riskFlags.join(" ")).toContain("ETH down -9.50% over 7d");
    expect(d.riskFlags.join(" ")).toContain("Weak breadth");
  });
  it("catalysts sorted by importance", () => {
    expect(d.nextCatalysts[0].title).toContain("Producer Price Index");
  });
  it("renders markdown with all sections", () => {
    const md = renderDigestMarkdown(d);
    for (const s of ["Headline", "Risk flags", "Next catalysts", "not investment advice"]) expect(md).toContain(s);
  });
  it("handles empty brief", () => {
    const empty = buildDigest({ asOf: "x", coins: [], events: [], flags: [] });
    expect(empty.headline).toContain("No coins");
    expect(empty.breadth.pctUp24h).toBeNull();
  });
});
