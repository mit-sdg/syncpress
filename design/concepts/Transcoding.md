# Transcoding

## Purpose

Validate raster image rendition policy, verify raster image bytes with EXIF
orientation and animation facts, and produce deterministic resized and
re-encoded renditions (with a required best-effort persistent rendition cache
and exact original fallback), rather than assembling `<picture>` HTML or staging
output paths.

## Principle

Ada configures an image policy with widths `[480, 960, 1440]` and formats
`["avif", "webp", "original"]`. She ingests a 1200x800 JPEG for one image
subject and receives its EXIF-oriented dimensions and digest. Generating
renditions produces AVIF and WebP offers at 480 and 960 pixels, a 480- and
960-pixel JPEG offer, and the exact original JPEG bytes last as the fallback,
never upscaling to 1440 and preserving every frame, delay, and loop when the
source is animated. A later build reuses verified renditions from the persistent
external cache without changing output bytes, while corrupt entries are
regenerated and cache write failures never fail the build. Corrupt or
unsupported bytes return status `invalid` without replacing a valid prior
original; repeating unchanged requests reports no change.

## Types

```types
external Subject
  Opaque identity of the source image asset being transcoded.

opaque Bytes
  A finite byte sequence; copied on input and output.

opaque Format
  One of `"avif"`, `"gif"`, `"jpeg"`, `"png"`, or `"webp"`. Admitted sources must decode as JPEG, PNG/APNG, WebP, GIF, or AVIF.

opaque Widths
  An ordinary dense list of positive safe integer target displayed widths in pixels (`List<Number>`). Displayed dimensions apply EXIF orientation; generated height is `max(1, round(sourceHeight * width / sourceWidth))` with no cropping, padding, stretching, or upscaling.

opaque Formats
  An ordinary dense list of requested output formats (`List<Format | "jpg" | "original">`), where `"jpg"` aliases `"jpeg"` and `"original"` names the source format sentinel.

opaque Extension
  One of `"avif"`, `"gif"`, `"jpg"`, `"png"`, or `"webp"`.

opaque MediaType
  One of `"image/avif"`, `"image/gif"`, `"image/jpeg"`, `"image/png"`, or `"image/webp"`.

opaque PolicyStatus
  One of `"configured"` or `"invalid"`.

opaque IngestStatus
  One of `"ingested"` or `"invalid"`.

opaque GenerateStatus
  One of `"generated"` or `"failed"`.
```

## State

```state
a Policy with
  a configured Flag
  an optional widths Widths
  an optional formats Formats

a set of Originals with
  a unique subject Subject
  a content Bytes
  a digest String
  a format Format
  a width Number
  a height Number
  an animated Flag
  a frameCount Number
  a frameDelays seq of Number
  a loopCount Number

a set of Renditions with
  an original Original
  a width Number
  a height Number
  a format Format
  an animated Flag
  an order Number
  a content Bytes
  a digest String
  an extension Extension
  a name String
  a mediaType MediaType
  a fallback Flag
  unique original and width and format

Rule: stable-identities-and-names: Digests are lowercase 64-character SHA-256 hex of exact bytes; Original identity is deterministically derived from `(subject, digest)` and Rendition identity from `(original, width, format, digest)`; suggested filename `name` is `<digest>.<extension>`.
Rule: rendition-order-and-fallback: Non-upscaled widths deduplicate and ascend; alternative formats come first in declared order, followed by the source-format group ending with the exact original bytes (`fallback: true`) at displayed source dimensions; animated outputs omit formats that cannot preserve animation.
Rule: transparent-cache-and-concurrency: Derived non-fallback renditions up to 64 MiB must use a persistent external rendition cache across builds and instances (stored outside the project and output directories under the OS user cache directory or an absolute environment override), keyed by exact source bytes digest, target width, target format, rendering recipe, and codec versions. Cache reads must verify cached bytes with full decode, EXIF/dimension, format, and animation checks before reuse, transparently regenerating missing, unreadable, or corrupt entries. Cache writes are strictly best-effort (atomic write-and-rename, skipped above 64 MiB): write failures never fail `generateRenditions` and are never a build acknowledgement or completion condition. Concurrent rendition workers must all settle before returning any failure without partial commits.
```

## Actions

