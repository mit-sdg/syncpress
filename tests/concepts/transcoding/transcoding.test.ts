import { createHash } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import { expect, spyOn, test } from "bun:test";
import sharp from "sharp";
import { RenditionCache } from "@concepts/transcoding/cache.ts";
import { transcoding as transcodingRegistration } from "@concepts/transcoding/registry.ts";
import {
  GenerateOriginalNotFound, GeneratePolicyNotConfigured, IngestInvalidContent, TranscodingConcept, type ImageFormat,
} from "@concepts/transcoding/transcoding.ts";

function requireIngested(result: Awaited<ReturnType<TranscodingConcept["ingest"]>>) {
  const { original, digest, format, width, height, animated, changed } = result;
  if (result.status !== "ingested" || original === undefined || digest === undefined || format === undefined || width === undefined ||
    height === undefined || animated === undefined || changed === undefined) throw new Error(result.detail);
  return { ...result, original, digest, format, width, height, animated, changed };
}

function generate(concept: TranscodingConcept, { original, widths, formats }: {
  original: string; widths: number[]; formats: string[];
}) {
  expect(concept.configurePolicy({ widths, formats }).status).toBe("configured");
  return concept.generateRenditions({ original });
}

function invalid(result: unknown, code: string) {
  expect(result).toEqual({ status: "invalid", code, detail: expect.any(String) });
}

function sha256(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}

async function still(format: ImageFormat, width = 12, height = 8): Promise<Uint8Array> {
  const image = sharp({ create: { width, height, channels: 4, background: { r: 38, g: 90, b: 147, alpha: 0.75 } } });
  switch (format) {
    case "avif": return new Uint8Array(await image.avif().toBuffer());
    case "gif": return new Uint8Array(await image.gif().toBuffer());
    case "jpeg": return new Uint8Array(await image.jpeg().toBuffer());
    case "png": return new Uint8Array(await image.png().toBuffer());
    case "webp": return new Uint8Array(await image.webp().toBuffer());
  }
}

