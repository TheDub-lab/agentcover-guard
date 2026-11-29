# App

The guard in `apps/app`: it decides whether an agent action is allowed, held for approval or denied, and it keeps a receipt for every decision. The closed vocabulary and policy are in [Words](./words.md), approval tokens in [Tally](./tally.md), and receipts in [Echo](./echo.md).

## Story: Decide an agent action

> As an operator, I want every agent action checked against one policy before it spends money, so that work outside the policy is denied by default.

### A guard holds one clock, one spend total, approval tokens and a receipt chain

It starts open, at time zero, with nothing spent, no tokens and no receipts. An input arrives from an agent, an operator or the clock; the sender comes from the channel, never from the input.

```quint
import echo as E from "./echo"
import tally as T from "./tally"
import words.* from "./words"

type Mode = Open | Halted
type Guard = {
  mode: Mode,
  now: int,
  spent: int,
  nextToken: int,
  tokens: int -> T::Token,
  receipts: List[E::Receipt]
}
type Guarded = { state: Guard, out: List[E::Receipt] }

pure val initial: Guard = {
  mode: Open,
  now: 0,
  spent: 0,
  nextToken: 1,
  tokens: Map(),
  receipts: List()
}

pure val verbValues = Set("api_call", "payment", "exec")
pure val targetValues = Set("search", "merchant", "admin")
pure val centsValues = Set(-1, 0, 100, 600, 2000)
pure val atValues = Set(0, 1, 2, 3)
pure val idValues = Set(0, 1, 2)

pure def withReceipt(receipt: E::Receipt, g: Guard): Guarded = {
  state: { ...g, receipts: g.receipts.append(receipt) },
  out: List(receipt)
}
```

### Only listed verbs and allowed, non-forbidden targets can proceed

Forbidden targets win over every allow rule. A negative or over-cap cost and a cost beyond the remaining budget are refused; an action at or above the approval threshold is held.

```quint
pure def canPropose(g: Guard, verb: str, target: str, cents: int, by: E::Sender): bool = by != E::Clock

pure def propose(g: Guard, verb: str, target: str, cents: int, by: E::Sender): Guarded = {
  val cause = causeOf(demoPolicy, verb, target, cents, g.spent)
  if (g.mode == Halted)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, verb, target, cents, E::Deny, E::Halted), g)
  else if (by != E::Agent)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, verb, target, cents, E::Deny, E::Refused), g)
  else if (cause == E::Ok)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, verb, target, cents, E::Allow, E::Ok), {
      ...g,
      spent: g.spent + cents
    })
  else if (cause == E::Approval)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, verb, target, cents, E::Hold, E::Approval), {
      ...g,
      nextToken: g.nextToken + 1,
      tokens: g.tokens.put(g.nextToken, T::pendingToken(g.nextToken, verb, target, cents, g.now + 2))
    })
  else
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, verb, target, cents, E::Deny, cause), g)
}
```

### An allowed action spends its declared cents once

```quint
pure def alwaysSpendIsWithinBudget(g: Guard): bool = g.spent >= 0 and g.spent <= demoPolicy.budgetCents

pure def lawAllowedSpendsExactlyOnce(g: Guard, verb: str, target: str, cents: int): bool =
  (g.mode == Open and causeOf(demoPolicy, verb, target, cents, g.spent) == E::Ok)
    implies propose(g, verb, target, cents, E::Agent).state.spent == g.spent + cents
```

### Every step adds at most one linked receipt

```quint
pure def stepAddsAtMostOneReceipt(before: Guard, after: Guard, out: List[E::Receipt]): bool =
  out.length() <= 1 and (out.length() == 1 implies after.receipts.length() == before.receipts.length() + 1)

pure def stepReceiptLinksBack(before: Guard, after: Guard, out: List[E::Receipt]): bool =
  out.length() == 1 implies
    out.nthOr(0, E::noReceipt).seq == after.receipts.length() and
    out.nthOr(0, E::noReceipt).prior == before.receipts.length()

pure def stepSpendNeverFalls(before: Guard, after: Guard): bool = after.spent >= before.spent
```

### The guard can allow, hold and deny an action

```quint
pure def sometimesAnActionIsAllowed(g: Guard): bool = g.spent > 0
pure def sometimesAnActionIsHeld(g: Guard): bool = g.nextToken > 1
pure def sometimesAnActionIsDenied(g: Guard): bool = g.receipts.length() > 0

```

## Story: Approve a costly action

> As an operator, I want to approve one costly action for an agent without approving for myself, so that a token cannot be replayed or spent after it expires.

### An operator can clear a token, but an agent cannot approve for itself

