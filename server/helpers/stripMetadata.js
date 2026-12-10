// Removes the metadata of a picture (GPS position, date, camera, software,
// comments...) without encoding it again: the image itself is unchanged.
//
// - JPEG: drops the APPn segments but APP0 (JFIF), APP2 (ICC color profile)
//   and APP14 (Adobe color transform), and the comments. The EXIF
//   orientation is kept (as the only EXIF tag), so that a picture taken
//   sideways is still shown upright.
// - PNG: drops the text, EXIF and time chunks.
// - WebP: drops the EXIF and XMP chunks.
// Another format, or a file that can't be read, is returned as is.

const JPEG_KEPT_APP_MARKERS = new Set([0xe0, 0xe2, 0xee]);
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_DROPPED_CHUNKS = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
const WEBP_DROPPED_CHUNKS = new Set(["EXIF", "XMP "]);
const ORIENTATION_TAG = 0x0112;

/** The EXIF orientation (1-8) in an APP1 segment payload, or null */
export const readExifOrientation = (payload) => {
  if (payload.length < 14 || payload.toString("latin1", 0, 6) !== "Exif\0\0") {
    return null;
  }
  const tiff = payload.subarray(6);
  const order = tiff.toString("latin1", 0, 2);
  if (order !== "II" && order !== "MM") return null;
  const little = order === "II";
  const u16 = (offset) =>
    little ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset);
  const u32 = (offset) =>
    little ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset);
  const ifd = u32(4);
  if (ifd + 2 > tiff.length) return null;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) return null;
    if (u16(entry) === ORIENTATION_TAG) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
};

/** An APP1 segment holding only the EXIF orientation */
export const orientationSegment = (orientation) => {
  const payload = Buffer.concat([
    Buffer.from("Exif\0\0", "latin1"),
    // TIFF header, big endian, the first IFD right after it
    Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08]),
    // One entry: orientation, SHORT, 1 value
    Buffer.from([0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01]),
    Buffer.from([0x00, orientation, 0x00, 0x00]),
    // No next IFD
    Buffer.from([0x00, 0x00, 0x00, 0x00]),
  ]);
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xffe1, 0);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
};

const stripJpeg = (buffer) => {
  const kept = [buffer.subarray(0, 2)];
  let orientation = null;
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) throw new Error("Unexpected JPEG data");
    const marker = buffer[offset + 1];
    // Fill bytes
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // Start of scan: the image data follows, kept as is
    if (marker === 0xda) {
      kept.push(buffer.subarray(offset));
      break;
    }
    // Markers without a length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      kept.push(buffer.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > buffer.length) {
      throw new Error("Truncated JPEG segment");
    }
    const isApp = marker >= 0xe0 && marker <= 0xef;
    if (marker === 0xe1 && orientation === null) {
      orientation = readExifOrientation(buffer.subarray(offset + 4, end));
    }
    const dropped =
      (isApp && !JPEG_KEPT_APP_MARKERS.has(marker)) || marker === 0xfe;
    if (!dropped) {
      kept.push(buffer.subarray(offset, end));
    }
    offset = end;
  }
  if (orientation && orientation !== 1) {
    // Right after SOI and the JFIF segment, when there is one
    const position = kept.length > 1 && kept[1][1] === 0xe0 ? 2 : 1;
    kept.splice(position, 0, orientationSegment(orientation));
  }
  return Buffer.concat(kept);
};

const stripPng = (buffer) => {
  const kept = [buffer.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > buffer.length) throw new Error("Truncated PNG chunk");
    if (!PNG_DROPPED_CHUNKS.has(type)) {
      kept.push(buffer.subarray(offset, end));
    }
    offset = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(kept);
};

const stripWebp = (buffer) => {
  const kept = [];
  let offset = 12;
  let vp8x = null;
  while (offset + 8 <= buffer.length) {
    const type = buffer.toString("latin1", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const end = offset + 8 + size + (size % 2);
    if (offset + 8 + size > buffer.length) {
      throw new Error("Truncated WebP chunk");
    }
    if (!WEBP_DROPPED_CHUNKS.has(type)) {
      const chunk = Buffer.from(
        buffer.subarray(offset, Math.min(end, buffer.length)),
      );
      if (type === "VP8X") vp8x = chunk;
      kept.push(chunk);
    }
    offset = end;
  }
  // The extended header must no longer announce EXIF or XMP data
  if (vp8x && vp8x.length > 8) {
    vp8x[8] &= ~0x0c;
  }
  const body = Buffer.concat(kept);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(body.length + 4, 4);
  header.write("WEBP", 8, "latin1");
  return Buffer.concat([header, body]);
};

const isJpeg = (buffer) =>
  buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8;
const isPng = (buffer) =>
  buffer.length > 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE);
const isWebp = (buffer) =>
  buffer.length > 12 &&
  buffer.toString("latin1", 0, 4) === "RIFF" &&
  buffer.toString("latin1", 8, 12) === "WEBP";

/** The picture without its metadata (see above) */
export const stripMetadata = (buffer) => {
  try {
    if (isJpeg(buffer)) return stripJpeg(buffer);
    if (isPng(buffer)) return stripPng(buffer);
    if (isWebp(buffer)) return stripWebp(buffer);
  } catch (err) {
    console.error("Could not remove the metadata:", err?.message ?? err);
  }
  return buffer;
};
