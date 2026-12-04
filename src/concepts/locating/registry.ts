import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { EstablishInvalidLocation, InspectInvalidLocation, LocatingConcept } from "./locating.ts";
import spec from "@design/concepts/Locating.md" with { type: "text" };

export const locating = registerConcept({
  class: LocatingConcept,
  spec,
  refusals: {
    ESTABLISH_INVALID_LOCATION: EstablishInvalidLocation,
    INSPECT_INVALID_LOCATION: InspectInvalidLocation,
  },
});
