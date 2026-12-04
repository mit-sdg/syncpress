// Opt-in from the repository root: bun tests/benchmarks/build.ts
// To use a different Bun, run the script with that binary.
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const seconds: number[] = [];
for (let run = 0; run < 5; run++) {
  const destination = await mkdtemp(join(tmpdir(), "syncpress-build-benchmark-"));
  try {
    const start = performance.now();
    const result = spawnSync(process.execPath, ["src/cli.ts", "build", "./example", destination], { stdio: "inherit" });
    const elapsed = (performance.now() - start) / 1000;
    if (result.error !== undefined) throw result.error;
    if (result.status !== 0) throw new Error(`Build failed: ${result.status ?? result.signal}`);
    seconds.push(elapsed);
    console.log(`Run ${run + 1}: ${elapsed.toFixed(3)} s`);
  } finally {
    await rm(destination, { recursive: true, force: true });
  }
}

const median = seconds.sort((a, b) => a - b)[2]!;
console.log(`Bun ${Bun.version}, median of five fresh-process builds: ${median.toFixed(3)} s`);
