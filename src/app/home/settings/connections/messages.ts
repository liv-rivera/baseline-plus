import type { SyncErrorCode } from "@/lib/deviceSync/providers";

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

/** Messages for coming back from Oura's approval page. */
export const CONNECT_PROBLEMS: Record<string, string> = {
  cancelled: "Oura wasn't connected, because the request was cancelled.",
  expired: "That took too long or was started in another browser. Try connecting Oura again.",
  setup: "This site isn't set up for Oura yet.",
  failed: "Oura couldn't be connected. Please try again.",
};
