# DeliveryArbitration

## Purpose

Track whether a post-start action refusal or fault has already triggered
boundary delivery for an aggregate workflow, so later settlement frontiers can
suppress further waves, side-effecting installation, or duplicate boundary
answers, rather than orchestrating workflow phases or storing operator
diagnostics.

## Principle

Ada begins a delivery for one aggregate build flow and receives a fresh opaque
`Delivery` identity. While the flow runs cleanly, mid-wave checks report
`interrupted: false`. If an action refusal or fault occurs during the flow, a
reaction calls `interrupt`, marking the delivery interrupted (repeating
`interrupt` is idempotent with `changed: false`). At the next settlement
frontier, `check` or `settle` reports `interrupted: true`, letting the workflow
halt without advancing or installing. Calling `settle` closes and removes the
delivery; a later `check`, `interrupt`, or `settle` on the closed delivery is
refused.

## Types

```types
```

## State

```state
a set of Deliveries with
  an interrupted Flag
  a purpose String

Rule: independent-deliveries: Each `begin` allocates a fresh `Delivery` identity that starts active with `interrupted` false and the caller-supplied `purpose`.
Rule: purpose-retained: The caller-supplied `purpose` is stored exactly as given and is never interpreted by this concept; it decides nothing.
Rule: single-active-delivery: At most one `Delivery` is active at a time; `begin` is refused while one is active, so `_active` has at most one row.
Rule: terminal-settlement: `settle` removes the active `Delivery`; once settled, that `Delivery` is no longer active and cannot be interrupted, checked, or settled again.
```

## Actions

```actions
begin (purpose: String) : returns (delivery: Delivery)
  where a Delivery is active
  then
    refuses BEGIN_DELIVERY_ACTIVE "A delivery is already active."
  where no Delivery is active
  then
    create an active Delivery with interrupted false and the given purpose
    returns delivery

interrupt (delivery: Delivery) : returns (delivery: Delivery, changed: Flag)
  where delivery is not in Deliveries
  then
    refuses INTERRUPT_DELIVERY_NOT_ACTIVE "There is no such active delivery."
  where delivery is in Deliveries and delivery has interrupted true
  then
    retain delivery with interrupted true and set changed false
    returns delivery, changed
  where delivery is in Deliveries and delivery has interrupted false
  then
    set delivery interrupted true and changed true
    returns delivery, changed

check (delivery: Delivery) : returns (delivery: Delivery, interrupted: Flag)
  where delivery is not in Deliveries
  then
    refuses CHECK_DELIVERY_NOT_ACTIVE "There is no such active delivery."
  where delivery is in Deliveries
  then
    read delivery's interrupted flag without closing delivery
    returns delivery, interrupted

settle (delivery: Delivery) : returns (delivery: Delivery, interrupted: Flag)
  where delivery is not in Deliveries
  then
    refuses SETTLE_DELIVERY_NOT_ACTIVE "There is no such active delivery."
  where delivery is in Deliveries
  then
    remove delivery from Deliveries and return its final interrupted flag
    returns delivery, interrupted
```

## Queries

```queries
_delivery (delivery: Delivery) : optional (interrupted: Flag)
  answers whether an active Delivery has been interrupted
  answers no row when delivery is unknown or has already been settled

_active () : optional (delivery: Delivery, interrupted: Flag, purpose: String)
  answers the single active Delivery with its interrupted flag and caller-supplied purpose
  answers no row when no Delivery is active, including after settlement
```
