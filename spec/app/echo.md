# Echo

What the guard said, in order, so a decision can be presented and checked later.

## Story: Record a decision

> As an operator, I want every guard decision to name who sent it, what was proposed, and why it was allowed, held or denied.

### A receipt names the sender, the proposed action, the decision and its cause

```quint
type Sender = Agent | Operator | Clock
type Verdict = Allow | Hold | Deny
type Cause = Ok | Approval | Verb | Forbidden | Target | Cost | Budget | Halted | Refused | Token | Expired

type Receipt = {
  seq: int,
  prior: int,
  by: Sender,
  verb: str,
  target: str,
  cents: int,
  verdict: Verdict,
  cause: Cause
}

pure val noReceipt: Receipt = {
  seq: 0,
  prior: 0,
  by: Clock,
  verb: "",
  target: "",
  cents: 0,
  verdict: Deny,
  cause: Ok
}

pure def nextReceipt(seq: int, prior: int, by: Sender, verb: str, target: str, cents: int, verdict: Verdict, cause: Cause): Receipt = {
  seq: seq,
  prior: prior,
  by: by,
  verb: verb,
  target: target,
  cents: cents,
  verdict: verdict,
  cause: cause
}
```

### A receipt links to the receipt before it

```quint
pure def lawReceiptLinksBack(seq: int, cause: Cause): bool =
  nextReceipt(seq + 1, seq, Operator, "api_call", "search", 0, Deny, cause).prior == seq

pure def lawReceiptAdvancesSequence(seq: int, cause: Cause): bool =
  nextReceipt(seq + 1, seq, Operator, "api_call", "search", 0, Deny, cause).seq == seq + 1
```
