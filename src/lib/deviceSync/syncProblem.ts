import type { SyncErrorCode } from "./providers";

/** Why a sync failed, in words for the person whose device it is. */
export function syncProblem(code: SyncErrorCode, name: string): string {
  switch (code) {
    case "reauthorize":
      return `${name} stopped accepting this connection. Connect again to keep syncing.`;
    case "no_access":
      return name === "Oura"
        ? "Oura didn't share any data. This happens when the Oura Membership has ended or every kind of data was switched off while connecting."
        : `${name} didn't share any data for this account.`;
    case "rate_limited":
      return `${name} asked us to slow down. The next sync will pick up where this one stopped.`;
    default:
      return `${name} couldn't be reached. It'll be tried again at the next sync.`;
  }
}