async function orientedJpeg(): Promise<Uint8Array> {
  return new Uint8Array(await sharp({ create: { width: 40, height: 20, channels: 3, background: "red" } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer());
}

async function animation(format: "gif" | "webp", width = 8, height = 6): Promise<Uint8Array> {
  const channels = 4;
  const frameSize = width * height * channels;
  const raw = Buffer.alloc(frameSize * 2);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    raw[pixel * channels] = 255;
    raw[pixel * channels + 3] = 255;
  }
  for (let pixel = width * height; pixel < width * height * 2; pixel += 1) {
    raw[pixel * channels + 1] = 255;
    raw[pixel * channels + 3] = 255;
  }
  const image = sharp(raw, { raw: { width, height: height * 2, channels, pageHeight: height } });
  return new Uint8Array(await (format === "gif"
    ? image.gif({ loop: 2, delay: [40, 80], keepDuplicateFrames: true })
    : image.webp({ loop: 2, delay: [40, 80] })).toBuffer());
}

function actualFormat(metadata: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>): ImageFormat | undefined {
  if (metadata.format === "heif" && metadata.compression === "av1") return "avif";
  if (metadata.format === "gif" || metadata.format === "jpeg" || metadata.format === "png" || metadata.format === "webp") return metadata.format;
  return undefined;
}

test("admits every supported raster source and fully rejects corrupt or unsupported input", async () => {
  for (const format of ["png", "jpeg", "webp", "gif", "avif"] as const) {
    const transcoding = new TranscodingConcept({ cacheDirectory: null });
    const content = await still(format);
    const admitted = requireIngested(await transcoding.ingest({ subject: format, content }));
    expect(admitted).toMatchObject({ digest: sha256(content), format, width: 12, height: 8, animated: false, changed: true });
    expect(admitted.digest).toMatch(/^[0-9a-f]{64}$/);
    expect(await transcoding.ingest({ subject: format, content })).toEqual({ ...admitted, changed: false });
  }

  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  invalid(await transcoding.ingest({ subject: "text", content: new TextEncoder().encode("not an image") }), "UNREADABLE_IMAGE");
  invalid(await transcoding.ingest({
    subject: "vector",
    content: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8"><rect width="12" height="8"/></svg>'),
  }), "UNSUPPORTED_SOURCE_FORMAT");
  await expect(transcoding.ingest({ subject: "bad-bytes", content: "not bytes" as unknown as Uint8Array })).rejects.toThrow(IngestInvalidContent);

  const jpeg = await still("jpeg", 100, 100);
  const truncated = jpeg.slice(0, -1);
  expect((await sharp(truncated).metadata()).format).toBe("jpeg");
  invalid(await transcoding.ingest({ subject: "truncated", content: truncated }), "UNREADABLE_IMAGE");
  expect(transcoding._original({ subject: "truncated" })).toEqual([]);
});

test("uses displayed EXIF dimensions and physically orients generated pixels", async () => {
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const content = await orientedJpeg();
  const admitted = requireIngested(await transcoding.ingest({ subject: "portrait", content }));
  expect(admitted).toMatchObject({ format: "jpeg", width: 20, height: 40, animated: false });

  expect(await generate(transcoding, { original: admitted.original, widths: [20, 10], formats: ["webp", "original"] })).toEqual({
    status: "generated",
    original: admitted.original,
    count: 4,
    derived: 3,
    changed: true,
  });
  const renditions = transcoding._renditions({ original: admitted.original });
  expect(renditions.map(({ width, height, format, order }) => ({ width, height, format, order }))).toEqual([
    { width: 10, height: 20, format: "webp", order: 0 },
    { width: 20, height: 40, format: "webp", order: 1 },
    { width: 10, height: 20, format: "jpeg", order: 2 },
    { width: 20, height: 40, format: "jpeg", order: 3 },
  ]);

  for (const rendition of renditions.slice(0, -1)) {
    const metadata = await sharp(rendition.content).metadata();
    expect(metadata).toMatchObject({ width: rendition.width, height: rendition.height });
    expect(metadata.orientation).toBeUndefined();
  }
  const fallback = renditions.at(-1)!;
  expect(fallback.content).toEqual(content);
  expect(fallback.digest).toBe(admitted.digest);
  expect(fallback.fallback).toBe(true);
  expect(fallback.name).toBe(`${admitted.digest}.jpg`);
  expect(renditions.slice(0, -1).every(({ fallback }) => !fallback)).toBe(true);
  expect(await sharp(fallback.content).metadata()).toMatchObject({ width: 40, height: 20, orientation: 6 });
});

test("normalizes ordering and aliases, prevents upscale, and always ends with an original fallback", async () => {
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await transcoding.ingest({ subject: "ordering", content: await still("png", 90, 60) }));
  const first = await generate(transcoding, {
    original: admitted.original,
    widths: [60, 30, 60, 120],
    formats: ["jpg", "avif", "jpeg", "original", "avif"],
  });
  expect(first).toEqual({ status: "generated", original: admitted.original, count: 7, derived: 6, changed: true });
  expect(transcoding._renditions({ original: admitted.original }).map(({ width, format, order, fallback }) => ({ width, format, order, fallback }))).toEqual([
    { width: 30, format: "jpeg", order: 0, fallback: false },
    { width: 60, format: "jpeg", order: 1, fallback: false },
    { width: 30, format: "avif", order: 2, fallback: false },
    { width: 60, format: "avif", order: 3, fallback: false },
    { width: 30, format: "png", order: 4, fallback: false },
    { width: 60, format: "png", order: 5, fallback: false },
    { width: 90, format: "png", order: 6, fallback: true },
  ]);
  expect(await generate(transcoding, {
    original: admitted.original,
    widths: [120, 30, 60],
    formats: ["jpeg", "avif", "original"],
  })).toEqual({ status: "generated", original: admitted.original, count: 7, derived: 6, changed: false });

  const removed = transcoding._renditions({ original: admitted.original })[1]!.rendition;
  expect(await generate(transcoding, { original: admitted.original, widths: [45], formats: ["avif"] })).toEqual({
    status: "generated",
    original: admitted.original,
    count: 3,
    derived: 2,
    changed: true,
  });
  expect(transcoding._rendition({ rendition: removed })).toEqual([]);

  const small = new TranscodingConcept({ cacheDirectory: null });
  const smallOriginal = requireIngested(await small.ingest({ subject: "small", content: await still("png", 20, 10) }));
  expect(await generate(small, { original: smallOriginal.original, widths: [480, 960], formats: ["avif", "webp"] })).toEqual({
    status: "generated",
    original: smallOriginal.original,
    count: 1,
    derived: 0,
    changed: true,
  });
  expect(small._renditions({ original: smallOriginal.original })).toMatchObject([
    { width: 20, height: 10, format: "png", order: 0, digest: smallOriginal.digest, fallback: true },
  ]);
  expect(await generate(small, { original: smallOriginal.original, widths: [], formats: [] })).toEqual({
    status: "generated",
    original: smallOriginal.original,
    count: 1,
    derived: 0,
    changed: false,
  });
});

