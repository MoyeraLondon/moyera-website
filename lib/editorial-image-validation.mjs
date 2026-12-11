import { createRequire } from "node:module";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { crc32 } from "node:zlib";

// Next declares Sharp as an optional dependency. Resolve it from Next's package
// rather than relying on pnpm to hoist a transitive package into this project.
// If optional dependencies are absent, fail closed instead of using signatures.
const requireFromNext = createRequire(import.meta.resolve("next/package.json"));
const sharp = requireFromNext("sharp");

// Limits are deliberately fixed: 10 MB compressed (same as the publisher), at
// most 8192 px on either axis, 40 million canvas pixels across all frames, and
// at most 100 decoded images, counting an APNG's separate default image too.
// Decode sequentially at call sites to bound aggregate use.
export const EDITORIAL_IMAGE_LIMITS = Object.freeze({
  bytes: 10_000_000,
  dimension: 8192,
  pixels: 40_000_000,
  frames: 100,
  chunks: 20_000,
});

const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const SHARP_OPTIONS = { failOn: "warning", limitInputPixels: EDITORIAL_IMAGE_LIMITS.pixels, limitInputChannels: 5, unlimited: false };

function reject(reason) {
  throw new Error(reason);
}

function errorReason(error) {
  return (error instanceof Error ? error.message : "validation failed").replace(/[\x00-\x1f\x7f]+/g, " ").slice(0, 300);
}

function dimensions(width, height, frames = 1) {
  const { dimension, pixels, frames: maxFrames } = EDITORIAL_IMAGE_LIMITS;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || !Number.isSafeInteger(frames) ||
      width < 1 || height < 1 || width > dimension || height > dimension ||
      frames < 1 || frames > maxFrames || width * height * frames > pixels) {
    reject("image dimensions or frame count exceed limits");
  }
}

function pngChunk(type, data) {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// libpng can finish decoding without reading IEND, so validate the complete
// chunk structure and CRCs independently. It also ignores APNG's later frames;
// rebuild those as normal PNGs for full decoding below, preserving animations.
function inspectPng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) reject("not a PNG");
  let offset = 8, chunkCount = 0, seenHeader = false, seenData = false, dataEnded = false;
  let seenEnd = false, animation, currentFrame, nextSequence = 0, controls = 0;
  let width, height, header;
  const beforeData = [], extraFrames = [];
  while (offset < buffer.length) {
    if (++chunkCount > EDITORIAL_IMAGE_LIMITS.chunks || offset + 12 > buffer.length) reject("truncated or excessive PNG chunks");
    const length = buffer.readUInt32BE(offset), end = offset + 12 + length;
    if (end > buffer.length) reject("truncated PNG chunk");
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    if (!/^[A-Za-z]{4}$/.test(type) || (buffer[offset + 6] & 32)) reject("invalid PNG chunk type");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (crc32(buffer.subarray(offset + 4, offset + 8 + length)) !== buffer.readUInt32BE(offset + 8 + length)) reject("invalid PNG chunk checksum");
    if (!seenHeader && type !== "IHDR") reject("missing PNG header");
    if (seenData && type !== "IDAT") dataEnded = true;

    if (type === "IHDR") {
      if (seenHeader || length !== 13) reject("invalid PNG header");
      seenHeader = true;
      header = Buffer.from(data);
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      dimensions(width, height);
    } else if (type === "acTL") {
      if (animation || seenData || length !== 8) reject("invalid APNG control");
      const frames = data.readUInt32BE(0);
      dimensions(width, height, frames);
      animation = { frames };
    } else if (type === "fcTL") {
      if (!animation || length !== 26 || (currentFrame && !currentFrame.hasData)) reject("invalid APNG frame control");
      if (data.readUInt32BE(0) !== nextSequence++) reject("invalid APNG sequence");
      const fw = data.readUInt32BE(4), fh = data.readUInt32BE(8);
      const x = data.readUInt32BE(12), y = data.readUInt32BE(16);
      if (!fw || !fh || x + fw > width || y + fh > height || data[24] > 2 || data[25] > 1) reject("invalid APNG frame bounds");
      if (!seenData && (controls !== 0 || fw !== width || fh !== height || x || y)) reject("invalid APNG default frame");
      currentFrame = { width: fw, height: fh, default: !seenData, hasData: false, data: [] };
      controls++;
      if (!currentFrame.default) extraFrames.push(currentFrame);
    } else if (type === "fdAT") {
      if (!animation || !seenData || !currentFrame || currentFrame.default || length < 4 || data.readUInt32BE(0) !== nextSequence++) reject("invalid APNG frame data");
      currentFrame.hasData = true;
      currentFrame.data.push(data.subarray(4));
    } else if (type === "IDAT") {
      if (dataEnded) reject("non-contiguous PNG image data");
      seenData = true;
      if (currentFrame) {
        if (!currentFrame.default) reject("invalid APNG default image");
        currentFrame.hasData = true;
      }
    } else if (type === "IEND") {
      if (length !== 0 || !seenData || (animation && (controls !== animation.frames || !currentFrame?.hasData))) reject("invalid PNG ending");
      seenEnd = true;
      break;
    } else if (!seenData) {
      // All non-animation pre-IDAT chunks (e.g. palette/transparency/profile)
      // apply to every APNG frame and retain their original checksums/order.
      beforeData.push(buffer.subarray(offset, end));
    }
    offset = end;
  }
  if (!seenEnd) reject("missing PNG ending");
  const frames = animation?.frames ?? 1;
  // If the default image is not an animation frame, it must also be decoded.
  dimensions(width, height, frames + (animation && extraFrames.length === frames ? 1 : 0));
  return { width, height, frames, header, beforeData, extraFrames };
}

