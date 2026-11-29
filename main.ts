// news-image-20261128 — entry program (Node 22, standard library only).
//
// The poster for Saturday 28 November 2026 is bundled with this repo as
// entry.png: a single front-page poster holding fifty verified headlines
// from that day's world news, rendered at 1024 by 1024 from poster.html.
// This program only checks the poster against the bounty limits and copies
// it to the output directory. It makes no network calls, reads nothing
// outside the repository, and writes the exact same bytes on every run.
//
// The fifty headlines were checked against Reuters, AP, BBC, The Guardian
// and the day roundups listed in stories.md; none of them repeats a story
// already carried in the 27 November edition.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const posterFile = join(here, "entry.png");
const targetDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const targetFile = join(targetDir, "entry.png");

// Bounty limits for the image.
const MAX_SIZE_BYTES = 1024 * 1024;
const MAX_EDGE_PX = 1024;

// The first eight bytes of every PNG file.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function reject(detail) {
  throw new Error(`poster rejected: ${detail}`);
}

// Read width and height out of the IHDR chunk (bytes 16..24 of the file).
function readDimensions(png) {
  if (png.length < 24) reject("file is too short to hold a PNG header");
  if (!png.subarray(0, 8).equals(PNG_MAGIC)) {
    reject("missing PNG magic bytes");
  }
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width === 0 || height === 0) reject("zero width or height in IHDR");
  return { width, height };
}

function validate(png) {
  if (png.length === 0) reject("poster file is empty");
  if (png.length > MAX_SIZE_BYTES) {
    reject(`poster is ${png.length} bytes, over the ${MAX_SIZE_BYTES} limit`);
  }
  const size = readDimensions(png);
  if (size.width > MAX_EDGE_PX || size.height > MAX_EDGE_PX) {
    reject(`poster is ${size.width}x${size.height}, over ${MAX_EDGE_PX}x${MAX_EDGE_PX}`);
  }
  return size;
}

if (!existsSync(posterFile)) {
  reject(`no poster found at ${posterFile}`);
}

const poster = readFileSync(posterFile);
const { width, height } = validate(poster);

mkdirSync(targetDir, { recursive: true });
writeFileSync(targetFile, poster);

// Read the output back: a partial or corrupted write must never pass.
const roundTrip = readFileSync(targetFile);
if (!roundTrip.equals(poster)) {
  reject("output differs from the poster after writing");
}

const sha = createHash("sha256").update(poster).digest("hex");
console.log(`done: ${targetFile} — ${width}x${height}px, ${poster.length} bytes, sha256 ${sha}`);
