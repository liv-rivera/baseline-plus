import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authClientMock, routerMock } = vi.hoisted(() => ({
  authClientMock: {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
  },
  routerMock: { replace: vi.fn(), refresh: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({ authClient: authClientMock }));
vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));

import { AuthForm } from "./AuthForm";

beforeEach(() => {
  authClientMock.signIn.email.mockReset();
  authClientMock.signUp.email.mockReset();
  routerMock.replace.mockReset();
  routerMock.refresh.mockReset();
});

describe("AuthForm", () => {
  it("opens on create account with the invited address filled in", () => {
    render(<AuthForm invitedEmail="sam@example.com" />);
    expect(screen.getByRole("form", { name: "Create account form" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("sam@example.com");
    expect(screen.getByText(/invited to the beta/)).toBeInTheDocument();
  });

  it("explains that sign-up is invite-only when an account can't be created", async () => {
    const user = userEvent.setup();
    authClientMock.signUp.email.mockResolvedValue({ data: null, error: { message: "Registration is closed" } });
    render(<AuthForm invitedEmail="sam@example.com" />);
    await user.type(screen.getByLabelText("Name"), "Sam");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(within(screen.getByRole("form", { name: "Create account form" })).getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("invite-only");
  });

  it("creates an account and confirms that verification email was sent", async () => {
    const user = userEvent.setup();
    authClientMock.signUp.email.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    render(<AuthForm />);

    await user.click(screen.getByRole("button", { name: "Create account" }));
    await user.type(screen.getByLabelText("Name"), "Sam Example");
    await user.type(screen.getByLabelText("Email"), "  SAM@example.com ");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(within(screen.getByRole("form", { name: "Create account form" })).getByRole("button", { name: "Create account" }));

    expect(authClientMock.signUp.email).toHaveBeenCalledWith({
      name: "Sam Example",
      email: "sam@example.com",
      password: "a-secure-password",
      callbackURL: "/",
    });
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("verification link to sam@example.com");
    expect(screen.getByRole("link", { name: "Resend verification email" })).toHaveAttribute(
      "href",
      "/recover?action=verify&email=sam%40example.com",
    );
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("logs in and navigates to the dashboard", async () => {
    const user = userEvent.setup();
    authClientMock.signIn.email.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    render(<AuthForm />);

    await user.type(screen.getByLabelText("Email"), "sam@example.com");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(within(screen.getByRole("form", { name: "Log in form" })).getByRole("button", { name: "Log in" }));

    expect(authClientMock.signIn.email).toHaveBeenCalledWith({ email: "sam@example.com", password: "a-secure-password" });
    expect(routerMock.replace).toHaveBeenCalledWith("/home");
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it("shows an email verification message for an unverified account", async () => {
    const user = userEvent.setup();
    authClientMock.signIn.email.mockResolvedValue({
      data: null,
      error: { message: "Email not verified" },
    });
    render(<AuthForm />);

    await user.type(screen.getByLabelText("Email"), "sam@example.com");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(within(screen.getByRole("form", { name: "Log in form" })).getByRole("button", { name: "Log in" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Verify your email");
    expect(within(alert).getByRole("link", { name: "Send a new verification link" })).toHaveAttribute(
      "href",
      "/recover?action=verify&email=sam%40example.com",
    );
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("says plainly when the email and password don't match", async () => {
    const user = userEvent.setup();
    authClientMock.signIn.email.mockResolvedValue({ data: null, error: { status: 401, message: "Invalid email or password" } });
    render(<AuthForm />);
    await user.type(screen.getByLabelText("Email"), "sam@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(within(screen.getByRole("form", { name: "Log in form" })).getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("don't match");
  });

  it("shows a waiting label and blocks a second submit while logging in", async () => {
    const user = userEvent.setup();
    let finish: (value: unknown) => void = () => {};
    authClientMock.signIn.email.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<AuthForm />);
    await user.type(screen.getByLabelText("Email"), "sam@example.com");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(within(screen.getByRole("form", { name: "Log in form" })).getByRole("button", { name: "Log in" }));
    const waiting = screen.getByRole("button", { name: "Logging in…" });
    expect(waiting).toBeDisabled();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    await user.click(waiting);
    expect(authClientMock.signIn.email).toHaveBeenCalledTimes(1);
    finish({ data: { user: { id: "user-1" } }, error: null });
    await vi.waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith("/home"));
  });

  it("gives password managers the right hints in each mode", async () => {
    const user = userEvent.setup();
    render(<AuthForm />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocapitalize", "none");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("minlength");
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/recover");

    await user.click(screen.getByRole("button", { name: "Create account" }));
    await vi.waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
    expect(screen.getByLabelText("Name")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("minlength", "12");
    expect(screen.getByLabelText("Password")).toHaveAttribute("passwordrules", "minlength: 12;");
    expect(screen.queryByRole("link", { name: "Forgot password?" })).not.toBeInTheDocument();
  });

  it("shows and hides the password", async () => {
    const user = userEvent.setup();
    render(<AuthForm />);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("shows an error passed in from the page, such as a failed verification link", () => {
    render(<AuthForm initialError="That verification link has expired." />);
    expect(screen.getByRole("alert")).toHaveTextContent("expired");
  });
});