# RenderTracking

## Purpose

Track each page rendering attempt through body and layout settlement, so later
behavior observes one terminal event for the active owner attempt.

## Principle

Ada begins a page with its selected profile and template and exact dependency
and output attempts. Settling the body and then the layout advances it to completion in order.
Repeating a settled transition reports no change. Retrying the same exact owner
attempts returns the same rendering. Beginning the page with two newer attempts
supersedes unfinished work, while an older or inconsistent pair is refused and
late completion of superseded work reports no change. Failing active work makes
the attempt terminal and reports no second transition when repeated.

## Types

```types
opaque Stage
  One of `"started"`, `"body-settled"`, `"completed"`, `"failed"`, or `"superseded"`.
```

## State

```state
a set of Renderings with
  a subject String
  a path String
  a profile String
  a template String
  a dependencyAttempt Number
  an emissionAttempt Number
  a stage Stage
  an optional failure String
  a startOrder Number

Rule: one-current-attempt-per-subject: For each Subject, at most one Rendering is latest and at most one is active.
Rule: rendering-fields: Subject (page identity), path (portable source path), profile (application-selected profile name, not a profile identity), template (application-selected template name, not a template identity), and failure reason are well-formed Unicode strings (`Text`); `dependencyAttempt` and `emissionAttempt` are positive safe integers.
```

## Actions

```actions
begin(subject: String, path: String, profile: String, template: String, dependencyAttempt: Number, emissionAttempt: Number) : returns (rendering: Rendering, subject: String, profile: String, template: String, dependencyAttempt: Number, emissionAttempt: Number)
  where subject, path, profile, or template is not Text
  then
    refuses INVALID_TEXT "Rendering subjects, paths, profile names, template names, and failure reasons must be well-formed text."
  where either attempt is not a positive safe integer
  then
    refuses INVALID_ATTEMPT "Rendering attempts require valid dependency and emission attempt identities."
  where the pair equals the latest pair and selects the same source policy
  then
    produce the latest rendering without changing state
    returns rendering, subject, profile, template, dependencyAttempt, emissionAttempt
  where either attempt is not newer than the latest pair, or an equal pair selects different source policy
  then
    refuses STALE_ATTEMPT "This rendering owner-attempt pair is stale or inconsistent."
  where true
  then
    supersede the subject's unfinished latest rendering if one exists
    add and remember a started rendering with its selected profile and template
    returns rendering, subject, profile, template, dependencyAttempt, emissionAttempt

completeBody(rendering: Rendering) : returns (rendering: Rendering, subject: String, transitioned: Flag)
  where rendering is unknown
  then
    refuses RENDERING_NOT_FOUND "There is no such rendering attempt."
  where rendering is started
  then
    make it body-settled and return transitioned true
    returns rendering, subject, transitioned
  where rendering is already body-settled, later, or superseded
  then
    returns rendering, subject, transitioned

completeLayout(rendering: Rendering) : returns (rendering: Rendering, subject: String, transitioned: Flag)
  where rendering is unknown
  then
    refuses RENDERING_NOT_FOUND "There is no such rendering attempt."
  where rendering is started
  then
    refuses STAGE_NOT_READY "The rendering attempt has not reached the required stage."
  where rendering is body-settled
  then
    make it completed and return transitioned true
    returns rendering, subject, transitioned
  where rendering is already completed, failed, or superseded
  then
    returns rendering, subject, transitioned

fail(rendering: Rendering, reason: String) : returns (rendering: Rendering, subject: String, transitioned: Flag)
  where rendering is unknown
  then
    refuses RENDERING_NOT_FOUND "There is no such rendering attempt."
  where reason is not Text
  then
    refuses INVALID_TEXT "Rendering subjects, paths, profile names, template names, and failure reasons must be well-formed text."
  where rendering is started or body-settled
  then
    make it failed with reason and return transitioned true
    returns rendering, subject, transitioned
  where rendering is already completed, failed, or superseded
  then
    produce transitioned false
    returns rendering, subject, transitioned
```

## Queries

```queries
_attempt (rendering: Rendering) : optional (subject: String, path: String, profile: String, template: String, stage: Stage, failure?: String, dependencyAttempt: Number, emissionAttempt: Number)
  Includes historical superseded and completed attempts and returns no row for
  an unknown Rendering. In this and the other optional queries, failure is
  present and undefined unless the attempt failed. No query returns a mutable
  value.

_active (rendering: Rendering) : optional (subject: String, path: String, profile: String, template: String, stage: Stage, failure?: String, dependencyAttempt: Number, emissionAttempt: Number)
  Returns the attempt only while it is its subject's latest unfinished attempt.
  An unknown or inactive Rendering returns no row.

_latest (subject: String) : optional (rendering: Rendering, path: String, profile: String, template: String, stage: Stage, failure?: String, dependencyAttempt: Number, emissionAttempt: Number)
  Returns the most recently begun attempt for the subject, or no row for an
  unknown Subject.

_all () : many (rendering: Rendering, subject: String, path: String, profile: String, template: String, stage: Stage, failure?: String, dependencyAttempt: Number, emissionAttempt: Number)
  Returns all attempts in start order. Failure is omitted from a row unless the
  attempt failed.
```