test("reports stable intrinsic rendition facts and collision-resistant suggested names", async () => {
  const content = await still("png", 12, 8);
  const first = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await first.ingest({ subject: "facts", content }));
  await generate(first, { original: admitted.original, widths: [6], formats: ["avif", "gif", "jpg", "png", "webp"] });
  const renditions = first._renditions({ original: admitted.original });
  expect(renditions.map(({ format }) => format)).toEqual(["avif", "gif", "jpeg", "webp", "png", "png"]);
  expect(new Set(renditions.map(({ name }) => name)).size).toBe(renditions.length);
  expect(renditions.filter(({ fallback }) => fallback)).toEqual([renditions.at(-1)!]);

  const expectedFacts = {
    avif: ["avif", "image/avif"],
    gif: ["gif", "image/gif"],
    jpeg: ["jpg", "image/jpeg"],
    png: ["png", "image/png"],
    webp: ["webp", "image/webp"],
  } as const;
  for (const rendition of renditions) {
    const metadata = await sharp(rendition.content, { animated: true }).metadata();
    expect(actualFormat(metadata)).toBe(rendition.format);
    expect(metadata.mediaType).toBe(rendition.mediaType);
    expect([metadata.width, metadata.pageHeight ?? metadata.height]).toEqual([rendition.width, rendition.height]);
    expect([rendition.extension, rendition.mediaType]).toEqual([...expectedFacts[rendition.format]]);
    expect(rendition.digest).toBe(sha256(rendition.content));
    expect(rendition.digest).toMatch(/^[0-9a-f]{64}$/);
    expect(rendition.name).toBe(`${rendition.digest}.${rendition.extension}`);
    expect(first._rendition({ rendition: rendition.rendition })).toEqual([{
      original: admitted.original,
      width: rendition.width,
      height: rendition.height,
      format: rendition.format,
      animated: rendition.animated,
      order: rendition.order,
      digest: rendition.digest,
      extension: rendition.extension,
      name: rendition.name,
      mediaType: rendition.mediaType,
      fallback: rendition.fallback,
    }]);
  }
  expect(renditions.at(-1)!.content).toEqual(content);

  const second = new TranscodingConcept({ cacheDirectory: null });
  const equivalent = requireIngested(await second.ingest({ subject: "facts", content }));
  await generate(second, { original: equivalent.original, widths: [6], formats: ["avif", "gif", "jpg", "png", "webp"] });
  expect(second._renditions({ original: equivalent.original })).toEqual(renditions);

  const otherSubject = requireIngested(await second.ingest({ subject: "same-bytes", content }));
  await generate(second, { original: otherSubject.original, widths: [6], formats: ["avif", "gif", "jpg", "png", "webp"] });
  expect(second._renditions({ original: otherSubject.original }).map(({ name }) => name)).toEqual(
    renditions.map(({ name }) => name),
  );
});

