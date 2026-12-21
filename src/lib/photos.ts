import photoList from "@/content/photos.json";

/** A real photo from Unsplash, graded by scripts/process-photos.mjs. Never AI-generated. */
export type Photo = {
  key: string;
  unsplashId: string;
  file: string;
  photographer: string;
  year: number;
  alt: string;
  /** CSS object-position, so crops keep the person in frame. */
  position: string;
  /** Optional grade overrides used by scripts/process-photos.mjs. */
  saturation?: number;
  balance?: number;
};

export const photos: Photo[] = photoList;

export const photoWidths = [640, 1280, 1920] as const;

export function getPhoto(key: string): Photo {
  const photo = photos.find((p) => p.key === key);
  if (!photo) throw new Error(`Unknown photo: ${key}`);
  return photo;
}

export function photoSrc(photo: Photo, width: (typeof photoWidths)[number] = 1280): string {
  return `/photos/${photo.key}-${width}.webp`;
}

export function photoSrcSet(photo: Photo): string {
  return photoWidths.map((w) => `${photoSrc(photo, w)} ${w}w`).join(", ");
}

export function photoPageUrl(photo: Photo): string {
  return `https://unsplash.com/photos/${photo.unsplashId}`;
}

export function photographerUrl(photo: Photo): string {
  return `https://unsplash.com/@${photo.photographer}`;
}
