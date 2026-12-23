// The emails Baseline+ sends: beta invites, email verification and password resets.
// Each one has a plain-text version and an HTML version that matches the site: neutral
// near-white page, white card, serif headline, near-black pill button. The HTML sticks to
// what email apps reliably support: tables for layout, inline styles, no web fonts (the
// serif falls back to Georgia), and one image sent inside the email (cid:) rather than
// loaded from a server. The invite leads with a real photo; the others with an illustration.

import { emailArt, type EmailArtName } from "./emailArt.ts";

/** "approved" is the invite someone gets after asking on the homepage. "request" goes to the owner when someone asks for beta access. The others go to the person using the address. */
export type AccountEmailAction = "verify" | "reset" | "invite" | "approved" | "request";

export interface InlineImage {
  /** Referenced from the HTML as cid:<contentId>. */
  contentId: string;
  filename: string;
  contentType: "image/png" | "image/jpeg";
  /** Base64-encoded image. */
  base64: string;
}

export interface AccountEmailContent {
  subject: string;
  text: string;
  html: string;
  images: InlineImage[];
}

// Mirrors the design tokens in src/app/globals.css.
const colors = {
  page: "#fafaf9",
  surface: "#ffffff",
  surfaceMuted: "#f1f2f0",
  ink: "#1c211e",
  muted: "#5c605d",
  line: "#e4e5e2",
  brand: "#143a2e",
  brandInk: "#f3eee4",
  action: "#1c211e",
  accent: "#1f6b4c",
};

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const serif = "'Instrument Serif', Georgia, 'Times New Roman', serif";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function siteHost(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

interface Layout {
  art: EmailArtName;
  artAlt: string;
  /** Shown as the inbox preview line, hidden in the email itself. */
  preview: string;
  heading: string;
  /** Paragraphs of trusted HTML (dynamic values already escaped). */
  intro: string[];
  button: string;
  url: string;
  /** Optional block between the button and the fallback link. */
  extra?: string;
  /** Small print under the card explaining why this email arrived. */
  footnote: string;
}

function paragraph(html: string) {
  return `<p style="margin:0 0 16px;font-family:${font};font-size:16px;line-height:26px;color:${colors.muted};">${html}</p>`;
}

function render(layout: Layout) {
  const photo = emailArt[layout.art].contentType === "image/jpeg";
  const url = escapeHtml(layout.url);
  const host = escapeHtml(siteHost(layout.url));
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(layout.heading)}</title>
<style>
  @media (max-width: 600px) {
    .bp-card { padding: 24px 20px 28px !important; }
    .bp-heading { font-size: 30px !important; line-height: 36px !important; }
    .bp-button { width: 100% !important; }
    .bp-button a { display: block !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${colors.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(layout.preview)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${colors.page};">
  <tr>
    <td align="center" style="padding:32px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td style="padding:0 4px 20px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="30" height="30" align="center" valign="middle" style="width:30px;height:30px;border-radius:9px;background-color:${colors.brand};font-family:${serif};font-size:18px;line-height:30px;color:${colors.brandInk};">B</td>
                <td style="padding-left:10px;font-family:${serif};font-size:24px;letter-spacing:-0.2px;color:${colors.ink};">Baseline+</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          ${photo ? `<td style="padding:0;background-color:${colors.surface};border:1px solid ${colors.line};border-bottom:0;border-radius:20px 20px 0 0;overflow:hidden;line-height:0;">
            <img src="cid:${layout.art}" width="560" alt="${escapeHtml(layout.artAlt)}" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:20px 20px 0 0;">
          </td>
        </tr>
        <tr>
          ` : ""}<td class="bp-card" style="background-color:${colors.surface};border:1px solid ${colors.line};${photo ? "border-top:0;border-radius:0 0 20px 20px;" : "border-radius:20px;"}box-shadow:0 1px 2px rgba(20,24,22,0.05),0 8px 24px rgba(20,24,22,0.07);padding:${photo ? "28px" : "32px"} 40px 36px;">
            ${photo ? "" : `<img src="cid:${layout.art}" width="480" alt="${escapeHtml(layout.artAlt)}" style="display:block;width:100%;max-width:480px;height:auto;margin:0 auto 28px;border:0;border-radius:14px;">`}
            <h1 class="bp-heading" style="margin:0 0 16px;font-family:${serif};font-size:36px;line-height:42px;font-weight:400;letter-spacing:-0.4px;color:${colors.ink};">${escapeHtml(layout.heading)}</h1>
            ${layout.intro.map(paragraph).join("\n            ")}
            <table role="presentation" class="bp-button" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
              <tr>
                <td align="center" style="border-radius:999px;background-color:${colors.action};">
                  <a href="${url}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:${font};font-size:16px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(layout.button)}</a>
                </td>
              </tr>
            </table>
            ${layout.extra ?? ""}
            <p style="margin:0;padding-top:20px;border-top:1px solid ${colors.line};font-family:${font};font-size:13px;line-height:20px;color:${colors.muted};">
              Button not working? Copy this link into your browser:<br>
              <a href="${url}" target="_blank" style="color:${colors.accent};word-break:break-all;">${url}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 8px 0;font-family:${font};font-size:12px;line-height:19px;color:${colors.muted};text-align:center;">
            ${escapeHtml(layout.footnote)}<br>
            <span style="font-family:${serif};font-size:14px;color:${colors.ink};">Baseline+</span>${host ? ` &middot; ${host}` : ""} &middot; Not a medical device
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** The three things a new beta user will find, shown as a small list in the invite. */
const inviteHighlights = [
  { color: "#1f6b4c", title: "Compared with your own normal", body: "Steps, activity, sleep and breathwork, measured against your last four weeks. Never against anyone else." },
  { color: "#6b4fc4", title: "A quick daily check-in", body: "Energy, soreness and the symptoms you choose to track, lined up with your training." },
  { color: "#d9481f", title: "Bring your history with you", body: "Import an Apple Health export or a spreadsheet and start with weeks of data, not a blank page." },
];

function highlightsHtml() {
  const rows = inviteHighlights
    .map(
      (item) => `<tr>
                <td width="28" valign="top" style="padding:3px 0 14px;"><div style="width:12px;height:12px;border-radius:6px;background-color:${item.color};"></div></td>
                <td valign="top" style="padding:0 0 14px;font-family:${font};font-size:15px;line-height:22px;color:${colors.muted};"><strong style="color:${colors.ink};">${item.title}</strong><br>${item.body}</td>
              </tr>`,
    )
    .join("\n              ");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background-color:${colors.surfaceMuted};border-radius:16px;">
              <tr><td style="padding:20px 20px 6px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              ${rows}
              </table>
              </td></tr>
            </table>`;
}

function content(action: AccountEmailAction, email: string, url: string): { subject: string; text: string; layout: Layout } {
  const address = `<strong style="color:${colors.ink};">${escapeHtml(email)}</strong>`;

  if (action === "invite" || action === "approved") {
    const asked = action === "approved";
    const opening = asked ? "Your request for beta access is approved." : "You're invited to the Baseline+ beta.";
    const about = "Baseline+ is a training and recovery dashboard for active people living with a chronic illness. It puts your activity, sleep and how you felt in one place, so you can see how training and symptoms line up over time.";
    return {
      subject: asked ? "You're approved to try Baseline+" : "You're invited to try Baseline+",
      text: [
        opening,
        "",
        about,
        "",
        ...inviteHighlights.map((item) => `- ${item.title}: ${item.body}`),
        "",
        `The beta is invite-only, so create your account with this address (${email}):`,
        "",
        url,
        "",
        "If you weren't expecting this, you can ignore it.",
      ].join("\n"),
      layout: {
        art: "invite",
        artAlt: "Two cyclists riding a tree-lined lane, the closer one smiling",
        preview: "Your spot in the Baseline+ beta is ready.",
        heading: asked ? "You're in. Welcome to the beta" : "You're invited to the Baseline+ beta",
        intro: [
          asked ? `${opening} ${about}` : about,
          `The beta is invite-only, so create your account with ${address}, the address this email was sent to.`,
        ],
        button: "Create my account",
        url,
        extra: highlightsHtml(),
        footnote: asked
          ? "You're getting this because someone asked for Baseline+ beta access with this address. If it wasn't you, you can ignore this email."
          : "You're getting this because you were invited to the Baseline+ beta. If you weren't expecting it, you can ignore this email.",
      },
    };
  }

  if (action === "request") {
    // Leaves out who asked and what they wrote: both are typed by a stranger, and Settings shows them.
    return {
      subject: "Someone asked for Baseline+ access",
      text: [
        "Someone asked for beta access on the Baseline+ homepage.",
        "",
        "See who it is, then approve or dismiss the request:",
        "",
        url,
        "",
        `This went to ${email} because it's the owner address for Baseline+.`,
      ].join("\n"),
      layout: {
        art: "verify",
        artAlt: "An envelope with a green check mark",
        preview: "Approve or dismiss the request in Settings.",
        heading: "Someone wants to try Baseline+",
        intro: ["Someone asked for beta access on the homepage. See who it is, then approve or dismiss the request in Settings."],
        button: "Review the request",
        url,
        footnote: `This went to ${email} because it's the owner address for Baseline+.`,
      },
    };
  }

  if (action === "verify") {
    return {
      subject: "Verify your Baseline+ account",
      text: [
        "Confirm your email address",
        "",
        `Open this link to confirm ${email} and finish setting up your Baseline+ account:`,
        "",
        url,
        "",
        "The link works for one hour. If you didn't create an account, you can ignore this email.",
      ].join("\n"),
      layout: {
        art: "verify",
        artAlt: "An envelope with a green check mark",
        preview: "One tap to finish setting up your account.",
        heading: "Confirm your email address",
        intro: [
          `You're nearly done. Confirm ${address} and you'll go straight to your Baseline+ dashboard.`,
          "The link works for one hour.",
        ],
        button: "Verify my email",
        url,
        footnote: "You're getting this because someone created a Baseline+ account with this address. If it wasn't you, you can ignore this email.",
      },
    };
  }

  return {
    subject: "Reset your Baseline+ password",
    text: [
      "Reset your password",
      "",
      `Someone asked to reset the password for ${email}. Open this link to choose a new one:`,
      "",
      url,
      "",
      "The link works for 30 minutes. Once you set a new password, you'll be signed out on your other devices.",
      "",
      "If you didn't ask for this, you can ignore it. Your password stays the same.",
    ].join("\n"),
    layout: {
      art: "reset",
      artAlt: "A padlock with a key",
      preview: "Choose a new password. The link works for 30 minutes.",
      heading: "Reset your password",
      intro: [
        `Someone asked to reset the password for ${address}. Choose a new one with the button below.`,
        "The link works for 30 minutes. Once you set a new password, you'll be signed out on your other devices.",
      ],
      button: "Choose a new password",
      url,
      footnote: "Didn't ask for this? You can ignore this email. Your password stays the same.",
    },
  };
}

export function composeAccountEmail(action: AccountEmailAction, email: string, url: string): AccountEmailContent {
  const { subject, text, layout } = content(action, email, url);
  return {
    subject,
    text,
    html: render(layout),
    images: [
      {
        contentId: layout.art,
        filename: `${layout.art}.${emailArt[layout.art].extension}`,
        contentType: emailArt[layout.art].contentType,
        base64: emailArt[layout.art].base64,
      },
    ],
  };
}
