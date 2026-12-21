import { getPhoto, photoSrc, photoSrcSet } from "@/lib/photos";

/**
 * A pre-sized WebP photo from public/photos. Uses a plain <img> with srcset because the
 * files are already resized and graded, so they don't need Next's image optimizer.
 */
export function SitePhoto({
  photoKey,
  sizes,
  className,
  priority = false,
  decorative = false,
}: {
  photoKey: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  decorative?: boolean;
}) {
  const photo = getPhoto(photoKey);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={photoSrc(photo)}
      srcSet={photoSrcSet(photo)}
      sizes={sizes}
      alt={decorative ? "" : photo.alt}
      style={{ objectFit: "cover", objectPosition: photo.position }}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
}