test("copies source and rendition bytes at every boundary", async () => {
  const supplied = Buffer.from(await still("png", 10, 5));
  const expected = Uint8Array.from(supplied);
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await transcoding.ingest({ subject: "clones", content: supplied }));
  supplied.fill(0);
  await generate(transcoding, { original: admitted.original, widths: [], formats: [] });

  const observed = transcoding._renditions({ original: admitted.original })[0]!;
  expect(observed.content).toEqual(expected);
  observed.content.fill(0);
  expect(transcoding._renditions({ original: admitted.original })[0]!.content).toEqual(expected);
});

test("validates and copies the whole policy before changing state", async () => {
  const t = new TranscodingConcept({ cacheDirectory: null });
  const { original } = requireIngested(await t.ingest({ subject: "validation", content: await still("png") }));
  const widths = [6, 3, 6];
  const formats = ["webp", "original", "jpg", "jpeg"];
  expect(t.configurePolicy({ widths, formats })).toEqual({ status: "configured", changed: true });
  const expected: ReturnType<TranscodingConcept["_policy"]> = [{ widths: [3, 6], formats: ["webp", "original", "jpeg"] }];
  expect(t._policy()).toEqual(expected);
  expect(t.configurePolicy({ widths: [3, 6], formats: ["webp", "original", "jpeg"] })).toEqual({ status: "configured", changed: false });
  widths[0] = 20;
  formats[0] = "jxl";
  t._policy()[0]!.widths.push(80);
  t._policy()[0]!.formats.reverse();
  await t.generateRenditions({ original });
  const before = t._renditions({ original });
  for (const widths of [[0], [-1], [1.5], [NaN], [Infinity], [Number.MAX_SAFE_INTEGER + 1], [6, 0], Array(2), "6", new Proxy([3], {})]) {
    invalid(t.configurePolicy({ widths, formats: ["webp"] }), "INVALID_WIDTHS");
  }
  for (const formats of [["jxl"], ["JPG"], [1], "webp", Array(1), ["constructor"], ["__proto__"]]) {
    invalid(t.configurePolicy({ widths: [6], formats }), "UNSUPPORTED_FORMAT");
  }
  expect(t._policy()).toEqual(expected);
  expect(await t.generateRenditions({ original })).toEqual({ status: "generated", original, count: 7, derived: 6, changed: false });
  expect(t._renditions({ original })).toEqual(before);
});

test("preserves animated GIF frames, timing, and loop while skipping static formats", async () => {
  const content = await animation("gif");
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await transcoding.ingest({ subject: "animation", content }));
  expect(admitted).toMatchObject({ format: "gif", width: 8, height: 6, animated: true });

  expect(await generate(transcoding, {
    original: admitted.original,
    widths: [8, 4, 20],
    formats: ["avif", "png", "webp", "gif", "original"],
  })).toEqual({ status: "generated", original: admitted.original, count: 4, derived: 3, changed: true });
  const renditions = transcoding._renditions({ original: admitted.original });
  expect(renditions.map(({ width, height, format, animated, order }) => ({ width, height, format, animated, order }))).toEqual([
    { width: 4, height: 3, format: "webp", animated: true, order: 0 },
    { width: 8, height: 6, format: "webp", animated: true, order: 1 },
    { width: 4, height: 3, format: "gif", animated: true, order: 2 },
    { width: 8, height: 6, format: "gif", animated: true, order: 3 },
  ]);
  for (const rendition of renditions) {
    expect(await sharp(rendition.content, { animated: true }).metadata()).toMatchObject({
      pages: 2,
      pageHeight: rendition.height,
      loop: 2,
      delay: [40, 80],
    });
  }
  expect(renditions.at(-1)!.content).toEqual(content);
  expect(renditions.map(({ fallback }) => fallback)).toEqual([false, false, false, true]);
  expect(await generate(transcoding, {
    original: admitted.original,
    widths: [4, 8],
    formats: ["avif", "png", "webp", "original"],
  })).toEqual({ status: "generated", original: admitted.original, count: 4, derived: 3, changed: false });
});

