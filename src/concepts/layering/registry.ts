import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import {
  ContributeInvalidRank, ContributeInvalidValues, ContributeRankTaken, LayeringConcept,
  SetInvalidLayers, WithdrawInvalidRank, WithdrawNoSuchLayer,
} from "./layering.ts";
import spec from "@design/concepts/Layering.md" with { type: "text" };

export const layering = registerConcept({
  class: LayeringConcept,
  spec,
  refusals: {
    CONTRIBUTE_INVALID_RANK: ContributeInvalidRank,
    CONTRIBUTE_INVALID_VALUES: ContributeInvalidValues,
    CONTRIBUTE_RANK_TAKEN: ContributeRankTaken,
    SET_INVALID_LAYERS: SetInvalidLayers,
    WITHDRAW_INVALID_RANK: WithdrawInvalidRank,
    WITHDRAW_NO_SUCH_LAYER: WithdrawNoSuchLayer,
  },
});
