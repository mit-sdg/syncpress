import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import {
  DropInvalidPart,
  InvalidForm,
  ReferenceNotFound,
  ReferencingConcept,
  ResolveInvalidValue,
  ScanInvalidText,
  SourceFinished,
} from "./referencing.ts";
import spec from "@design/concepts/Referencing.md" with { type: "text" };

export const referencing = registerConcept({
  class: ReferencingConcept,
  spec,
  refusals: {
    SCAN_INVALID_TEXT: ScanInvalidText,
    RESOLVE_INVALID_VALUE: ResolveInvalidValue,
    RESOLVE_INVALID_FORM: InvalidForm,
    RESOLVE_REFERENCE_NOT_FOUND: ReferenceNotFound,
    RESOLVE_SOURCE_FINISHED: SourceFinished,
    DROP_INVALID_PART: DropInvalidPart,
  },
});
