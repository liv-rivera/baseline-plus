// Draws every logo file from scripts/brand/logo.svg: the phone app's icons, the website's
// icons and the logo in emails (scripts/email-art/logo.svg).
//
// Run after changing the logo:  npm run brand:render && npm run email:art
// The logo is also drawn in src/components/BrandMark.tsx (website) and
// mobile/src/features/opening/timeline.ts (opening animation). Change those by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const root = join(import.meta.dirname, "..");
const source = readFileSync(join(import.meta.dirname, "brand", "logo.svg"), "utf8");
const mark = source.match(/<g id="mark"[\s\S]*<\/g>/)[0];
const GREEN = "#0f3d2e";
/** The middle of the mark, so it can be scaled around it. */
const CENTRE = { x: 525, y: 508 };

/** The mark at `scale`, with thicker strokes when `heavy` so it holds up at small sizes. */
function draw({ scale = 1, background, radius = 0, white = false, heavy = false }) {
  let art = mark;
  if (heavy) art = art.replace('stroke-width="72"', 'stroke-width="96"').replace('stroke-width="48"', 'stroke-width="68"');
  if (white) art = art.replace(/stroke="#[0-9a-f]{6}"/g, 'stroke="#ffffff"');
  const place = scale === 1 ? "" : ` transform="translate(${512 - CENTRE.x * scale} ${512 - CENTRE.y * scale}) scale(${scale})"`;
  const back = background ? `<rect width="1024" height="1024" rx="${radius}" fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${back}<g${place}>${art}</g></svg>`;
}

const png = (svg, size) => Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
/** App icons can't have a see-through channel. */
const solid = (svg, size) => sharp(png(svg, size)).removeAlpha().png().toBuffer();
const save = (path, data) => writeFileSync(join(root, path), data);

/** An .ico that holds one PNG per size. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size % 256, at);
    header.writeUInt8(size % 256, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

const full = draw({ background: GREEN });
const small = draw({ scale: 1.2, background: GREEN, radius: 230, heavy: true });

save("mobile/assets/images/icon.png", await solid(full, 1024));
save("mobile/assets/images/favicon.png", png(small, 48));
// Android crops its icons to a circle about 60% of the canvas wide.
save("mobile/assets/images/android-icon-foreground.png", png(draw({ scale: 0.68 }), 1024));
save("mobile/assets/images/android-icon-monochrome.png", png(draw({ scale: 0.68, white: true }), 1024));

save("src/app/apple-icon.png", await solid(full, 180));
save("src/app/favicon.ico", ico([16, 32, 48, 256].map((size) => ({ size, data: png(small, size) }))));
save("public/icons/icon-192.png", await solid(full, 192));
save("public/icons/icon-512.png", await solid(full, 512));
save("public/icons/badge-96.png", png(draw({ scale: 1.35, white: true, heavy: true }), 96));

const email = draw({ scale: 1.2, background: "#143a2e", radius: 307, heavy: true });
save("scripts/email-art/logo.svg", email.replace("<svg ", '<svg width="30" height="30" ') + "\n");

console.log("Rendered the logo files.");
