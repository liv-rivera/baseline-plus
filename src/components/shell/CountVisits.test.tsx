import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
let path = "/home";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
import { CountVisits } from "./CountVisits";

afterEach(() => vi.unstubAllGlobals());

it("sends each counted page once a day, and nothing for other pages", () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const { rerender } = render(<CountVisits />);
  for (path of ["/home/steps", "/home/journal", "/home", "/home/settings/about-you"]) rerender(<CountVisits />);
  expect(fetchMock.mock.calls.map(([, init]) => init.body)).toEqual(['{"page":"dashboard"}', '{"page":"journal"}']);
});
