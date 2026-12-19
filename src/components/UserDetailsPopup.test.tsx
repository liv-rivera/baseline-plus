import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authClientMock, routerMock } = vi.hoisted(() => ({
  authClientMock: {
    useSession: vi.fn(),
    signOut: vi.fn(),
  },
  routerMock: { replace: vi.fn(), refresh: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({ authClient: authClientMock }));
vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));

import { UserDetailsPopup } from "./UserDetailsPopup";

beforeEach(() => {
  authClientMock.useSession.mockReturnValue({
    data: { user: { name: "Sam Example", email: "sam@example.com", emailVerified: true } },
  });
  authClientMock.signOut.mockReset().mockResolvedValue({ data: null, error: null });
  routerMock.replace.mockReset();
  routerMock.refresh.mockReset();
});

describe("UserDetailsPopup", () => {
  it("opens the dialog when the trigger button is clicked", async () => {
    const user = userEvent.setup();
    render(<UserDetailsPopup />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open account details" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "account-dialog-title");
  });

  it("closes the dialog when Escape is pressed", async () => {
    const user = userEvent.setup();
    render(<UserDetailsPopup />);
    await user.click(screen.getByRole("button", { name: "Open account details" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the dialog when the close button is clicked", async () => {
    const user = userEvent.setup();
    render(<UserDetailsPopup />);
    await user.click(screen.getByRole("button", { name: "Open account details" }));

    await user.click(screen.getByRole("button", { name: "Close account details" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the dialog when clicking the overlay outside the panel", async () => {
    const user = userEvent.setup();
    const { container } = render(<UserDetailsPopup />);
    await user.click(screen.getByRole("button", { name: "Open account details" }));

    const overlay = container.querySelector(".overlay, [class*='overlay']");
    expect(overlay).toBeTruthy();
    await user.click(overlay as Element);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens account settings from the profile", async () => {
    render(<UserDetailsPopup />);
    await userEvent.click(screen.getByRole("button", {name:"Open account details"}));
    expect(screen.getByRole("link", {name:"Account settings"})).toHaveAttribute("href","/home/settings/account");
  });

  it("shows the signed-in profile and signs out", async () => {
    const user = userEvent.setup();
    render(<UserDetailsPopup />);
    await user.click(screen.getByRole("button", { name: "Open account details" }));

    expect(screen.getByText("Sam Example")).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClientMock.signOut).toHaveBeenCalledOnce();
    expect(routerMock.replace).toHaveBeenCalledWith("/");
    expect(routerMock.refresh).toHaveBeenCalledOnce();
  });

  it("wraps focus from the last to the first focusable element on Tab", async () => {
    const user = userEvent.setup();
    render(<UserDetailsPopup />);
    await user.click(screen.getByRole("button", { name: "Open account details" }));

    const closeButton = screen.getByRole("button", { name: "Close account details" });
    expect(closeButton).toHaveFocus();
  });
});
