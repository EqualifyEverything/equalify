// What a blockers-over-time chart shows, for screen readers: the range, where
// the line starts and ends, and where to find every value. Used as the
// chart's accessible name (it's exposed as an image, not Recharts' default
// role="application", which takes over VoiceOver's keys and reads nothing
// useful).
export function blockersChartSummary(
  data: { date: string; blockers: number }[],
  days: number,
  {
    subject = "blockers",
    tableHint = "Table View lists every scan.",
  }: { subject?: string; tableHint?: string } = {}
): string {
  if (data.length === 0) return `Line chart of ${subject} over the last ${days} days. ${tableHint}`;
  // Dates are YYYY-MM-DD keys; build a local date from the parts so it
  // doesn't shift a day in timezones west of UTC
  const formatDay = (key: string) => {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  const first = data[0];
  const last = data[data.length - 1];
  const count = (n: number) => `${n.toLocaleString()} ${n === 1 ? "blocker" : "blockers"}`;
  const trend = first.blockers === last.blockers
    ? `steady at ${count(last.blockers)}`
    : `from ${count(first.blockers)} on ${formatDay(first.date)} to ${count(last.blockers)} on ${formatDay(last.date)}`;
  return `Line chart of ${subject} over the last ${days} days, ${trend}. ${tableHint}`;
}
