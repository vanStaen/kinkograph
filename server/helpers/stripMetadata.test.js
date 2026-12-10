import {
  orientationSegment,
  readExifOrientation,
  stripMetadata,
} from "./stripMetadata.js";

const segment = (marker, payload) => {
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xff00 | marker, 0);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
};

// An EXIF segment with the orientation and a GPS-like tag, little endian
const exifSegment = (orientation) => {
  const tiff = Buffer.alloc(8 + 2 + 24 + 4);
  tiff.write("II", 0, "latin1");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  // Orientation
  tiff.writeUInt16LE(0x0112, 10);
  tiff.writeUInt16LE(3, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt16LE(orientation, 18);
  // GPS IFD pointer
  tiff.writeUInt16LE(0x8825, 22);
  tiff.writeUInt16LE(4, 24);
  tiff.writeUInt32LE(1, 26);
  tiff.writeUInt32LE(1234, 30);
  return segment(
    0xe1,
    Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]),
  );
};

const SOI = Buffer.from([0xff, 0xd8]);
const APP0 = segment(0xe0, Buffer.from("JFIF\0\x01\x01", "latin1"));
const ICC = segment(0xe2, Buffer.from("ICC_PROFILE\0data", "latin1"));
const XMP = segment(
  0xe1,
  Buffer.from("http://ns.adobe.com/xap/1.0/\0<gps/>", "latin1"),
);
const COMMENT = segment(0xfe, Buffer.from("taken at home", "latin1"));
const IMAGE = Buffer.from([0xff, 0xda, 0x00, 0x02, 0x12, 0x34, 0xff, 0xd9]);

describe("stripMetadata (JPEG)", () => {
  it("drops EXIF, XMP and comments, keeps JFIF, the color profile and the image", () => {
    const jpeg = Buffer.concat([
      SOI,
      APP0,
      exifSegment(1),
      XMP,
      COMMENT,
      ICC,
      IMAGE,
    ]);
    expect(stripMetadata(jpeg)).toEqual(Buffer.concat([SOI, APP0, ICC, IMAGE]));
  });

  it("keeps the orientation of a picture taken sideways, and nothing else", () => {
    const jpeg = Buffer.concat([SOI, APP0, exifSegment(6), IMAGE]);
    const stripped = stripMetadata(jpeg);
    expect(stripped).toEqual(
      Buffer.concat([SOI, APP0, orientationSegment(6), IMAGE]),
    );
    expect(readExifOrientation(orientationSegment(6).subarray(4))).toBe(6);
    expect(stripped.includes(Buffer.from([0x25, 0x88]))).toBe(false);
  });

  it("returns a file it can't read as is", () => {
    const broken = Buffer.concat([SOI, Buffer.from([0x12, 0x34])]);
    expect(stripMetadata(broken)).toBe(broken);
  });
});

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([
    length,
    Buffer.from(type, "latin1"),
    data,
    Buffer.alloc(4),
  ]);
};

describe("stripMetadata (PNG)", () => {
  it("drops the text, EXIF and time chunks", () => {
    const signature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const ihdr = chunk("IHDR", Buffer.alloc(13));
    const idat = chunk("IDAT", Buffer.from("pixels"));
    const iend = chunk("IEND", Buffer.alloc(0));
    const png = Buffer.concat([
      signature,
      ihdr,
      chunk("tEXt", Buffer.from("Author\0me")),
      chunk("eXIf", Buffer.from("gps")),
      idat,
      iend,
    ]);
    expect(stripMetadata(png)).toEqual(
      Buffer.concat([signature, ihdr, idat, iend]),
    );
  });
});

describe("stripMetadata (WebP)", () => {
  const webpChunk = (type, data) => {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(data.length);
    const pad = data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0);
    return Buffer.concat([Buffer.from(type, "latin1"), size, data, pad]);
  };
  const riff = (body) => {
    const header = Buffer.alloc(12);
    header.write("RIFF", 0, "latin1");
    header.writeUInt32LE(body.length + 4, 4);
    header.write("WEBP", 8, "latin1");
    return Buffer.concat([header, body]);
  };

  it("drops the EXIF and XMP chunks and their flags", () => {
    const flags = Buffer.alloc(10);
    flags[0] = 0x0c;
    const image = webpChunk("VP8 ", Buffer.from("pixels"));
    const webp = riff(
      Buffer.concat([
        webpChunk("VP8X", flags),
        image,
        webpChunk("EXIF", Buffer.from("gps")),
        webpChunk("XMP ", Buffer.from("<x/>")),
      ]),
    );
    expect(stripMetadata(webp)).toEqual(
      riff(Buffer.concat([webpChunk("VP8X", Buffer.alloc(10)), image])),
    );
  });
});
