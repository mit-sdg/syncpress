# Phasing

## Purpose

Move a job through a named list of barriers in order, advancing only from the
exact announced phase attempt so settlement retries cannot skip work.

## Principle

Ada declares a sequence containing draft, review, and publish. Declaring the
same sequence again reports no change. She starts one job at draft; a second job
for that sequence is refused while it runs. Settling draft with its exact
attempt announces review. Retrying that attempt returns review without
announcing another transition, while another attempt is refused as stale. Ada
settles review and publish, then may start a replacement job. A job in another
sequence moves independently. She abandons that job with its current attempt
and a reason, leaving it failed and unable to move.

## Types

```types
opaque Phases
  An ordinary dense list of well-formed Unicode phase names (`List<String>`) with no extra properties; a sequence has at least one phase, and a phase occurs at most once in its sequence.

opaque State
  One of `"running"`, `"finished"`, or `"failed"`.

opaque PhaseAttempt
  The opaque identity of one announced phase of one Job; a deterministic encoding of its Job and phase index.
```

## State

```state
a set of Sequences with
  a name String
  a phases seq of String
  an optional running Job
  an optional latest Job

a set of Jobs with
  a sequence Sequence
  a phases seq of String
  a currentPhase String
  a currentAttempt PhaseAttempt
  a startOrder Number
  a state State
  an optional reason String
  a settlements set of Settlements

a set of Settlements with
  an attempt PhaseAttempt
  an optional nextPhase String
  an optional nextAttempt PhaseAttempt

Rule: sequence-name: No two Sequences have the same Name.
Rule: identities-and-completion: Sequence names, phase names, and failure reasons are well-formed Unicode strings (`Text`); Sequence and Job values are opaque identities where a Sequence identity is a deterministic encoding of its Name that survives redeclaration; `completePhase` returns either the next phase and its `PhaseAttempt` or `null` for both, where `null` means the Job has finished and cannot trigger phase work.
```

## Actions

```actions
declare(name: String, phases: Phases) : returns (sequence: Sequence, changed: Flag)
  where name is not Text
  then
    refuses INVALID_TEXT "Sequence names and failure reasons must be well-formed text."
  where phases is not an ordinary dense list of Text values
  then
    refuses INVALID_PHASES "Phases must be an ordinary dense list of text values."
  where phases is empty
  then
    refuses NO_PHASES "A sequence needs at least one phase."
  where a phase occurs more than once
  then
    refuses PHASE_REPEATED "A phase may occur only once in a sequence."
  where a sequence has name and equal phases in equal order
  then
    produce that sequence and changed false
    returns sequence, changed
  where the named sequence is new or has different phases
  then
    add or replace it, preserving its identity
    returns sequence, changed

start(sequence: Sequence) : returns (job: Job, name: String, phase: String, attempt: PhaseAttempt)
  where sequence is not a current sequence
  then
    refuses SEQUENCE_NOT_FOUND "There is no such sequence."
  where sequence already has a running job
  then
    refuses SEQUENCE_ACTIVE "This sequence already has a running job."
  where true
  then
    add a running job with a snapshot of the phases and their first phase current
    make it the latest job for the sequence
    returns job, name, phase, attempt

completePhase(job: Job, attempt: PhaseAttempt) : returns (job: Job, name: String, phase: String | null, attempt: PhaseAttempt | null, transitioned: Flag)
  where attempt was already settled for job
  then
    produce its recorded next phase and attempt with transitioned false
    returns job, name, phase, attempt, transitioned
  where job is unknown, finished, or failed
  then
    refuses JOB_NOT_RUNNING "This job is not running."
  where attempt is not the running job's current attempt
  then
    refuses STALE_ATTEMPT "This phase attempt is not current."
  where attempt is current and a later phase exists
  then
    make the next phase and its attempt current
    record this settlement
    produce job, next phase and attempt, and transitioned true
    returns job, name, phase, attempt, transitioned
  where attempt is current at the last phase
  then
    make the job finished and record this settlement
    returns job, name, phase, attempt, transitioned

abandon(job: Job, attempt: PhaseAttempt, reason: String) : returns (job: Job, reason: String)
  where job is not running
  then
    refuses JOB_NOT_RUNNING "This job is not running."
  where attempt is not the running job's current attempt
  then
    refuses STALE_ATTEMPT "This phase attempt is not current."
  where reason is not Text
  then
    refuses INVALID_TEXT "Sequence names and failure reasons must be well-formed text."
  where true
  then
    make the job failed with reason and return job and reason
    returns job, reason
```

## Queries

```queries
_job (job: Job) : optional (sequence: Sequence, name: String, phase: String, attempt: PhaseAttempt, state: State)
  Returns no row for an unknown or non-Text Job. A terminal Job retains its last
  announced Phase and PhaseAttempt.

_running (sequence: Sequence) : optional (job: Job, name: String, phase: String, attempt: PhaseAttempt)
  Returns no row for an unknown or malformed Sequence, or when the Sequence has
  no running Job.

_latest (sequence: Sequence) : optional (job: Job, name: String, phase: String, attempt: PhaseAttempt, state: State)
  Returns no row for an unknown or malformed Sequence. The latest Job remains
  present after it finishes or fails.

_outcome (job: Job) : optional (state: State, reason?: String)
  Returns no row for an unknown, malformed, or running Job. A finished row omits
  `reason`; a failed row includes it.
```
