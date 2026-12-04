import { crc32 } from "node:zlib";
import sharp from "sharp";

type Frame = {
  width: number;
  height: number;
  x: number;
  y: number;
  delay: number;
  dispose: number;
  blend: number;
  data: Buffer[];
};

const signature = Buffer.from("89504e470d0a1a0a", "hex");
const maxDecodedPixels = 268_402_689; // Sharp's default decoded input pixel limit.

function unreadable(): never {
  throw new Error("Invalid animated PNG.");
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 4, "ascii");
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, chunk.length - 4)), chunk.length - 4);
  return chunk;
}

/** Decode APNG's frame rectangles via Sharp's still-PNG decoder. */
export class AnimatedPng {
  readonly #header: Buffer;
  readonly #palette: Buffer[];
  readonly #frames: Frame[];
  readonly loops: number;

  private constructor(header: Buffer, palette: Buffer[], frames: Frame[], loops: number) {
    this.#header = header;
    this.#palette = palette;
    this.#frames = frames;
    this.loops = loops;
  }

  get delays(): number[] {
    return this.#frames.map(({ delay }) => delay);
  }

  get frameCount(): number {
    return this.#frames.length;
  }

  static parse(content: Uint8Array): AnimatedPng | undefined {
    const png = Buffer.from(content.buffer, content.byteOffset, content.byteLength);
    if (!png.subarray(0, signature.length).equals(signature)) return undefined;
    let header: Buffer | undefined;
    const palette: Buffer[] = [];
    let size: { frames: number; loops: number } | undefined;
    const frames: Frame[] = [];
    let seenIDAT = false;
    let seenIEND = false;
    let sequence = 0;
    let defaultIsFrame = false;
    let validChecksum = true;
    for (let cursor = signature.length; cursor + 12 <= png.length;) {
      const length = png.readUInt32BE(cursor);
      const end = cursor + length + 12;
      const type = png.toString("ascii", cursor + 4, cursor + 8);
      if (end > png.length || length > 0x7fff_ffff) {
        if (size || type === "acTL" || type === "fcTL" || type === "fdAT") unreadable();
        return undefined;
      }
      const data = png.subarray(cursor + 8, end - 4);
      const whole = png.subarray(cursor, end);
      // Only APNG requires our own CRC check; the base PNG decoder checks stills.
      if (type === "acTL" || size) {
        if (crc32(whole.subarray(4, whole.length - 4)) !== whole.readUInt32BE(whole.length - 4)) unreadable();
      } else if (!seenIDAT && type !== "IDAT" && validChecksum) {
        validChecksum = crc32(whole.subarray(4, whole.length - 4)) === whole.readUInt32BE(whole.length - 4);
      }
      cursor = end;
      if (type === "IHDR") {
        if (header || length !== 13) unreadable();
        header = data;
      } else if (!header) {
        unreadable();
      } else if (type === "acTL") {
        if (size || seenIDAT || length !== 8 || !validChecksum) unreadable();
        size = { frames: data.readUInt32BE(0), loops: data.readUInt32BE(4) };
        if (!size.frames || header.readUInt32BE(0) * header.readUInt32BE(4) * size.frames > maxDecodedPixels) unreadable();
      } else if (type === "fcTL") {
        if (!size || length !== 26 || data.readUInt32BE(0) !== sequence++ || frames.length >= size.frames ||
          (frames.length > 0 && !frames.at(-1)!.data.length)) unreadable();
        const frame: Frame = {
          width: data.readUInt32BE(4), height: data.readUInt32BE(8),
          x: data.readUInt32BE(12), y: data.readUInt32BE(16),
          delay: (1000 * data.readUInt16BE(20)) / (data.readUInt16BE(22) || 100),
          dispose: data[24]!, blend: data[25]!, data: [],
        };
        const width = header.readUInt32BE(0);
        const height = header.readUInt32BE(4);
        if (!frame.width || !frame.height || frame.x + frame.width > width || frame.y + frame.height > height ||
          frame.dispose > 2 || frame.blend > 1) unreadable();
        if (!seenIDAT) {
          if (frames.length !== 0 || frame.width !== width || frame.height !== height) unreadable();
          defaultIsFrame = true;
        }
        frames.push(frame);
      } else if (type === "IDAT") {
        seenIDAT = true;
        if (defaultIsFrame) {
          if (frames.length !== 1) unreadable();
          frames[0]!.data.push(data);
        }
      } else if (type === "fdAT") {
        if (!size || !seenIDAT || length < 4 || data.readUInt32BE(0) !== sequence++ ||
          frames.length <= (defaultIsFrame ? 1 : 0)) unreadable();
        frames.at(-1)!.data.push(data.subarray(4));
      } else if (type === "IEND") {
        seenIEND = length === 0;
        break;
      } else if (!seenIDAT && ["PLTE", "tRNS", "iCCP", "sRGB", "gAMA", "cHRM", "sBIT"].includes(type)) {
        palette.push(whole);
      }
    }
    if (!size) return undefined;
    if (!header || !seenIDAT || !seenIEND || frames.length !== size.frames || !frames.at(-1)?.data.length) unreadable();
    return new AnimatedPng(header, palette, frames, size.loops);
  }

