import { getRequestSession } from "@/lib/auth-session";
import { checkPhoto, PHOTO_MAX_BYTES } from "@/lib/profilePhoto";
import {
  readProfilePhoto,
  removeProfilePhoto,
  saveProfilePhoto,
} from "@/lib/profilePhotoRepository";

// Every response is about the signed-in person only; there is no way to ask for someone else's photo.
const noStore = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

export async function GET(request: Request) {
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return new Response(null, { status: 401, headers: noStore });
    const photo = await readProfilePhoto(session.user.id);
    if (!photo) return new Response(null, { status: 404, headers: noStore });
    return new Response(new Uint8Array(photo.data), {
      headers: {
        "Content-Type": photo.content_type,
        // The address carries a version (?v=) that changes on every upload.
        "Cache-Control": "private, max-age=31536000, immutable",
        Vary: "Cookie, Authorization",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    console.error("Unable to read a profile photo.");
    return new Response(null, { status: 503, headers: noStore });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return json({ error: "Sign in again to change your photo." }, 401);
    if (Number(request.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES)
      return json({ error: "That photo is too large." }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    const check = checkPhoto(bytes, request.headers.get("content-type"));
    if (!check.ok) return json({ error: check.message }, bytes.length > PHOTO_MAX_BYTES ? 413 : 400);
    const image = await saveProfilePhoto(session.user.id, check.type, bytes);
    return json({ image }, 200);
  } catch {
    console.error("Unable to save a profile photo.");
    return json({ error: "Could not save your photo. Try again." }, 503);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return json({ error: "Sign in again to change your photo." }, 401);
    await removeProfilePhoto(session.user.id);
    return json({ image: null }, 200);
  } catch {
    console.error("Unable to remove a profile photo.");
    return json({ error: "Could not remove your photo. Try again." }, 503);
  }
}
