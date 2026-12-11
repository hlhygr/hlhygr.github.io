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
export function timeline(data, today) {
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
  const currentWindow = windows.findLast(day => day < today);
  const nextWindow = windows.find(day => day >= today);
  function price(day, id) {
    if (sino(id)) {
      const start = quoteDates.findLast((d) => d <= day);
      const row = data.quotes[start];
      return row && day <= row.end ? row.prices[id] ?? null : null;
    }
    // Beyond the last scheduled window only an explicitly effective notice is known.
    if (day > today && day > windows.at(-1) && !effective.has(day)) return null;
    const start = capDates.findLast((d) => d <= day);
    return effective.get(start)?.[id] ?? null;
  }
  function pendingPrice(day, id) {
    if (!currentWindow || day <= currentWindow || (nextWindow && day > nextWindow)) return null;
    if (sino(id)) {
      const start = quoteDates.findLast(d => d <= day);
      if (!start || start > currentWindow || day <= data.quotes[start].end) return null;
    } else if (data.notices[currentWindow]) {
      return null;
    }
    return price(currentWindow, id);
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
  return { price, pendingPrice, events, comparison };
}

const regionalGrades = [
  ...grades,
  ...[
    ['89', '89 号汽油'], ['e92', 'E92 乙醇汽油'], ['e95', 'E95 乙醇汽油'],
    ['e98', 'E98 乙醇汽油'], ['a95', '爱跑 95'], ['ae98', '爱跑 E98'],
    ['-10', '−10 号柴油'], ['-20', '−20 号柴油'], ['-35', '−35 号柴油'],
    ['standard', '无铅汽油'], ['premium', '特级无铅汽油'], ['diesel', '柴油'],
    ['lowdiesel', '低硫柴油'], ['superdiesel', '超级柴油'], ['gold', 'Techron 黄金汽油']
  ].map(([id, name], i) => ({id, name, color: ['#805932', '#6577a2', '#95804b', '#876674', '#487673'][i % 5]}))
];

export function regionalTimeline(zone, windows, currency) {
  const rows = zone.quotes;
  const dates = Object.keys(rows).sort();
  const ids = new Set(Object.values(rows).flatMap(row => Object.keys(row.prices)));
  const fuels = regionalGrades.filter(g => ids.has(g.id));
  function price(day, id) {
    const start = dates.findLast(d => d <= day);
    return start && day <= rows[start].end ? rows[start].prices[id] ?? null : null;
  }
  function comparison(event, id) {
    const before = price(shift(event.start, -1), id);
    const after = price(event.start, id);
    return {before, after, delta: before == null || after == null ? null : Math.round((after - before) * 100) / 100};
  }
  const events = [];
  if (currency === "CNY") {
    for (const [day, source] of Object.entries(windows)) {
      const start = shift(day, 1);
      events.push({day, start, official: true, source, ids: [...ids], quoted: !!rows[start]});
    }
  }
  for (const start of dates) {
    if (rows[start].carryIn || (currency === "CNY" && windows[shift(start, -1)])) continue;
    const prev = shift(start, -1);
    const changed = [...ids].filter(id => price(start, id) != null && price(start, id) !== price(prev, id));
    if (!changed.length && currency === "TWD") {
      events.push({day: start, start, ids: Object.keys(rows[start].prices), quoted: true, hold: true, official: false});
    }
    if (changed.length) events.push({day: start, start, ids: changed, quoted: true,
      baseline: changed.every(id => price(prev, id) == null), official: false});
  }
  events.sort((a, b) => a.day.localeCompare(b.day));
  return {price, comparison, events, fuels, first: dates[0], end: rows[dates.at(-1)].end};
}
