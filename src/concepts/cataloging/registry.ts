import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import { CatalogingConcept, IndexCatalogNotFound, IndexInvalidText, RemoveCatalogNotFound, UnindexNotIncluded } from "./cataloging.ts";
import spec from "@design/concepts/Cataloging.md" with { type: "text" };

export const cataloging = registerConcept({
  class: CatalogingConcept,
  spec,
  refusals: {
    INDEX_CATALOG_NOT_FOUND: IndexCatalogNotFound,
    INDEX_INVALID_TEXT: IndexInvalidText,
    UNINDEX_NOT_INCLUDED: UnindexNotIncluded,
    REMOVE_CATALOG_NOT_FOUND: RemoveCatalogNotFound,
  },
});
