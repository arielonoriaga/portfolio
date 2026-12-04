import { describe, expect, test } from 'bun:test';
import { estimateLocalRevenueLeak } from './local-web';

describe('local site speed & lost-lead estimator', () => {
  test('slower mobile load times produce strictly higher leaked revenue', () => {
    const fast = estimateLocalRevenueLeak({ loadSeconds: 1.0, avgJobValueUsd: 800, monthlyCallsAndVisits: 500 });
    const slow = estimateLocalRevenueLeak({ loadSeconds: 5.5, avgJobValueUsd: 800, monthlyCallsAndVisits: 500 });
    expect(slow.extraBounceRate).toBeGreaterThan(fast.extraBounceRate);
    expect(slow.monthlyRevenueLeakedUsd).toBeGreaterThan(fast.monthlyRevenueLeakedUsd);
    expect(slow.annualRevenueLeakedUsd).toBe(slow.monthlyRevenueLeakedUsd * 12);
  });

  test('clamps extreme inputs safely and computes positive payback days', () => {
    const res = estimateLocalRevenueLeak({ loadSeconds: 25, avgJobValueUsd: 1200, monthlyCallsAndVisits: 600 });
    expect(res.extraBounceRate).toBeLessThanOrEqual(45);
    expect(res.paybackDaysOnFlatBuild).toBeGreaterThanOrEqual(1);
  });
});
