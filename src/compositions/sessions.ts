import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, is, no, view, where } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "@syncpress/concepts";

const { Watching, Serving, Commanding, Holding } = concepts;

const OpenSiteWatch = endpoint("/watch/open", ({ directory, settling, output, watch, prefix }) =>
  receive({ directory, settling, output })
    .where(compute(computations.publicationTransactionPrefix, { destination: output }, prefix))
    .then(Watching.open({ directory, settling, excluded: output, prefix }).responds({ watch }))
    .then(respond({ watch })),
);

const AttendSiteWatch = endpoint("/watch/attend", ({ watch, within, changed, watching }) =>
  receive({ watch, within })
    .then(Watching.waitForChange({ watch, within }).responds({ changed, watching }))
    .then(respond({ changed, watching })),
);

const CloseSiteWatch = endpoint("/watch/close", ({ watch }) =>
  receive({ watch })
    .then(Watching.close({ watch }).responds({}))
    .then(respond({})),
);

const OpenSiteServer = endpoint(
  "/serve/open",
  ({ host, port, admitted, bindHost, server, boundHost, boundPort }) =>
    receive({ host, port }).then(
      where(
        compute(computations.isLoopbackHost, { host }, admitted),
        is.among(admitted, [true]),
        compute(computations.normalizeLoopbackHost, { host }, bindHost),
      )
        .then(Serving.open({ host: bindHost, port }).responds({ server, host: boundHost, port: boundPort }))
        .then(respond({ server, host: boundHost, port: boundPort }))
        .named("loopback"),
      where(compute(computations.isLoopbackHost, { host }, admitted), is.among(admitted, [false]))
        .then(respond({ error: "NON_LOOPBACK_HOST" }))
        .named("non-loopback"),
    ),
);

const PublishSiteOutput = endpoint("/serve/publish", ({ server, directory, readers }) =>
  receive({ server, directory })
    .then(Serving.serveDirectory({ server, directory }).responds({ readers }))
    .then(respond({ readers })),
);

const CloseSiteServer = endpoint("/serve/close", ({ server }) =>
  receive({ server })
    .then(Serving.close({ server }).responds({}))
    .then(respond({})),
);

const SyncpressCommand = view(
  "the Syncpress command represented by words (words)",
  ({ words }, { name, operands, port }, { valid }) => where(
    compute(computations.syncpressCommandValid, { words }, valid),
    is.among(valid, [true]),
    compute(computations.syncpressCommandName, { words }, name),
    compute(computations.syncpressCommandOperands, { words }, operands),
    compute(computations.syncpressCommandPort, { words }, port),
  ),
).optional();

const InterpretCommandLine = endpoint("/cli/interpret", ({ supplied, words }) =>
  receive({ arguments: supplied })
    .then(Commanding.captureArguments({ arguments: supplied }).responds({ words }))
    .then(
      where(SyncpressCommand({ words })).then(respond({ words })).named("recognized"),
      where(no(SyncpressCommand({ words }))).then(respond({ error: "INVALID_USAGE" })).named("invalid"),
    ),
  { input: { defaults: { arguments: null } } },
);

const AnnounceUsage = endpoint("/cli/usage", ({ text }) =>
  receive({})
    .where(compute(computations.syncpressUsage, {}, text))
    .then(Commanding.writeLine({ stream: "output", text }).responds({}))
    .then(respond({})),
);

const AnnounceMisuse = endpoint("/cli/misuse", ({ text }) =>
  receive({})
    .where(compute(computations.syncpressMisuse, {}, text))
    .then(Commanding.writeLine({ stream: "error", text }).responds({}))
    .then(respond({})),
);

const WriteCommandLine = endpoint("/cli/write", ({ stream, text }) =>
  receive({ stream, text })
    .then(Commanding.writeLine({ stream, text }).responds({}))
    .then(respond({})),
);

const HoldUntilStopped = endpoint("/cli/hold", ({ reason }) =>
  receive({})
    .then(Holding.awaitStop({}).responds({ reason }))
    .then(respond({ reason })),
);

const SetCommandLineExit = endpoint("/cli/exit", ({ code }) =>
  receive({ code })
    .then(Commanding.setExitStatus({ code }).responds({}))
    .then(respond({})),
);

export const sessions = {
  OpenSiteWatch,
  AttendSiteWatch,
  CloseSiteWatch,
  OpenSiteServer,
  PublishSiteOutput,
  CloseSiteServer,
  SyncpressCommand,
  InterpretCommandLine,
  AnnounceUsage,
  AnnounceMisuse,
  WriteCommandLine,
  HoldUntilStopped,
  SetCommandLineExit,
};
