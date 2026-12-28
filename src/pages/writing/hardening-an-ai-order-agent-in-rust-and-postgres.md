---
layout: ../../layouts/Article.astro
title: "Hardening an AI order agent in Rust and PostgreSQL: four bugs that prompts can't fix"
description: "Why production bugs in an AI chat-ordering agent came from quote-vs-checkout drift, concurrent turns, fail-closed billing lookups, and ambiguous notification retries — and how we fixed each one in Rust and PostgreSQL."
date: "2026-12-28"
keywords: "AI agents in production, Rust backend, PostgreSQL advisory locks, quote commit parity, fail-open billing, idempotent notifications, agentic commerce"
---

When you put an AI ordering agent in front of real retail shops, the first week teaches you an uncomfortable lesson: the hardest bugs are not prompt bugs. They are ordinary backend bugs that an LLM triggers faster, in stranger sequences, than human users ever did.

Over the last week we hardened the Rust and PostgreSQL backend behind a live chat-ordering agent. Every real incident came down to the same split: let the model handle conversation, and enforce every money, concurrency, and delivery invariant in typed code and the database.

Here are the four production failures we fixed — and why no amount of prompt wording would have prevented them.

## 1. Refuse in the quote everything checkout will refuse

An ordering agent works in two turns: first it calls a `quote` tool so it can tell the customer the total; once the customer confirms, it calls `place_order` with the quoted `expected_total`.

Early on, our placement path checked three invariants that the quote path skipped:

- maximum order total allowed over chat (`max_total`),
- maximum pending orders waiting for the same conversation (`MAX_WAITING_ORDERS_PER_CHAT`), and
- maximum line items per draft (`refuse_too_many_lines`).

In practice, that let the agent quote a valid total, get a "yes" from the customer, and then fail at commit time. Worse, stock refusals initially returned raw available quantities in error metadata — data a customer-facing agent should never leak back into a chat reply.

The fix was structural parity: extract the domain checks (`refuse_above_chat_limit`, `refuse_chat_with_orders_waiting`, `refuse_too_many_lines`) and run them on both `quote` and `place_order`. At commit time, we still verify `total == expected_total` so a price change between turns fails loudly instead of silently charging a different number. And before any refusal leaves the service boundary, a small wrapper strips internal stock counts from the error payload.

```text
quote(draft, chat_id)         place_order(draft, chat_id, expected_total)
  │                             │
  ├── refuse_too_many_lines     ├── refuse_too_many_lines
  ├── refuse_above_chat_limit   ├── refuse_above_chat_limit
  ├── refuse_chat_orders_cap    ├── pg_advisory_xact_lock(chat_key)
  └── strip stock counts        ├── refuse_chat_orders_cap + total == expected_total
                                └── commit order
```

## 2. Serialize concurrent turns per chat in PostgreSQL

Customers do not wait politely for an agent to finish before sending three follow-up messages. Two parallel turns for the same conversation can both pass a pending-order count check, race draft swaps, and violate per-chat caps.

Instead of trying to coordinate turn locks in memory across workers, we serialize placement per conversation inside the same PostgreSQL transaction that writes the order:

```sql
SELECT pg_advisory_xact_lock(hashtextextended($1, 0));
```

Because the lock is transaction-scoped, it releases automatically on commit or rollback — no stale lock rows, no TTL tuning. Alongside it, we bounded chat text length, cart lines, and active drafts per chat, backing the draft invariant with a database index so even a bug in application code cannot leave duplicate active drafts behind.

## 3. Fail open on billing checks under one shared deadline

A background sync checks which active merchant bots have an entitled plan. Two subtle traps hide in that loop:

1. **Unbounded fan-out or sequential waits:** checking every tenant one by one lets a single slow upstream call stall the whole batch; firing every tenant at once hammers the billing service.
2. **Failing closed on a transient error:** if the billing service blips for two seconds and your sync treats "unreadable" as "unentitled", you just shut off live ordering bots for paying shops.

We replaced it with `entitled_unless_known_otherwise`: bounded concurrency via `futures_util::stream::buffer_unordered` under one shared `tokio::time::Instant` deadline (`timeout_at`). Every tenant shares the same overall budget, and both transport errors and deadline timeouts default to keeping the session alive. A bot only stops when billing explicitly reports that the feature is off.

## 4. Only retry notifications you know were never sent

When a shop's automated bot runs out of paid messages, we send the owner a single heads-up during waking hours — and only if a bot channel is actually switched on.

Our first version treated any error from the messaging client as retryable: on `Err(_)`, it reset the state so the next worker tick would try again. That is a classic distributed-systems bug. A network timeout or 5xx response after the provider accepted the request means the notice may already have reached the owner's phone; retrying on the next tick spams them.

We split delivery errors into explicit outcomes (`send_classified`):

- **Confirmed never-sent** (`RateLimited` or `SessionDown`): log a warning, keep the state eligible, and retry on the next tick.
- **Ambiguous failure** (`Failed(_)`): log an error and do **not** repeat — a notice that may have arrived is never sent twice.

We also fixed an ordering bug in the guards themselves: checking whether the bot is switched on *before* consuming the "just stopped" transition ensures a paused shop never burns its one-shot notice while turned off.

## The takeaway

Reliable AI agents look a lot like reliable payments backends. The model handles ambiguity and language; typed Rust boundaries, shared domain guards, PostgreSQL transaction locks, bounded deadlines, and classified retry states handle everything that cannot be left to chance.
