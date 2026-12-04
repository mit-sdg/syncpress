import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import {
  EmbeddingConcept,
  ProvideEmbeddingComplete,
  ProvideEmbeddingNotFound,
  WithdrawEmbeddingNotFound,
} from "./embedding.ts";
import spec from "@design/concepts/Embedding.md" with { type: "text" };

export const embedding = registerConcept({
  class: EmbeddingConcept,
  spec,
  refusals: {
    PROVIDE_EMBEDDING_NOT_FOUND: ProvideEmbeddingNotFound,
    PROVIDE_EMBEDDING_COMPLETE: ProvideEmbeddingComplete,
    WITHDRAW_EMBEDDING_NOT_FOUND: WithdrawEmbeddingNotFound,
  },
});
