import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const { session, full, redirect } = vi.hoisted(() => ({
  session: vi.fn(),
  full: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect ${to}`);
  }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: session }));
vi.mock("@/app/requestAccess", () => ({ requestAccess: vi.fn() }));
vi.mock("@/lib/betaSpots", () => ({ isBetaFullForVisitors: full }));
import Home from "./page";

const open = (params: Record<string, string> = {}) => Home({ searchParams: Promise.resolve(params) });
beforeEach(() => {
  session.mockReset().mockResolvedValue(null);
  full.mockReset().mockResolvedValue(false);
});

it("leads with requesting access, then the sample dashboard", async () => {
  render(await open());
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getAllByRole("link", { name: "Request beta access" })[1]).toHaveAttribute("href", "#request-access");
  expect(screen.getByRole("link", { name: "Explore the sample dashboard" })).toHaveAttribute("href", "/demo");
  expect(screen.getByRole("form", { name: "Request beta access" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Your email address" })).toBeRequired();
});

it("offers the waitlist once the beta is full", async () => {
  full.mockResolvedValue(true);
  render(await open());
  expect(screen.getByRole("form", { name: "Join the waitlist" })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Join the waitlist" })).toHaveLength(3);
  expect(screen.queryByText("Request beta access")).toBeNull();
  expect(screen.getByText(/The beta is full right now/)).toBeInTheDocument();
});

it("sends signed-in people to their dashboard, so verification links still work", async () => {
  session.mockResolvedValueOnce({ user: {} });
  await expect(open()).rejects.toThrow("redirect /home");
});

it("passes invite links and failed email links on to the log-in page", async () => {
  await expect(open({ join: "sam+run@example.test" })).rejects.toThrow("redirect /log-in?join=sam%2Brun%40example.test");
  await expect(open({ error: "TOKEN_EXPIRED" })).rejects.toThrow("redirect /log-in?error=TOKEN_EXPIRED");
});
