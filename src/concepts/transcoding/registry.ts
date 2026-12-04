import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import {
  GenerateOriginalNotFound,
  GeneratePolicyNotConfigured,
  IngestInvalidContent,
  TranscodingConcept,
} from "./transcoding.ts";
import spec from "@design/concepts/Transcoding.md" with { type: "text" };

export const transcoding = registerConcept({
  class: TranscodingConcept,
  spec,
  refusals: {
    INGEST_INVALID_CONTENT: IngestInvalidContent,
    GENERATE_POLICY_NOT_CONFIGURED: GeneratePolicyNotConfigured,
    GENERATE_ORIGINAL_NOT_FOUND: GenerateOriginalNotFound,
  },
});
