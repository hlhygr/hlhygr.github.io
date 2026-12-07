export const grades = [
  { id: "0", name: "0 号柴油", color: "#4e7264" },
  { id: "92", name: "92 号汽油", color: "#be633f" },
  { id: "95", name: "95 号汽油", color: "#8b638a" },
  { id: "98", name: "98 号汽油", color: "#537c9d" },
  { id: "a98", name: "爱跑 98", color: "#b78936" },
];
export const shift = (day, n) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const sino = (id) => id === "98" || id === "a98";
export function timeline(data) {
  const windows = [
    ...new Set([...Object.keys(data.windows), ...Object.keys(data.notices)]),
  ].sort();
  const effective = new Map();
  let caps = {};
  for (const day of windows) {
    const notice = data.notices[day];
    if (!notice?.hold) caps = notice?.prices ?? {};
    effective.set(shift(day, 1), { ...caps });
  }
  const capDates = [...effective.keys()];
  const quoteDates = Object.keys(data.quotes).sort();
  function price(day, id) {
    if (sino(id)) {
      const start = quoteDates.findLast((d) => d <= day);
      const row = data.quotes[start];
      return row && day <= row.end ? row.prices[id] ?? null : null;
    }
    const start = capDates.findLast((d) => d <= day);
    return effective.get(start)?.[id] ?? null;
  }
  const events = windows.map((day) => ({
    day,
    start: shift(day, 1),
    official: true,
    ids: grades.map((g) => g.id),
    notice: data.notices[day],
    source: data.notices[day]?.url ?? data.windows[day],
  }));
  for (const start of quoteDates) {
    if (windows.includes(shift(start, -1))) continue;
    const prev = shift(start, -1);
    const ids = ["98", "a98"].filter(
      (id) => price(start, id) !== price(prev, id)
    );
    if (ids.length) events.push({ day: start, start, ids, official: false });
  }
  events.sort((a, b) => a.day.localeCompare(b.day));
  function comparison(event, id) {
    const before = price(shift(event.start, -1), id);
    const after = price(event.start, id);
    return {
      before,
      after,
      delta:
        before == null || after == null
          ? null
          : Math.round((after - before) * 100) / 100,
    };
  }
  return { price, events, comparison };
}
