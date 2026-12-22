import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { YourData } from "./YourData";

it("explains storage, the download, each kind of deletion and the restore history", () => {
  render(<YourData />);
  expect(screen.getByRole("heading", { name: "Your data" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Download my records" })).toHaveAttribute("href", "/api/export");
  expect(screen.getByRole("link", { name: /full data and privacy guide/ })).toHaveAttribute("href", "/privacy-guide");
  const text = document.body.textContent ?? "";
  for (const phrase of ["JSON file", "Delete all data", "Delete my account", "up to 6 hours", "stays on your device"])
    expect(text).toContain(phrase);
});
