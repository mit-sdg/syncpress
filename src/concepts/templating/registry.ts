import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import {
  DefineInvalidInput,
  EvaluateSourceInvalidInput,
  EvaluateTemplateInvalidPart,
  ForgetTemplateNotFound,
  TemplatingConcept,
} from "./templating.ts";
import spec from "@design/concepts/Templating.md" with { type: "text" };

export const templating = registerConcept({
  class: TemplatingConcept,
  spec,
  refusals: {
    DEFINE_INVALID_INPUT: DefineInvalidInput,
    FORGET_TEMPLATE_NOT_FOUND: ForgetTemplateNotFound,
    EVALUATE_SOURCE_INVALID_INPUT: EvaluateSourceInvalidInput,
    EVALUATE_TEMPLATE_INVALID_PART: EvaluateTemplateInvalidPart,
  },
});