A token is cleared only for the operator's yes vote while it is still pending and unexpired. An agent's vote is recorded as a refusal and leaves the token as it was.

```quint
pure def canApprove(g: Guard, id: int, yes: bool, by: E::Sender): bool = by != E::Clock

pure def approve(g: Guard, id: int, yes: bool, by: E::Sender): Guarded = {
  if (g.mode == Halted)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Halted), g)
  else if (by != E::Operator)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Refused), g)
  else if (T::tokenAt(g.tokens, id).state == T::Pending and g.now <= T::tokenAt(g.tokens, id).until)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents, if (yes) E::Hold else E::Deny, if (yes) E::Approval else E::Refused), {
      ...g,
      tokens: g.tokens.put(id, { ...T::tokenAt(g.tokens, id), state: if (yes) T::Cleared else T::Expired })
    })
  else
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents, E::Deny, E::Token), g)
}

pure def lawAgentCannotClear(g: Guard, id: int, yes: bool): bool =
  T::tokenAt(approve(g, id, yes, E::Agent).state.tokens, id).state == T::tokenAt(g.tokens, id).state

```

### A cleared token is spent once, for its exact intent, before expiry

The agent runs the token, not a second proposal with its own numbers. A spent, expired, mismatched or over-budget token is denied.

```quint
pure def canExecute(g: Guard, id: int, by: E::Sender): bool = by != E::Clock

pure def execute(g: Guard, id: int, by: E::Sender): Guarded = {
  if (g.mode == Halted)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Halted), g)
  else if (by != E::Agent)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Refused), g)
  else if (g.now > T::tokenAt(g.tokens, id).until)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents, E::Deny, E::Expired), {
      ...g,
      tokens: g.tokens.put(id, { ...T::tokenAt(g.tokens, id), state: T::Expired })
    })
  else if (T::tokenReady(g.tokens, id, g.now, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents) and
           T::tokenAt(g.tokens, id).cents >= 0 and
           g.spent + T::tokenAt(g.tokens, id).cents <= demoPolicy.budgetCents)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents, E::Allow, E::Ok), {
      ...g,
      spent: g.spent + T::tokenAt(g.tokens, id).cents,
      tokens: g.tokens.put(id, { ...T::tokenAt(g.tokens, id), state: T::Spent })
    })
  else
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, T::tokenAt(g.tokens, id).verb, T::tokenAt(g.tokens, id).target, T::tokenAt(g.tokens, id).cents, E::Deny, E::Token), g)
}

pure def lawSpentTokenCannotRun(g: Guard, id: int): bool =
  T::tokenAt(g.tokens, id).state == T::Spent implies
    execute(g, id, E::Agent).state.spent == g.spent and
    T::tokenAt(execute(g, id, E::Agent).state.tokens, id).state != T::Cleared and
    T::tokenAt(execute(g, id, E::Agent).state.tokens, id).state != T::Pending

```

### Time moves only forward

```quint
pure def canAdvance(g: Guard, at: int, by: E::Sender): bool = by == E::Clock and at >= g.now

pure def advance(g: Guard, at: int, by: E::Sender): Guarded = { state: { ...g, now: at }, out: List() }

pure def stepTimeNeverGoesBack(before: Guard, after: Guard): bool = after.now >= before.now

```

### The guard can grant, spend, expire and replay an approval

```quint
pure def sometimesAnApprovalIsGranted(g: Guard): bool = g.nextToken > 1

pure def sometimesATokenIsSpent(g: Guard): bool = g.spent >= 600

pure def sometimesATokenExpires(g: Guard): bool = g.now >= 3

```

## Story: Stop the guard and keep receipts

> As an operator, I want to stop the guard at once and keep the decisions it already made, so that no later action can spend money.

### A kill switch stops the guard and cannot be undone

Only an operator can halt it. An agent's attempt is denied and recorded; once halted, every action is denied.

```quint
pure def canHalt(g: Guard, by: E::Sender): bool = by != E::Clock

pure def halt(g: Guard, by: E::Sender): Guarded = {
  if (by != E::Operator)
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Refused), g)
  else
    withReceipt(E::nextReceipt(g.receipts.length() + 1, g.receipts.length(), by, "", "", 0, E::Deny, E::Halted), {
      ...g,
      mode: Halted,
      tokens: Map()
    })
}

pure def stepHaltedStaysHalted(before: Guard, after: Guard): bool =
  before.mode == Halted implies after.mode == Halted

pure def lawHaltingIsIrreversible(g: Guard): bool = halt(halt(g, E::Operator).state, E::Agent).state.mode == Halted
```

### The guard can be halted

```quint
pure def sometimesTheGuardIsHalted(g: Guard): bool = g.mode == Halted

```
