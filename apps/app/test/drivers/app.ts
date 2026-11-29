import { Effect, Layer } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import { effectDriver } from "vibestack/testing";
import type { Options } from "../../gen/app.conformance.ts";
import type { Machine } from "../../gen/app.effect.vibe";
import type { Event, Guard } from "../../gen/app.ts";
import type { Receipt } from "../../gen/app__echo.ts";
import { guard, receive } from "../../src/guard.vibe";

const initialGuard: Guard = { mode: "Open", now: 0, spent: 0, nextToken: 1, tokens: {}, receipts: [] };
let said: readonly Receipt[] = [];
const refused = () => Effect.sync(() => { said = []; return "refused" as const; });
const submit = (_key: string, input: unknown, by?: unknown) =>
  receive(input, by).pipe(
    Effect.map(({ out }) => { said = out; return "accepted" as const; }),
    Effect.catchTags({ Rejected: refused, NotAnEvent: refused, NotASender: refused }),
  );

const observe = () =>
  Effect.map(KeyValueStore.KeyValueStore.use((store) => store.get("guard")), (found) =>
    found === undefined ? initialGuard : JSON.parse(found) as Guard,
  );

export const driver = effectDriver<Event, Guard, Machine | KeyValueStore.KeyValueStore, unknown>(
  Layer.provideMerge(guard, KeyValueStore.layerMemory),
  { dispatch: submit, receive: submit, observe, observeOutput: () => Effect.succeed(said) },
);

export const options: Options<Guard> = {
  keys: ["guard"],
  stateKey: (state) => JSON.stringify([
    state.mode,
    state.now,
    state.spent,
    state.nextToken,
    Object.keys(state.tokens).sort().map((id) => [id, state.tokens[Number(id)]?.state]),
    state.receipts.map((receipt) => `${receipt.seq}:${receipt.by}:${receipt.verdict}:${receipt.cause}`),
  ]),
};