```actions
configurePolicy (widths: Widths, formats: Formats) : returns (status: PolicyStatus, changed?: Flag, code?: String, detail?: String)
  where widths is not an ordinary dense list of positive safe integers
  then
    leave Policy unchanged and set status to invalid with code INVALID_WIDTHS and detail
    returns status, changed, code, detail
  where widths is valid and formats is not an ordinary dense list of supported available format names
  then
    leave Policy unchanged and set status to invalid with code UNSUPPORTED_FORMAT and detail
    returns status, changed, code, detail
  where widths and formats are valid and Policy is configured with the exact same normalized widths and formats
  then
    retain Policy unchanged with status configured and changed false
    returns status, changed, code, detail
  where widths and formats are valid and Policy is unconfigured or holds different normalized widths or formats
  then
    store copied normalized widths and formats on Policy with configured true and set status configured and changed true
    returns status, changed, code, detail

ingest (subject: Subject, content: Bytes) : returns (status: IngestStatus, original?: Original, digest?: String, format?: Format, width?: Number, height?: Number, animated?: Flag, changed?: Flag, code?: String, detail?: String)
  where content is not Bytes
  then
    refuses INGEST_INVALID_CONTENT "Image content must be bytes."
  where content is Bytes and has unreadable metadata or its pixels cannot be decoded in full
  then
    leave Originals and Renditions unchanged and set status to invalid with code UNREADABLE_IMAGE and detail
    returns status, original, digest, format, width, height, animated, changed, code, detail
  where content is readable Bytes and decodes to an unsupported source format
  then
    leave Originals and Renditions unchanged and set status to invalid with code UNSUPPORTED_SOURCE_FORMAT and detail
    returns status, original, digest, format, width, height, animated, changed, code, detail
  where content is a valid supported raster image and an Original exists for subject with the exact same content bytes
  then
    retain that Original and its Renditions unchanged with status ingested and changed false
    returns status, original, digest, format, width, height, animated, changed, code, detail
  where content is a valid supported raster image and no Original for subject matches those exact bytes
  then
    remove any prior Original and Renditions for subject, store copied content with digest, EXIF-oriented dimensions, format, and animation facts, and set status ingested and changed true
    returns status, original, digest, format, width, height, animated, changed, code, detail

generateRenditions (original: Original) : returns (status: GenerateStatus, original: Original, count?: Number, derived?: Number, changed?: Flag, code?: String, detail?: String)
  where Policy has configured false
  then
    refuses GENERATE_POLICY_NOT_CONFIGURED "An image rendition policy must be configured first."
  where Policy has configured true and original is not in Originals
  then
    refuses GENERATE_ORIGINAL_NOT_FOUND "There is no such ingested image."
  where Policy is configured, original is in Originals, and original's Renditions already match the planned set for the current Policy and exact original fallback
  then
    retain existing Renditions with status generated, total count, non-fallback derived count, and changed false
    returns status, original, count, derived, changed, code, detail
  where Policy is configured, original is in Originals, the planned set differs, and encoding or verifying any planned rendition fails
  then
    settle started work, leave existing Renditions unchanged, and set status to failed with code RENDITION_FAILED and detail
    returns status, original, count, derived, changed, code, detail
  where Policy is configured, original is in Originals, the planned set differs, and every planned rendition succeeds
  then
    atomically replace original's Renditions in normalized format and width order with the exact original fallback last and set status generated with count, derived, and changed true
    returns status, original, count, derived, changed, code, detail

removeSource (subject: Subject) : returns (subject: Subject, count: Number)
  where true
  then
    remove any Original for subject and all of its Renditions, returning 1 if removed or 0 otherwise as count
    returns subject, count
```

## Queries

```queries
_policy () : optional (widths: Widths, formats: Formats)
  answers copies of the configured widths and formats
  answers no row before configurePolicy succeeds

_original (subject: Subject) : optional (original: Original, digest: String, format: Format, width: Number, height: Number, animated: Flag)
  answers the admitted Original facts for subject
  answers no row when subject has no Original

_renditions (original: Original) : many (rendition: Rendition, width: Number, height: Number, format: Format, animated: Flag, order: Number, digest: String, extension: Extension, name: String, mediaType: MediaType, fallback: Flag, content: Bytes)
  answers every Rendition of original with independent copied Bytes
  answers no rows when original is unknown, replaced, or has no generated renditions
  orders rows by order in ascending numeric order (alternative formats first, source format last, exact original fallback final)

_rendition (rendition: Rendition) : optional (original: Original, width: Number, height: Number, format: Format, animated: Flag, order: Number, digest: String, extension: Extension, name: String, mediaType: MediaType, fallback: Flag)
  answers metadata for an exact Rendition identity without exposing bytes
  answers no row when rendition is unknown or its Original was replaced or removed
```