test("preserves WebP animation facts during resize and WebP-to-GIF conversion", async () => {
  const t = new TranscodingConcept({ cacheDirectory: null });
  const content = await animation("webp", 12, 6);
  const { original, animated } = requireIngested(await t.ingest({ subject: "webp", content }));
  expect(animated).toBe(true);
  expect(await generate(t, { original, widths: [8], formats: ["gif"] })).toEqual({
    status: "generated", original, count: 3, derived: 2, changed: true,
  });
  const rows = t._renditions({ original });
  expect(rows.map(({ format, width, height }) => ({ format, width, height }))).toEqual([
    { format: "gif", width: 8, height: 4 }, { format: "webp", width: 8, height: 4 }, { format: "webp", width: 12, height: 6 },
  ]);
  for (const { content } of rows) {
    expect(await sharp(content, { animated: true }).metadata()).toMatchObject({ pages: 2, loop: 2, delay: [40, 80] });
  }
});

function apngBytes(laterFrame: Uint8Array): Buffer {
  const numbers = (...items: number[]) => {
    const bytes = Buffer.alloc(items.length * 4);
    items.forEach((item, i) => bytes.writeUInt32BE(item, i * 4));
    return bytes;
  };
  const chunk = (type: string, bytes: Uint8Array) => {
    const payload = Buffer.concat([Buffer.from(type), bytes]);
    return Buffer.concat([numbers(bytes.length), payload, numbers(crc32(payload))]);
  };
  const frame = (sequence: number, milliseconds: number, width: number, x: number) => {
    const timing = Buffer.alloc(6);
    timing.writeUInt16BE(milliseconds, 0);
    timing.writeUInt16BE(1000, 2);
    return chunk("fcTL", Buffer.concat([numbers(sequence, width, 1, x, 0), timing]));
  };
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.concat([numbers(2, 1), Buffer.from([8, 2, 0, 0, 0])])),
    chunk("acTL", numbers(2, 2)),
    frame(0, 40, 2, 0),
    chunk("IDAT", deflateSync(new Uint8Array([0, 255, 0, 0, 255, 0, 0]))),
    frame(1, 80, 1, 1),
    chunk("fdAT", Buffer.concat([numbers(2), laterFrame])),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

test("decodes APNG animation, keeps its exact fallback, and rejects corrupt later frames", async () => {
  const content = apngBytes(deflateSync(new Uint8Array([0, 0, 255, 0])));
  const t = new TranscodingConcept({ cacheDirectory: null });
  const admitted = await t.ingest({ subject: "apng", content });
  expect(admitted).toMatchObject({ status: "ingested", format: "png", animated: true, width: 2, height: 1 });
  const { original } = requireIngested(admitted);
  expect(await generate(t, { original, widths: [1, 2], formats: ["webp", "gif", "png"] })).toEqual({
    status: "generated", original, count: 5, derived: 4, changed: true,
  });
  const rows = t._renditions({ original });
  expect(rows.at(-1)).toMatchObject({ fallback: true, content: Uint8Array.from(content) });
  for (const { content } of rows.slice(0, -1)) {
    expect(await sharp(content, { animated: true }).metadata()).toMatchObject({ pages: 2, loop: 2, delay: [40, 80] });
  }
  const fullGif = rows.find(({ format, width }) => format === "gif" && width === 2)!;
  const decoded = await sharp(fullGif.content, { animated: true }).removeAlpha().raw().toBuffer();
  expect([...decoded]).toEqual([255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 255, 0]);
  invalid(await t.ingest({ subject: "apng", content: apngBytes(Buffer.from("not deflate")) }), "UNREADABLE_IMAGE");
  expect(t._original({ subject: "apng" })[0]!.original).toBe(original);
  expect(t._renditions({ original })).toEqual(rows);
});

