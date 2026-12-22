import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardTabs } from "./DashboardTabs";

vi.mock("next/navigation", () => ({ usePathname: () => "/home/rest" }));

describe("DashboardTabs", () => {
  it("links the overview and every detail page, marking the current one", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<DashboardTabs />);
    const nav = screen.getByRole("navigation", { name: "Dashboard pages" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("link", { name: "Rest" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Steps" })).not.toHaveAttribute("aria-current");
  });
});
