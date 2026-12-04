import { describe, expect, test } from 'bun:test';
import { evaluateReadiness, READINESS_QUESTIONS } from './readiness';

describe('production readiness scorecard', () => {
  test('all yes scores 100 with zero findings', () => {
    const answers = Object.fromEntries(READINESS_QUESTIONS.map((q) => [q.id, 'yes' as const]));
    const res = evaluateReadiness(answers);
    expect(res.score).toBe(100);
    expect(res.band).toBe('Production-Ready');
    expect(res.findings).toHaveLength(0);
  });

  test('all no scores 0 and orders P0 findings before P1', () => {
    const res = evaluateReadiness({});
    expect(res.score).toBe(0);
    expect(res.band).toBe('High Production Risk');
    expect(res.findings).toHaveLength(READINESS_QUESTIONS.length);
    const firstP1 = res.findings.findIndex((f) => f.severity === 'P1');
    const lastP0 = res.findings.map((f) => f.severity).lastIndexOf('P0');
    expect(lastP0).toBeLessThan(firstP1);
  });

  test('partial answers compute 40% credit and recommend audit when mid-band', () => {
    const res = evaluateReadiness({
      idempotency: 'yes',
      tenant_auth: 'yes',
      write_gates: 'partial',
      golden_evals: 'no',
      alerts_limits: 'no',
    });
    expect(res.score).toBe(58);
    expect(res.band).toBe('Exposed Under Load');
    expect(res.recommendedOffer).toContain('$1,800');
  });
});
