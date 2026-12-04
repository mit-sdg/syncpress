import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Configuring.md" with { type: "text" };
import { LoadInvalidSource, LoadInvalidSchema, RemoveDocumentNotFound, ConfiguringConcept } from "./configuring.ts";

export const configuring = registerConcept({
  class: ConfiguringConcept,
  spec,
  refusals: {
    LOAD_INVALID_SOURCE: LoadInvalidSource,
    LOAD_INVALID_SCHEMA: LoadInvalidSchema,
    REMOVE_DOCUMENT_NOT_FOUND: RemoveDocumentNotFound,
  },
});
