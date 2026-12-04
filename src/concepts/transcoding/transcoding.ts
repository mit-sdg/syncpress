import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { arch, platform } from "node:process";
import { isProxy, isUint8Array } from "node:util/types";
import sharp from "sharp";
import { AnimatedPng } from "./apng.ts";
import { RenditionCache } from "./cache.ts";
import { deriveInParallel } from "./parallel.ts";

const UNREADABLE_IMAGE = "These bytes are not a fully readable image.";
const UNSUPPORTED_SOURCE_FORMAT = "The source image format is not supported.";
const INVALID_WIDTHS = "Widths must be an ordinary dense list of positive safe integers.";
const UNSUPPORTED_FORMAT = "Formats must be an ordinary dense list of supported and available format names.";
const RENDITION_FAILED = "A requested image rendition could not be produced.";

export class IngestInvalidContent extends Error {
  constructor() { super("Image content must be bytes."); }
}
export class GenerateOriginalNotFound extends Error {
  constructor() { super("There is no such ingested image."); }
}
export class GeneratePolicyNotConfigured extends Error {
  constructor() { super("An image rendition policy must be configured first."); }
}

class RenditionFailed extends Error {}

export type ImageFormat = "avif" | "gif" | "jpeg" | "png" | "webp";
type PolicyFormat = ImageFormat | "original";
type Policy = { widths: number[]; formats: PolicyFormat[] };
type ConfigureOutcome = { status: "configured" | "invalid"; changed?: boolean; code?: string; detail?: string };
type Admission = Pick<Original, "original" | "digest" | "format" | "width" | "height" | "animated">;
type IngestOutcome = {
  status: "ingested" | "invalid"; original?: string; digest?: string; format?: ImageFormat; width?: number; height?: number; animated?: boolean;
  changed?: boolean; code?: string; detail?: string;
};
type GenerateOutcome = {
  status: "generated" | "failed"; original: string; count?: number; derived?: number; changed?: boolean; code?: string; detail?: string;
};

type Metadata = Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
type Extension = "avif" | "gif" | "jpg" | "png" | "webp";
type MediaType = `image/${ImageFormat}`;
type FormatFacts = { extension: Extension; mediaType: MediaType };
type Original = {
  original: string;
  subject: string;
  content: Uint8Array;
  digest: string;
  format: ImageFormat;
  width: number;
  height: number;
  animated: boolean;
  frames: number;
  loop: number;
  delay: number[];
  apng?: AnimatedPng;
  orientation?: number;
};
type Rendition = {
  rendition: string;
  original: string;
  width: number;
  height: number;
  format: ImageFormat;
  animated: boolean;
  order: number;
  content: Uint8Array;
  digest: string;
  extension: Extension;
  name: string;
  mediaType: MediaType;
  fallback: boolean;
};
type Plan = Pick<Rendition, "width" | "format" | "order"> & { exactOriginal: boolean };

// Bump the recipe when resize, encoding, or verification rules change. Codec
// versions and platform are part of the key so upgrades cannot reuse old bytes.
const RENDITION_RECIPE = 2;
const CODECS = [platform, arch, Object.entries(sharp.versions).sort(([left], [right]) => left.localeCompare(right))];
const MAX_RENDITION_WORKERS = 4;
const PARALLEL_SOURCE_PIXELS = 16_000_000;

const factsByFormat: Record<ImageFormat, FormatFacts> = {
  avif: { extension: "avif", mediaType: "image/avif" },
  gif: { extension: "gif", mediaType: "image/gif" },
  jpeg: { extension: "jpg", mediaType: "image/jpeg" },
  png: { extension: "png", mediaType: "image/png" },
  webp: { extension: "webp", mediaType: "image/webp" },
};

const formatAliases: Readonly<Record<string, ImageFormat | "original">> = {
  avif: "avif",
  gif: "gif",
  jpeg: "jpeg",
  jpg: "jpeg",
  original: "original",
  png: "png",
  webp: "webp",
};

