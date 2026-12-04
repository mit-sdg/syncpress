import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Redirecting.md" with { type: "text" };
import { RemoveRedirectNotFound, RedirectingConcept } from "./redirecting.ts";

export const redirecting = registerConcept({
  class: RedirectingConcept,
  spec,
  refusals: {
    REMOVE_REDIRECT_NOT_FOUND: RemoveRedirectNotFound,
  },
});
