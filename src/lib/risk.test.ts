import { describe, expect, it } from "vitest";
import { buildRiskFlags, validationAdjustedConfidence } from "./risk";
import type { TokenMeta, ValidationResult } from "./types";

function validation(medianErrorPp: number, sampleSize = 4): ValidationResult {
  return {
    source: "jupiter",
    sampleSize,
    medianErrorPp,
    maxErrorPp: medianErrorPp * 2,
    points: [],
    checkedAt: "2026-12-06T00:00:00.000Z",
  };
}

const token: TokenMeta = {
  address: "mint",
  name: "Test",
  symbol: "TST",
  decimals: 6,
  imageUrl: null,
  priceUsd: 1,
  totalReserveUsd: 0,
  volume24hUsd: 0,
  coingeckoCoinId: null,
  gtScore: null,
  gtVerified: false,
  holderCount: null,
  top10Pct: null,
  holderDistribution: null,
  mintAuthority: null,
  freezeAuthority: null,
  honeypot: null,
  developerHoldingPct: null,
  lastTradeAt: null,
};

describe("validationAdjustedConfidence", () => {
  it("caps high confidence at medium when the median route gap is over 5 pp", () => {
    expect(validationAdjustedConfidence("high", validation(6.2))).toBe("medium");
  });

  it("drops to low when the median route gap is over 10 pp", () => {
    expect(validationAdjustedConfidence("high", validation(12))).toBe("low");
  });

  it("leaves confidence alone when validation is missing or too small", () => {
    expect(validationAdjustedConfidence("high", null)).toBe("high");
    expect(validationAdjustedConfidence("high", validation(20, 1))).toBe("high");
  });
});

describe("buildRiskFlags", () => {
  it("adds a model-fit warning when Jupiter disagrees by more than 5 pp", () => {
    const flags = buildRiskFlags({
      token,
      pools: [],
      liquidityEvents: [],
      volumeTrend: null,
      validation: validation(9),
    });

    const fit = flags.find((flag) => flag.key === "model-fit");
    expect(fit?.severity).toBe("warn");
    expect(fit?.value).toBe("9.0 pp from Jupiter");
  });

  it("does not add a model-fit warning when the gap is inside 5 pp", () => {
    const flags = buildRiskFlags({
      token,
      pools: [],
      liquidityEvents: [],
      volumeTrend: null,
      validation: validation(2.5),
    });

    expect(flags.some((flag) => flag.key === "model-fit")).toBe(false);
  });
});
