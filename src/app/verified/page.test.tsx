import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import Verified from "./page";

it("sends people back to the app once their email is verified", async () => {
  render(await Verified({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("status")).toHaveTextContent("Go back to the Baseline+ app");
});

it("explains a link that failed", async () => {
  render(await Verified({ searchParams: Promise.resolve({ error: "TOKEN_EXPIRED" }) }));
  expect(screen.getByRole("alert")).toHaveTextContent("Send the link again");
});
