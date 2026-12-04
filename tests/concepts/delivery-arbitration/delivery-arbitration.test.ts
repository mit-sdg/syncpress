import { expect, test } from "bun:test";
import {
  BeginDeliveryActive,
  CheckDeliveryNotActive,
  DeliveryArbitrationConcept,
  InterruptDeliveryNotActive,
  SettleDeliveryNotActive,
} from "@concepts/delivery-arbitration/delivery-arbitration.ts";
import { deliveryArbitration as registration } from "@concepts/delivery-arbitration/registry.ts";

test("one active delivery retains its exact purpose and can be interrupted only once", () => {
  expect(DeliveryArbitrationConcept.length).toBe(0);
  const arbitration = new DeliveryArbitrationConcept();
  expect(arbitration._active()).toEqual([]);
  const purpose = "  opaque caller purpose  ";
  const first = arbitration.begin({ purpose });
  expect(() => arbitration.begin({ purpose: "other" })).toThrow(BeginDeliveryActive);
  expect(arbitration._active()).toEqual([{ ...first, purpose, interrupted: false }]);
  expect(arbitration._delivery(first)).toEqual([{ interrupted: false }]);
  expect(arbitration.check(first)).toEqual({ ...first, interrupted: false });
  expect(arbitration.interrupt(first)).toEqual({ ...first, changed: true });
  expect(arbitration.interrupt(first)).toEqual({ ...first, changed: false });
  expect(arbitration._active()).toEqual([{ ...first, purpose, interrupted: true }]);
  expect(arbitration._delivery(first)).toEqual([{ interrupted: true }]);
  expect(arbitration.check(first)).toEqual({ ...first, interrupted: true });
  expect(arbitration.settle(first)).toEqual({ ...first, interrupted: true });
  expect(arbitration._delivery(first)).toEqual([]);
  expect(arbitration._active()).toEqual([]);
  const next = arbitration.begin({ purpose: "replacement" });
  expect(next.delivery).not.toBe(first.delivery);
  expect(arbitration._active()).toEqual([{ ...next, purpose: "replacement", interrupted: false }]);
});

test("unknown and settled deliveries refuse without changing the active delivery", () => {
  const arbitration = new DeliveryArbitrationConcept();
  const closed = arbitration.begin({ purpose: "settled" });
  arbitration.settle(closed);
  const active = arbitration.begin({ purpose: "active" });
  for (const input of [closed, { delivery: "unknown" }]) {
    expect(arbitration._delivery(input)).toEqual([]);
    expect(() => arbitration.interrupt(input)).toThrow(InterruptDeliveryNotActive);
    expect(() => arbitration.check(input)).toThrow(CheckDeliveryNotActive);
    expect(() => arbitration.settle(input)).toThrow(SettleDeliveryNotActive);
    expect(arbitration.check(active)).toEqual({ ...active, interrupted: false });
  }
  expect(registration.refusals).toEqual({
    BEGIN_DELIVERY_ACTIVE: BeginDeliveryActive,
    INTERRUPT_DELIVERY_NOT_ACTIVE: InterruptDeliveryNotActive,
    CHECK_DELIVERY_NOT_ACTIVE: CheckDeliveryNotActive,
    SETTLE_DELIVERY_NOT_ACTIVE: SettleDeliveryNotActive,
  });
});
