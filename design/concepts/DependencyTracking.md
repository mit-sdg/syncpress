# DependencyTracking

## Purpose

Remember what each piece of work used, so a change marks only the work that must
be done again and can explain why.

## Principle

Ada starts a result, notes the things she uses, and finishes it. It is now up to
date. When one of those things changes, the result needs doing again and
remembers what changed; unrelated results stay up to date. Anything that used
that result needs doing again too, however many results the change passes
through. An unfinished result is marked as well, so it can be retried.

After a result has settled, its last successful input graph remains in force
through a later replacement attempt. Inputs noted by that replacement are
provisional and replace the retained graph only if that attempt settles. A
stale, restarted, or incomplete replacement therefore cannot discard
last-known-good edges. Before a result has settled for the first time, its most
recent attempt is its only graph and can be marked stale. An input can be noted
while its result is being worked on or after it is current. A use that arrives
after settlement extends the retained graph without reopening an attempt; this
allows independently scheduled tracking reactions to finish after the reaction
that settles the result.

## Types

```types
opaque State
  One of `"building"`, `"current"`, or `"stale"`.
```

## State

```state
a set of Results with
  a subject String
  a state State
  an optional reason String
  an attempt Number
  a settled Flag
  a provisionalInputs set of String

a set of Uses with
  a result Result
  an input String

Rule: result-and-use-keys: At most one Result exists per Subject, and at most one Use exists per Result and Input.
Rule: shared-text-namespace: Subjects and inputs are opaque well-formed Unicode strings (`Text`) in one shared namespace, so an input may also be the subject of a result without requiring every input to have its own result; attempt numbers are positive safe integers.
Rule: stable-identities: Result and Use identities are deterministic, collision-free encodings of their keys; repeated begins, repeated dependency records, and removeResult followed by beginAttempt reuse those identities, replacing a result's input set keeps its result identity, and removing one input and adding another removes the old use and returns a different use identity.
Rule: invalidation-reason: A reason is the immediate input through which a result was first reached by the invalidation that made it stale (so direct dependents name the invalidated input and transitive dependents name another result's subject); an already-stale result keeps its earlier reason, a stale result keeps that reason while retried and after it settles, and beginning a current result explicitly clears the previous reason.
```

## Actions

```actions
beginAttempt(subject: String) : returns (result: Result, attempt: Number)
  where subject is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where no result has subject
  then
    add a result with no uses or reason, start an empty attempt, set it to building, and return it
    returns result, attempt
  where a result has subject and its attempt number is exhausted
  then
    returns result, attempt
  where true
  then
    refuses ATTEMPT_EXHAUSTED "No further computation attempt can be represented."
  where a result has subject and another attempt can be represented
  then
    discard its uncommitted attempt, retain its uses from the latest settlement if any,
    clear its reason if it was current, start an empty attempt, set it to building, and return it
    returns result, attempt

recordDependency(subject: String, attempt: Number, input: String) : returns (use: Use)
  where subject or input is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where no result for subject is building or current
  then
    refuses NOT_BUILDING "This result is not being computed."
  where attempt is not the result's current attempt
  then
    refuses STALE_ATTEMPT "This computation attempt is no longer active."
  where a result for subject is building
  then
    add input to its active attempt if none exists and return its use
    returns use
  where a result for subject is current
  then
    add input to its retained uses if none exists and return its use
    returns use

settleAttempt(subject: String, attempt: Number) : returns (result: Result)
  where subject is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where no result for subject is building
  then
    refuses NOT_BUILDING "This result is not being computed."
  where attempt is not the result's current attempt
  then
    refuses STALE_ATTEMPT "This computation attempt is no longer active."
  where a result for subject is building
  then
    replace its retained uses atomically with its active attempt's inputs, set it to current,
    retain its reason, and return it
    returns result

abandonAttempt(subject: String, attempt: Number) : returns (result: Result)
  where subject is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where no result for subject is building
  then
    refuses NOT_BUILDING "This result is not being computed."
  where attempt is not the result's current attempt
  then
    refuses STALE_ATTEMPT "This computation attempt is no longer active."
  where a result for subject is building
  then
    discard its provisional inputs, retain its last successful graph, and make it stale
    returns result

invalidate(input: String) : returns (input: String, count: Number)
  where input is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where true
  then
    visit every direct and transitive dependent through Uses by shortest path, including through already-stale Results
    break equal-length paths by the reaching Input lowest in UTF-8 byte order
    set each visited result that is not stale to stale with the reaching input as its reason
    returns input, count

removeResult(subject: String) : returns (result: Result)
  where subject is not Text
  then
    refuses INVALID_TEXT "Subjects and inputs must be well-formed text."
  where true
  then
    remove the result, its retained uses, and its active attempt if present
    do not mark dependent Results stale
    returns result
```

## Queries

```queries
_state (subject: String) : one (state: State)
  Returns stale for an unknown or non-Text Subject. This virtual answer means no
  current result exists and does not add a row to _stale. No query row contains
  a mutable value.

_current (subject: String) : optional (result: Result)
  Returns a row only for a current Result. An unknown or non-Text Subject, or a
  retained Result in another state, returns no row.

_attempt (subject: String) : optional (attempt: Number)
  Returns the attempt for every retained Result. An unknown or non-Text Subject
  returns no row.

_reason (subject: String) : optional (reason: String)
  Returns a row only when the retained Result has a reason. An unknown or
  non-Text Subject returns no row.

_stale () : many (subject: String, reason: String)
  Lists only stale Results that have a reason, in ascending UTF-8 byte order by
  subject.

_uses (subject: String) : many (input: String)
  Returns the visible input graph. While a replacement is building or stale,
  this is the retained graph and excludes provisional inputs. Before the first
  settlement, it is the most recent attempt's inputs. Inputs are in ascending
  UTF-8 byte order. An unknown or non-Text Subject returns no rows.

_dependents (input: String) : many (subject: String)
  Uses the same visible graph as _uses; invalidate follows this graph's transitive
  closure. Subjects are in ascending UTF-8 byte order. A non-Text Input returns
  no rows.
```
