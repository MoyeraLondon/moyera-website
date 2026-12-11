import { mkdtemp, readFile, rm, symlink, truncate, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { EDITORIAL_IMAGE_LIMITS, validateEditorialImage, validateEditorialImageFile } from "../lib/editorial-image-validation.mjs";

const sharp = createRequire(import.meta.resolve("next/package.json"))("sharp");
const root = process.cwd();
const real = async (path: string) => readFile(join(root, path));
const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");

function chunk(type: string, data: Buffer) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length); out.write(type, 4, 4, "ascii"); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function chunks(png: Buffer) {
  const result: { type: string; data: Buffer }[] = [];
  for (let p = 8; p < png.length;) {
    const length = png.readUInt32BE(p);
    result.push({ type: png.toString("ascii", p + 4, p + 8), data: Buffer.from(png.subarray(p + 8, p + 8 + length)) });
    p += length + 12;
  }
  return result;
}
function rebuildPng(items: { type: string; data: Buffer }[]) {
  return Buffer.concat([pngSignature, ...items.map(item => chunk(item.type, item.data))]);
}
function frameControl(sequence: number, width: number, height: number) {
  const data = Buffer.alloc(26);
  data.writeUInt32BE(sequence, 0); data.writeUInt32BE(width, 4); data.writeUInt32BE(height, 8);
  data.writeUInt16BE(1, 20); data.writeUInt16BE(10, 22);
  return chunk("fcTL", data);
}
async function animatedPng(separateDefault = false) {
  const makePng = (color: string) => sharp({ create: { width: 8, height: 8, channels: 3, background: color } }).png().toBuffer();
  const [first, second] = await Promise.all([makePng("red"), makePng("blue")]);
  const firstChunks = chunks(first), secondChunks = chunks(second);
  const ihdr = firstChunks.find(item => item.type === "IHDR")!;
  const before = firstChunks.filter(item => item.type !== "IHDR" && item.type !== "IDAT" && item.type !== "IEND");
  const firstData = firstChunks.filter(item => item.type === "IDAT");
  const secondData = secondChunks.filter(item => item.type === "IDAT");
  const animation = Buffer.alloc(8); animation.writeUInt32BE(2);
  if (separateDefault) {
    let sequence = 0;
    const frameData = (items: typeof secondData) => items.map(item => {
      const seq = Buffer.alloc(4); seq.writeUInt32BE(sequence++);
      return chunk("fdAT", Buffer.concat([seq, item.data]));
    });
    const control1 = frameControl(sequence++, 8, 8), frame1 = frameData(secondData);
    const control2 = frameControl(sequence++, 8, 8), frame2 = frameData(firstData);
    return Buffer.concat([
      pngSignature, chunk("IHDR", ihdr.data), chunk("acTL", animation),
      ...before.map(item => chunk(item.type, item.data)), ...firstData.map(item => chunk(item.type, item.data)),
      control1, ...frame1, control2, ...frame2, chunk("IEND", Buffer.alloc(0)),
    ]);
  }
  let sequence = 2;
  return Buffer.concat([
    pngSignature, chunk("IHDR", ihdr.data), chunk("acTL", animation), frameControl(0, 8, 8),
    ...before.map(item => chunk(item.type, item.data)), ...firstData.map(item => chunk(item.type, item.data)),
    frameControl(1, 8, 8), ...secondData.map(item => {
      const seq = Buffer.alloc(4); seq.writeUInt32BE(sequence++);
      return chunk("fdAT", Buffer.concat([seq, item.data]));
    }), chunk("IEND", Buffer.alloc(0)),
  ]);
}
async function generatedWebpAnimation() {
  const pixels = Buffer.concat([Buffer.alloc(8 * 8 * 3, 10), Buffer.alloc(8 * 8 * 3, 240)]);
  return sharp(pixels, { raw: { width: 8, height: 16, channels: 3, pageHeight: 8 } }).webp({ delay: [100, 100] }).toBuffer();
}

