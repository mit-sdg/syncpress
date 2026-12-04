import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Paginating.md" with { type: "text" };
import { PaginateSeriesNotFound, PaginateInvalidItems, WithdrawSeriesNotFound, PaginatingConcept } from "./paginating.ts";

export const paginating = registerConcept({
  class: PaginatingConcept,
  spec,
  refusals: {
    PAGINATE_SERIES_NOT_FOUND: PaginateSeriesNotFound,
    PAGINATE_INVALID_ITEMS: PaginateInvalidItems,
    WITHDRAW_SERIES_NOT_FOUND: WithdrawSeriesNotFound,
  },
});
