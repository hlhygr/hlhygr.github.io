import {
  $, active, currency, dot, go, label, model, place, region, render,
  renderRecords, recordId, selected, shift, startPage, tablePrice, today, visible,
  zoneInfo, amount, tone,
} from "./viewer.js?v=790075d8a9";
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
function renderDateTicks(axis, events, x, width, y) {
  // All dates use ten characters in the chart's monospace font.
  const labelWidth = axis.firstElementChild.getBBox().width;
  const half = labelWidth / 2;
  const center = i => Math.min(width - half, Math.max(half, x(i)));
  const last = events.length - 1;
  const spacing = labelWidth + 8;
  let intervals = Math.min(last, Math.floor((center(last) - center(0)) / spacing));
  let ticks = [0];
  for (; intervals >= 1; intervals--) {
    ticks = Array.from({length: intervals + 1}, (_, i) => Math.round(last * i / intervals));
    if (ticks.every((tick, i) => i === 0 || center(tick) - center(ticks[i - 1]) >= spacing)) break;
  }
  axis.innerHTML = ticks.map(i => `<text x="${center(i)}" y="${y}">${events[i].day}</text>`).join("");
}
function renderChart(start, end, events, current) {
  chartEntrance.disconnect();
  const series = visible().map(g => ({
    g,
    values: events.map(e => e.day <= today ? model.price(e.start, g.id) : null),
  }));
  const nums = series.flatMap(s => s.values.filter(v => v != null));
  const index = events.indexOf(current);
  $("chart-label").textContent = `共 ${events.length} 轮 · 每轮生效价 · ${currency()}/L`;
  $("all-dates").disabled = !nums.length || events.length < 2;
  $("history-date").textContent = current ? `${current.day} · 第 ${index + 1} 轮 · ${label(current)} · ${place()}` : "暂无调价记录";
  $("history-prev").disabled = index <= 0;
  $("history-next").disabled = index < 0 || index >= events.length - 1;
  $("history-prev").onclick = () => go(events[index - 1]?.day);
  $("history-next").onclick = () => go(events[index + 1]?.day);
  $("legend").innerHTML = current ? series.map(({g, values}) => {
    const value = current.day > today ? "待公布" : tablePrice(values[index], current.start);
    let change = "";
    if (current.day <= today) {
      const {delta} = model.comparison(current, g.id);
      const text = delta === 0 ? "较上轮持平" : delta == null ? "无法比较" : "较上轮 " + amount(delta);
      change = `<span class="legend-change ${tone(delta)}">${text}</span>`;
    }
    return '<span>' + dot(g) + g.name + '<b>' + value + '</b>' + change + '</span>';
  }).join("") : "";
  if (!nums.length) {
    chartPeriod = "";
    $("chart").innerHTML = '<p class="empty">' +
      (active.size ? "本年所选油品暂无可绘制的报价。" : "请选择要查看的油品。") + '</p>';
    return;
  }
  const expanded = $("all-dates").checked && !$("all-dates").disabled;
  const W = Math.max(280, $("chart").clientWidth, expanded ? 96 * events.length + 56 : 0);
  const H = 215, L = 38, R = W - 18;
  const lo = Math.floor((Math.min(...nums) - 0.12) * 2) / 2,
    hi = Math.ceil((Math.max(...nums) + 0.12) * 2) / 2;
  const lastIndex = events.length - 1;
  const x = i => lastIndex ? L + (i / lastIndex) * (R - L) : (L + R) / 2;
  const y = v => H - 28 - ((v - lo) / (hi - lo)) * (H - 50);
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    svg += `<path d="M${L} ${y(v)}H${R}" stroke="#dad7ce" stroke-dasharray="3 4"/>
      <text x="1" y="${y(v) + 4}">${v.toFixed(2)}</text>`;
  }
  let selectedPoints = "";
  for (const {g, values} of series) {
    let path = "";
    values.forEach((v, i) => {
      if (v == null) return;
      const continuous = i > 0 && values[i - 1] != null && model.price(shift(events[i].start, -1), g.id) != null;
      path += continuous ? `H${x(i)}V${y(v)}` : `M${x(i)} ${y(v)}`;
      if (i === index) selectedPoints += `<circle class="selected-point" cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${g.color}"/>`;
      else svg += `<circle cx="${x(i)}" cy="${y(v)}" r="2.3" fill="${g.color}"/>`;
    });
    svg += `<path class="trend-line" fill="none" stroke="${g.color}" stroke-width="2.4" d="${path}"/>`;
  }
  svg += `<g class="date-ticks" text-anchor="middle"><text>${events[0].day}</text></g>`;
  svg += `<path d="M${x(index)} 20V${H - 28}" stroke="#777268" stroke-dasharray="3 3"/>`;
  svg += selectedPoints;
  events.forEach((e, i) => {
    svg += `<path class="round-tick" d="M${x(i)} ${H - 27}v5" stroke="currentColor"/>`;
    const left = i ? x(i - 0.5) : 0, right = i < lastIndex ? x(i + 0.5) : W;
    svg += `<rect data-history-day="${e.day}" x="${left}" y="12" width="${right - left}" height="${H - 12}"
      fill="transparent" tabindex="${i === index ? 0 : -1}" role="button" aria-pressed="${i === index}" aria-label="${e.day} ${label(e)}">
      <title>${e.day} ${label(e)}</title></rect>`;
  });
  $("chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="font:11px monospace;fill:#666;${expanded ? `min-width:${W}px` : ""}" aria-label="各轮调价生效价">${svg}</svg>`;
  renderDateTicks($("chart").querySelector(".date-ticks"), events, x, W, H - 4);
  if (expanded) {
    const chart = $("chart");
    const point = x(index);
    if (point < chart.scrollLeft || point > chart.scrollLeft + chart.clientWidth)
      chart.scrollLeft = point - chart.clientWidth / 2;
  }
  const periodKey = [region, zoneInfo()?.name, start, end, ...active].join("/");
  if (chartPeriod !== periodKey || !chartHasPlayed) {
    chartPeriod = periodKey;
    chartHasPlayed = false;
    chartEntrance.observe($("chart").firstElementChild);
  }
}
function chartAction(evt) {
  const cell = evt.target.closest("[data-history-day]");
  if (!cell) return;
  let target = cell;
  if (evt.key === "ArrowLeft" || evt.key === "ArrowRight") {
    const cells = [...$("chart").querySelectorAll("[data-history-day]")];
    const offset = evt.key === "ArrowRight" ? 1 : -1;
    target = cells[cells.indexOf(cell) + offset];
    if (!target) return;
  }
  const day = target.dataset.historyDay;
  go(day);
  $("chart").querySelector(`[data-history-day="${day}"]`)?.focus({preventScroll: true});
}
$("chart").onclick = chartAction;
let scrollIdleTimer;
$("chart").addEventListener("scroll", ({ currentTarget: chart }) => {
  chart.classList.add("is-scrolling");
  clearTimeout(scrollIdleTimer);
  scrollIdleTimer = setTimeout(() => chart.classList.remove("is-scrolling"), 650);
}, { passive: true });
$("chart").onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight", "Enter", " "].includes(e.key) && e.target.closest("[data-history-day]")) {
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
  const current = events.findLast(e => e.day <= selected) || events[0];
  renderChart(start, end, events, current);
  renderRecords(events, current?.day);
  const record = current && $(recordId(current));
  const link = $("history-detail");
  link.hidden = !record?.querySelector("table");
  if (!link.hidden) link.href = "#" + record.id;
  else link.removeAttribute("href");
}
$("history-detail").onclick = event => {
  const record = $(event.currentTarget.hash.slice(1));
  if (record) record.open = true;
};
await startPage(renderHistory, "成品油历史报价");
$("all-dates").onchange = () => { if (model) render(); };
let size = 0;
new ResizeObserver((entries) => {
  const width = entries[0].contentRect.width;
  if (width !== size && model) {
    size = width;
    render();
  }
}).observe($("chart"));
