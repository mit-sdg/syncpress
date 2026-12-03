# DeliveryArbitration

## Purpose

Coordinate one aggregate task answer with failures already delivered at its boundary,
so settlement cannot race a second terminal answer.

## Principle

Ada begins delivery for one task. An interruption records that another failure path
already answered it; repeating the interruption changes nothing. Settling returns
that interrupted result and closes the delivery. Another task remains independent.
An interruption that arrives just before its begin is retained, so consequence
ordering cannot erase an already delivered failure.

## Types

```types
```

## State

```state
a set of Deliveries with
  a task String
  an active Flag
  an interrupted Flag

Rule: one-delivery-per-task: At most one delivery exists per task.
Rule: task-identity: A task is an opaque well-formed Unicode string delivery task identity.
```

## Actions

```actions
beginDelivery(task: String) : returns (task: String, changed: Flag)
  where task is not Text
  then
    refuses INVALID_TASK "A delivery task must be a well-formed text identity."
  where task already has an active delivery
  then
    returns task, changed
  where true
  then
    add or activate its delivery without clearing an earlier interruption
    returns task, changed

recordInterruption(task: String) : returns (task: String, changed: Flag)
  where task is not Text
  then
    refuses INVALID_TASK "A delivery task must be a well-formed text identity."
  where task is already interrupted
  then
    returns task, changed
  where true
  then
    add or interrupt its delivery and return task and changed true
    returns task, changed

settle(task: String) : returns (task: String, interrupted: Flag)
  where task is not Text
  then
    refuses INVALID_TASK "A delivery task must be a well-formed text identity."
  where task has no active delivery
  then
    refuses DELIVERY_NOT_ACTIVE "This task has no active aggregate delivery."
  where true
  then
    remove and return its delivery result
    returns task, interrupted
```

## Queries

```queries
_delivery (task: String) : optional (active: Flag, interrupted: Flag)
  Returns no row when the Task has no retained Delivery, including after
  `settle`.
```
