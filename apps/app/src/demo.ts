import { initial, step as applyEvent, type Event, type Guard, type Mode } from "../gen/app.ts";
import type { Cause, Receipt, Sender, Verdict } from "../gen/app__echo.ts";

interface JourneyStep {
  readonly event: Event;
  readonly by: Sender;
}

interface DemoStep {
  readonly event: Event;
  readonly by: Sender;
  readonly verdict: Verdict | null;
  readonly cause: Cause | null;
  readonly spent: number;
}

export interface DemoResult {
  readonly mode: Mode;
  readonly now: number;
  readonly spent: number;
  readonly steps: readonly DemoStep[];
  readonly receipts: readonly Receipt[];
}

const journey: readonly JourneyStep[] = [
  { event: { type: "propose", verb: "api_call", target: "search", cents: 100 }, by: "Agent" },
  { event: { type: "propose", verb: "payment", target: "merchant", cents: 600 }, by: "Agent" },
  { event: { type: "approve", id: 1, yes: true }, by: "Agent" },
  { event: { type: "approve", id: 1, yes: true }, by: "Operator" },
  { event: { type: "advance", at: 2 }, by: "Clock" },
  { event: { type: "execute", id: 1 }, by: "Agent" },
  { event: { type: "execute", id: 1 }, by: "Agent" },
  { event: { type: "propose", verb: "api_call", target: "admin", cents: 100 }, by: "Agent" },
  { event: { type: "halt" }, by: "Operator" },
  { event: { type: "propose", verb: "api_call", target: "search", cents: 100 }, by: "Agent" },
];

export function runDemo(): DemoResult {
  let guard: Guard = initial;
  const steps: DemoStep[] = [];
  for (const { event, by } of journey) {
    const next = applyEvent(guard, event, by);
    guard = next.state;
    const receipt = next.out[0];
    steps.push({
      event,
      by,
      verdict: receipt?.verdict ?? null,
      cause: receipt?.cause ?? null,
      spent: guard.spent,
    });
  }
  return { mode: guard.mode, now: guard.now, spent: guard.spent, steps, receipts: guard.receipts };
}
