// Writes every account email as a standalone HTML file so you can open it in a browser
// and see what people receive. The inline images are swapped for data: URLs.
// Run with: npm run email:preview   (files land in email-previews/, which git ignores)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { composeAccountEmail, type AccountEmailAction } from "../src/lib/emailTemplates.ts";

const out = join(import.meta.dirname, "..", "email-previews");
mkdirSync(out, { recursive: true });

const samples: Record<AccountEmailAction, string> = {
  invite: "https://baselineplus.app/?join=sam%40example.com",
  request: "https://baselineplus.app/home/settings/invites",
  approved: "https://baselineplus.app/?join=sam%40example.com",
  verify: "https://baselineplus.app/api/auth/verify-email?token=sample-token&callbackURL=%2F",
  reset: "https://baselineplus.app/api/auth/reset-password/sample-token?callbackURL=%2Frecover",
};

for (const [action, url] of Object.entries(samples) as [AccountEmailAction, string][]) {
  const email = composeAccountEmail(action, "sam@example.com", url);
  let html = email.html;
  for (const image of email.images) html = html.replaceAll(`cid:${image.contentId}`, `data:image/png;base64,${image.base64}`);
  writeFileSync(join(out, `${action}.html`), html);
  writeFileSync(join(out, `${action}.txt`), `Subject: ${email.subject}\n\n${email.text}\n`);
}
console.log(`Wrote ${Object.keys(samples).length} previews to ${out}`);
