# Redirecting

## Purpose

Maintain an acyclic set of canonical URL redirect rules mapping canonical source
routes to canonical local routes or HTTP(S) URLs, enforcing source uniqueness
and cycle freedom, rather than claiming global site routes, projecting site base
paths, or emitting HTML output.

## Principle

Ada declares redirects `/old-guide/` to `/guide/`, `/legacy/` to `/old-guide/`,
and `/external/` to `https://example.com/docs`. Attempting to declare `/guide/`
to `/legacy/` returns status `invalid` with `REDIRECT_CYCLE` and leaves all
existing rules unchanged. Repeating `/old-guide/` to `/guide/` reports
`declared` with `changed: false`, while declaring `/old-guide/` to `/other/`
returns `invalid` with `DUPLICATE_REDIRECT`. Removing `/legacy/` deletes that
rule, and clearing empties the redirect table.

## Types

```types
opaque TargetKind
  One of `"local"` (a canonical site-relative route) or `"external"` (an absolute `http:` or `https:` URL).

opaque RedirectStatus
  One of `"declared"` or `"invalid"`.
```

## State

```state
a set of Redirects with
  a unique from String
  a to String
  a targetKind TargetKind

Rule: canonical-from: Every `from` is a canonical site-absolute URI path starting with `/`, with no query or fragment, using canonical encoded NFC segments and rejecting `/index.html` or any trailing `/index.html`.
Rule: valid-to: Every `to` is either a canonical site-absolute route (`targetKind` `"local"`) or a well-formed absolute `http:` or `https:` URL (`targetKind` `"external"`).
Rule: acyclic-redirects: Following `from -> to` across local `Redirects` never forms a cycle, including self-redirects where `from == to`.
Rule: stable-identity: Redirect identity is deterministically determined by canonical `from` and survives remove-then-declare.
```

## Actions

```actions
declare (from: String, to: String) : returns (status: RedirectStatus, redirect?: Redirect, targetKind?: TargetKind, changed?: Flag, code?: String, detail?: String)
  where from is not a canonical site-absolute route
  then
    leave Redirects unchanged and set status to invalid with code INVALID_REDIRECT_SOURCE and detail
    returns status, redirect, targetKind, changed, code, detail
  where from is canonical and to is neither a canonical site-absolute route nor a valid http/https URL
  then
    leave Redirects unchanged and set status to invalid with code INVALID_REDIRECT_TARGET and detail
    returns status, redirect, targetKind, changed, code, detail
  where from and to are valid and a Redirect exists with from and a different to
  then
    leave Redirects unchanged and set status to invalid with code DUPLICATE_REDIRECT and detail
    returns status, redirect, targetKind, changed, code, detail
  where from and to are valid, no Redirect exists with from, and adding from -> to would create a cycle in Redirects
  then
    leave Redirects unchanged and set status to invalid with code REDIRECT_CYCLE and detail
    returns status, redirect, targetKind, changed, code, detail
  where from and to are valid and a Redirect exists with from and the same to
  then
    retain the Redirect unchanged with status declared and changed false
    returns status, redirect, targetKind, changed, code, detail
  where from and to are valid, no Redirect exists with from, and adding from -> to is acyclic
  then
    add the Redirect with its classified targetKind and set status declared and changed true
    returns status, redirect, targetKind, changed, code, detail

remove (from: String) : returns (redirect: Redirect)
  where from is not well-formed text or no Redirect exists with from
  then
    refuses REMOVE_REDIRECT_NOT_FOUND "There is no redirect for this source route."
  where a Redirect exists with from
  then
    remove that Redirect
    returns redirect

clear () : returns (count: Number)
  where true
  then
    remove every Redirect and count those removed as count
    returns count
```

## Queries

```queries
_redirect (from: String) : optional (redirect: Redirect, to: String, targetKind: TargetKind)
  answers the Redirect and target facts for exact canonical from
  answers no row when from is not well-formed text or has no Redirect

_byId (redirect: Redirect) : optional (from: String, to: String, targetKind: TargetKind)
  answers the source route and target facts for an exact Redirect identity
  answers no row when redirect is unknown or removed

_all () : many (redirect: Redirect, from: String, to: String, targetKind: TargetKind)
  answers every declared Redirect
  answers no rows when no Redirect exists
  orders rows by from in ascending UTF-8 byte order
```
