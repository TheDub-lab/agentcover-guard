# Tally

The approval tokens the guard keeps for actions that cost more than its threshold.

## Story: Bind an approval to one action

### A token is bound to one exact intent, one expiry and one lifecycle state

```quint
type TokenState = Pending | Cleared | Spent | Expired
type Token = { id: int, verb: str, target: str, cents: int, until: int, state: TokenState }

pure val noToken: Token = { id: 0, verb: "", target: "", cents: 0, until: 0, state: Expired }

pure def tokenMatches(t: Token, verb: str, target: str, cents: int): bool =
  t.id != 0 and t.verb == verb and t.target == target and t.cents == cents

pure def tokenAt(book: int -> Token, id: int): Token = book.getOr(id, noToken)

pure def pendingToken(id: int, verb: str, target: str, cents: int, until: int): Token =
  { id: id, verb: verb, target: target, cents: cents, until: until, state: Pending }

pure val filledToken: Token = { id: 1, verb: "payment", target: "merchant", cents: 600, until: 2, state: Cleared }
pure val bookValues = Set(Map(), Map(1 -> filledToken))
```

### A cleared token is ready only for its exact intent and only before expiry

```quint
pure def tokenReady(book: int -> Token, id: int, now: int, verb: str, target: str, cents: int): bool =
  val t = tokenAt(book, id)
  t.state == Cleared and now <= t.until and tokenMatches(t, verb, target, cents)

pure def lawAbsentTokenIsNotReady(book: int -> Token, now: int, verb: str, target: str, cents: int): bool =
  tokenReady(Map(), 1, now, verb, target, cents) == false

pure def lawSpentTokenIsNotReady(id: int, now: int, verb: str, target: str, cents: int): bool =
  tokenReady(Map(id -> { id: id, verb: verb, target: target, cents: cents, until: now + 1, state: Spent }), id, now, verb, target, cents) == false

pure def lawExpiredTokenIsNotReady(id: int, now: int, verb: str, target: str, cents: int): bool =
  tokenReady(Map(id -> { id: id, verb: verb, target: target, cents: cents, until: now, state: Cleared }), id, now + 1, verb, target, cents) == false
```