function digest(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function copyBytes(content: unknown): Uint8Array {
  if (!isUint8Array(content)) throw new IngestInvalidContent();
  try {
    return new Uint8Array(content);
  } catch {
    throw new IngestInvalidContent();
  }
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function isDensePlainArray(value: unknown): value is unknown[] {
  try {
    if (!Array.isArray(value) || isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return false;
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizedWidths(widths: unknown): number[] | undefined {
  if (!isDensePlainArray(widths)) return undefined;
  const unique = new Set<number>();
  for (const width of widths) {
    if (typeof width !== "number" || !Number.isSafeInteger(width) || width <= 0) return undefined;
    unique.add(width);
  }
  return [...unique].sort((left, right) => left - right);
}

function encoderAvailable(format: ImageFormat): boolean {
  const sharpFormat = format === "avif" ? sharp.format.heif : sharp.format[format];
  if (sharpFormat?.output.buffer !== true) return false;
  return format !== "avif" || sharpFormat.output.alias?.includes("avif") === true;
}

function normalizedFormats(formats: unknown): PolicyFormat[] | undefined {
  if (!isDensePlainArray(formats)) return undefined;
  const unique = new Set<PolicyFormat>();
  for (const requested of formats) {
    if (typeof requested !== "string" || !Object.hasOwn(formatAliases, requested)) return undefined;
    const format = formatAliases[requested]!;
    if (format !== "original" && !encoderAvailable(format)) return undefined;
    unique.add(format);
  }
  return [...unique];
}

function canonicalFormat(metadata: Metadata): ImageFormat | undefined {
  if (metadata.format === "heif" && metadata.compression === "av1" && metadata.mediaType === "image/avif") return "avif";
  if (metadata.format === "gif" || metadata.format === "jpeg" || metadata.format === "png" || metadata.format === "webp") return metadata.format;
  return undefined;
}

function displayedDimensions(metadata: Metadata): { width: number; height: number } | undefined {
  if (!Number.isSafeInteger(metadata.width) || metadata.width! <= 0) return undefined;
  const frames = metadata.pages ?? 1;
  if (!Number.isSafeInteger(frames) || frames <= 0) return undefined;
  const frameHeight = frames > 1 ? metadata.pageHeight : metadata.height;
  if (!Number.isSafeInteger(frameHeight) || frameHeight! <= 0) return undefined;
  return metadata.orientation !== undefined && metadata.orientation >= 5 && metadata.orientation <= 8
    ? { width: frameHeight!, height: metadata.width! }
    : { width: metadata.width!, height: frameHeight! };
}

function originalIdentity(subject: string, sourceDigest: string): string {
  return `original:${JSON.stringify([subject, sourceDigest])}`;
}

function renditionIdentity(original: string, width: number, format: ImageFormat, contentDigest: string): string {
  return `rendition:${JSON.stringify([original, width, format, contentDigest])}`;
}

function preservesAnimation(original: Original, format: ImageFormat): boolean {
  if (!original.animated) return true;
  if ((format !== "gif" && format !== "webp") || original.loop > 0xffff) return false;
  const unit = format === "gif" ? 10 : 1;
  const maximum = format === "gif" ? 0xffff * unit : 0xff_ffff;
  return original.delay.length === original.frames &&
    original.delay.every((delay) => delay >= 0 && delay <= maximum && Number.isInteger(delay / unit));
}

function expectedHeight(original: Original, width: number): number {
  return Math.max(1, Math.round((original.height * width) / original.width));
}

function sameItems<T>(left: readonly T[], right: readonly T[] | undefined): boolean {
  return right !== undefined && left.length === right.length && left.every((value, index) => value === right[index]);
}

async function fullyDecode(content: Uint8Array, metadata: Metadata): Promise<AnimatedPng | undefined> {
  // Sharp decodes only the default PNG image, which may not be an animation frame.
  await sharp(content, { animated: true, failOn: "warning" }).raw().toBuffer();
  const apng = metadata.format === "png" ? AnimatedPng.parse(content) : undefined;
  await apng?.validate();
  return apng;
}

/** Derive factual, content-addressed image renditions without choosing publication locations. */
export class TranscodingConcept {
  readonly #originalsBySubject = new Map<string, Original>();
  readonly #originalsByID = new Map<string, Original>();
  readonly #renditionsByOriginal = new Map<string, Rendition[]>();
  readonly #renditionsByID = new Map<string, Rendition>();
  readonly #cache: RenditionCache;
  #policy: Policy | undefined;

  constructor({ cacheDirectory }: { cacheDirectory?: string | null } = {}) {
    this.#cache = new RenditionCache(cacheDirectory);
  }

  configurePolicy({ widths, formats }: { widths: unknown; formats: unknown }): ConfigureOutcome {
    const normalizedWidthList = normalizedWidths(widths);
    if (normalizedWidthList === undefined) return { status: "invalid", code: "INVALID_WIDTHS", detail: INVALID_WIDTHS };
    const normalizedFormatList = normalizedFormats(formats);
    if (normalizedFormatList === undefined) return { status: "invalid", code: "UNSUPPORTED_FORMAT", detail: UNSUPPORTED_FORMAT };

    if (sameItems(normalizedWidthList, this.#policy?.widths) && sameItems(normalizedFormatList, this.#policy?.formats)) {
      return { status: "configured", changed: false };
    }
    this.#policy = { widths: normalizedWidthList, formats: normalizedFormatList };
    return { status: "configured", changed: true };
  }

  async ingest({ subject, content }: { subject: string; content: Uint8Array }): Promise<IngestOutcome> {
    const nextContent = copyBytes(content);
    const nextDigest = digest(nextContent);
    const prior = this.#originalsBySubject.get(subject);
    if (prior?.digest === nextDigest && sameBytes(prior.content, nextContent)) return this.#admission(prior, false);

    let metadata: Metadata;
    try {
      metadata = await sharp(nextContent, { animated: true, failOn: "warning" }).metadata();
    } catch {
      return { status: "invalid", code: "UNREADABLE_IMAGE", detail: UNREADABLE_IMAGE };
    }
    const dimensions = displayedDimensions(metadata);
    if (dimensions === undefined) return { status: "invalid", code: "UNREADABLE_IMAGE", detail: UNREADABLE_IMAGE };

    let apng: AnimatedPng | undefined;
    try {
      apng = await fullyDecode(nextContent, metadata);
    } catch {
      return { status: "invalid", code: "UNREADABLE_IMAGE", detail: UNREADABLE_IMAGE };
    }
    const format = canonicalFormat(metadata);
    if (format === undefined) return { status: "invalid", code: "UNSUPPORTED_SOURCE_FORMAT", detail: UNSUPPORTED_SOURCE_FORMAT };

    const frames = apng?.frameCount ?? metadata.pages ?? 1;
    const original = originalIdentity(subject, nextDigest);
    const record: Original = {
      original,
      subject,
      content: nextContent,
      digest: nextDigest,
      format,
      width: dimensions.width,
      height: dimensions.height,
      animated: frames > 1,
      frames,
      loop: apng?.loops ?? metadata.loop ?? 0,
      delay: apng?.delays ?? [...(metadata.delay ?? [])],
      apng,
      orientation: metadata.orientation,
    };
    // Decode outside the commit; compare against the live record when it completes.
    const current = this.#originalsBySubject.get(subject);
    if (current?.digest === nextDigest && sameBytes(current.content, nextContent)) return this.#admission(current, false);
    if (current !== undefined) {
      this.#originalsByID.delete(current.original);
      this.#discardRenditions(current.original);
    }
    this.#originalsBySubject.set(subject, record);
    this.#originalsByID.set(original, record);
    return this.#admission(record, true);
  }

  async generateRenditions({ original }: { original: string }): Promise<GenerateOutcome> {
    for (;;) {
      const policy = this.#policy;
      if (policy === undefined) throw new GeneratePolicyNotConfigured();
      const source = this.#originalsByID.get(original);
      if (source === undefined) throw new GenerateOriginalNotFound();

      const plan = this.#plan(source, policy.widths, policy.formats);
      const current = this.#renditionsByOriginal.get(original) ?? [];
      if (this.#matches(current, plan)) return this.#renderResult(original, current, false);

      let renditions: Rendition[];
      try {
        renditions = await this.#derivePlan(source, plan);
      } catch (error) {
        if (this.#originalsByID.get(original) !== source || this.#policy !== policy) continue;
        const detail = error instanceof Error && error.message ? `${RENDITION_FAILED} ${error.message}` : RENDITION_FAILED;
        return { status: "failed", original, code: "RENDITION_FAILED", detail };
      }

      // Never attach stale work after a concurrent replacement, withdrawal or
      // policy change. Another generation may already have committed this plan.
      if (this.#originalsByID.get(original) !== source || this.#policy !== policy) continue;
      const latest = this.#renditionsByOriginal.get(original) ?? [];
      if (this.#matches(latest, plan)) return this.#renderResult(original, latest, false);

      this.#discardRenditions(original);
      this.#renditionsByOriginal.set(original, renditions);
      for (const rendition of renditions) this.#renditionsByID.set(rendition.rendition, rendition);
      return this.#renderResult(original, renditions, true);
    }
  }

  removeSource({ subject }: { subject: string }) {
    const record = this.#originalsBySubject.get(subject);
    if (record === undefined) return { subject, count: 0 };
    this.#originalsBySubject.delete(subject);
    this.#originalsByID.delete(record.original);
    this.#discardRenditions(record.original);
    return { subject, count: 1 };
  }

  _policy(): Policy[] {
    const policy = this.#policy;
    return policy === undefined ? [] : [{ widths: [...policy.widths], formats: [...policy.formats] }];
  }

  _original({ subject }: { subject: string }): Admission[] {
    const record = this.#originalsBySubject.get(subject);
    return record === undefined
      ? []
      : [{ original: record.original, digest: record.digest, format: record.format, width: record.width, height: record.height, animated: record.animated }];
  }

  _renditions({ original }: { original: string }): Array<Omit<Rendition, "original">> {
    if (!isText(original)) return [];
    return (this.#renditionsByOriginal.get(original) ?? []).map((record) => ({
      rendition: record.rendition,
      ...this.#renditionFacts(record),
      content: Uint8Array.from(record.content),
    }));
  }

  _rendition({ rendition }: { rendition: string }): Array<Omit<Rendition, "rendition" | "content">> {
    if (!isText(rendition)) return [];
    const record = this.#renditionsByID.get(rendition);
    return record === undefined ? [] : [{ original: record.original, ...this.#renditionFacts(record) }];
  }

  #admission(record: Original, changed: boolean): IngestOutcome {
    return {
      status: "ingested",
      original: record.original,
      digest: record.digest,
      format: record.format,
      width: record.width,
      height: record.height,
      animated: record.animated,
      changed,
    };
  }

  #plan(original: Original, widths: number[], formats: PolicyFormat[]): Plan[] {
    const planned: Plan[] = [];
    const usableWidths = widths.filter((width) => width <= original.width);
    for (const format of formats) {
      if (format === "original" || format === original.format) continue;
      if (!preservesAnimation(original, format)) continue;
      for (const width of usableWidths) planned.push({ width, format, order: planned.length, exactOriginal: false });
    }

    if (preservesAnimation(original, original.format)) {
      for (const width of usableWidths) {
        if (width < original.width) planned.push({ width, format: original.format, order: planned.length, exactOriginal: false });
      }
    }
    planned.push({ width: original.width, format: original.format, order: planned.length, exactOriginal: true });
    return planned;
  }

  #matches(renditions: Rendition[], plan: Plan[]): boolean {
    return renditions.length === plan.length && renditions.every((rendition, index) => {
      const item = plan[index]!;
      return rendition.width === item.width && rendition.format === item.format && rendition.order === item.order &&
        rendition.fallback === item.exactOriginal;
    });
  }

  async #derivePlan(original: Original, plan: Plan[]): Promise<Rendition[]> {
    // Each encoder decodes the source. Reduce concurrency for large or animated
    // inputs rather than multiplying their full decoded working sets by four.
    const sourcePixels = original.width * original.height * original.frames;
    const concurrency = Math.max(1, Math.min(
      MAX_RENDITION_WORKERS, availableParallelism(), Math.floor(PARALLEL_SOURCE_PIXELS / sourcePixels), plan.length,
    ));
    let pixels: Promise<Buffer> | undefined;
    const apng = original.apng;
    const decodedFrames = apng ? () => (pixels ??= apng.pixels(original.orientation)) : undefined;
    return deriveInParallel(plan, concurrency, (item) => this.#derive(original, item, decodedFrames));
  }

  async #derive(original: Original, item: Plan, decodedFrames?: () => Promise<Buffer>): Promise<Rendition> {
    if (item.exactOriginal) return this.#record(original, item, original.content, original.height, original.animated);

    const key = createHash("sha256").update(JSON.stringify([
      RENDITION_RECIPE, CODECS, original.digest, item.width, item.format,
    ])).digest("hex");
    const cached = await this.#cache.read(key);
    if (cached !== undefined) {
      try {
        return await this.#verify(original, item, cached);
      } catch {
        // Even checksum-valid entries must pass the same image checks as fresh
        // encoder output. A bad cache entry is repaired, not a rendition failure.
      }
    }

    const resizeOptions = {
      width: item.width,
      fit: "inside" as const,
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: true,
      fastShrinkOnLoad: false,
    };
    let pipeline: ReturnType<typeof sharp>;
    if (decodedFrames === undefined) {
      pipeline = sharp(original.content, { animated: true, failOn: "warning" }).autoOrient().resize(resizeOptions);
    } else {
      // Resample each APNG frame independently so the resizer cannot cross
      // frame boundaries (notably when a frame is only one pixel high).
      const pixels = await decodedFrames();
      const stride = original.width * original.height * 4;
      const height = expectedHeight(original, item.width);
      const resized = Buffer.alloc(item.width * height * original.frames * 4);
      for (let frame = 0; frame < original.frames; frame++) {
        const { data, info } = await sharp(pixels.subarray(frame * stride, (frame + 1) * stride), {
          raw: { width: original.width, height: original.height, channels: 4 },
        }).resize(resizeOptions).raw().toBuffer({ resolveWithObject: true });
        if (info.width !== item.width || info.height !== height || info.channels !== 4) {
          throw new RenditionFailed("Resized APNG frame dimensions do not match the plan.");
        }
        data.copy(resized, frame * item.width * height * 4);
      }
      pipeline = sharp(resized, { raw: {
        width: item.width, height: height * original.frames, channels: 4, pageHeight: height,
      } });
    }

    switch (item.format) {
      case "avif":
        pipeline = pipeline.avif({ quality: 50, lossless: false, effort: 4, chromaSubsampling: "4:4:4", bitdepth: 8, tune: "auto" });
        break;
      case "gif":
        pipeline = pipeline.gif({
          reuse: true,
          progressive: false,
          colours: 256,
          effort: 7,
          dither: 1,
          interFrameMaxError: 0,
          interPaletteMaxError: 3,
          keepDuplicateFrames: true,
          ...(original.animated ? { loop: original.loop, delay: original.delay } : {}),
        });
        break;
      case "jpeg":
        pipeline = pipeline.jpeg({ quality: 80, progressive: false, chromaSubsampling: "4:2:0", optimiseCoding: true });
        break;
      case "png":
        pipeline = pipeline.png({ progressive: false, compressionLevel: 9, adaptiveFiltering: false, palette: false });
        break;
      case "webp":
        pipeline = pipeline.webp({
          quality: 80,
          alphaQuality: 100,
          lossless: false,
          nearLossless: false,
          smartSubsample: false,
          effort: 4,
          ...(original.animated ? { loop: original.loop, delay: original.delay } : {}),
        });
        break;
    }

    const output = await pipeline.toBuffer({ resolveWithObject: true });
    const content = Uint8Array.from(output.data);
    const rendition = await this.#verify(original, item, content);
    void Promise.resolve().then(() => this.#cache.write(key, content)).catch(() => undefined);
    return rendition;
  }

  async #verify(original: Original, item: Plan, content: Uint8Array): Promise<Rendition> {
    const metadata = await sharp(content, { animated: true, failOn: "warning" }).metadata();
    const dimensions = displayedDimensions(metadata);
    if (metadata.orientation !== undefined && metadata.orientation !== 1) {
      throw new RenditionFailed("Decoded rendition has an unexpected EXIF orientation.");
    }
    if (canonicalFormat(metadata) !== item.format || dimensions?.width !== item.width || dimensions.height !== expectedHeight(original, item.width)) {
      throw new RenditionFailed(`Decoded format or size does not match the rendition plan (${canonicalFormat(metadata)}, ${dimensions?.width}x${dimensions?.height}; expected ${item.format}, ${item.width}x${expectedHeight(original, item.width)}).`);
    }
    const apng = await fullyDecode(content, metadata);
    const frames = apng?.frameCount ?? metadata.pages ?? 1;
    if (original.animated) {
      const loop = apng?.loops ?? metadata.loop ?? 0;
      const delay = apng?.delays ?? metadata.delay;
      if (frames !== original.frames || loop !== original.loop || !sameItems(original.delay, delay)) {
        throw new RenditionFailed(`Decoded frame count, delays or loop do not match the original (${frames} frames, loop ${loop}, delays ${delay ?? []}).`);
      }
    } else if (frames !== 1) {
      throw new RenditionFailed("Decoded rendition unexpectedly has multiple frames.");
    }
    return this.#record(original, item, content, dimensions.height, original.animated);
  }

  #record(original: Original, item: Plan, sourceContent: Uint8Array, height: number, animated: boolean): Rendition {
    const content = Uint8Array.from(sourceContent);
    const contentDigest = digest(content);
    const facts = factsByFormat[item.format];
    return {
      rendition: renditionIdentity(original.original, item.width, item.format, contentDigest),
      original: original.original,
      width: item.width,
      height,
      format: item.format,
      animated,
      order: item.order,
      content,
      digest: contentDigest,
      extension: facts.extension,
      name: `${contentDigest}.${facts.extension}`,
      mediaType: facts.mediaType,
      fallback: item.exactOriginal,
    };
  }

  #renditionFacts(record: Rendition) {
    return {
      width: record.width,
      height: record.height,
      format: record.format,
      animated: record.animated,
      order: record.order,
      digest: record.digest,
      extension: record.extension,
      name: record.name,
      mediaType: record.mediaType,
      fallback: record.fallback,
    };
  }

  #renderResult(original: string, renditions: readonly Rendition[], changed: boolean): GenerateOutcome {
    return {
      status: "generated",
      original,
      count: renditions.length,
      derived: renditions.filter(({ fallback }) => !fallback).length,
      changed,
    };
  }

  #discardRenditions(original: string): void {
    for (const rendition of this.#renditionsByOriginal.get(original) ?? []) this.#renditionsByID.delete(rendition.rendition);
    this.#renditionsByOriginal.delete(original);
  }
}
