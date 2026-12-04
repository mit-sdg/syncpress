import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { DocumentParsingConcept, ParseInvalidText, RemoveDocumentNotFound } from "./document-parsing.ts";
import spec from "@design/concepts/DocumentParsing.md" with { type: "text" };

export const documentParsing = registerConcept({
  class: DocumentParsingConcept,
  spec,
  refusals: {
    PARSE_INVALID_TEXT: ParseInvalidText,
    REMOVE_DOCUMENT_NOT_FOUND: RemoveDocumentNotFound,
  },
});
