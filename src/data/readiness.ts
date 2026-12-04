export type CheckLevel = 'yes' | 'partial' | 'no';

export interface ReadinessQuestion {
  readonly id: string;
  readonly category: 'Payments & Ledger' | 'MCP & Agent Security' | 'Observability & CI';
  readonly title: string;
  readonly detail: string;
  readonly weight: number;
  readonly remediation: string;
  readonly severity: 'P0' | 'P1';
}

export const READINESS_QUESTIONS: readonly ReadinessQuestion[] = [
  {
    id: 'idempotency',
    category: 'Payments & Ledger',
    title: 'Transactional outbox & idempotency keys on every write / webhook',
    detail: 'Do duplicate Stripe/payment webhooks or retried jobs guarantee zero double-credits or duplicate side effects?',
    weight: 25,
    severity: 'P0',
    remediation: 'Add unique idempotency constraints + a transactional outbox table with deterministic replay tests.',
  },
  {
    id: 'tenant_auth',
    category: 'MCP & Agent Security',
    title: 'Per-tenant OAuth 2.1 / scoped JWT forwarding on every tool call',
    detail: 'Are agent and MCP tool calls bound strictly to caller tenant scopes rather than a shared service role key?',
    weight: 25,
    severity: 'P0',
    remediation: 'Forward scoped per-tenant JWTs / OAuth 2.1 metadata (RFC 9728) and enforce row/tenant checks inside every handler.',
  },
  {
    id: 'write_gates',
    category: 'MCP & Agent Security',
    title: 'Destructive-action guards & append-only audit logs',
    detail: 'Do write/delete/refund tools require explicit schema validation, confirmation boundaries, and structured audit logs?',
    weight: 20,
    severity: 'P0',
    remediation: 'Annotate readOnlyHint vs destructiveHint tools, gate irreversible writes, and emit immutable audit events.',
  },
  {
    id: 'golden_evals',
    category: 'Observability & CI',
    title: 'Golden eval set or webhook chaos replay running in CI',
    detail: 'Does every PR run deterministic pass/fail tests against your real failure traces before hitting production?',
    weight: 15,
    severity: 'P1',
    remediation: 'Turn your last 50 real failure traces or webhook payloads into an automated CI regression gate.',
  },
  {
    id: 'alerts_limits',
    category: 'Observability & CI',
    title: 'Per-tenant rate limits, token/cost caps & DLQ failure alerts',
    detail: 'Do runaway retries, dead-letter queues, or stuck agent loops alert and halt before burning budget?',
    weight: 15,
    severity: 'P1',
    remediation: 'Add bounded retry budgets, dead-letter queue alerts, and hard per-tenant cost/rate circuit breakers.',
  },
];

export interface ReadinessResult {
  readonly score: number;
  readonly band: 'Production-Ready' | 'Exposed Under Load' | 'High Production Risk';
  readonly recommendedOffer: string;
  readonly findings: readonly {
    readonly id: string;
    readonly severity: 'P0' | 'P1';
    readonly title: string;
    readonly remediation: string;
    readonly level: CheckLevel;
  }[];
}

const LEVEL_MULTIPLIER: Record<CheckLevel, number> = {
  yes: 1,
  partial: 0.4,
  no: 0,
};

export function evaluateReadiness(answers: Readonly<Record<string, CheckLevel>>): ReadinessResult {
  let earned = 0;
  let total = 0;
  const findings: {
    id: string;
    severity: 'P0' | 'P1';
    title: string;
    remediation: string;
    level: CheckLevel;
  }[] = [];

  for (const q of READINESS_QUESTIONS) {
    total += q.weight;
    const level: CheckLevel = answers[q.id] ?? 'no';
    earned += q.weight * LEVEL_MULTIPLIER[level];
    if (level !== 'yes') {
      findings.push({
        id: q.id,
        severity: q.severity,
        title: q.title,
        remediation: q.remediation,
        level,
      });
    }
  }

  const score = total > 0 ? Math.round((earned / total) * 100) : 0;
  findings.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'P0' ? -1 : 1));

  if (score >= 85) {
    return {
      score,
      band: 'Production-Ready',
      recommendedOffer: '2-Day Production Risk Audit ($1,800) or $750/mo Drift Watch',
      findings,
    };
  }
  if (score >= 50) {
    return {
      score,
      band: 'Exposed Under Load',
      recommendedOffer: '2-Day Production Risk Audit ($1,800 — 100% credited to 5-Day Sprint)',
      findings,
    };
  }
  return {
    score,
    band: 'High Production Risk',
    recommendedOffer: '5-Day Hardening Sprint ($5,500) with Day-1 Locked Acceptance Gate',
    findings,
  };
}
