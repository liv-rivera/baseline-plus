"use client";
import { useActionState, useState } from "react";
import { manageInvite, type InviteState } from "./betaInviteActions";
import styles from "./betaInvites.module.css";

export interface InviteRow {
  email: string;
  note: string | null;
  createdAt: string;
  emailedAt: string | null;
  joined: boolean;
  link: string;
}

export interface RequestRow {
  email: string;
  message: string | null;
  hasIphone: boolean;
  createdAt: string;
  invited: boolean;
  joined: boolean;
}

const initial: InviteState = { ok: false, message: "" };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function status(invite: InviteRow) {
  if (invite.joined) return <span className={styles.joined}>Joined</span>;
  if (invite.emailedAt) return `Invite emailed ${day(invite.emailedAt)}`;
  return `Added ${day(invite.createdAt)}, not emailed`;
}

export function BetaInvites({ spots, requests, iphones, invites, canEmail }: { spots: { testers: number; limit: number }; requests: RequestRow[]; iphones: { people: number; goal: number }; invites: InviteRow[]; canEmail: boolean }) {
  const [state, act, pending] = useActionState(manageInvite, initial);
  const [copied, setCopied] = useState("");

  const full = spots.testers >= spots.limit;
  const unused = invites.filter((invite) => !invite.joined).length;

  async function copy(invite: InviteRow) {
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopied(invite.email);
    } catch {
      setCopied("");
      window.prompt("Copy this sign-up link", invite.link);
    }
  }

  return (
    <>
    <section id="access-requests" className={styles.section}>
      <h2>{full ? "Waitlist" : "Requests for access"}</h2>
      <p>
        <strong>{spots.testers} of {spots.limit}</strong> testers have signed up
        {unused > 0 && `, and ${unused} more ${unused === 1 ? "has an invite they haven't" : "have invites they haven't"} used`}.{" "}
        {full
          ? "The homepage now offers the waitlist. People are listed in the order they asked, and you can still approve anyone."
          : `At ${spots.limit}, the homepage form becomes a waitlist.`}
      </p>
      <p>
        <strong>{iphones.people} of {iphones.goal}</strong> people with iPhones have asked to test the app, counting everyone waiting or approved.
        {iphones.people >= iphones.goal && " That's enough to start TestFlight."}
      </p>
      {requests.length === 0 ? (
        <p className={styles.empty}>Nobody is waiting. Requests from the homepage form show up here.</p>
      ) : (
        <>
          <p>
            {canEmail
              ? "Approving emails them that they're in, with a link to create their account."
              : "Approving adds the address to your invites. Copy their sign-up link from there and send it yourself."}{" "}
            Dismissing deletes the request, and they aren&apos;t told.
          </p>
          <ul className={styles.list} aria-label="People asking for access">
            {requests.map((request) => (
              <li key={request.email}>
                <div className={styles.who}>
                  <span className={styles.email}>{request.email}</span>
                  {request.message && <span className={styles.message}>{request.message}</span>}
                  <span className={styles.meta}>
                    Asked {day(request.createdAt)}
                    {request.hasIphone && ", has an iPhone"}
                    {request.joined ? ", already has an account" : request.invited ? ", already invited" : ""}
                  </span>
                </div>
                <div className={styles.row}>
                  {!request.joined && (
                    <form action={act}>
                      <input type="hidden" name="op" value="approve" />
                      <input type="hidden" name="email" value={request.email} />
                      <button disabled={pending} aria-label={`Approve ${request.email}`}>Approve</button>
                    </form>
                  )}
                  <form action={act}>
                    <input type="hidden" name="op" value="dismiss" />
                    <input type="hidden" name="email" value={request.email} />
                    <button className={styles.quiet} disabled={pending} aria-label={`Dismiss ${request.email}`}>Dismiss</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <p role="status" className={state.ok ? styles.ok : styles.problem}>
        {state.message}
      </p>
    </section>

    <section id="beta-invites" className={styles.section}>
      <h2>Beta invites</h2>
      <p>
        Baseline+ is invite-only. Add someone&apos;s email address and they can create an account with that
        address. Nobody else can sign up. Only you see this section.
      </p>

      <form action={act} className={styles.add}>
        <input type="hidden" name="op" value="add" />
        <label>
          Email address
          <input name="email" type="email" autoComplete="off" maxLength={254} required />
        </label>
        <label>
          Note for you (optional)
          <input name="note" maxLength={80} placeholder="Sam from run club" />
        </label>
        {canEmail && (
          <label>
            <input type="checkbox" name="send" value="yes" defaultChecked />
            Email them their sign-up link now
          </label>
        )}
        <button disabled={pending}>Add invite</button>
      </form>
      {!canEmail && (
        <p>Invite emails are off until outside email is set up. Copy each person&apos;s sign-up link and send it yourself.</p>
      )}

      {invites.length === 0 ? (
        <p className={styles.empty}>No invites yet.</p>
      ) : (
        <ul className={styles.list} aria-label="Invited people">
          {invites.map((invite) => (
            <li key={invite.email}>
              <div className={styles.who}>
                <span className={styles.email}>{invite.email}</span>
                <span className={styles.meta}>
                  {invite.note ? `${invite.note} · ` : ""}
                  {status(invite)}
                </span>
              </div>
              <div className={styles.row}>
                {!invite.joined && (
                  <button type="button" className={styles.quiet} onClick={() => copy(invite)}>
                    {copied === invite.email ? "Link copied" : "Copy sign-up link"}
                  </button>
                )}
                {!invite.joined && canEmail && (
                  <form action={act}>
                    <input type="hidden" name="op" value="resend" />
                    <input type="hidden" name="email" value={invite.email} />
                    <button className={styles.quiet} disabled={pending}>
                      {invite.emailedAt ? "Email again" : "Email link"}
                    </button>
                  </form>
                )}
                <form action={act}>
                  <input type="hidden" name="op" value="remove" />
                  <input type="hidden" name="email" value={invite.email} />
                  <button className={styles.quiet} disabled={pending} aria-label={`Remove invite for ${invite.email}`}>
                    Remove
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
    </>
  );
}
