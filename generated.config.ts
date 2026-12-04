import { assembleSyncpress } from "./src/assembly.ts";

export default {
  assemble: assembleSyncpress,
  title: "Syncpress",
  design: {
    version: 1,
    documents: [
      new URL("./design/types.md", import.meta.url),
      new URL("./design/compositions/Assets.md", import.meta.url),
      new URL("./design/compositions/Build.md", import.meta.url),
      new URL("./design/compositions/Configuration.md", import.meta.url),
      new URL("./design/compositions/Deployment.md", import.meta.url),
      new URL("./design/compositions/Rendering.md", import.meta.url),
      new URL("./design/compositions/Sessions.md", import.meta.url),
      new URL("./design/compositions/Sources.md", import.meta.url),
    ],
  },
};
