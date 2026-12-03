# Embedding

## Purpose

Build one safe HTML `picture` element from a required original image and any
derived versions, so a browser can choose a suitable format and width.

## Principle

Ada publishes an image by giving its original address, format, size, alternative
text, and how many optimized versions will follow. The original is always the
fallback. If no optimized versions are promised, usable markup is ready at once.
Otherwise markup appears only when exactly the promised number of distinct
versions has arrived. Versions may arrive in any order: formats follow their
stated order, widths rise within each format, and the original format is always
last on the `img`. Repeating an identical version reports no change and never
announces completion twice. A correction may replace that address before
completion; after completion, corrections and extra versions are refused, so
published markup cannot change silently. Repeating the same declaration keeps
its versions, while changing the declaration starts it again. Withdrawing it
removes the declaration and every version.

## Types

```types
opaque Format
  One of `"avif"`, `"gif"`, `"heif"`, `"jpeg"`, `"jxl"`, `"png"`, `"tiff"`, or `"webp"`.
  Lowercase canonical names with exact media types: `avif` -> `image/avif`, `gif` -> `image/gif`, `heif` -> `image/heif`, `jpeg` -> `image/jpeg`, `jxl` -> `image/jxl`, `png` -> `image/png`, `tiff` -> `image/tiff`, `webp` -> `image/webp`.

opaque Attributes
  A plain or null-prototype record (`Map<String, String>`) of own, enumerable well-formed Unicode text data properties with no null characters.
  The declaration copies lowercase `class`, `crossorigin`, `dir`, `fetchpriority`, `id`, `lang`, `referrerpolicy`, `role`, `sizes`, `title`, `aria-*`, and `data-*`; enumerated attributes accept only their standard lowercase values.
  Accessors, non-enumerable properties, symbols, proxies, non-plain records, and non-text or null-containing names or values make the record malformed and are refused; event handlers, `style`, invalid enumerated values, and every other safe text attribute are omitted.
```

## State

```state
a set of Embeddings with
  a subject String
  an alternative String
  a width Number
  a height Number
  an expects Number
  an original String
  an originalFormat Format
  attributes Attributes

a set of Offers with
  an embedding Embedding
  an address String
  a format Format
  a width Number
  an order Number

Rule: embedding-keys: At most one Embedding exists per Subject, one Offer per Embedding and Address, and one candidate per Embedding, Format, and width.
Rule: stable-identities on declare, provideCandidate, withdraw: An Embedding identity is determined by its Subject, and an Offer identity by its Embedding and Address. Replacing or later recreating either key preserves its opaque identity.
Rule: text-and-numbers: Subjects, identities, and alternative text are well-formed Unicode strings (`Text`), and alternative text contains no null character; intrinsic dimensions and offer widths are positive safe integers with offer width no greater than intrinsic width; expected counts and orders are nonnegative safe integers with negative zero normalized to zero, and expected count names derived offers only without including the declared original.
Rule: srcset-address: An image address is a nonempty site-absolute well-formed Unicode string beginning with one `/`, with no raw ASCII whitespace, control character, comma, quote, angle bracket, backtick, or backslash, where every `%` begins a two-hex-digit escape, making one address exactly one HTML `srcset` candidate.
Rule: html-serialization: Output replaces authored `src`, `srcset`, `width`, `height`, `alt`, `loading`, and `decoding`, emitting the declared original and dimensions, escaped alternative text, `loading="lazy"`, and `decoding="async"`, followed by preserved attributes in ascending UTF-8 name order; every attribute value and address is HTML-escaped during serialization, and a preserved `sizes` value is also copied to every generated `source`.
```

## Actions

