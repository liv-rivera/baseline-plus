import { UserRound } from "lucide-react";
import { initials, isOwnPhotoUrl } from "@/lib/profilePhoto";
import styles from "./Avatar.module.css";

/** The person's photo, or their initials (or a person icon) when there is none. Decorative: the name is always shown nearby. */
export function Avatar({
  image,
  name,
  size = 40,
}: {
  image?: string | null;
  name?: string | null;
  size?: number;
}) {
  const letters = initials(name);
  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {isOwnPhotoUrl(image) ? (
        // A small, already-resized photo behind the session cookie, so next/image adds nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" width={size} height={size} />
      ) : letters ? (
        letters
      ) : (
        <UserRound size={size * 0.5} strokeWidth={1.7} />
      )}
    </span>
  );
}
