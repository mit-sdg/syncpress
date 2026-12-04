# Routing

## Purpose

Give each thing one dependable canonical address in a shared space, so two
things cannot silently use the same address.

## Principle

Ada gives one note the address `/notes/design/`. Giving another note that address
is refused, so the first note keeps it. Giving the first note the same address
again changes nothing, while moving it to a free address keeps the note's claim
identity. Releasing an address makes it free for someone else. Malformed
requests leave every existing claim untouched.

## Types

```types
```

## State

```state
a set of Claims with
  an owner String
  an address String

Rule: stable-claim-identity on claim, release: Each Owner determines one collision-safe Claim identity. Moving, releasing, or reclaiming an Owner does not change it, and distinct Owners have distinct identities.
Rule: owner-text: An owner is an opaque well-formed Unicode string (`Text`) supplied by the caller; empty text and punctuation have no special meaning.
Rule: canonical-address: An address is a canonical site-absolute URI-path string starting with exactly one `/`, with no query or fragment, that is `/`, a directory address ending in `/`, or a file address ending in a canonical segment (using the portable NFC-normalized Unicode segment grammar: nonempty, Unicode scalar values only, neither `.` nor `..`, no slash, backslash, NUL, ASCII control character, or DEL, no leading/trailing/repeated `/`); an encoded segment leaves only ASCII letters, digits, and `-._~!$&'()*+,;=:@` literal with every other character encoded as uppercase `%HH` UTF-8 bytes (rejecting percent escapes for literal characters, lowercase escapes, malformed UTF-8, raw non-ASCII, encoded separators, non-NFC text, empty segments, and encoded `.` or `..`), and `/index.html` or any file address ending in `/index.html` is noncanonical in favor of its directory address.
```

## Actions

```actions
claim(owner: String, address: String) : returns (claim: Claim, address: String, changed: Flag)
  where owner is not Text
  then
    refuses INVALID_OWNER "An owner must be a well-formed text identity."
  where owner is Text and address is not canonical
  then
    refuses INVALID_ADDRESS "An address must be a canonical site-absolute path."
  where another owner claims address
  then
    refuses ADDRESS_TAKEN "Another owner has already claimed this address."
  where owner already claims address
  then
    produce that claim and address with changed false
    returns claim, address, changed
  where address is free
  then
    replace any other claim for owner, preserving its identity
    add the claim at address and return it with changed true
    returns claim, address, changed

release(owner: String) : returns (claim: Claim, address: String)
  where owner is not Text
  then
    refuses INVALID_OWNER "An owner must be a well-formed text identity."
  where owner has no claim
  then
    refuses NOT_CLAIMED "This owner has claimed no address."
  where owner has a claim
  then
    remove and return it with its address
    returns claim, address
```

## Queries

```queries
_address (owner: String) : optional (address: String)
  Uses the exact Owner. Returns no row when the lookup is not well-formed Text
  or the Owner has no current claim. Routing query results are Text values and
  expose no mutable retained buffer.

_owner (address: String) : optional (owner: String)
  Requires the exact canonical Address spelling. Returns no row when the lookup
  is not well-formed Text, is noncanonical, or has no claim.

_claims () : many (owner: String, address: String)
  Returns every current claim in ascending UTF-8 byte order of canonical
  Address, independent of claim arrival order.
```
