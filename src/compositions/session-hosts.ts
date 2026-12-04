import {
  formatSyncpressBuildReport,
  formatSyncpressInspectionReport,
  formatSyncpressServerReport,
  recognizeSyncpressCommand,
  SYNCPRESS_MISUSE,
} from "./command-line.ts";
import {
  answer,
  BATCH_TIMEOUT_MS,
  buildSite,
  createSyncpressRuntime,
  inspectSite,
  reason,
  type BuildResult,
  type Gateway,
} from "./api.ts";

export type SiteWatcher = { close(): Promise<void> };
export type DevelopmentServer = { host: string; port: number; close(): Promise<void> };

const SETTLING_MS = 75;
const ATTEND_MS = 500;
const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 3000;
const CLI_CONTEXT = "Could not answer the command line";

export async function watchSite(
  projectDirectory = ".",
  destination?: string,
  options: { onBuild?: (result: BuildResult, outputDirectory: string) => void; onError?: (error: unknown) => void } = {},
): Promise<SiteWatcher> {
  return startWatch(projectDirectory, destination, options);
}

async function startWatch(
  directory: string,
  destination: string | undefined,
  options: {
    onBuild?: (result: BuildResult, output: string) => void;
    onError?: (error: unknown) => void;
    publish?: (output: string) => Promise<void>;
  },
): Promise<SiteWatcher> {
  const initial = await buildSite(directory, destination);
  const output = initial.outputDirectory;
  options.onBuild?.(initial, output);

  const { gateway } = createSyncpressRuntime();
  const { watch } = answer(
    await gateway.invoke("/watch/open", { directory, settling: SETTLING_MS, output }),
    "Could not watch the site directory",
  );
  const closeWatch = async () => {
    answer(await gateway.invoke("/watch/close", { watch }), "Could not close the site watch");
  };
  try {
    await options.publish?.(output);
  } catch (error) {
    await Promise.allSettled([closeWatch()]);
    throw error;
  }

  let closing = false;
  const watchLoop = (async (): Promise<void> => {
    while (!closing) {
      let attendance: { changed: boolean; watching: boolean };
      try {
        attendance = answer(
          await gateway.invoke("/watch/attend", { watch, within: ATTEND_MS }),
          "Could not watch the site directory",
        );
      } catch (error) {
        if (!closing) options.onError?.(error);
        return;
      }
      if (closing || !attendance.watching) return;
      if (!attendance.changed) continue;

      try {
        const built = await buildSite(directory, output);
        options.onBuild?.(built, output);
        if (!closing) await options.publish?.(output);
      } catch (error) {
        if (!closing) options.onError?.(error);
        if (error instanceof PublicationRefusal && error.code === "SERVER_NOT_OPEN") return;
      }
    }
  })();

  let closed: Promise<void> | undefined;
  return {
    close() {
      closing = true;
      return closed ??= closeWatch().finally(() => watchLoop);
    },
  };
}

export async function serveSite(
  projectDirectory = ".",
  destination?: string,
  options: { host?: string; port?: number; onError?: (error: unknown) => void } = {},
): Promise<DevelopmentServer> {
  const { gateway } = createSyncpressRuntime();
  const opened = answer(
    await gateway.invoke("/serve/open", { host: options.host ?? DEFAULT_HOST, port: options.port ?? DEFAULT_PORT }),
    "Could not serve the site",
  );
  const publish = async (directory: string): Promise<void> => {
    const published = await gateway.invoke("/serve/publish", { server: opened.server, directory });
    if (!published.ok) {
      throw new PublicationRefusal(
        published.error.kind === "domain" ? published.error.value : undefined,
        reason(published.error),
      );
    }
  };
  const closeServer = async () => {
    answer(await gateway.invoke("/serve/close", { server: opened.server }), "Could not close the site server");
  };

  let watcher: SiteWatcher;
  try {
    watcher = await startWatch(projectDirectory, destination, { publish, onError: options.onError });
  } catch (error) {
    await Promise.allSettled([closeServer()]);
    throw error;
  }

  let closed: Promise<void> | undefined;
  const close = async (): Promise<void> => {
    const results = await Promise.allSettled([watcher.close(), closeServer()]);
    const failures = results.flatMap((result) => result.status === "rejected" ? [result.reason] : []);
    if (failures.length === 1) throw failures[0];
    if (failures.length > 1) throw new AggregateError(failures, "Could not close the development server.");
  };
  return { host: opened.host, port: opened.port, close: () => closed ??= close() };
}

class PublicationRefusal extends Error {
  constructor(readonly code: unknown, detail: string) {
    super(`Could not serve the site: ${detail}`);
  }
}

class ReportedError extends Error {}
type InterpretedCommand = NonNullable<ReturnType<typeof recognizeSyncpressCommand>>;

