/** The app page someone was on when they chose Send feedback, or "" when it isn't one of ours. */
export const feedbackPage = (from: unknown): string =>
  typeof from === "string" && from.length <= 100 && /^\/home(\/[a-z0-9-]+)*$/.test(from) ? from : "";