  async validate(): Promise<void> {
    for (const frame of this.#frames) await this.#decode(frame);
  }

  async pixels(orientation = 1): Promise<Buffer> {
    const width = this.#header.readUInt32BE(0);
    const height = this.#header.readUInt32BE(4);
    const frameSize = width * height * 4;
    const result = Buffer.alloc(frameSize * this.#frames.length);
    let canvas = Buffer.alloc(frameSize);
    for (const [index, frame] of this.#frames.entries()) {
      const previous = frame.dispose === 2 ? Buffer.from(canvas) : undefined;
      const decoded = await this.#decode(frame);
      for (let y = 0; y < frame.height; y++) {
        for (let x = 0; x < frame.width; x++) {
          const from = (y * frame.width + x) * 4;
          const to = ((y + frame.y) * width + x + frame.x) * 4;
          if (frame.blend === 0 || decoded[from + 3] === 255) decoded.copy(canvas, to, from, from + 4);
          else over(decoded, from, canvas, to);
        }
      }
      orient(canvas, result.subarray(index * frameSize, (index + 1) * frameSize), width, height, orientation);
      if (previous) canvas = previous;
      else if (frame.dispose === 1) {
        for (let y = frame.y; y < frame.y + frame.height; y++) {
          const start = (y * width + frame.x) * 4;
          canvas.fill(0, start, start + frame.width * 4);
        }
      }
    }
    return result;
  }

  async #decode(frame: Frame): Promise<Buffer> {
    const header = Buffer.from(this.#header);
    header.writeUInt32BE(frame.width, 0);
    header.writeUInt32BE(frame.height, 4);
    const framePng = Buffer.concat([
      signature, pngChunk("IHDR", header), ...this.#palette,
      ...frame.data.map((data) => pngChunk("IDAT", data)), pngChunk("IEND", Buffer.alloc(0)),
    ]);
    const { data, info } = await sharp(framePng, { failOn: "warning" })
      .toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== frame.width || info.height !== frame.height || info.channels !== 4) unreadable();
    return data;
  }
}

function over(source: Buffer, from: number, target: Buffer, to: number): void {
  const alpha = source[from + 3]!;
  if (alpha === 0) return;
  const sourceWeight = alpha * 255;
  const targetWeight = target[to + 3]! * (255 - alpha);
  const total = sourceWeight + targetWeight;
  for (let channel = 0; channel < 3; channel++) {
    target[to + channel] = Math.round((source[from + channel]! * sourceWeight + target[to + channel]! * targetWeight) / total);
  }
  target[to + 3] = Math.round(total / 255);
}

function orient(source: Buffer, target: Buffer, width: number, height: number, orientation: number): void {
  if (orientation < 2 || orientation > 8) {
    source.copy(target);
    return;
  }
  const stride = orientation >= 5 ? height : width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const mirroredX = width - x - 1;
      const mirroredY = height - y - 1;
      const [u, v] = orientation === 2 ? [mirroredX, y] : orientation === 3 ? [mirroredX, mirroredY] :
        orientation === 4 ? [x, mirroredY] : orientation === 5 ? [y, x] : orientation === 6 ? [mirroredY, x] :
        orientation === 7 ? [mirroredY, mirroredX] : [y, mirroredX];
      const from = (y * width + x) * 4;
      source.copy(target, (v * stride + u) * 4, from, from + 4);
    }
  }
}
