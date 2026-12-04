# Locating

## Purpose

Ground a host base directory and observe resolution-time symlink containment and
pairwise realpath overlap for named locations (including absent output paths),
rather than storing endpoint request parameters or loading file contents.

## Principle

Ada grounds `/srv/site`; it succeeds because it is a real directory. She
inspects `content`, getting an absolute path contained inside the base both
lexically and after symlink resolution. She inspects `../elsewhere`, which
reports itself outside, and `linked/content`, where `linked` points outside the
base, which reports lexical containment but `resolved: false`. She inspects an
absent `dist` output directory and verifies it does not overlap `content`.
Re-inspecting a name replaces that place; grounding a different base discards
all places admitted under the previous base.

## Types

```types
opaque Status
  One of `"grounded"`, `"admitted"`, or `"problem"`.

Code is BASE_NOT_GROUNDED or LOCATION_MISSING or LOCATION_NOT_DIRECTORY or LOCATION_UNRESOLVABLE
  A stable problem code reported when a host base or location cannot be grounded or resolved, or when a location is inspected before any base is grounded.
```

## State

```state
a Base with
  an optional path String
  an optional real String

a set of Places with
  a unique name String
  a path String
  a real String
  a contained Flag
  a resolved Flag

Rule: host-observations: Paths and containment flags record host observations when each action runs and are not filesystem locks; `establishBase` requires an existing non-symlink directory, whereas `inspectLocation` may observe an absent trailing path by resolving its nearest existing ancestor.
Rule: stable-place-identity: Each `name` determines one stable `Place` identity across replacement, base changes, and re-admission.
Rule: names-and-paths: Place names and input paths are nonempty well-formed Unicode text; observed `path` and `real` values are absolute native host paths where `real` resolves symbolic links.
```

## Actions

```actions
establishBase (path: String) : returns (status: Status, path?: String, real?: String, code?: Code, detail?: String)
  where path is not well-formed, nonempty text
  then
    refuses ESTABLISH_INVALID_LOCATION "A base directory path must be well-formed, nonempty text."
  where path is valid text and the host path is missing
  then
    leave Base and Places unchanged and set status to problem with code LOCATION_MISSING and detail
    returns status, path, real, code, detail
  where path is valid text and the host path is a symbolic link or not a directory
  then
    leave Base and Places unchanged and set status to problem with code LOCATION_NOT_DIRECTORY and detail
    returns status, path, real, code, detail
  where path is valid text and the host path cannot be inspected or resolved
  then
    leave Base and Places unchanged and set status to problem with code LOCATION_UNRESOLVABLE and detail
    returns status, path, real, code, detail
  where path is valid text, resolves to an existing non-symlink directory, and Base already holds that exact absolute path
  then
    retain Base and every Place unchanged with status grounded
    returns status, path, real, code, detail
  where path is valid text, resolves to an existing non-symlink directory, and Base is absent or holds a different absolute path
  then
    resolve path against the process working directory, replace Base, discard all Places, and set status grounded
    returns status, path, real, code, detail

inspectLocation (name: String, path: String) : returns (status: Status, place?: Place, path?: String, real?: String, contained?: Flag, resolved?: Flag, code?: Code, detail?: String)
  where Base has no grounded path
  then
    leave Places unchanged and set status to problem with code BASE_NOT_GROUNDED and detail "No base directory has been grounded."
    returns status, place, path, real, contained, resolved, code, detail
  where Base is grounded and (name or path is not well-formed, nonempty text)
  then
    refuses INSPECT_INVALID_LOCATION "A location name and path must be well-formed, nonempty text."
  where Base is grounded, name and path are valid text, and the host location cannot be resolved
  then
    leave Places unchanged and set status to problem with code LOCATION_UNRESOLVABLE and detail
    returns status, place, path, real, contained, resolved, code, detail
  where Base is grounded, name and path are valid text, the location resolves, and a Place has name with the same resolved absolute path and real path
  then
    retain that Place unchanged with status admitted
    returns status, place, path, real, contained, resolved, code, detail
  where Base is grounded, name and path are valid text, the location resolves, and no Place for name matches its resolved absolute path and real path
  then
    resolve path against Base, resolve existing ancestors for real, compute lexical contained and realpath resolved flags, replace any Place for name, and set status admitted
    returns status, place, path, real, contained, resolved, code, detail
```

## Queries

```queries
_base () : optional (path: String, real: String)
  answers the observed path and realpath of the grounded Base
  answers no row before establishBase succeeds

_place (place: Place) : optional (name: String, path: String, real: String, contained: Flag, resolved: Flag)
  answers the observed facts for an exact Place identity
  answers no row when place is unknown or was discarded by a base change

_named (name: String) : optional (place: Place)
  answers the Place identity for exact name
  answers no row when name is not well-formed text or has no admitted Place

_overlapping (place: Place, other: Place) : one (overlapping: Flag)
  answers true when both Places are known and either retained real path is equal to or below the other, and false otherwise
```