```actions
declare(subject: String, alternative: String, width: Number, height: Number, expects: Number, original: String, originalFormat: Format, attributes: Attributes) : returns (embedding: Embedding, changed: Flag, completed: Flag)
  where subject is not Text, or alternative is not serializable Text
  then
    refuses INVALID_TEXT "Subjects, identities, and alternative text must be well-formed text; alternative text must contain no null character."
  where width or height is not a positive safe integer
  then
    refuses INVALID_DIMENSION "Intrinsic width and height must be positive safe integers."
  where expects is not a nonnegative safe integer
  then
    refuses INVALID_COUNT "Expected offer count must be a nonnegative safe integer."
  where original is not an Address
  then
    refuses INVALID_ADDRESS "Image addresses must be safe site-absolute srcset addresses."
  where originalFormat is not a canonical Format
  then
    refuses INVALID_FORMAT "Image format must be one of the canonical supported formats."
  where attributes is not an approved attribute record
  then
    refuses INVALID_ATTRIBUTES "Image attributes must be a plain record of text attributes."
  where the same declaration already exists
  then
    retain its offers and return embedding, changed false, and completed false
    returns embedding, changed, completed
  where the declaration is new or different
  then
    replace any embedding for subject and all its offers
    add the supplied declaration
    returns embedding, changed, completed

provideCandidate(embedding: Embedding, address: String, format: Format, width: Number, order: Number) : returns (offer: Offer, embedding: Embedding, arrived: Number, changed: Flag, completed: Flag)
  where embedding is not Text
  then
    refuses INVALID_TEXT "Subjects, identities, and alternative text must be well-formed text; alternative text must contain no null character."
  where embedding is not present
  then
    refuses EMBEDDING_NOT_FOUND "There is no such embedding."
  where address is not an Address
  then
    refuses INVALID_ADDRESS "Image addresses must be safe site-absolute srcset addresses."
  where format is not a canonical Format
  then
    refuses INVALID_FORMAT "Image format must be one of the canonical supported formats."
  where width is not a positive safe integer, or exceeds the intrinsic width
  then
    refuses INVALID_WIDTH "Offer width must be a positive safe integer no greater than the intrinsic width."
  where order is not a nonnegative safe integer
  then
    refuses INVALID_ORDER "Offer order must be a nonnegative safe integer."
  where this address already has the same format, width, and order
  then
    produce its offer and arrived count, changed false, and completed false
    returns offer, embedding, arrived, changed, completed
  where the embedding is complete and the offer is new or changed
  then
    refuses EMBEDDING_COMPLETE "A completed embedding cannot accept a changed or additional offer."
  where address is the original address, or format and width duplicate another candidate
  then
    refuses OFFER_CONFLICT "An address or format-width candidate is already used by this embedding."
  where this address has different facts and the embedding is incomplete
  then
    replace that offer while retaining its identity
    produce offer and the unchanged arrived count, changed true, and completed false
    returns offer, embedding, arrived, changed, completed
  where this is a new distinct candidate and the embedding is incomplete
  then
    add it and return offer, the new arrived count, changed true, and whether this offer completed the embedding
    returns offer, embedding, arrived, changed, completed

withdraw(subject: String) : returns (embedding: Embedding, count: Number)
  where subject is not Text
  then
    refuses INVALID_TEXT "Subjects, identities, and alternative text must be well-formed text; alternative text must contain no null character."
  where subject has no embedding
  then
    refuses EMBEDDING_NOT_FOUND "There is no such embedding."
  where subject has an embedding
  then
    remove it and all its offers
    produce embedding and how many derived offers were removed
    returns embedding, count
```

## Queries

```queries
_embedding (embedding: Embedding) : optional (subject: String, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)
  Returns no row for an unknown or non-Text Embedding. `complete` is the
  current completion level.

_for (subject: String) : optional (embedding: Embedding, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)
  Returns no row for an unknown or non-Text Subject. `complete` is the current
  completion level.

_offers (embedding: Embedding) : many (offer: Offer, address: String, format: Format, width: Number, order: Number)
  Returns no rows for an unknown or non-Text Embedding. Lists derived offers by
  `order`, then `format`, `width`, and `address`.

_markup (embedding: Embedding) : optional (markup: String)
  Returns no row for an unknown, non-Text, or incomplete Embedding. For a
  complete Embedding, returns one `picture` element. The declared original is
  the `img` `src` and reserves a candidate at its intrinsic width in its
  declared format. Derived candidates in that format at other widths join the
  original in `srcset`; other format groups become `source` elements. Groups
  use their least offered order, then format, while the original-format
  fallback is always last. Widths ascend within each group, followed by order
  and address as deterministic tie-breakers.
```
