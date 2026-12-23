import type { Instrumentation } from "next";

/** Counts pages and requests that failed on the server: the route's name and the type of error, nothing about who. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { countError, errorKind } = await import("@/lib/usageCounts");
  // routePath is the route's own pattern, such as /api/check-ins/[date], never the address someone opened.
  await countError(context.routePath, errorKind(error));
};
