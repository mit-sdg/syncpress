# Watching

## Purpose

Report settled bursts of change under a host directory, so work happens once per
burst instead of once per event, and never in response to paths the watcher was
told to disregard.

## Principle

Ada observes `/srv/site`, letting a burst settle after 75 milliseconds, with
`/srv/site/dist` excluded before observation starts. She attends the watch and waits.
Saving three files in quick succession reports one settled change, not three.
When she attends again she waits, because that burst was already reported. Files written
under `/srv/site/dist` report nothing at all. A burst that settles while nobody
is attending is still reported by the next attend. Closing the watch releases
whoever is attending and stops the observation for good.

## Types

```types
opaque State
  One of `"open"`, `"failed"`, or `"closed"`.
```

## State

```state
a set of Watches with
  a directory String
  a settling Number
  a state State
  an excludedTrees set of String
  an excludedPrefixes set of String
  a settled Flag

Rule: excluded-changes on open: A tree exclusion ignores its path and descendants by native path components. A prefix exclusion matches only the first component below its own parent.
Rule: settled-bursts on open, waitForChange: Each counted change restarts the settling Duration. A quiet Duration records one unreported burst; further bursts collapse into it until attend reports and consumes it.
Rule: terminal-watch on waitForChange, close: An unexpected host-watcher end makes the Watch failed and releases attendance. A closed Watch observes nothing. Failed and closed Watches retain their identities and never become open again.
Rule: duration-and-paths: Settling and wait durations are positive safe integer millisecond counts; watched and excluded paths are nonempty native host paths supplied as well-formed text.
```

## Actions

```actions
open(directory: String, settling: Number, excluded: String, prefix: String) : returns (watch: Watch)
  where directory, excluded, or prefix is malformed, or settling is not a positive safe integer
  then
    refuses INVALID_WATCH "A watch needs a directory and a positive settling duration."
  where directory is missing
  then
    refuses DIRECTORY_MISSING "This required directory is missing."
  where directory is a symbolic link or not a directory
  then
    refuses DIRECTORY_UNSUPPORTED "This required location must be a directory that is not a symbolic link."
  where the host cannot observe directory
  then
    refuses DIRECTORY_UNOBSERVABLE "This directory could not be observed."
  where true
  then
    normalize the directory and fixed exclusions before host observation begins
    add an open Watch with settled false and return it
    returns watch

waitForChange(watch: Watch, within: Number) : returns (changed: Flag, watching: Flag)
  where watch is unknown
  then
    refuses WATCH_NOT_FOUND "There is no such watch."
  where within is not a positive safe integer
  then
    refuses INVALID_WATCH "A watch needs a directory and a positive settling duration."
  where the host watcher failed
  then
    refuses WATCH_FAILED "The host watch stopped unexpectedly."
  where the watch is closed
  then
    produce changed false and watching false
    returns changed, watching
  where the watch has a settled burst
  then
    take that burst and return changed true and watching true
    returns changed, watching
  where true
  then
    wait until a burst settles, the watch closes, or within passes
    returns changed, watching

close(watch: Watch) : returns (watch: Watch)
  where watch is unknown
  then
    refuses WATCH_NOT_FOUND "There is no such watch."
  where true
  then
    stop observing, release whoever is attending, await host observation, and make the watch closed
    returns watch
```

## Queries

```queries
_watch (watch: Watch) : optional (directory: String, settling: Number, state: State)
  Returns no row for an unknown Watch and continues to return a row after
  failure or closure.

_excluded (watch: Watch) : many (path: String)
  Returns no rows when no Paths match. This query and `_open` define no order.

_open () : many (watch: Watch)
  Returns no rows when no Watches match.
```
