/** Today as YYYY-MM-DD in the browser's own time zone (toISOString would give the UTC date). */
export function localToday(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