test("regenerates a cached PNG with a decodable default image but corrupt later APNG frame", async () => {
  const content = await still("png", 4, 2);
  const corrupt = apngBytes(Buffer.from("not deflate"));
  const t = new TranscodingConcept({ cacheDirectory: null });
  const { original } = requireIngested(await t.ingest({ subject: "still", content }));
  expect(await sharp(corrupt, { failOn: "warning" }).raw().toBuffer()).toHaveLength(6);
  invalid(await t.ingest({ subject: "bad", content: corrupt }), "UNREADABLE_IMAGE");

  const cache = spyOn(RenditionCache.prototype, "read").mockResolvedValue(corrupt);
  try {
    expect(await generate(t, { original, widths: [2], formats: ["png"] })).toEqual({
      status: "generated", original, count: 2, derived: 1, changed: true,
    });
    expect(cache).toHaveBeenCalledTimes(1);
    const [derived, fallback] = t._renditions({ original });
    expect(derived).toMatchObject({ format: "png", animated: false, fallback: false, width: 2, height: 1 });
    expect(derived!.digest).not.toBe(sha256(corrupt));
    expect(fallback).toMatchObject({ fallback: true, content });
  } finally {
    cache.mockRestore();
  }
});

test("failed rendering is atomic and reports failure as data", async () => {
  const content = new Uint8Array(await sharp({ create: { width: 70_000, height: 1, channels: 3, background: "red" } }).png().toBuffer());
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await transcoding.ingest({ subject: "too-wide-for-gif", content }));
  await generate(transcoding, { original: admitted.original, widths: [], formats: [] });
  const before = transcoding._renditions({ original: admitted.original });

  for (let attempt = 0; attempt < 2; attempt += 1) {
    expect(await generate(transcoding, { original: admitted.original, widths: [70_000], formats: ["gif"] })).toEqual({
      status: "failed", original: admitted.original, code: "RENDITION_FAILED", detail: expect.any(String),
    });
    expect(transcoding._renditions({ original: admitted.original })).toEqual(before);
  }
});

test("replacement and removeSource remove every stale identity and preserve collision-safe identities", async () => {
  const firstContent = await still("png", 12, 8);
  const secondContent = await still("png", 13, 8);
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const first = requireIngested(await transcoding.ingest({ subject: "a:b", content: firstContent }));
  await generate(transcoding, { original: first.original, widths: [6], formats: ["webp"] });
  const staleRendition = transcoding._renditions({ original: first.original })[0]!.rendition;

  const replacement = requireIngested(await transcoding.ingest({ subject: "a:b", content: secondContent }));
  expect(replacement).toMatchObject({ changed: true, width: 13 });
  expect(replacement.original).not.toBe(first.original);
  expect(transcoding._renditions({ original: first.original })).toEqual([]);
  expect(transcoding._rendition({ rendition: staleRendition })).toEqual([]);
  await expect(generate(transcoding, { original: first.original, widths: [], formats: [] })).rejects.toThrow(GenerateOriginalNotFound);

  const other = requireIngested(await transcoding.ingest({ subject: "a", content: secondContent }));
  expect(other.original).not.toBe(replacement.original);
  expect(transcoding.removeSource({ subject: "a:b" })).toEqual({ subject: "a:b", count: 1 });
  expect(transcoding._original({ subject: "a:b" })).toEqual([]);
  expect(transcoding.removeSource({ subject: "a:b" })).toEqual({ subject: "a:b", count: 0 });

  const restored = requireIngested(await transcoding.ingest({ subject: "a:b", content: secondContent }));
  expect(restored.original).toBe(replacement.original);
  const equivalent = await new TranscodingConcept({ cacheDirectory: null }).ingest({ subject: "a:b", content: secondContent });
  expect(equivalent.original).toBe(replacement.original);
});

