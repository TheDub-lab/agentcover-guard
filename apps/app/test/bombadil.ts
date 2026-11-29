// spec/app/index.md, "Every step adds at most one linked receipt"; spec/app/index.md, "Time moves only forward"
import { always, next, now } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";
export * from "@antithesishq/bombadil/browser/defaults";

const guard = extract(({ window }) => {
  const raw = window.localStorage.getItem("guard");
  if (raw === null) return [0, 0, 0, 0];
  const parsed = JSON.parse(raw) as { now: number; receipts: readonly { seq: number; prior: number }[] };
  const last = parsed.receipts[parsed.receipts.length - 1];
  return [parsed.now, parsed.receipts.length, last?.seq ?? 0, last?.prior ?? 0];
});

export const timeNeverGoesBack = always(now(() => {
  const before = guard.current[0];
  return next(() => guard.current[0] >= before);
}));

export const receiptsStayLinked = always(now(() => {
  const beforeCount = guard.current[1];
  return next(() => {
    const count = guard.current[1];
    const seq = guard.current[2];
    const prior = guard.current[3];
    return count === beforeCount || (count === beforeCount + 1 && seq === count && prior === beforeCount);
  });
}));
