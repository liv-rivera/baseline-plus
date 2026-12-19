import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";
import About from "@/app/about/page";
import Privacy from "@/app/privacy/page";
import Terms from "@/app/terms/page";

it("links to About, Privacy, Terms and the contact address", () => {
  render(<SiteFooter />);
  const nav = within(screen.getByRole("navigation", { name: "Site" }));
  expect(nav.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
  expect(nav.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  expect(nav.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  expect(nav.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "mailto:hello@baselineplus.app");
});

it.each([
  ["About", About, "About Baseline+"],
  ["Privacy", Privacy, "Privacy policy"],
  ["Terms", Terms, "Terms of use"],
])("renders the %s page with the footer", (_name, Page, title) => {
  render(<Page />);
  expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Site" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Baseline+" })).toHaveAttribute("href", "/");
});
