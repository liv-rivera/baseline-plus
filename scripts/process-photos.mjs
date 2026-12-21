// Turns the original Unsplash photos into the graded WebP files in public/photos.
//
//   node scripts/process-photos.mjs <folder of originals> [--download]
//
// Originals are named <key>.jpg (see src/content/photos.json). With --download the
// script fetches any missing original from images.unsplash.com first.
//
// Editing is limited to traditional darkroom-style adjustments so every image stays a
// real photo, and the same grade on every photo makes the set look like one series.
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

  const graded = await grade(original, photo);
  for (const width of widths) {
    await sharp(graded)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 74, effort: 5 })
      .toFile(path.join(outDir, `${photo.key}-${width}.webp`));
  }
  console.log(`✓ ${photo.key}`);
}

/**
 * One shared grade, in steps (each run separately because sharp reorders chained operations):
 * 1. Pull white balance halfway to neutral and exposure halfway to a common brightness.
 * 2. Take out about a fifth of the colour so bright pools and leaves don't shout.
 *    A photo can override saturation and balance strength in photos.json (skin-heavy
 *    close-ups need more of their own colour).
 * 3. A soft matte: blacks lifted towards a dark pine green, whites eased, never tan.
 */
async function grade(file, { saturation = 0.8, balance: balanceStrength = 0.5 } = {}) {
  const base = await sharp(file).rotate().toBuffer();
  const { channels } = await sharp(base).resize({ width: 400 }).stats();
  const means = channels.slice(0, 3).map((c) => c.mean);
  const grey = (means[0] + means[1] + means[2]) / 3;
  const luma = 0.2126 * means[0] + 0.7152 * means[1] + 0.0722 * means[2];
  const exposure = Math.min(1.15, Math.max(0.88, Math.sqrt(125 / luma)));
  const balance = means.map((m) => (grey / m) ** balanceStrength * exposure);

  const balanced = await sharp(base).linear(balance, [0, 0, 0]).toBuffer();
  const muted = await sharp(balanced).modulate({ saturation }).toBuffer();
  // Shadows land near rgb(8, 13, 12) and whites near rgb(248, 248, 248).
  return sharp(muted)
    .linear([0.941, 0.922, 0.925], [8, 13, 12])
    .jpeg({ quality: 95 })
    .toBuffer();
}
