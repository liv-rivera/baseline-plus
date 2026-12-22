import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";
import About from "@/app/about/page";
import Accessibility from "@/app/accessibility/page";
import Contact from "@/app/contact/page";
import Help from "@/app/help/page";
import HowItWorks from "@/app/how-it-works/page";
import Privacy from "@/app/privacy/page";
import PrivacyGuide from "@/app/privacy-guide/page";
import Research from "@/app/research/page";
import Security from "@/app/security/page";
import Terms from "@/app/terms/page";

const pages = { About, Accessibility, Contact, Help, HowItWorks, Privacy, PrivacyGuide, Research, Security, Terms };

it("full footer groups every site page under Product, Company, Support and Legal", () => {
  render(<SiteFooter />);
  const nav = within(screen.getByRole("navigation", { name: "Footer" }));
  expect(nav.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Product", "Company", "Support", "Legal"]);
  for (const [name, href] of [
    ["How it works", "/how-it-works"],
    ["The research", "/research"],
    ["About", "/about"],
    ["Contact", "/contact"],
    ["Help & FAQ", "/help"],
    ["Trust & security", "/security"],
    ["Privacy Policy", "/privacy"],
    ["Terms of Use", "/terms"],
    ["Accessibility", "/accessibility"],
  ]) {
    expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
  expect(screen.getByText(/All rights reserved/)).toBeInTheDocument();
});

it("compact footer links the key pages", () => {
  render(<SiteFooter variant="compact" />);
  const nav = within(screen.getByRole("navigation", { name: "Footer" }));
  expect(nav.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  expect(nav.getByRole("link", { name: "Help" })).toHaveAttribute("href", "/help");
});

it.each(Object.entries(pages))("renders the %s page with header, one h1 and the full footer", (_name, Page) => {
  render(<Page />);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("navigation", { name: "Site" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
});

it("legal pages mark the current document and list numbered sections", () => {
  render(<Privacy />);
  const legal = within(screen.getByRole("navigation", { name: "Legal documents" }));
  expect(legal.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("heading", { level: 2, name: "1. About this policy" })).toBeInTheDocument();
  expect(within(screen.getByRole("navigation", { name: "Contents" })).getAllByRole("link").length).toBeGreaterThan(10);
});
