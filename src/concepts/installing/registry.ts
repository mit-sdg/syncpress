import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Installing.md" with { type: "text" };
import { InstallDestinationNotDirected, InstallingConcept } from "./installing.ts";

export const installing = registerConcept({
  class: InstallingConcept,
  spec,
  refusals: {
    INSTALL_DESTINATION_NOT_DIRECTED: InstallDestinationNotDirected,
  },
});