function inspectWebp(buffer) {
  if (buffer.length < 20 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") reject("not a WebP");
  const end = 8 + buffer.readUInt32LE(4);
  if (end > buffer.length || end < 20 || end % 2) reject("truncated WebP container");
  let offset = 12, chunks = 0;
  while (offset < end) {
    if (++chunks > EDITORIAL_IMAGE_LIMITS.chunks || offset + 8 > end) reject("truncated or excessive WebP chunks");
    const length = buffer.readUInt32LE(offset + 4);
    offset += 8 + length + (length % 2);
    if (offset > end) reject("truncated WebP chunk");
  }
}

function inspectAvif(buffer) {
  // Check bounded top-level ISOBMFF boxes and an AVIF brand before invoking
  // libheif; an HEIC or arbitrary HEIF renamed to .avif is not an AVIF image.
  let offset = 0, chunks = 0, foundBrand = false;
  while (offset < buffer.length) {
    if (++chunks > EDITORIAL_IMAGE_LIMITS.chunks || offset + 8 > buffer.length) reject("truncated or excessive AVIF boxes");
    let length = buffer.readUInt32BE(offset), headerLength = 8;
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    if (length === 1) {
      if (offset + 16 > buffer.length) reject("truncated AVIF box");
      const extended = buffer.readBigUInt64BE(offset + 8);
      if (extended > BigInt(buffer.length - offset)) reject("truncated AVIF box");
      length = Number(extended); headerLength = 16;
    } else if (length === 0) length = buffer.length - offset;
    if (length < headerLength || length > buffer.length - offset) reject("invalid AVIF box");
    if (offset === 0) {
      if (type !== "ftyp" || length < headerLength + 8 || (length - headerLength - 8) % 4) reject("invalid AVIF file type");
      const brands = [buffer.toString("ascii", offset + headerLength, offset + headerLength + 4)];
      for (let p = offset + headerLength + 8; p < offset + length; p += 4) brands.push(buffer.toString("ascii", p, p + 4));
      if (brands.includes("avis")) reject("animated AVIF sequences cannot be fully validated by this decoder");
      foundBrand = brands.includes("avif");
    }
    offset += length;
  }
  if (!foundBrand) reject("not an AVIF");
}

/**
 * Validate a complete in-memory CMS image without modifying it.
 *
 * @param {Buffer} bytes Complete file bytes (the caller must bound any file read).
 * @param {string} name Filename or path with .png/.jpg/.jpeg/.webp/.avif extension.
 * @returns {Promise<{format: 'png'|'jpeg'|'webp'|'avif', width: number, height: number, frames: number}>}
 * Resolves only after every supported frame is fully decoded. Throws an Error
 * beginning "Invalid or oversized image: <name>" for invalid/oversized input.
 * Animated PNG and WebP are supported within the frame/pixel limits. AVIF
 * sequences (avis) are rejected because the bundled decoder only exposes the
 * primary image; still AVIF images remain supported. No network or programs.
 */
export async function validateEditorialImage(bytes, name) {
  try {
    if (!Buffer.isBuffer(bytes) || bytes.length < 1 || bytes.length > EDITORIAL_IMAGE_LIMITS.bytes) reject("empty or oversized file");
    if (typeof name !== "string") reject("missing image filename");
    const extension = name.toLowerCase().split(".").pop();
    const format = extension === "jpg" || extension === "jpeg" ? "jpeg" : extension;
    if (!["png", "jpeg", "webp", "avif"].includes(format)) reject("unsupported image extension");
    let png;
    if (format === "png") png = inspectPng(bytes);
    else if (format === "jpeg") {
      if (bytes.length < 4 || !bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) reject("not a JPEG");
    } else if (format === "webp") inspectWebp(bytes);
    else inspectAvif(bytes);

    const metadata = await sharp(bytes, SHARP_OPTIONS).metadata();
    if (metadata.format !== (format === "avif" ? "heif" : format) || (format === "avif" && metadata.compression !== "av1")) reject("image content does not match its extension");
    const frames = png?.frames ?? metadata.pages ?? 1;
    dimensions(metadata.width, metadata.height, frames);
    if (png && (metadata.width !== png.width || metadata.height !== png.height)) reject("inconsistent PNG dimensions");
    // raw() forces actual pixel decoding (metadata() alone does not). All
    // WebP/HEIF pages are requested, not just the default first frame.
    const output = await sharp(bytes, { ...SHARP_OPTIONS, animated: true }).raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
    if (format !== "png" && (output.info.width !== metadata.width || output.info.height !== metadata.height * frames)) reject("could not decode every image frame");
    if (png) {
      for (const frame of png.extraFrames) {
        const ihdr = Buffer.from(png.header);
        ihdr.writeUInt32BE(frame.width, 0); ihdr.writeUInt32BE(frame.height, 4);
        const image = Buffer.concat([PNG_SIGNATURE, pngChunk("IHDR", ihdr), ...png.beforeData, ...frame.data.map(data => pngChunk("IDAT", data)), pngChunk("IEND", Buffer.alloc(0))]);
        await sharp(image, SHARP_OPTIONS).raw({ depth: "uchar" }).toBuffer();
      }
    }
    return { format, width: metadata.width, height: metadata.height, frames };
  } catch (error) {
    throw new Error(`Invalid or oversized image: ${typeof name === "string" ? name : "(unknown)"} (${errorReason(error)})`);
  }
}

/**
 * Bounded local-file counterpart for build checks. Opens only a regular file,
 * does not follow a leaf symlink, and reads at most the 10 MB limit plus one
 * byte. The caller is responsible for validating/containing parent paths.
 * Fails closed if the platform lacks the required safe-open flags.
 *
 * @param {string} filePath Local path to read.
 * @param {string} [name=filePath] Filename to check and use in error messages.
 * @returns {Promise<{format: 'png'|'jpeg'|'webp'|'avif', width: number, height: number, frames: number}>}
 */
export async function validateEditorialImageFile(filePath, name = filePath) {
  let file;
  let bytes;
  try {
    // O_NONBLOCK prevents an attacker-controlled FIFO from blocking open();
    // fstat then rejects everything except regular files.
    if (typeof constants.O_NOFOLLOW !== "number" || typeof constants.O_NONBLOCK !== "number") reject("safe file opening is unavailable on this platform");
    file = await open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = await file.stat();
    if (!stat.isFile() || !Number.isSafeInteger(stat.size) || stat.size < 1 || stat.size > EDITORIAL_IMAGE_LIMITS.bytes) reject("not a regular file, empty, or oversized");
    bytes = Buffer.allocUnsafe(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== stat.size) reject("image file changed while reading");
    bytes = bytes.subarray(0, offset);
  } catch (error) {
    throw new Error(`Invalid or oversized image: ${typeof name === "string" ? name : "(unknown)"} (${errorReason(error)})`);
  } finally {
    if (file) await file.close();
  }
  return validateEditorialImage(bytes, name);
}
