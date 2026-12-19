import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
const { client, refresh } = vi.hoisted(() => ({
  client: { changePassword: vi.fn(), revokeOtherSessions: vi.fn() },
  refresh: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: client }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { OtherDevices, PasswordSettings } from "./PasswordSettings";

beforeEach(() => vi.clearAllMocks());

async function fill(newPassword: string, confirm = newPassword) {
  const user = userEvent.setup();
  await user.click(screen.getByText("Change password", { selector: "summary" }));
  await user.type(screen.getByLabelText("Current password"), "old-password-123");
  await user.type(screen.getByLabelText("New password"), newPassword);
  await user.type(screen.getByLabelText("Confirm new password"), confirm);
  await user.click(screen.getByRole("button", { name: "Change password" }));
}

it("changes the password and signs out other devices by default", async () => {
  client.changePassword.mockResolvedValue({});
  render(<PasswordSettings />);
  await fill("new-password-456");
  expect(client.changePassword).toHaveBeenCalledWith({
    currentPassword: "old-password-123",
    newPassword: "new-password-456",
    revokeOtherSessions: true,
  });
  expect(screen.getByRole("status")).toHaveTextContent("Password changed.");
  expect(screen.getByLabelText("Current password")).toHaveValue("");
});

it("stops when the new passwords don't match", async () => {
  render(<PasswordSettings />);
  await fill("new-password-456", "new-password-789");
  expect(client.changePassword).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("don't match");
});

it("reports a wrong current password", async () => {
  client.changePassword.mockResolvedValue({ error: {} });
  render(<PasswordSettings />);
  await fill("new-password-456");
  expect(screen.getByRole("status")).toHaveTextContent("Check your current password");
});

it("signs out other devices", async () => {
  client.revokeOtherSessions.mockResolvedValue({});
  render(<OtherDevices />);
  await userEvent.click(screen.getByRole("button", { name: "Sign out other devices" }));
  expect(client.revokeOtherSessions).toHaveBeenCalled();
  expect(await screen.findByText(/Signed out everywhere else/)).toBeInTheDocument();
});
