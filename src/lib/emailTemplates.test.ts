import { describe, expect, it } from "vitest";
import { composeAccountEmail, type AccountEmailAction } from "./emailTemplates";

const actions: AccountEmailAction[] = ["invite", "verify", "reset", "approved", "request"];

describe("account emails", () => {
  it.each(actions)("%s has text and HTML versions with the link and matching inline images", (action) => {
    const url = "https://baseline.example.test/link?token=abc&callbackURL=%2F";
    const email = composeAccountEmail(action, "sam@example.test", url);
    expect(email.text).toContain(url);
    expect(email.text).toContain("sam@example.test");
    // The link appears as the button and as the copyable fallback, with & escaped.
    expect(email.html.match(/href="https:\/\/baseline\.example\.test\/link\?token=abc&amp;callbackURL=%2F"/g)).toHaveLength(2);
    expect(email.images).toHaveLength(2);
    expect(email.images[1].contentId).toBe("logo");
    for (const image of email.images) {
      expect(email.html).toContain(`src="cid:${image.contentId}"`);
      const bytes = Buffer.from(image.base64, "base64");
      if (image.contentType === "image/png") expect(bytes.subarray(1, 4).toString()).toBe("PNG");
      else expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
      expect(image.filename).toBe(`${image.contentId}.${image.contentType === "image/png" ? "png" : "jpg"}`);
    }
  });

  it("uses the subjects people already know", () => {
    expect(composeAccountEmail("invite", "a@example.test", "x").subject).toBe("You're invited to try Baseline+");
    expect(composeAccountEmail("approved", "a@example.test", "x").subject).toBe("You're approved to try Baseline+");
    expect(composeAccountEmail("verify", "a@example.test", "x").subject).toBe("Verify your Baseline+ account");
    expect(composeAccountEmail("reset", "a@example.test", "x").subject).toBe("Reset your Baseline+ password");
  });

  it("escapes the address and link so they can't inject markup", () => {
    const email = composeAccountEmail("invite", "<b>x</b>@example.test", 'https://x.test/?a="><script>');
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<b>x</b>");
    expect(email.html).toContain("&lt;b&gt;x&lt;/b&gt;@example.test");
  });

  it("states the real link lifetimes", () => {
    expect(composeAccountEmail("verify", "a@example.test", "x").text).toContain("one hour");
    expect(composeAccountEmail("reset", "a@example.test", "x").text).toContain("30 minutes");
  });
});
