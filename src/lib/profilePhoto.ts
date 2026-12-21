/**
 * Profile photos: the rules shared by the upload route, the settings page and the avatar.
 * The browser crops and resizes a photo to a small square before it is sent, so the server
 * only has to check that what arrives is a small JPEG, PNG or WebP.
 */
export const PHOTO_SIZE = 512;
export const PHOTO_MAX_BYTES = 256 * 1024;
export const PHOTO_PATH = "/api/profile-photo";
export const PHOTO_TYPES = ["image/webp", "image/jpeg", "image/png"] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];

/** Reads the type from the file's first bytes, so a mislabelled upload is caught. */
export function sniffPhotoType(bytes: Uint8Array): PhotoType | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && ascii(1, 4) === "PNG" && bytes[0] === 0x89) return "image/png";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export type PhotoCheck = { ok: true; type: PhotoType } | { ok: false; message: string };

export function checkPhoto(bytes: Uint8Array, declaredType: string | null): PhotoCheck {
  if (bytes.length === 0) return { ok: false, message: "Choose a photo first." };
  if (bytes.length > PHOTO_MAX_BYTES) return { ok: false, message: "That photo is too large." };
  const type = sniffPhotoType(bytes);
  if (!type || type !== declaredType?.split(";")[0].trim())
    return { ok: false, message: "Use a JPEG, PNG or WebP photo." };
  return { ok: true, type };
}

/** The address stored in users.image. The version changes on every upload so caches refresh. */
export const photoUrl = (version: number) => `${PHOTO_PATH}?v=${version}`;

/** Only photos this app stored are shown, never an arbitrary address in users.image. */
export const isOwnPhotoUrl = (image: string | null | undefined): image is string =>
  typeof image === "string" && /^\/api\/profile-photo\?v=\d+$/.test(image);

/** One or two letters for the placeholder when there is no photo. */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const letters = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
  return letters.map((word) => Array.from(word)[0]).join("").toUpperCase();
}

/**
 * Cropping math for the photo editor. The photo covers a square frame of side `frame`;
 * `zoom` (1 to 3) enlarges it and `offset` moves it, always kept so the frame stays covered.
 */
export function coverScale(width: number, height: number, frame: number) {
  return Math.max(frame / width, frame / height);
}

export function clampOffset(
  offset: { x: number; y: number },
  image: { width: number; height: number },
  frame: number,
  zoom: number,
) {
  const scale = coverScale(image.width, image.height, frame) * zoom;
  const spareX = Math.max(0, (image.width * scale - frame) / 2);
  const spareY = Math.max(0, (image.height * scale - frame) / 2);
  const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value)) || 0;
  return { x: clamp(offset.x, spareX), y: clamp(offset.y, spareY) };
}

/** Where to draw the photo so it fills an output square of side `size`. */
export function placement(
  image: { width: number; height: number },
  frame: number,
  zoom: number,
  offset: { x: number; y: number },
  size: number,
) {
  const ratio = size / frame;
  const scale = coverScale(image.width, image.height, frame) * zoom * ratio;
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    x: (size - width) / 2 + offset.x * ratio,
    y: (size - height) / 2 + offset.y * ratio,
    width,
    height,
  };
}
