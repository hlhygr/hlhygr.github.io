import {
  $, active, currency, dot, go, label, last, model, place, region, render,
  renderRecords, selected, shift, startPage, stepPath, tablePrice, today, visible,
  zoneInfo,
} from "./viewer.js?v=d36bcace82";
let chartPeriod = "";
let chartHasPlayed = false;
const chartEntrance = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting && entry.target.isConnected) {
      chartHasPlayed = true;
      entry.target.classList.add("chart-enter");
      chartEntrance.unobserve(entry.target);
    }
  }
});
function renderChart(start, end, events) {
  chartEntrance.disconnect();
  const stop = end < last ? end : last;
  const days = [];
  for (let d = start; d <= stop; d = shift(d, 1)) days.push(d);
  const series = visible().map((g) => ({
    g,
    values: days.map((d) => model.price(d, g.id)),
  }));
  const nums = series.flatMap((s) => s.values.filter((v) => v != null));
  const future = days.findIndex(d => d > today);
  const hasFuturePrice = future >= 0 && series.some(s => s.values.slice(future).some(v => v != null));
  $("chart-label").textContent = "生效价格 · " + currency() + "/L" +
    (hasFuturePrice ? " · 虚线为已知执行价" : "") + (nums.length ? " · 点选曲线查看当日价格" : "");
  $("history-date").textContent = selected + " · " + place();
  $("history-prev").disabled = selected <= start || !active.size;
  $("history-next").disabled = selected >= stop || !active.size;
  $("legend").innerHTML = series.map(({g}) => {
    const price = model.price(selected, g.id);
    const value = selected > today && price == null ? "待公布" : tablePrice(price, selected);
    return '<span>' + dot(g) + g.name + '<b>' + value + '</b></span>';
  }).join("");
  if (!nums.length) {
    chartPeriod = "";
    $("chart").innerHTML = '<p class="empty">当前范围暂无可绘制的生效价。</p>';
    return;
  }
  const W = Math.max(320, $("chart").clientWidth),
    H = 215,
    L = 38,
    R = W - 18;
  const lo = Math.floor((Math.min(...nums) - 0.12) * 2) / 2,
    hi = Math.ceil((Math.max(...nums) + 0.12) * 2) / 2;
  const total = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  const x = (i) => L + (i / total) * (R - L),
    y = (v) => H - 28 - ((v - lo) / (hi - lo)) * (H - 50);
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    svg +=
      '<path d="M' +
      L +
      " " +
      y(v) +
      "H" +
      R +
      '" stroke="#dad7ce" stroke-dasharray="3 4"/><text x="1" y="' +
      (y(v) + 4) +
      '">' +
      v.toFixed(2) +
      "</text>";
  }
  for (const { g, values } of series) {
    const history = future < 0 ? values : values.slice(0, future);
    const path = stepPath(history, x, y);
    if (path) svg += `<path class="trend-line" fill="none" stroke="${g.color}" stroke-width="2.4" d="${path}"/>`;
    if (future >= 0 && values.slice(future).some(v => v != null)) {
      const from = Math.max(0, future - 1);
      const extension = stepPath(values.slice(from), i => x(i + from), y, false);
      svg += `<path class="cycle-line" fill="none" stroke="${g.color}" stroke-width="2.4" stroke-dasharray="5 4" d="${extension}"/>`;
    }
  }
  const intervals = Math.min(4, Math.max(1, Math.floor((R - L) / 100)));
  for (let i = 0; i <= intervals; i++) {
    const idx = Math.round((total * i) / intervals);
    svg +=
      '<text x="' +
      x(idx) +
      '" y="' +
      (H - 4) +
      '" text-anchor="' +
      (i === intervals ? "end" : i === 0 ? "start" : "middle") +
      '">' +
      shift(start, idx) +
      "</text>";
  }
  const index = (Date.parse(selected) - Date.parse(start)) / 86400000;
  if (selected <= today || series.some(s => s.values[index] != null)) svg += `<path d="M${x(index)} 24V${H - 28}" stroke="#777268" stroke-dasharray="3 3"/>`;
  // Each hit area covers half the distance to the adjacent daily ticks.
  for (let i = 0; i < days.length; i++) {
    if (days[i] > today && !series.some(s => s.values[i] != null)) continue;
    const left = x(Math.max(0, i - 0.5));
    const right = x(Math.min(total, i + 0.5));
    svg += `<rect data-history-day="${days[i]}" x="${left}" y="24" width="${right - left}" height="${H - 52}" fill="transparent"><title>${days[i]}</title></rect>`;
  }
  for (const e of events) {
    const i = Math.round((Date.parse(e.day) - Date.parse(start)) / 86400000);
    if (i < 0 || i > total || !active.size) continue;
    svg +=
      '<g data-record="' +
      e.day +
      "-" +
      Number(e.official) +
      '" tabindex="0" role="button" aria-label="' +
      e.day +
      " " +
      label(e) +
      '"><title>' +
      e.day +
      " " +
      label(e) +
      '</title><rect x="' +
      (x(i) - 5) +
      '" y="0" width="10" height="24" fill="transparent"/><circle cx="' +
      x(i) +
      '" cy="12" r="3" fill="#86622f"/></g>';
  }
  $("chart").innerHTML =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" style="font:11px monospace;fill:#666" aria-label="各油品生效价阶梯趋势">' +
    svg +
    "</svg>";
  const periodKey = [region, zoneInfo()?.name, start, end, ...active].join("/");
  if (chartPeriod !== periodKey || !chartHasPlayed) {
    chartPeriod = periodKey;
    chartHasPlayed = false;
    chartEntrance.observe($("chart").firstElementChild);
  }
}
$("history-prev").onclick = () => go(shift(selected, -1));
$("history-next").onclick = () => go(shift(selected, 1));

function chartAction(evt) {
  const day = evt.target.closest("[data-history-day]")?.dataset.historyDay;
  if (day) {
    go(day);
    return;
  }
  const key = evt.target.closest("[data-record]")?.dataset.record;
  if (!key) return;
  go(key.slice(0, 10));
  const record = $("r-" + key);
  record.open = true;
  record.scrollIntoView({ block: "center" });
  record.querySelector("summary").focus({ preventScroll: true });
}
$("chart").onclick = chartAction;
$("chart").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    chartAction(e);
  }
};
const calendarLink = $("calendar-link");
const calendarURL = new URL("./", location.href);
const referrer = document.referrer && new URL(document.referrer);
const entryFilters = new URLSearchParams(location.search);
if (entryFilters.has("region")) calendarLink.href = "./?" + entryFilters + "#calendar";
if (entryFilters.has("region") && referrer && referrer.origin === calendarURL.origin &&
    [calendarURL.pathname, calendarURL.pathname + "index.html"].includes(referrer.pathname)) {
  calendarLink.addEventListener("click", event => {
    if (history.length > 1 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      history.back();
    }
  });
}
function renderHistory(start, end, events) {
  renderChart(start, end, events);
  const records = events.filter(e => e.day === selected);
  $("rounds").hidden = !records.length;
  renderRecords(records, selected);
}
await startPage(renderHistory, "成品油历史报价");
let size = 0;
new ResizeObserver((entries) => {
  const width = entries[0].contentRect.width;
  if (width !== size && model) {
    size = width;
    render();
  }
}).observe($("chart"));
