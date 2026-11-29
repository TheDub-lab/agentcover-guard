# Words

The closed vocabulary and the policy that classifies an attempted action.

## Story: Classify an attempted action

> As the guard, I want to decide an action by listed verbs and targets, a per-action cap, a session budget and an approval threshold, so that anything outside the policy is refused.

### A policy lists the verbs and targets allowed, the targets forbidden, and three integer caps

```quint
import echo as E from "./echo"

type Policy = {
  allowedVerbs: List[str],
  allowedTargets: List[str],
  forbiddenTargets: List[str],
  capCents: int,
  budgetCents: int,
  approvalCents: int
}

pure val demoPolicy: Policy = {
  allowedVerbs: List("api_call", "payment"),
  allowedTargets: List("search", "merchant"),
  forbiddenTargets: List("admin", "billing"),
  capCents: 1000,
  budgetCents: 2000,
  approvalCents: 500
}

pure def listed(xs: List[str], x: str): bool = xs.includes(x)
pure val pValues = Set(demoPolicy)
```

### A forbidden target outranks every allow rule

```quint
pure def causeOf(p: Policy, verb: str, target: str, cents: int, spent: int): E::Cause =
  if (listed(p.forbiddenTargets, target)) E::Forbidden
  else if (listed(p.allowedVerbs, verb) == false) E::Verb
  else if (listed(p.allowedTargets, target) == false) E::Target
  else if (cents < 0 or cents > p.capCents) E::Cost
  else if (spent + cents > p.budgetCents) E::Budget
  else if (cents >= p.approvalCents) E::Approval
  else E::Ok

pure def lawForbiddenOutranks(p: Policy, verb: str, target: str, cents: int, spent: int): bool =
  listed(p.forbiddenTargets, target) implies causeOf(p, verb, target, cents, spent) == E::Forbidden
```

### Cost, budget and approval are checked in that order

```quint
pure def lawCostIsChecked(p: Policy, verb: str, target: str, cents: int, spent: int): bool =
  (listed(p.allowedVerbs, verb) and listed(p.allowedTargets, target) and
   listed(p.forbiddenTargets, target) == false and (cents < 0 or cents > p.capCents))
    implies causeOf(p, verb, target, cents, spent) == E::Cost

pure def lawBudgetIsChecked(p: Policy, verb: str, target: str, cents: int, spent: int): bool =
  (listed(p.allowedVerbs, verb) and listed(p.allowedTargets, target) and
   listed(p.forbiddenTargets, target) == false and cents >= 0 and cents <= p.capCents and
   spent + cents > p.budgetCents)
    implies causeOf(p, verb, target, cents, spent) == E::Budget

pure def lawThresholdHolds(p: Policy, verb: str, target: str, cents: int, spent: int): bool =
  (listed(p.allowedVerbs, verb) and listed(p.allowedTargets, target) and
   listed(p.forbiddenTargets, target) == false and cents >= 0 and cents <= p.capCents and
   spent + cents <= p.budgetCents and cents >= p.approvalCents)
    implies causeOf(p, verb, target, cents, spent) == E::Approval
```
