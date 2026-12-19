"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { authClient } from "@/lib/auth-client";
import {
  clampOffset,
  isOwnPhotoUrl,
  PHOTO_MAX_BYTES,
  PHOTO_PATH,
  PHOTO_SIZE,
  placement,
} from "@/lib/profilePhoto";
import styles from "./ProfilePhoto.module.css";

const FRAME = 260;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_ZOOM = 3;

type Offset = { x: number; y: number };

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    image.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Draws the cropped photo at upload size and encodes it small: WebP where the browser can, JPEG otherwise. */
async function encodePhoto(image: HTMLImageElement, zoom: number, offset: Offset): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  const spot = placement({ width: image.naturalWidth, height: image.naturalHeight }, FRAME, zoom, offset, PHOTO_SIZE);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, spot.x, spot.y, spot.width, spot.height);
  for (const quality of [0.86, 0.72, 0.55]) {
    let blob = await toBlob(canvas, "image/webp", quality);
    if (blob?.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= PHOTO_MAX_BYTES) return blob;
  }
  return null;
}

/** Settings > Account > Profile photo: add, reposition and zoom, replace, or remove. */
export function ProfilePhoto({ image: savedImage, name }: { image: string | null; name: string }) {
  const router = useRouter();
  const [image, setImage] = useState(isOwnPhotoUrl(savedImage) ? savedImage : null);
  const [draft, setDraft] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; start: Offset } | null>(null);

  const size = draft ? { width: draft.naturalWidth, height: draft.naturalHeight } : null;

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!draft || !element || !context) return;
    const pixels = FRAME * (window.devicePixelRatio || 1);
    element.width = element.height = pixels;
    context.clearRect(0, 0, pixels, pixels);
    const spot = placement({ width: draft.naturalWidth, height: draft.naturalHeight }, FRAME, zoom, offset, pixels);
    context.imageSmoothingQuality = "high";
    context.drawImage(draft, spot.x, spot.y, spot.width, spot.height);
  }, [draft, zoom, offset]);

  function closeEditor() {
    dialog.current?.close();
    if (draft) URL.revokeObjectURL(draft.src);
    setDraft(null);
  }

  async function choose(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    setMessage("");
    if (!file.type.startsWith("image/") && file.type !== "") {
      setMessage("That file isn't a photo. Choose a JPEG, PNG, HEIC or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMessage("That photo is over 25 MB. Choose a smaller one.");
      return;
    }
    try {
      const loaded = await loadImage(file);
      setDraft(loaded);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError("");
      dialog.current?.showModal();
    } catch {
      setMessage("Couldn't open that photo. Try a JPEG or PNG.");
    }
  }

  function changeZoom(next: number) {
    if (!size) return;
    setZoom(next);
    setOffset((current) => clampOffset(current, size, FRAME, next));
  }

  function move(next: Offset) {
    if (size) setOffset(clampOffset(next, size, FRAME, zoom));
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start: offset };
  }

  function dragTo(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    move({
      x: drag.current.start.x + event.clientX - drag.current.x,
      y: drag.current.start.y + event.clientY - drag.current.y,
    });
  }

  function nudge(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 20 : 5;
    const moves: Record<string, Offset> = {
      ArrowLeft: { x: offset.x - step, y: offset.y },
      ArrowRight: { x: offset.x + step, y: offset.y },
      ArrowUp: { x: offset.x, y: offset.y - step },
      ArrowDown: { x: offset.x, y: offset.y + step },
    };
    if (moves[event.key]) {
      event.preventDefault();
      move(moves[event.key]);
    } else if (event.key === "+" || event.key === "=") {
      changeZoom(Math.min(MAX_ZOOM, zoom + 0.1));
    } else if (event.key === "-") {
      changeZoom(Math.max(1, zoom - 0.1));
    }
  }

  function refreshSession(next: string | null) {
    setImage(next);
    // The account button in the header reads the session, so ask it to fetch the new photo address.
    authClient.$store.notify("$sessionSignal");
    router.refresh();
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const blob = await encodePhoto(draft, zoom, offset);
      if (!blob) throw new Error("encode");
      const response = await fetch(PHOTO_PATH, {
        method: "PUT",
        headers: { "Content-Type": blob.type },
        body: blob,
      });
      const body = (await response.json().catch(() => ({}))) as { image?: string; error?: string };
      if (!response.ok || !body.image) {
        setError(body.error ?? "Could not save your photo. Try again.");
        return;
      }
      closeEditor();
      refreshSession(body.image);
      setMessage("Photo saved.");
    } catch {
      setError("Could not save your photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(PHOTO_PATH, { method: "DELETE" });
      if (!response.ok) throw new Error();
      refreshSession(null);
      setMessage("Photo removed.");
    } catch {
      setMessage("Could not remove your photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.root}>
      <Avatar image={image} name={name} size={88} />
      <div className={styles.side}>
        <p className={styles.label}>Profile photo</p>
        <div className={styles.buttons}>
          <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
            {image ? "Change photo" : "Add photo"}
          </button>
          {image && (
            <button type="button" className={styles.quiet} disabled={busy} onClick={remove}>
              Remove
            </button>
          )}
        </div>
        <p className={styles.hint}>Only you see it, on your account menu and here.</p>
        <input
          ref={fileInput}
          className={styles.file}
          type="file"
          accept="image/*"
          aria-label="Choose a profile photo"
          tabIndex={-1}
          onChange={(event) => choose(event.target.files?.[0])}
        />
        <p role="status" className={styles.status}>{message}</p>
      </div>

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="photo-editor-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) closeEditor();
        }}
      >
        <div className={styles.panel}>
          <h2 id="photo-editor-title">Adjust your photo</h2>
          <p className={styles.help}>Drag to move it, and use the slider to zoom.</p>
          <div className={styles.frame} style={{ width: FRAME, height: FRAME }}>
            <canvas
              ref={canvas}
              style={{ width: FRAME, height: FRAME }}
              tabIndex={0}
              role="img"
              aria-label="Photo preview. Use the arrow keys to move it, and plus or minus to zoom."
              onPointerDown={startDrag}
              onPointerMove={dragTo}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={nudge}
            />
          </div>
          <label className={styles.zoom}>
            Zoom
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(event) => changeZoom(Number(event.target.value))}
            />
          </label>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.quiet} disabled={busy} onClick={closeEditor}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={save}>
              {busy ? "Saving…" : "Save photo"}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
