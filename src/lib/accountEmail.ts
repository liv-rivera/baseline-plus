import "server-only";

import nodemailer from "nodemailer";
import { Resend } from "resend";

import { composeAccountEmail, type AccountEmailAction, type InlineImage } from "@/lib/emailTemplates";

/** Named so server logs can say an email failed without printing its message or recipient. */
export class AccountEmailError extends Error {
  name = "AccountEmailError";
}

function gmailCredentials() {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows app passwords in groups of four; the spaces aren't part of it.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  return user && pass ? { user, pass } : null;
}

/**
 * Whether email can reach addresses other than the owner's. Resend's shared test sender
 * (anything @resend.dev) only delivers to the Resend account's own address, so invitees
 * would never get their invite or verification email.
 */
export function canEmailOthers(): boolean {
  const transport = process.env.BASELINE_MAIL_TRANSPORT ?? "resend";
  if (transport === "mailpit") return process.env.NODE_ENV !== "production";
  if (transport === "gmail") return Boolean(gmailCredentials());
  if (transport !== "resend") return false;
  const from = process.env.RESEND_FROM_EMAIL?.trim().toLowerCase() ?? "";
  return Boolean(process.env.RESEND_API_KEY) && Boolean(from) && !/@resend\.dev>?$/.test(from);
}

export async function sendAccountEmail(action: AccountEmailAction, email: string, url: string) {
  await deliver(email, composeAccountEmail(action, email, url));
}

export interface OutgoingEmail {
  subject: string;
  text: string;
  /** Left out for plain-text emails. */
  html?: string;
  images?: InlineImage[];
  /** Where a reply goes, when that isn't the sending address. */
  replyTo?: string;
}

export async function deliver(email: string, { subject, text, html, images = [], replyTo }: OutgoingEmail) {
  const transport = process.env.BASELINE_MAIL_TRANSPORT ?? "resend";

  if (transport === "mailpit" && process.env.NODE_ENV !== "production") {
    // Fixed loopback destination. Never forward a message to a redirect target.
    const response = await fetch("http://127.0.0.1:8025/api/v1/send", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        From: { Email: "baseline@example.test" }, To: [{ Email: email }], Subject: subject, Text: text, HTML: html,
        ReplyTo: replyTo ? [{ Email: replyTo }] : undefined,
        Attachments: images.map((image) => ({ Content: image.base64, Filename: image.filename, ContentID: image.contentId })),
      }),
    });
    if (!response.ok) throw new AccountEmailError("Local account email delivery failed.");
    return;
  }

  if (transport === "gmail") {
    // A dedicated Gmail account sending through Gmail's own SMTP server with an app password.
    const credentials = gmailCredentials();
    if (!credentials) throw new AccountEmailError("Account email delivery is unavailable.");
    const mailer = nodemailer.createTransport({ service: "gmail", auth: credentials });
    try {
      await mailer.sendMail({
        from: { name: "Baseline+", address: credentials.user },
        to: email,
        replyTo,
        subject,
        text,
        html,
        attachments: images.map((image) => ({
          filename: image.filename,
          content: Buffer.from(image.base64, "base64"),
          contentType: image.contentType,
          cid: image.contentId,
        })),
      });
    } catch {
      throw new AccountEmailError("Account email delivery failed.");
    }
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (transport !== "resend" || !apiKey || !from) {
    throw new AccountEmailError("Account email delivery is unavailable.");
  }
  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: [email],
    replyTo,
    subject,
    text,
    html,
    attachments: images.map((image) => ({
      filename: image.filename,
      content: image.base64,
      contentType: image.contentType,
      contentId: image.contentId,
    })),
  });
  if (error) throw new AccountEmailError("Account email delivery failed.");
}
