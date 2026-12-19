import { beforeEach, expect, it, vi } from "vitest";
const { session, read, save, remove } = vi.hoisted(() => ({
  session: vi.fn(),
  read: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: session }));
vi.mock("@/lib/profilePhotoRepository", () => ({
  readProfilePhoto: read,
  saveProfilePhoto: save,
  removeProfilePhoto: remove,
}));
import { DELETE, GET, PUT } from "./route";

const url = "http://localhost/api/profile-photo";
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const put = (body: BodyInit, type: string) =>
  PUT(new Request(url, { method: "PUT", body, headers: { "content-type": type } }));

beforeEach(() => {
  vi.clearAllMocks();
  session.mockResolvedValue({ user: { id: "owned-user" } });
});

it("refuses every method when signed out, before touching the database", async () => {
  session.mockResolvedValue(null);
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await put(jpeg, "image/jpeg")).status).toBe(401);
  expect((await DELETE(new Request(url, { method: "DELETE" }))).status).toBe(401);
  expect(read).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it("serves only the signed-in person's own photo, whatever the address asks for", async () => {
  read.mockResolvedValue({ content_type: "image/jpeg", data: Buffer.from(jpeg) });
  const result = await GET(new Request(`${url}?v=1&user=someone-else`));
  expect(read).toHaveBeenCalledWith("owned-user");
  expect(result.headers.get("content-type")).toBe("image/jpeg");
  expect(result.headers.get("cache-control")).toContain("private");
  expect(result.headers.get("x-content-type-options")).toBe("nosniff");
  expect(new Uint8Array(await result.arrayBuffer())).toEqual(jpeg);
});

it("answers 404 when there is no photo", async () => {
  read.mockResolvedValue(null);
  expect((await GET(new Request(url))).status).toBe(404);
});

it("saves a checked photo and returns its new address", async () => {
  save.mockResolvedValue("/api/profile-photo?v=5");
  const result = await put(jpeg, "image/jpeg");
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ image: "/api/profile-photo?v=5" });
  expect(save).toHaveBeenCalledWith("owned-user", "image/jpeg", jpeg);
});

it("refuses files that are not small photos", async () => {
  const svg = await put("<svg onload=alert(1)>", "image/svg+xml");
  expect(svg.status).toBe(400);
  expect(await svg.json()).toEqual({ error: "Use a JPEG, PNG or WebP photo." });
  const big = new Uint8Array(300 * 1024);
  big.set(jpeg);
  expect((await put(big, "image/jpeg")).status).toBe(413);
  expect(save).not.toHaveBeenCalled();
});

it("removes the photo", async () => {
  const result = await DELETE(new Request(url, { method: "DELETE" }));
  expect(await result.json()).toEqual({ image: null });
  expect(remove).toHaveBeenCalledWith("owned-user");
});

it("reports failures without database details", async () => {
  save.mockRejectedValue(new Error("fixture connection string"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const result = await put(jpeg, "image/jpeg");
    expect(result.status).toBe(503);
    expect(await result.text()).not.toContain("connection string");
    expect(log).toHaveBeenCalledWith("Unable to save a profile photo.");
  } finally {
    log.mockRestore();
  }
});
