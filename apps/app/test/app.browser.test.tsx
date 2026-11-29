import { Layer, ManagedRuntime } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { runModel } from "vibestack/testing";
import * as guardModel from "../gen/app.ts";
import type { Machine } from "../gen/app.effect.vibe";
import { App } from "../src/App.tsx";
import { guard, receive } from "../src/guard.vibe";

const opened: { container: HTMLDivElement; root: Root; runtime: ManagedRuntime.ManagedRuntime<Machine, unknown> }[] = [];
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
const previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;

async function closeOpened() {
  for (const { container, root, runtime } of opened.splice(0)) {
    await act(() => Promise.resolve(root.unmount()));
    container.remove();
    await runtime.dispose();
  }
}

async function open() {
  await closeOpened();
  const runtime = ManagedRuntime.make(Layer.provide(guard, KeyValueStore.layerStorage(() => localStorage)));
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  opened.push({ container, root, runtime });
  await act(() => Promise.resolve(root.render(<App runtime={runtime} />)));
  return runtime;
}

async function cleanup() {
  await closeOpened();
  localStorage.clear();
}

function storedGuard(): unknown {
  const raw = localStorage.getItem("guard");
  return raw === null ? guardModel.initial : JSON.parse(raw) as unknown;
}

beforeAll(() => { environment.IS_REACT_ACT_ENVIRONMENT = true; });
afterEach(cleanup);
afterAll(() => { environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment; });

// spec/app/index.md, "Story: Decide an agent action"; spec/app/index.md, "Story: Approve a costly action"; spec/app/index.md, "Story: Stop the guard and keep receipts"
it("Decide, approve, spend, then halt (spec/app/index.md, \"Story: Decide an agent action\"; spec/app/index.md, \"Story: Approve a costly action\"; spec/app/index.md, \"Story: Stop the guard and keep receipts\")", async () => {
  const runtime = await open();
  await runtime.runPromiseExit(receive({ type: "propose", verb: "api_call", target: "search", cents: 100 }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "propose", verb: "payment", target: "merchant", cents: 600 }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "approve", id: 1, yes: true }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "approve", id: 1, yes: true }, "Operator"));
  await runtime.runPromiseExit(receive({ type: "advance", at: 2 }, "Clock"));
  await runtime.runPromiseExit(receive({ type: "execute", id: 1 }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "execute", id: 1 }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "propose", verb: "api_call", target: "admin", cents: 100 }, "Agent"));
  await runtime.runPromiseExit(receive({ type: "halt" }, "Operator"));
  await runtime.runPromiseExit(receive({ type: "propose", verb: "api_call", target: "search", cents: 100 }, "Agent"));
  await expect.poll(storedGuard).toMatchObject({ mode: "Halted", now: 2, spent: 700, nextToken: 2, tokens: {}, receipts: Array.from({ length: 9 }, () => ({})) });
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

// spec/app/index.md, "Story: Stop the guard and keep receipts"
it("Reports a kill switch that cannot be saved", async () => {
  const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  });
  try {
    await open();
    const halt = page.getByRole("button", { name: "Halt guard" });
    await expect.element(halt).toBeEnabled();
    await halt.click();
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
  } finally {
    setItem.mockRestore();
  }
});

// spec/app/index.md, "Story: Decide an agent action"; spec/app/index.md, "Story: Approve a costly action"; spec/app/index.md, "Story: Stop the guard and keep receipts"
it("Model-based traversal covers guard decisions (spec/app/index.md, \"Story: Decide an agent action\"; spec/app/index.md, \"Story: Approve a costly action\"; spec/app/index.md, \"Story: Stop the guard and keep receipts\")", async () => {
  const report = await runModel(guardModel, {
    setup: async () => {
      await cleanup();
      return open();
    },
    teardown: cleanup,
    events: {
      propose: async (event, runtime, { by }) => {
        await runtime.runPromiseExit(receive({ type: "propose", verb: event.verb, target: event.target, cents: event.cents }, by));
      },
      approve: async (event, runtime, { by }) => {
        await runtime.runPromiseExit(receive({ type: "approve", id: event.id, yes: event.yes }, by));
      },
      execute: async (event, runtime, { by }) => {
        await runtime.runPromiseExit(receive({ type: "execute", id: event.id }, by));
      },
      advance: async (event, runtime, { by }) => {
        await runtime.runPromiseExit(receive({ type: "advance", at: event.at }, by));
      },
      halt: async (_event, runtime, { by }) => {
        await runtime.runPromiseExit(receive({ type: "halt" }, by));
      },
    },
    assertState: async (state) => {
      await expect.poll(storedGuard).toEqual(state);
    },
  }, {
    events: [
      { type: "propose", verb: "api_call", target: "search", cents: 100, by: "Agent" },
      { type: "propose", verb: "payment", target: "merchant", cents: 600, by: "Agent" },
      { type: "propose", verb: "api_call", target: "search", cents: 100, by: "Clock" },
      { type: "approve", id: 1, yes: true, by: "Operator" },
      { type: "approve", id: 1, yes: true, by: "Clock" },
      { type: "execute", id: 1, by: "Agent" },
      { type: "execute", id: 1, by: "Clock" },
      { type: "advance", at: 1, by: "Clock" },
      { type: "advance", at: 0, by: "Clock" },
      { type: "halt", by: "Operator" },
      { type: "halt", by: "Clock" },
    ],
    strategy: "transitions",
    predicates: {
      actionAllowed: guardModel.sometimesAnActionIsAllowed,
      actionHeld: guardModel.sometimesAnActionIsHeld,
      tokenSpent: guardModel.sometimesATokenIsSpent,
      halted: guardModel.sometimesTheGuardIsHalted,
    },
    assertCoverage: true,
  });

  expect(report.paths).toBeGreaterThan(0);
  expect(report.coverage.transitions.uncovered).toEqual([]);
  expect(report.coverage.transitions.accepted).toEqual(expect.arrayContaining(["propose", "approve", "execute", "advance", "halt"]));
  expect(report.coverage.transitions.refused).toEqual(expect.arrayContaining(["propose", "approve", "execute", "advance", "halt"]));
});
