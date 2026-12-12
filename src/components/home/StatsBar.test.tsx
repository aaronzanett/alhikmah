import { describe, expect, it, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { StatsBar } from "./StatsBar";
import { statsStore, defaultStats } from "@/data/homeContentData";

beforeAll(() => {
  // Report every observed element as visible so the counters start immediately.
  class IO {
    constructor(private cb: IntersectionObserverCallback) {}
    observe(el: Element) {
      this.cb([{ isIntersecting: true, target: el, intersectionRatio: 1 } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  // @ts-expect-error test stub
  globalThis.IntersectionObserver = IO;
});

describe("StatsBar", () => {
  it("counts each figure up to its configured value", async () => {
    statsStore.set(defaultStats);
    const { container } = render(<StatsBar />);
    const live = () => [...container.querySelectorAll(".tabular-nums > span:last-child > span:first-child")].map((e) => e.textContent);
    await waitFor(() => expect(live()).toEqual(["1.250", "85", "15.000", "3"]), { timeout: 3000 });
    expect(screen.getByText("1.250+ Santri aktif")).toBeTruthy();
  });

  it("shows only active stats, in order", () => {
    statsStore.set([
      { ...defaultStats[1], order: 2 },
      { ...defaultStats[0], order: 1 },
      { ...defaultStats[2], status: "Nonaktif" },
    ]);
    render(<StatsBar />);
    const labels = screen.getAllByText(/Santri aktif|Tenaga pengajar|Alumni/, { selector: ".sr-only" }).map((e) => e.textContent);
    expect(labels).toEqual(["1.250+ Santri aktif", "85+ Tenaga pengajar"]);
  });
});
