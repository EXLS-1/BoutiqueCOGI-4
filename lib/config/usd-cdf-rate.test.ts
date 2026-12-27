import assert from "node:assert/strict";
import test from "node:test";
import { createUsdToCdfRateLoader, parsePositiveRate } from "./usd-cdf-rate";

test("parsePositiveRate accepts only positive finite numbers", () => {
  assert.equal(parsePositiveRate("2850.5"), 2850.5);
  assert.equal(parsePositiveRate(2800), 2800);
  assert.equal(parsePositiveRate(0), null);
  assert.equal(parsePositiveRate(-5), null);
  assert.equal(parsePositiveRate(Number.NaN), null);
  assert.equal(parsePositiveRate(null), null);
});

test("returns cached rate within TTL and refreshes after expiration", async () => {
  let calls = 0;
  let currentTime = 1000;
  const loader = createUsdToCdfRateLoader({
    ttlMs: 5000,
    now: () => currentTime,
    fetchConfig: async () => {
      calls += 1;
      return { usdToCdfRate: calls === 1 ? "2800" : "2900" };
    },
  });

  assert.equal(await loader(), 2800);
  assert.equal(await loader(), 2800);
  assert.equal(calls, 1);

  currentTime += 6000;
  assert.equal(await loader(), 2900);
  assert.equal(calls, 2);
});

test("falls back to null on connection error and backs off before retrying", async () => {
  let calls = 0;
  let currentTime = 1000;
  const errors: unknown[] = [];

  const loader = createUsdToCdfRateLoader({
    errorBackoffMs: 3000,
    now: () => currentTime,
    onError: (err) => errors.push(err),
    fetchConfig: async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("Connection terminated due to connection timeout");
      }
      return { usdToCdfRate: 2850 };
    },
  });

  assert.equal(await loader(), null);
  assert.equal(errors.length, 1);
  assert.equal(await loader(), null);
  assert.equal(calls, 1);

  currentTime += 4000;
  assert.equal(await loader(), 2850);
  assert.equal(calls, 2);
});

test("falls back to null when query exceeds timeoutMs without unhandled rejection", async () => {
  let rejectLate: ((err: Error) => void) | undefined;

  const loader = createUsdToCdfRateLoader({
    timeoutMs: 20,
    fetchConfig: () =>
      new Promise((_, reject) => {
        rejectLate = reject;
      }),
  });

  assert.equal(await loader(), null);
  rejectLate?.(new Error("late connection timeout"));
  await new Promise((resolve) => setTimeout(resolve, 10));
});
