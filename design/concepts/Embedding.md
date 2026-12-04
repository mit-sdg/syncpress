# Embedding

## Purpose

Assemble one safe responsive HTML `<picture>` element for an opaque image
reference from a required original fallback and promised derived format/width
offers, releasing markup only once every expected offer has arrived, rather than
transcoding image bytes or scanning and rewriting HTML documents.

## Principle

Ada declares an embedding for an image reference with original `/hero.jpg`
(`1200x800`), alternative text, safe attributes, and two expected derived
offers. Until both offers arrive, `_markup` answers no row. As each staged
derived offer arrives (in any order), Embedding validates its site-absolute
`srcset` address and width, ignores identical repeats, and on the second offer
marks the embedding complete so `_markup` emits `<picture>` with `<source>`
elements ordered by format and ascending width and `<img ... loading="lazy"
decoding="async">` last. After completion, changed or extra offers are refused.

## Types

```types
external Subject
  Opaque identity of the scanned image reference receiving responsive `<picture>` markup.

opaque Format
  One of `"avif"`, `"gif"`, `"heif"`, `"jpeg"`, `"jxl"`, `"png"`, `"tiff"`, or `"webp"`, mapping to standard `image/<format>` media types.

opaque Attributes
  A plain or null-prototype mapping of own enumerable well-formed Unicode text data properties with no null characters. Declaration retains only lowercase `class`, `crossorigin`, `dir`, `fetchpriority`, `id`, `lang`, `referrerpolicy`, `role`, `sizes`, `title`, `aria-*`, and `data-*` (checking standard lowercase values for enumerated attributes) and omits event handlers, `style`, and all other attributes.

opaque DeclareStatus
  One of `"declared"` or `"invalid"`.

opaque OfferStatus
  One of `"provided"` or `"invalid"`.
```

## State

```state
a set of Embeddings with
  a unique subject Subject
  an alternative String
  a width Number
  a height Number
  an expects Number
  an original String
  an originalFormat Format
  an attributes Attributes

a set of Offers with
  an embedding Embedding
  an address String
  a format Format
  a width Number
  an order Number
  unique embedding and address
  unique embedding and format and width

Rule: stable-identities: Embedding identity is deterministically derived from `subject`, and Offer identity from `(embedding, address)`, surviving replacement and withdraw-then-declare.
Rule: srcset-address: Every original and offer `address` is a nonempty site-absolute well-formed Unicode string starting with one `/`, with no raw ASCII whitespace, control chars, comma, quote, angle bracket, backtick, or backslash, and valid `%HH` escapes.
Rule: html-serialization: Completed `<picture>` markup replaces authored `src`, `srcset`, `width`, `height`, `alt`, `loading`, and `decoding`, HTML-escapes every attribute and address, emits `loading="lazy"` and `decoding="async"`, preserves allowed attributes in ascending UTF-8 name order, copies preserved `sizes` onto every `<source>`, places alternative formats before the original-format `<img>` fallback, and orders widths ascending within each format group.
```

## Actions

