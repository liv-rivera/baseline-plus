import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { notify, refresh } = vi.hoisted(() => ({ notify: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ authClient: { $store: { notify } } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { ProfilePhoto } from "./ProfilePhoto";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it("shows initials and an Add photo button when there is no photo", () => {
  const { container } = render(<ProfilePhoto image={null} name="Olivia Rivera" />);
  expect(container).toHaveTextContent("OR");
  expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
});

it("ignores an image address the app didn't make", () => {
  const { container } = render(<ProfilePhoto image="https://tracker.example/p.png" name="Liv" />);
  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
});

it("shows the saved photo and removes it", async () => {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ image: null }), { status: 200 }));
  const { container } = render(<ProfilePhoto image="/api/profile-photo?v=7" name="Liv" />);
  expect(container.querySelector("img")).toHaveAttribute("src", "/api/profile-photo?v=7");
  await userEvent.setup().click(screen.getByRole("button", { name: "Remove" }));
  expect(fetchMock).toHaveBeenCalledWith("/api/profile-photo", { method: "DELETE" });
  expect(screen.getByRole("status")).toHaveTextContent("Photo removed.");
  expect(container.querySelector("img")).toBeNull();
  expect(notify).toHaveBeenCalledWith("$sessionSignal");
  expect(refresh).toHaveBeenCalled();
});

it("turns away files that aren't photos", async () => {
  render(<ProfilePhoto image={null} name="Liv" />);
  const user = userEvent.setup({ applyAccept: false });
  await user.upload(screen.getByLabelText("Choose a profile photo"), new File(["x"], "notes.pdf", { type: "application/pdf" }));
  expect(screen.getByRole("status")).toHaveTextContent("isn't a photo");
});
