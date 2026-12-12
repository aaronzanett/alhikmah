import { describe, expect, it } from "vitest";
import { RateLimiter } from "./net";

describe("RateLimiter", () => {
  it("allows up to the limit per key, then refuses until the window passes", () => {
    const limit = new RateLimiter(3, 60_000);
    expect([limit.hit("a"), limit.hit("a"), limit.hit("a"), limit.hit("a")]).toEqual([true, true, true, false]);
    expect(limit.blocked("a")).toBe(true);
    expect(limit.hit("b")).toBe(true);
    limit.reset("a");
    expect(limit.hit("a")).toBe(true);
  });
});
