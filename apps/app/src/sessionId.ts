// spec/app/index.md, "Story: Stop the guard and keep receipts"
import type { Guard } from "../gen/app.ts";
import { parseState } from "../gen/app.ts";

const NAME_PREFIX = "agentcover:session:";
const STORAGE_PREFIX = "guard:";
const LEGACY_KEY = "guard";
const LOCK_PREFIX = "agentcover:session-lock:";
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const claimedKeys = new WeakMap<Window, Set<string>>();

function idFromName(name: string): string | undefined {
  if (!name.startsWith(NAME_PREFIX)) return undefined;
  const id = name.slice(NAME_PREFIX.length);
  return SESSION_ID.test(id) ? id : undefined;
}

function guardKeys(host: Window): string[] {
  const keys: string[] = [];
  try {
    for (let index = 0; index < host.sessionStorage.length; index++) {
      const key = host.sessionStorage.key(index);
      if (key !== null && key.startsWith(STORAGE_PREFIX) && SESSION_ID.test(key.slice(STORAGE_PREFIX.length))) keys.push(key);
    }
  } catch { return []; }
  return keys;
}

function currentKey(host: Window): string | undefined {
  const named = idFromName(host.name);
  if (named !== undefined) {
    const key = `${STORAGE_PREFIX}${named}`;
    if (parseGuard(host.sessionStorage.getItem(key)) !== undefined) return key;
  }
  const keys = guardKeys(host);
  return keys.length === 1 ? keys[0] : undefined;
}

function parseGuard(raw: string | null): Guard | undefined {
  if (raw === null) return undefined;
  try { return parseState(JSON.parse(raw) as unknown); } catch { return undefined; }
}

function migrateLegacy(host: Window, key: string): void {
  let legacy: string;
  try {
    const raw = host.localStorage.getItem(LEGACY_KEY);
    if (raw === null) return;
    legacy = raw;
  } catch { return; }
  const parsed = parseGuard(legacy);
  if (parsed === undefined || parseGuard(host.sessionStorage.getItem(key)) !== undefined) return;
  try { host.sessionStorage.setItem(key, JSON.stringify(parsed)); } catch { return; }
  try { host.localStorage.removeItem(LEGACY_KEY); } catch { return; }
}

function discardOtherSessions(host: Window, keepKey: string): void {
  try {
    for (const key of guardKeys(host)) {
      if (key !== keepKey) host.sessionStorage.removeItem(key);
    }
  } catch { return; }
}

async function claimOwnership(host: Window, key: string): Promise<boolean> {
  const locks = host.navigator.locks;
  if (locks === undefined) return false;
  const name = `${LOCK_PREFIX}${key}`;
  const snapshot = await locks.query();
  const held = snapshot.held ?? [];
  const pending = snapshot.pending ?? [];
  if ([...held, ...pending].some((lock) => lock.name === name)) return false;
  return new Promise<boolean>((resolve) => {
    void locks.request(name, { ifAvailable: true }, async (lock) => {
      resolve(lock !== null);
      if (lock === null) return;
      await new Promise<void>(() => {});
    }).catch(() => resolve(false));
  });
}

function freshKey(host: Window): string {
  return `${STORAGE_PREFIX}${host.crypto.randomUUID()}`;
}

function finalizeKey(host: Window, key: string): void {
  host.name = `${NAME_PREFIX}${key.slice(STORAGE_PREFIX.length)}`;
  migrateLegacy(host, key);
  discardOtherSessions(host, key);
}

export async function sessionKey(host: Window = window): Promise<string> {
  const candidate = currentKey(host) ?? freshKey(host);
  const owned = claimedKeys.get(host) ?? new Set<string>();
  claimedKeys.set(host, owned);
  if (owned.has(candidate)) {
    finalizeKey(host, candidate);
    return candidate;
  }
  let key = candidate;
  if (!await claimOwnership(host, key)) {
    key = freshKey(host);
    await claimOwnership(host, key);
  }
  finalizeKey(host, key);
  owned.add(key);
  return key;
}

export function guardStorage(host: Window, key: string): Storage {
  const name = (requested: string) => requested === LEGACY_KEY ? key : requested;
  return {
    get length() { return host.sessionStorage.getItem(key) === null ? 0 : 1; },
    clear() { host.sessionStorage.removeItem(key); },
    getItem(requested) { return host.sessionStorage.getItem(name(requested)); },
    key(index) { return index === 0 && host.sessionStorage.getItem(key) !== null ? LEGACY_KEY : null; },
    removeItem(requested) { host.sessionStorage.removeItem(name(requested)); },
    setItem(requested, value) { host.sessionStorage.setItem(name(requested), value); },
  };
}

export interface GuardSessionRead {
  readonly state: Guard | undefined;
  readonly ok: boolean;
}

export function inspectGuardSession(host: Window = window): GuardSessionRead {
  try {
    const key = currentKey(host);
    if (key === undefined) return { state: undefined, ok: true };
    const raw = host.sessionStorage.getItem(key);
    if (raw === null) return { state: undefined, ok: true };
    const state = parseGuard(raw);
    return state === undefined ? { state: undefined, ok: false } : { state, ok: true };
  } catch {
    return { state: undefined, ok: false };
  }
}

export function readGuardSession(host: Window = window): Guard | undefined {
  return inspectGuardSession(host).state;
}
