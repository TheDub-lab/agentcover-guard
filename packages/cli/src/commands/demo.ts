import { runDemo, type DemoResult } from "@repo/app";
import { defineCommand } from "../runner.ts";

function formatDemo(result: DemoResult): readonly string[] {
  return [
    `mode ${result.mode}  time ${result.now}  spent ${result.spent}`,
    ...result.steps.map((step) => `${step.event.type} by ${step.by}: ${step.verdict ?? "none"}/${step.cause ?? "none"} spent ${step.spent}`),
    ...result.receipts.map((receipt) => `${receipt.seq} <- ${receipt.prior} ${receipt.by} ${receipt.verdict}/${receipt.cause}`),
  ];
}

export const demoCommand = defineCommand({
  name: "demo",
  summary: "Run the verified AgentCover guard journey",
  usage: "pnpm cli demo [--json]",
  run: () => {
    const data = runDemo();
    return { ok: true, data, lines: formatDemo(data) };
  },
});
