import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Manifesting.md" with { type: "text" };
import { OpenAlreadySealed, BeginManifestNotOpen, BeginAttemptExhausted, IntendManifestNotOpen, IntendStaleAttempt, CommitManifestNotOpen, CommitNotOpen, CommitStaleAttempt, AbortManifestNotOpen, AbortStaleAttempt, AbortAlreadyCommitted, RetractManifestNotOpen, SealNotOpen, SealAttemptsOpen, ManifestingConcept } from "./manifesting.ts";

export const manifesting = registerConcept({
  class: ManifestingConcept,
  spec,
  refusals: {
    OPEN_ALREADY_SEALED: OpenAlreadySealed,
    BEGIN_MANIFEST_NOT_OPEN: BeginManifestNotOpen,
    BEGIN_ATTEMPT_EXHAUSTED: BeginAttemptExhausted,
    INTEND_MANIFEST_NOT_OPEN: IntendManifestNotOpen,
    INTEND_STALE_ATTEMPT: IntendStaleAttempt,
    COMMIT_MANIFEST_NOT_OPEN: CommitManifestNotOpen,
    COMMIT_NOT_OPEN: CommitNotOpen,
    COMMIT_STALE_ATTEMPT: CommitStaleAttempt,
    ABORT_MANIFEST_NOT_OPEN: AbortManifestNotOpen,
    ABORT_STALE_ATTEMPT: AbortStaleAttempt,
    ABORT_ALREADY_COMMITTED: AbortAlreadyCommitted,
    RETRACT_MANIFEST_NOT_OPEN: RetractManifestNotOpen,
    SEAL_NOT_OPEN: SealNotOpen,
    SEAL_ATTEMPTS_OPEN: SealAttemptsOpen,
  },
});
