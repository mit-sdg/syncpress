# Routing

## Purpose

Maintain a global one-to-one mapping between opaque route owners and canonical
site-absolute addresses, rejecting collisions and noncanonical spellings, rather
than deriving routes from file paths, deciding page publication visibility, or
staging output files.

## Principle

Ada claims `/notes/design/` for one page owner. Claiming `/notes/design/` for a
second owner returns status `taken` with the existing holder while keeping the
first claim intact. Re-claiming `/notes/design/` for the same owner returns
status `claimed` with `changed: false`, while claiming `/notes/architecture/` for
that owner atomically moves its claim and preserves its claim identity. Claiming
a noncanonical address such as `/index.html` returns status `invalid` without
changing any claims. Releasing an owner frees its address for reuse.

## Types

```types
external Owner
  Opaque identity of the entity claiming a canonical site route.

opaque ClaimStatus
  One of `"claimed"`, `"taken"`, or `"invalid"`.
```

## State

```state
a set of Claims with
  a unique owner Owner
  a unique address String

Rule: stable-identity: Claim identity is deterministically determined by `owner` and survives moves and release-then-claim.
Rule: canonical-address: Every `address` is a canonical site-absolute URI path starting with exactly one `/`, with no query or fragment, that is `/`, a directory route ending in `/`, or a file route ending in a canonical encoded NFC segment (leaving only ASCII letters, digits, and `-._~!$&'()*+,;=:@` literal and encoding other UTF-8 bytes as uppercase `%HH`, rejecting empty segments, `.`, `..`, encoded separators, non-NFC text, `/index.html`, and any trailing `/index.html`).
```

## Actions

```actions
claim (owner: Owner, address: String) : returns (status: ClaimStatus, claim?: Claim, address: String, changed?: Flag, holder?: Owner, code?: String, detail?: String)
  where address is not a canonical site-absolute route
  then
    leave Claims unchanged and set status to invalid with code INVALID_ADDRESS and detail
    returns status, claim, address, changed, holder, code, detail
  where another Owner claims address
  then
    leave Claims unchanged and set status to taken with the existing holder, code ADDRESS_TAKEN, and detail
    returns status, claim, address, changed, holder, code, detail
  where owner already claims address
  then
    retain the Claim unchanged with status claimed and changed false
    returns status, claim, address, changed, holder, code, detail
  where address is canonical and free
  then
    create or atomically move owner's Claim to address preserving Claim identity with status claimed and changed true
    returns status, claim, address, changed, holder, code, detail

release (owner: Owner) : returns (claim: Claim, address: String)
  where no Claim exists for owner
  then
    refuses RELEASE_NOT_CLAIMED "This owner has claimed no address."
  where a Claim exists for owner
  then
    remove owner's Claim and return its identity and prior address
    returns claim, address
```

## Queries

```queries
_address (owner: Owner) : optional (address: String)
  answers the canonical address claimed by owner
  answers no row when owner holds no Claim

_owner (address: String) : optional (owner: Owner)
  answers the Owner holding exact canonical address
  answers no row when address is not canonical text or is unclaimed

_claims () : many (owner: Owner, address: String)
  answers every current route claim
  answers no rows when no Claim exists
  orders rows by address in ascending UTF-8 byte order
```