test("a failed replacement leaves the current original and renditions intact", async () => {
  const transcoding = new TranscodingConcept({ cacheDirectory: null });
  const admitted = requireIngested(await transcoding.ingest({ subject: "atomic-admit", content: await still("png") }));
  await generate(transcoding, { original: admitted.original, widths: [6], formats: ["webp"] });
  const before = transcoding._renditions({ original: admitted.original });
  const jpeg = await still("jpeg", 100, 100);

  invalid(await transcoding.ingest({ subject: "atomic-admit", content: jpeg.slice(0, -1) }), "UNREADABLE_IMAGE");
  expect(transcoding._original({ subject: "atomic-admit" })).toMatchObject([{ original: admitted.original, digest: admitted.digest }]);
  expect(transcoding._renditions({ original: admitted.original })).toEqual(before);
});

test("empty and unconfigured policy, declared refusal precedence, and exact registry mappings", async () => {
  expect(TranscodingConcept.length).toBe(0);
  const t = new TranscodingConcept();
  expect(t._policy()).toEqual([]);
  expect(t._original({ subject: "unknown" })).toEqual([]);
  expect(t._rendition({ rendition: "unknown" })).toEqual([]);
  expect(t._renditions({ original: "unknown" })).toEqual([]);
  await expect(t.generateRenditions({ original: "unknown" })).rejects.toThrow(GeneratePolicyNotConfigured);
  invalid(t.configurePolicy({ widths: [0], formats: ["jxl"] }), "INVALID_WIDTHS");
  expect(t._policy()).toEqual([]);
  expect(t.configurePolicy({ widths: [], formats: [] })).toEqual({ status: "configured", changed: true });
  await expect(t.generateRenditions({ original: "unknown" })).rejects.toThrow(GenerateOriginalNotFound);
  expect(transcodingRegistration.refusals).toEqual({
    INGEST_INVALID_CONTENT: IngestInvalidContent,
    GENERATE_POLICY_NOT_CONFIGURED: GeneratePolicyNotConfigured,
    GENERATE_ORIGINAL_NOT_FOUND: GenerateOriginalNotFound,
  });
  expect(transcodingRegistration.specification.actions.flatMap(({ refusals }) => refusals.map(({ code, message }) => [code, message]))).toEqual([
    ["INGEST_INVALID_CONTENT", "Image content must be bytes."],
    ["GENERATE_POLICY_NOT_CONFIGURED", "An image rendition policy must be configured first."],
    ["GENERATE_ORIGINAL_NOT_FOUND", "There is no such ingested image."],
  ]);
});

test("concurrent ingest or generation does not resurrect a removed image or duplicate a commit", async () => {
  const t = new TranscodingConcept({ cacheDirectory: null });
  const content = await still("png");
  const input = { subject: "race", content };
  const [one, two] = (await Promise.all([t.ingest(input), t.ingest(input)])).map(requireIngested);
  expect(one!.original).toBe(two!.original);
  expect([one!.changed, two!.changed].sort()).toEqual([false, true]);
  const { original } = one!;
  t.configurePolicy({ widths: [3], formats: ["webp"] });
  const outputs = await Promise.all([t.generateRenditions({ original }), t.generateRenditions({ original })]);
  expect(outputs.map(({ changed }) => changed).sort()).toEqual([false, true]);
  const old = t._renditions({ original });
  t.configurePolicy({ widths: [4], formats: ["webp"] });
  const pending = t.generateRenditions({ original });
  expect(t.removeSource({ subject: "race" })).toEqual({ subject: "race", count: 1 });
  await expect(pending).rejects.toThrow(GenerateOriginalNotFound);
  expect(t._renditions({ original })).toEqual([]);
  for (const { rendition } of old) expect(t._rendition({ rendition })).toEqual([]);
});
