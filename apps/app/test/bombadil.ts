// spec/app/index.md, "A guard holds one clock, one spend total, approval tokens and a receipt chain"; spec/app/index.md, "Every step adds at most one linked receipt"; spec/app/index.md, "Time moves only forward"
import { always, next, now } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";
export * from "@antithesishq/bombadil/browser/defaults";
import { inspectGuardSession } from "../src/sessionId.ts";

const guard = extract(({ window }) => {
  const read = inspectGuardSession(window);
  const state = read.state;
  const last = state?.receipts[state.receipts.length - 1];
  return [read.ok ? 1 : 0, state?.now ?? 0, state?.receipts.length ?? 0, last?.seq ?? 0, last?.prior ?? 0];
});

export const guardStateIsReadable = always(now(() => guard.current[0] === 1));

export const timeNeverGoesBack = always(now(() => {
  const before = guard.current[1];
  return next(() => guard.current[1] >= before);
}));

export const receiptsStayLinked = always(now(() => {
  const beforeCount = guard.current[2];
  return next(() => {
    const count = guard.current[2];
    const seq = guard.current[3];
    const prior = guard.current[4];
    return count === beforeCount || (count === beforeCount + 1 && seq === count && prior === beforeCount);
  });
}));
