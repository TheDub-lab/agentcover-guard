// spec/app/index.md, "Story: Stop the guard and keep receipts"
import { Layer, ManagedRuntime } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import type { Machine } from "../gen/app.effect.vibe";
import type { Guard } from "../gen/app.ts";
import { guard } from "./guard.vibe";
import { guardStorage, readGuardSession, sessionKey } from "./sessionId.ts";

export interface GuardSession {
  readonly key: string;
  readonly runtime: ManagedRuntime.ManagedRuntime<Machine, unknown>;
  read(): Guard | undefined;
}

export async function guardSession(host: Window = window): Promise<GuardSession> {
  const key = await sessionKey(host);
  return {
    key,
    runtime: ManagedRuntime.make(Layer.provide(guard, KeyValueStore.layerStorage(() => guardStorage(host, key)))),
    read: () => readGuardSession(host),
  };
}
