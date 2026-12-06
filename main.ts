// news-image-20261206 briefing entry — main.ts (Node 22, standard library only).
//
// What this program does: it writes the image held in this repository to
// /output/entry.png. That is the whole entry, and it is the form the
// competition's own rules describe: "the simplest program copies an image
// the repository holds".
//
// The image itself was NOT drawn by this program and NOT drawn by Muse.
// It was supplied by Pan (the person this entry is for), made with
// assistance from another AI — see README.md / PROVENANCE.md for the full,
// honest provenance. This program only copies those supplied bytes,
// unchanged, so the run is deterministic and needs no network.
//
// Why the image travels as base64: the push tool used to upload this
// repository takes text only, so the binary PNG cannot travel through it
// (this is exactly what broke Chain Rush's first submission). The image is
// therefore shipped as the text file entry.png.b64, and this program
// decodes it back to the original bytes when entry.png is not already
// present beside it. The decoded bytes are byte-identical to the supplied
// image (MD5 ebabe40d8300cc18da1ea9cfc3afc771).
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It writes out/entry.png and prints nothing on success. If the image is
// past the gate limits (over 1 MiB, or over 1024x1024), it still writes it
// but reports the refusal on stderr, so a local run shows it first.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const pngPath = join(here, "entry.png");
const b64Path = join(here, "entry.png.b64");
const target = join(outDir, "entry.png");

// Gate limits for this bounty: at most 1 MiB, at most 1024x1024 pixels.
const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

function pngSize(bytes: Buffer): { width: number; height: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || !sig.every((v, i) => bytes[i] === v)) return null;
  if (bytes.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function loadImageBytes(): Buffer | null {
  if (existsSync(pngPath)) return readFileSync(pngPath);
  if (existsSync(b64Path)) {
    const text = readFileSync(b64Path, "utf8").replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
    return Buffer.from(text, "base64");
  }
  return null;
}

const bytes = loadImageBytes();
if (bytes === null) {
  console.error("main.ts: neither entry.png nor entry.png.b64 is present in the repository");
  process.exitCode = 1;
} else {
  const size = pngSize(bytes);
  const problems: string[] = [];
  if (bytes.length > MAX_BYTES) problems.push(`entry.png is ${bytes.length} bytes (max ${MAX_BYTES})`);
  if (size === null) problems.push("entry.png is not a PNG whose size can be read");
  else if (size.width > MAX_WIDTH || size.height > MAX_HEIGHT) {
    problems.push(`entry.png is ${size.width}x${size.height} pixels (max ${MAX_WIDTH}x${MAX_HEIGHT})`);
  }
  mkdirSync(outDir, { recursive: true });
  // Write the bytes directly (not a file copy) so the base64 path and the
  // plain-PNG path produce the same output.
  writeFileSync(target, bytes);
  if (problems.length > 0) {
    console.error(`main.ts: wrote entry.png (${bytes.length} bytes), but the gate refuses it:`);
    for (const p of problems) console.error(`  ${p}`);
  }
}
