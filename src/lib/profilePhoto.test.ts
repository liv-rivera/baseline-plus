import { describe, expect, it } from "vitest";
import {
  checkPhoto,
  clampOffset,
  initials,
  isOwnPhotoUrl,
  PHOTO_MAX_BYTES,
  photoUrl,
  placement,
  sniffPhotoType,
} from "./profilePhoto";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const webp = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8 ")]);

describe("checking uploads", () => {
  it("recognises JPEG, PNG and WebP by their first bytes", () => {
    expect(sniffPhotoType(jpeg)).toBe("image/jpeg");
    expect(sniffPhotoType(png)).toBe("image/png");
    expect(sniffPhotoType(webp)).toBe("image/webp");
    expect(sniffPhotoType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });

  it("accepts a small photo whose bytes match its label", () => {
    expect(checkPhoto(webp, "image/webp")).toEqual({ ok: true, type: "image/webp" });
  });

  it("refuses empty, oversized, mislabelled and non-photo uploads", () => {
    expect(checkPhoto(new Uint8Array(), "image/webp").ok).toBe(false);
    const big = new Uint8Array(PHOTO_MAX_BYTES + 1);
    big.set(jpeg);
    expect(checkPhoto(big, "image/jpeg")).toEqual({ ok: false, message: "That photo is too large." });
    expect(checkPhoto(jpeg, "image/png").ok).toBe(false);
    expect(checkPhoto(Buffer.from("<svg/>"), "image/svg+xml").ok).toBe(false);
  });
});

describe("photo addresses", () => {
  it("only trusts addresses this app made", () => {
    expect(isOwnPhotoUrl(photoUrl(1734567890123))).toBe(true);
    expect(isOwnPhotoUrl("https://tracker.example/pixel.png")).toBe(false);
    expect(isOwnPhotoUrl("/api/profile-photo?v=1&x=javascript:")).toBe(false);
    expect(isOwnPhotoUrl(null)).toBe(false);
  });
});

describe("initials", () => {
  it("uses the first and last word", () => {
    expect(initials("olivia  rivera")).toBe("OR");
    expect(initials("Liv")).toBe("L");
    expect(initials("Ana María de la Cruz")).toBe("AC");
    expect(initials("  ")).toBe("");
    expect(initials(undefined)).toBe("");
  });
});

describe("cropping", () => {
  const wide = { width: 400, height: 200 };

  it("fills the square with no zoom and keeps the photo centred", () => {
    expect(placement(wide, 100, 1, { x: 0, y: 0 }, 100)).toEqual({ x: -50, y: 0, width: 200, height: 100 });
  });

  it("never lets the photo uncover the frame", () => {
    expect(clampOffset({ x: 999, y: 999 }, wide, 100, 1)).toEqual({ x: 50, y: 0 });
    expect(clampOffset({ x: -999, y: -999 }, wide, 100, 2)).toEqual({ x: -150, y: -50 });
  });

  it("scales the preview's position up to the saved size", () => {
    const spot = placement(wide, 100, 2, { x: 10, y: -20 }, 500);
    expect(spot).toEqual({ x: -750 + 50, y: -250 - 100, width: 2000, height: 1000 });
  });
});
