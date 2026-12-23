/** Messages for coming back from Oura's approval page. */
export const CONNECT_PROBLEMS: Record<string, string> = {
  cancelled: "Oura wasn't connected, because the request was cancelled.",
  expired: "That took too long or was started in another browser. Try connecting Oura again.",
  setup: "This site isn't set up for Oura yet.",
  failed: "Oura couldn't be connected. Please try again.",
};
