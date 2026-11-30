# @repo/app

AgentCover guard demo: an agent action is allowed, held for approval, or denied by one policy; spend, approval tokens, the kill switch and the receipt chain are kept in the spec-backed machine. The guard is saved in `sessionStorage` under a per-tab id, so a reload keeps that tab's state while a new or duplicated tab starts fresh.

Its requirements are [`spec/app/`](../../spec/app/index.md), in the one spec tree at the repository root. `pnpm check` there generates `gen/app.ts`, `gen/app.effect.vibe` and `gen/app.react.ts` here, one module per spec it imports beside them, and checks this package's types, proofs, tests and traces (SPEC.md, "One spec tree").

| Piece | Shows | Checked by |
|---|---|---|
| `spec/app/index.md` | the guard transitions, senders, spend, approval tokens, halt and receipts | `model`, `always`, `sometimes`, `replay`, `proof` |
| `spec/app/words.md` | the closed policy vocabulary, caps and cause order | `model`, `proof` |
| `spec/app/tally.md` | one approval bound to an exact intent, expiry and lifecycle | `model`, `proof` |
| `spec/app/echo.md` | the linked receipt record | `model`, `proof` |
| `src/guard.vibe` | the VibeLang shell: `stored("guard")`, input decoding and sender from the channel | `types`, `traces`, `tests` |
| `src/App.tsx` | the receipt viewer, the Halt control and failed-write alert over `useMachine` | `types`, lint, `test:browser` |
| `src/demo.ts` | the journey shared with `pnpm cli demo` | CLI tests |
| `test/drivers/app.ts` | the shell against the spec, its store and its effects, by journeys, malformed inputs and random walks | `traces` |
| `test/traces/app.jsonl` | a trace recorded from the shell, replayed against the spec | `traces` |
| `test/app.test.vibe` | the completed journey and an invalid stored state read back from the store | `tests` |
| `test/app.browser.test.tsx` | the full journey in Chromium, failed storage writes, and model-based traversal | `tests`, `test:browser` |
| `test/bombadil.ts` | time and receipt-chain properties while Bombadil drives the page | `explore` |

| Command | Does |
|---|---|
| `pnpm dev` | the app, with Vite |
| `pnpm typecheck`, `pnpm build` | `vibelang --noEmit`; `vite build` to `dist/` |
| `pnpm test`, `pnpm test:browser` | the tests in Node and the browser tests in Chromium |