```actions
declare (subject: Subject, alternative: String, width: Number, height: Number, expects: Number, original: String, originalFormat: Format, attributes: Attributes) : returns (status: DeclareStatus, embedding?: Embedding, changed?: Flag, completed?: Flag, code?: String, detail?: String)
  where alternative is not well-formed text or contains a null character
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_TEXT and detail
    returns status, embedding, changed, completed, code, detail
  where alternative is valid and (width or height is not a positive safe integer)
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_DIMENSION and detail
    returns status, embedding, changed, completed, code, detail
  where alternative, width, and height are valid and expects is not a nonnegative safe integer
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_COUNT and detail
    returns status, embedding, changed, completed, code, detail
  where alternative, width, height, and expects are valid and original is not a safe site-absolute srcset address
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_ADDRESS and detail
    returns status, embedding, changed, completed, code, detail
  where alternative, width, height, expects, and original are valid and originalFormat is not a canonical Format
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_FORMAT and detail
    returns status, embedding, changed, completed, code, detail
  where all prior fields are valid and attributes is not a valid plain text attribute record
  then
    leave Embeddings unchanged and set status to invalid with code INVALID_ATTRIBUTES and detail
    returns status, embedding, changed, completed, code, detail
  where all inputs are valid and an Embedding for subject already matches all normalized declaration fields
  then
    retain that Embedding and its Offers with status declared, changed false, and completed false
    returns status, embedding, changed, completed, code, detail
  where all inputs are valid and no Embedding for subject matches all normalized declaration fields
  then
    replace any prior Embedding and Offers for subject with the normalized declaration, setting status declared, changed true, and completed true iff expects is 0
    returns status, embedding, changed, completed, code, detail

provideCandidate (embedding: Embedding, address: String, format: Format, width: Number, order: Number) : returns (status: OfferStatus, offer?: Offer, embedding: Embedding, arrived?: Number, changed?: Flag, completed?: Flag, code?: String, detail?: String)
  where embedding is not in Embeddings
  then
    refuses PROVIDE_EMBEDDING_NOT_FOUND "There is no such embedding."
  where embedding is in Embeddings, embedding is complete, and no Offer for (embedding, address) already matches format, width, and order
  then
    refuses PROVIDE_EMBEDDING_COMPLETE "A completed embedding cannot accept a changed or additional offer."
  where embedding is in Embeddings and incomplete and address is not a safe site-absolute srcset address
  then
    leave Offers unchanged and set status to invalid with code INVALID_ADDRESS and detail
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, address is valid, and format is not a canonical Format
  then
    leave Offers unchanged and set status to invalid with code INVALID_FORMAT and detail
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, address and format are valid, and (width is not a positive safe integer or exceeds embedding's intrinsic width)
  then
    leave Offers unchanged and set status to invalid with code INVALID_WIDTH and detail
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, address, format, and width are valid, and order is not a nonnegative safe integer
  then
    leave Offers unchanged and set status to invalid with code INVALID_ORDER and detail
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is in Embeddings and an Offer for (embedding, address) already matches format, width, and order
  then
    retain that Offer unchanged with status provided, arrived count, changed false, and completed false
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, all inputs are valid, no identical Offer matches, and (address equals embedding's original or (format, width) duplicates another Offer on embedding)
  then
    leave Offers unchanged and set status to invalid with code OFFER_CONFLICT and detail
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, all inputs are valid, no conflict exists, and an Offer for (embedding, address) has different facts
  then
    replace that Offer preserving its identity with status provided, unchanged arrived count, changed true, and completed false
    returns status, offer, embedding, arrived, changed, completed, code, detail
  where embedding is incomplete, all inputs are valid, no conflict exists, and no Offer exists for (embedding, address)
  then
    add the Offer, compute new arrived count, and set status provided, changed true, and completed true iff arrived equals embedding's expects
    returns status, offer, embedding, arrived, changed, completed, code, detail

withdraw (subject: Subject) : returns (embedding: Embedding, count: Number)
  where no Embedding exists for subject
  then
    refuses WITHDRAW_EMBEDDING_NOT_FOUND "There is no such embedding."
  where an Embedding exists for subject
  then
    remove the Embedding and all of its Offers as count
    returns embedding, count
```

## Queries

```queries
_embedding (embedding: Embedding) : optional (subject: Subject, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)
  answers the current state and completion flag for an exact Embedding identity
  answers no row when embedding is unknown or withdrawn

_for (subject: Subject) : optional (embedding: Embedding, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)
  answers the current Embedding state for subject
  answers no row when subject has no Embedding

_offers (embedding: Embedding) : many (offer: Offer, address: String, format: Format, width: Number, order: Number)
  answers every derived Offer on embedding
  answers no rows when embedding is unknown or has no Offers
  orders rows by order ascending, then format, width ascending, and address ascending UTF-8 byte order

_markup (embedding: Embedding) : optional (markup: String)
  answers the serialized responsive HTML picture element for a completed Embedding
  answers no row when embedding is unknown or incomplete
```
