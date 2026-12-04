import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { BeginDeliveryActive, DeliveryArbitrationConcept, InterruptDeliveryNotActive, CheckDeliveryNotActive, SettleDeliveryNotActive } from "./delivery-arbitration.ts";
import spec from "@design/concepts/DeliveryArbitration.md" with { type: "text" };

export const deliveryArbitration = registerConcept({
  class: DeliveryArbitrationConcept,
  spec,
  refusals: {
    BEGIN_DELIVERY_ACTIVE: BeginDeliveryActive,
    INTERRUPT_DELIVERY_NOT_ACTIVE: InterruptDeliveryNotActive,
    CHECK_DELIVERY_NOT_ACTIVE: CheckDeliveryNotActive,
    SETTLE_DELIVERY_NOT_ACTIVE: SettleDeliveryNotActive,
  },
});
