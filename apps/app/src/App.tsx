import { Alert, Button, Card, CardTitle } from "@repo/ui";
import { Exit, type ManagedRuntime } from "effect";
import { useState } from "react";
import type { Machine } from "../gen/app.effect.vibe";
import { useMachine } from "../gen/app.react.ts";

export interface AppProps {
  readonly runtime: ManagedRuntime.ManagedRuntime<Machine, unknown>;
}

/**
 * @model spec/app/index.md
 */
export function App({ runtime }: AppProps) {
  const { state, cause, can, send } = useMachine(runtime);
  const [failed, setFailed] = useState(false);

  async function halt() {
    const exit = await send({ type: "halt" }, "Operator");
    setFailed(Exit.isFailure(exit));
  }

  if (cause || failed) return <Alert variant="destructive" className="m-6">Cannot read or update the saved guard</Alert>;
  if (!state) return null;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">AgentCover guard</h1>
      <Card>
        <CardTitle>Decisions</CardTitle>
        <div className="flex gap-6">
          <output aria-label="Mode">{state.mode}</output>
          <output aria-label="Time">{state.now}</output>
          <output aria-label="Spent" className="tabular-nums">{state.spent}</output>
          <output aria-label="Receipts" className="tabular-nums">{state.receipts.length}</output>
        </div>
        <Button
          type="button"
          variant="destructive"
          disabled={!can({ type: "halt" }, "Operator") || failed}
          onClick={() => void halt()}
        >
          Halt guard
        </Button>
      </Card>
      <ol aria-label="Receipt chain" className="flex flex-col gap-2">
        {state.receipts.map((receipt) => (
          <li key={receipt.seq} className="flex gap-3 rounded-md border border-border p-3">
            <span className="tabular-nums">{receipt.seq}</span>
            <span>{receipt.by}</span>
            <span>{receipt.verb || "-"}</span>
            <span>{receipt.target || "-"}</span>
            <span className="tabular-nums">{receipt.cents}</span>
            <span>{receipt.verdict}</span>
            <span>{receipt.cause}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