function operatorSession(gateway: Gateway) {
  const write = async (stream: "output" | "error", text: string) =>
    answer(await gateway.invoke("/cli/write", { stream, text }), CLI_CONTEXT);
  return {
    async interpret(args: string[] | null): Promise<InterpretedCommand> {
      const interpreted = await gateway.invoke("/cli/interpret", { arguments: args });
      if (interpreted.ok) {
        const command = recognizeSyncpressCommand(interpreted.value.words);
        if (command === undefined) throw new Error("The accepted command line could not be interpreted.");
        return command;
      }
      if (interpreted.error.kind === "domain" && interpreted.error.value === "INVALID_USAGE") {
        answer(await gateway.invoke("/cli/misuse", {}), CLI_CONTEXT);
        throw new ReportedError(SYNCPRESS_MISUSE);
      }
      return answer(interpreted, CLI_CONTEXT);
    },
    usage: async () => answer(await gateway.invoke("/cli/usage", {}), CLI_CONTEXT),
    summarize: async ({ pages, inputFiles, written, replaced, kept, removed }: BuildResult) => {
      const text = formatSyncpressBuildReport({ pages, files: inputFiles, written, replaced, kept, removed });
      if (text === undefined) throw new Error("Could not format the build report.");
      return write("output", text);
    },
    diagnose: async (diagnostics: BuildResult["diagnostics"]) => {
      if (diagnostics.length === 0) return;
      const text = diagnostics.map(({ severity, code, message, source, line, column }) => {
        const at = source === undefined
          ? ""
          : ` ${source}${line === undefined ? "" : `:${line}${column === undefined ? "" : `:${column}`}`}`;
        return `${severity.toUpperCase()} ${code}${at}: ${message}`;
      }).join("\n");
      return write("error", text);
    },
    inspect: async (inspection: unknown) => {
      const text = formatSyncpressInspectionReport(inspection);
      if (text === undefined) throw new Error("Could not format the inspection report.");
      return write("output", text);
    },
    announce: async (directory: string, host: string, port: number) => {
      const text = formatSyncpressServerReport(directory, host, port);
      if (text === undefined) throw new Error("Could not format the server report.");
      return write("output", text);
    },
    warn: async (error: unknown) => write("error", error instanceof Error ? error.message : String(error)),
    stopped: async () => answer(await gateway.invoke("/cli/hold", {}, { timeoutMs: BATCH_TIMEOUT_MS }), CLI_CONTEXT),
    exit: async (code: number) => answer(await gateway.invoke("/cli/exit", { code }), CLI_CONTEXT),
  };
}

export async function runCli(args?: string[]): Promise<void> {
  const operator = operatorSession(createSyncpressRuntime().gateway);
  try {
    await carryOut(operator, await operator.interpret(args ?? null));
  } catch (error) {
    if (!(error instanceof ReportedError)) await operator.warn(error);
    throw error;
  }
}

export async function runExecutable(): Promise<void> {
  const operator = operatorSession(createSyncpressRuntime().gateway);
  let code = 0;
  try {
    await carryOut(operator, await operator.interpret(null));
  } catch (error) {
    code = 1;
    if (!(error instanceof ReportedError)) await operator.warn(error);
  }
  await operator.exit(code);
}

async function carryOut(
  operator: ReturnType<typeof operatorSession>,
  request: InterpretedCommand,
): Promise<void> {
  const { name, operands } = request;
  if (name === "help" && operands.length === 0) return void await operator.usage();
  if (name === "inspect" && operands.length === 2) {
    return void await operator.inspect(await inspectSite(operands[1]!, operands[0]!));
  }
  if ((name === "build" || name === "watch") && (operands.length === 1 || operands.length === 2)) {
    const [directory, destination] = operands as [string, string?];
    const report = async (result: BuildResult) => {
      await operator.diagnose(result.diagnostics);
      await operator.summarize(result);
    };
    if (name === "build") return void await report(await buildSite(directory, destination));
    const watcher = await watchSite(directory, destination, {
      onBuild: (result) => void report(result),
      onError: (error) => void operator.warn(error),
    });
    try {
      await operator.stopped();
    } finally {
      await watcher.close();
    }
    return;
  }
  if (name === "develop" && (operands.length === 2 || operands.length === 3)) {
    const [directory, portText, destination] = operands as [string, string, string?];
    const port = Number(portText);
    const server = await serveSite(directory, destination, { port, onError: (error) => void operator.warn(error) });
    try {
      await operator.announce(directory, server.host, server.port);
      await operator.stopped();
    } finally {
      await server.close();
    }
    return;
  }
  throw new Error(`Unsupported interpreted command: ${JSON.stringify(request)}`);
}
