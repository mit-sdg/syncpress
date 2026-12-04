import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { RoutingConcept, ReleaseNotClaimed } from "./routing.ts";
import spec from "@design/concepts/Routing.md" with { type: "text" };

export const routing = registerConcept({
  class: RoutingConcept,
  spec,
  refusals: {
    RELEASE_NOT_CLAIMED: ReleaseNotClaimed,
  },
});
