// The write-ups, newest first. Each entry has a matching Markdown file in src/pages/writing/.
export const posts = [
  {
    slug: 'hardening-an-ai-order-agent-in-rust-and-postgres',
    title: "Hardening an AI order agent in Rust and PostgreSQL: four bugs that prompts can't fix",
    description:
      'Why production bugs in an AI chat-ordering agent came from quote-vs-checkout drift, concurrent turns, fail-closed billing lookups, and ambiguous notification retries — and how we fixed each one in Rust and PostgreSQL.',
    date: '2026-12-28',
  },
  {
    slug: 'deterministic-guardrails-for-ai-coding-agents-rust',
    title: 'Deterministic guardrails for AI coding agents: intercepting tool calls in Rust',
    description:
      'Why prompt instructions degrade over long agent sessions, and how a small Rust boundary intercepts tool calls, enforces safety policy, and pairs with CI entropy gates in production.',
    date: '2026-12-04',
  },
  {
    slug: 'local-first-mcp-memory-sqlite-fts5',
    title: 'Local-first MCP memory with SQLite FTS5: why we skipped vector databases',
    description:
      'How a zero-cloud SQLite FTS5 MCP server gives coding agents fast, deterministic, byte-budgeted memory across Claude Code, Codex, and Antigravity — without embedding drift or hosted infra.',
    date: '2026-12-04',
  },
  {
    slug: 'splitting-a-543k-line-rust-monolith-into-30-crates',
    title: 'Splitting a 543k-line Rust monolith into 30 Cargo crates (5x–8.7x faster builds)',
    description:
      'Measured incremental compile-time benchmarks and architectural lessons from splitting a production 543k-line Rust/Axum/PostgreSQL SaaS monolith into a 30-crate Cargo workspace.',
    date: '2026-12-04',
  },
  {
    slug: 'payments-that-survive-retries',
    title: 'Payments that survive retries: idempotency keys, guarded transitions and an outbox in Rust',
    description:
      'How a commerce backend avoids double charges and lost orders when requests, webhooks and workers are all allowed to retry.',
    date: '2026-11-16',
  },
  {
    slug: 'three-services-one-rust-binary',
    title: 'Three services, one Rust binary: a phased live migration',
    description:
      'Why I merged three separately deployed services into a single Rust API and worker, how each cutover was gated, and the two mistakes that taught me the most.',
    date: '2026-11-16',
  },
];
