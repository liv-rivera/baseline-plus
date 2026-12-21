// Turns the original Unsplash photos into the graded WebP files in public/photos.
//
//   node scripts/process-photos.mjs <folder of originals> [--download]
//
// Originals are named <key>.jpg (see src/content/photos.json). With --download the
// script fetches any missing original from images.unsplash.com first.
//
// Editing is limited to traditional adjustments so every image stays a real photo:
// a slight desaturation, lifted shadows and a neutral (no warm/tan) balance.
// Never add AI-generated or AI-edited images here.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const photos = JSON.parse(await readFile(path.join(root, "src/content/photos.json"), "utf8"));
const widths = [640, 1280, 1920];
const outDir = path.join(root, "public/photos");

const [inputDir, ...flags] = process.argv.slice(2);
if (!inputDir) {
  console.error("Usage: node scripts/process-photos.mjs <folder of originals> [--download]");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

for (const photo of photos) {
  const original = path.join(inputDir, `${photo.key}.jpg`);
  if (!existsSync(original)) {
    if (!flags.includes("--download")) throw new Error(`Missing ${original} (run with --download)`);
    const response = await fetch(`https://images.unsplash.com/${photo.file}?w=2400&q=90&fm=jpg`);
    if (!response.ok) throw new Error(`Download failed for ${photo.key}: ${response.status}`);
    writeFileSync(original, Buffer.from(await response.arrayBuffer()));
  }

  for (const width of widths) {
    await sharp(original)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      // Neutral grade: 10% less saturation, shadows lifted a little, highlights eased.
      .modulate({ saturation: 0.9 })
      .linear(0.93, 10)
      .webp({ quality: 74, effort: 5 })
      .toFile(path.join(outDir, `${photo.key}-${width}.webp`));
  }
  console.log(`✓ ${photo.key}`);
}