describe("strict editorial image validation", () => {
  it.each([
    ["real PNG", "public/brand/apple-touch-icon-v5.png", "logo.PNG", "png"],
    ["real JPEG", "public/manus-storage/stephane-speaking-final-bw_36e9ebb5.jpg", "photo.JPEG", "jpeg"],
    ["real WebP", "public/images/experience-existing.webp", "photo.webp", "webp"],
  ])("accepts a %s and reports its dimensions", async (_label, path, name, format) => {
    const image = await validateEditorialImage(await real(path), name);
    expect(image.format).toBe(format); expect(image.width).toBeGreaterThan(0); expect(image.height).toBeGreaterThan(0); expect(image.frames).toBe(1);
  });
  it("accepts an AVIF generated from a real existing photograph", async () => {
    const avif = await sharp(await real("public/manus-storage/stephane-speaking-final-bw_36e9ebb5.jpg")).resize(16, 16).avif().toBuffer();
    expect(await validateEditorialImage(avif, "actual.avif")).toMatchObject({ format: "avif", width: 16, height: 16 });
    await expect(validateEditorialImage(avif.subarray(0, avif.length - 1), "truncated.avif")).rejects.toThrow(/Invalid or oversized image/);
    const damaged = Buffer.from(avif), mdat = damaged.indexOf(Buffer.from("mdat"));
    expect(mdat).toBeGreaterThan(0); damaged.fill(0, mdat + 4);
    await expect(validateEditorialImage(damaged, "bad-payload.avif")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("rejects non-images, signature-only inputs, and format/extension mismatches", async () => {
    const webp = await real("public/images/experience-existing.webp");
    for (const [bytes, name] of [
      [Buffer.from("not an image"), "x.png"], [pngSignature, "x.png"],
      [Buffer.from("ffd8ff", "hex"), "x.jpg"], [Buffer.from("RIFF0000WEBP", "ascii"), "x.webp"],
      [Buffer.from("000000186674797061766966", "hex"), "x.avif"], [webp, "x.png"], [webp, "x.jpg"],
      [Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") , "x.jpg"], [webp, "x.gif"],
    ] as [Buffer, string][]) {
      await expect(validateEditorialImage(bytes, name)).rejects.toThrow(/Invalid or oversized image/);
    }
  });
  it("rejects truncated PNG IEND, broken CRCs, and damaged IDAT even if its CRC is recomputed", async () => {
    const png = await real("public/brand/apple-touch-icon-v5.png");
    for (const size of [1, 8, 12, Math.floor(png.length / 2)]) {
      await expect(validateEditorialImage(png.subarray(0, png.length - size), "bad.png")).rejects.toThrow(/Invalid or oversized image/);
    }
    const brokenCrc = Buffer.from(png); brokenCrc[brokenCrc.length - 1] ^= 1;
    await expect(validateEditorialImage(brokenCrc, "bad-crc.png")).rejects.toThrow(/checksum/);
    const items = chunks(png), data = items.find(item => item.type === "IDAT")!.data;
    data.fill(0, 0, Math.min(16, data.length));
    await expect(validateEditorialImage(rebuildPng(items), "bad-payload.png")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("rejects JPEG and WebP truncated after their otherwise-valid headers", async () => {
    for (const [path, name] of [["public/manus-storage/stephane-speaking-final-bw_36e9ebb5.jpg", "bad.jpg"], ["public/images/experience-existing.webp", "bad.webp"]]) {
      const bytes = await real(path);
      for (const size of [1, 16, Math.floor(bytes.length / 2)]) {
        await expect(validateEditorialImage(bytes.subarray(0, bytes.length - size), name)).rejects.toThrow(/Invalid or oversized image/);
      }
    }
  });
  it("rejects dangerous dimensions and pixel counts before decoding", async () => {
    const original = chunks(await real("public/brand/apple-touch-icon-v5.png"));
    for (const [width, height] of [[8193, 1], [1, 8193], [8000, 8000], [0, 100]]) {
      const items = original.map(item => ({ ...item, data: Buffer.from(item.data) }));
      items[0].data.writeUInt32BE(width, 0); items[0].data.writeUInt32BE(height, 4);
      await expect(validateEditorialImage(rebuildPng(items), "bomb.png")).rejects.toThrow(/dimensions or frame count/);
    }
  });
  it("accepts the maximum allowed side and rejects oversized JPEG and WebP header dimensions", async () => {
    const narrow = await sharp({ create: { width: EDITORIAL_IMAGE_LIMITS.dimension, height: 1, channels: 3, background: "red" } }).png().toBuffer();
    expect(await validateEditorialImage(narrow, "wide.png")).toMatchObject({ width: EDITORIAL_IMAGE_LIMITS.dimension, height: 1 });
    const jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "red" } }).jpeg().toBuffer();
    const sof = jpeg.indexOf(Buffer.from([0xff, 0xc0])); expect(sof).toBeGreaterThan(0);
    jpeg.writeUInt16BE(8000, sof + 5); jpeg.writeUInt16BE(8000, sof + 7);
    await expect(validateEditorialImage(jpeg, "bomb.jpg")).rejects.toThrow(/Invalid or oversized image/);
    const webp = await generatedWebpAnimation(), vp8x = webp.indexOf(Buffer.from("VP8X")); expect(vp8x).toBeGreaterThan(0);
    webp.writeUIntLE(EDITORIAL_IMAGE_LIMITS.dimension, vp8x + 12, 3);
    await expect(validateEditorialImage(webp, "bomb.webp")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("rejects oversized files before decoding", async () => {
    const png = await real("public/brand/apple-touch-icon-v5.png");
    const tooLarge = Buffer.alloc(EDITORIAL_IMAGE_LIMITS.bytes + 1); png.copy(tooLarge);
    await expect(validateEditorialImage(tooLarge, "too-large.png")).rejects.toThrow(/oversized/);
  });
  it("reads local files within the limit and rejects symlinks, directories, missing or oversized files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "editorial-image-test-"));
    try {
      const image = join(dir, "image.png"), link = join(dir, "link.png"), large = join(dir, "large.png");
      await writeFile(image, await real("public/brand/apple-touch-icon-v5.png"));
      await symlink(image, link);
      await writeFile(large, ""); await truncate(large, EDITORIAL_IMAGE_LIMITS.bytes + 1);
      expect(await validateEditorialImageFile(image)).toMatchObject({ format: "png", width: 180, height: 180 });
      for (const path of [link, dir, join(dir, "missing.png"), large]) {
        await expect(validateEditorialImageFile(path, "test.png")).rejects.toThrow(/Invalid or oversized image/);
      }
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("decodes every animated WebP frame and rejects corrupted later frames", async () => {
    const webp = await generatedWebpAnimation();
    expect(await validateEditorialImage(webp, "animated.webp")).toMatchObject({ format: "webp", width: 8, height: 8, frames: 2 });
    const damaged = Buffer.from(webp), secondFrame = damaged.lastIndexOf(Buffer.from("ANMF"));
    expect(secondFrame).toBeGreaterThan(0);
    damaged.fill(0, secondFrame + 28, damaged.length);
    await expect(validateEditorialImage(damaged, "broken-animation.webp")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("decodes later APNG frames rather than accepting the default frame alone", async () => {
    const apng = await animatedPng();
    expect(await validateEditorialImage(apng, "animated.png")).toMatchObject({ format: "png", width: 8, height: 8, frames: 2 });
    const items = chunks(apng), secondFrame = items.find(item => item.type === "fdAT")!;
    secondFrame.data.fill(0, 4, Math.min(20, secondFrame.data.length));
    await expect(validateEditorialImage(rebuildPng(items), "broken-animation.png")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("validates all APNG frames when the default image is not itself animated", async () => {
    const apng = await animatedPng(true);
    expect(await validateEditorialImage(apng, "separate-default.png")).toMatchObject({ frames: 2 });
    const items = chunks(apng), frames = items.filter(item => item.type === "fdAT");
    frames[frames.length - 1].data.fill(0, 4, Math.min(20, frames[frames.length - 1].data.length));
    await expect(validateEditorialImage(rebuildPng(items), "bad-late-frame.png")).rejects.toThrow(/Invalid or oversized image/);
  });
  it("rejects APNG sequence violations and too many frames", async () => {
    const apng = await animatedPng();
    const items = chunks(apng); items.find(item => item.type === "fdAT")!.data.writeUInt32BE(20, 0);
    await expect(validateEditorialImage(rebuildPng(items), "bad-sequence.png")).rejects.toThrow(/APNG sequence|APNG frame data/);
    const many = chunks(apng); many.find(item => item.type === "acTL")!.data.writeUInt32BE(EDITORIAL_IMAGE_LIMITS.frames + 1, 0);
    await expect(validateEditorialImage(rebuildPng(many), "many-frames.png")).rejects.toThrow(/dimensions or frame count/);
  });
  it("rejects animated AVIF sequence brands rather than silently validating only a primary image", async () => {
    const still = await sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } }).avif().toBuffer();
    const sequenceBrand = Buffer.from(still); sequenceBrand.write("avis", 8, 4, "ascii");
    await expect(validateEditorialImage(sequenceBrand, "sequence.avif")).rejects.toThrow(/animated AVIF sequences/);
  });
});
