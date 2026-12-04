import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { ConvertInvalidInput, ConvertProfileNotFound, ConvertingConcept } from "./converting.ts";
import spec from "@design/concepts/Converting.md" with { type: "text" };

export const converting = registerConcept({
  class: ConvertingConcept,
  spec,
  refusals: {
    CONVERT_PROFILE_NOT_FOUND: ConvertProfileNotFound,
    CONVERT_INVALID_INPUT: ConvertInvalidInput,
  },
});
