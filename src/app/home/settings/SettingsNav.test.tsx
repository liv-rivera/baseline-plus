import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/home/settings/billing" }));
import { SettingsNav } from "./SettingsNav";

it("marks the open page and hides beta invites from everyone but the owner", () => {
  render(<SettingsNav owner={false} />);
  expect(screen.getByRole("link", { name: "Plan & billing" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/home/settings/account");
  expect(screen.queryByRole("link", { name: "Beta invites" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Beta usage" })).not.toBeInTheDocument();
});

it("shows beta invites and usage to the owner", () => {
  render(<SettingsNav owner />);
  expect(screen.getByRole("link", { name: "Beta invites" })).toHaveAttribute("href", "/home/settings/invites");
  expect(screen.getByRole("link", { name: "Beta usage" })).toHaveAttribute("href", "/home/settings/usage");
});
