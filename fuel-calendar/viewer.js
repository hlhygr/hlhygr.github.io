import { grades as defaultGrades, shift, sino, timeline, regionalTimeline } from "./model.js?v=2d395fe07d";
const $ = (id) => document.getElementById(id);
let rateDates = {};
let describeRegion, refreshExtra;
const query = new URLSearchParams(location.search);
const initial = history.state?.oilFilters ?? Object.fromEntries(query);
export function filterParams() {
  return new URLSearchParams({region, zone: zoneIndex, date: selected, view: annual ? "year" : "month", fuels: [...active].join(",")});
}
let savedFilters;
let national, guangdong, region = "广东", zoneIndex = 0, grades = defaultGrades;
const regionInfo = () => national?.regions[region];
const zoneInfo = () => regionInfo()?.zones[zoneIndex];
const currency = () => ({ HKD: "HK$", MOP: "MOP$", TWD: "NT$" }[regionInfo()?.currency] || "¥");
const sourceName = id => zoneInfo()?.source || regionInfo()?.source || (sino(id) ? "中石化报价" : "广东最高零售价");
const sourceURL = () => zoneInfo()?.url || regionInfo()?.url || sinoURL;
const place = () => [region, zoneInfo()?.name].filter(Boolean).join(" · ");
function exchange(day) {
  const rates = national?.rates[regionInfo()?.currency];
  const date = rates && rateDates[regionInfo().currency].findLast(d => d <= day);
  return date && {date, rate: rates[date]};
}
function converted(value, fx) {
  return value == null || currency() === "¥" ? "" : fx ? "约 ¥ " + (value / fx.rate).toFixed(2) + "/L" : "暂无参考汇率";
}
const money = (value) =>
  value == null ? "暂无报价" : currency() + " " + value.toFixed(2) + "/L";
const amount = (value) =>
  value == null
    ? "无法比较"
    : (value > 0 ? "+" : value < 0 ? "−" : "") + money(Math.abs(value));
const tone = (value) => (value > 0 ? "positive" : value < 0 ? "negative" : "");

const sinoURL = "https://cx.sinopecsales.com/yjkqiantai/core/toHistoryOilPrice";
let data,
  model,
  today,
  first,
  last,
  selected,
  annual = false;
const active = new Set(grades.map(g => g.id));
const visible = () => grades.filter((g) => active.has(g.id));
const monthStart = () => selected.slice(0, 7) + "-01";
const monthEnd = (day) =>
  new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);
function label(event) {
  if (event.hold || event.notice?.hold) return "本轮未调整";
  if (event.baseline) return "首次核实报价";
  if (!event.official) {
    if (!regionInfo()) return "中石化报价变动";
    return region === "香港" ? "挂牌价记录" : "挂牌价变动";
  }
  if (event.quoted) return "调价窗口 · 已有报价";
  if (event.notice) return "调价窗口";
  return event.day >= today ? "预计窗口 · 待公布" : "调价窗口 · 待更新";
}
const eventsOn = (d) => model.events.filter((e) => e.day === d);
const dot = (g) => '<i class="dot" style="--c:' + g.color + '"></i>';
const sourceLink = (url, name) =>
  url && /^https:\/\/[a-z\d.-]+\/[\w./%-]+$/i.test(url)
    ? '<a target="_blank" rel="noreferrer" href="' +
      url +
      '">' +
      name +
      " ↗</a>"
    : "";
function go(day, monthOnly = false) {
  if (!day || day < first || day > last) return;
  selected = day;
  if (monthOnly) annual = false;
  render();
}
// Break the line at missing observations. A price holds until its next effective day.
function stepPath(values, x, y, extendToGap = true) {
  let path = "";
  let previous = null;
  values.forEach((value, index) => {
    if (value != null) {
      path +=
        previous == null
          ? `M${x(index)} ${y(value)}l0.1 0`
          : `H${x(index)}V${y(value)}`;
    } else if (previous != null && extendToGap) {
      path += `H${x(index)}`;
    }
    previous = value;
  });
  return path;
}
function tablePrice(value, day) {
  const equivalent = converted(value, exchange(day));
  return money(value) + (equivalent ? "<small>" + equivalent + "</small>" : "");
}
function renderRecords(events, openDay) {
  $("count").textContent = events.length + " 条记录";
  $("records").innerHTML =
    events
      .slice()
      .reverse()
      .map((e) => {
        const known =
          e.day <= today && (e.notice || !e.official || e.quoted || data.quotes[e.start]);
        const rows = visible()
          .filter((g) => e.ids.includes(g.id))
          .map((g) => {
            const { before, after, delta } = model.comparison(e, g.id);
            return (
              "<tr><td>" +
              dot(g) +
              g.name +
              "</td><td>" +
              tablePrice(before, shift(e.start, -1)) +
              "</td><td>" +
              tablePrice(after, e.start) +
              '</td><td class="' +
              tone(delta) +
              '">' +
              amount(delta) +
              "</td></tr>"
            );
          })
          .join("");
        const table =
          known && rows
            ? "<table><thead><tr><th>油品</th><th>生效前</th><th>生效后</th><th>涨跌额</th></tr></thead><tbody>" +
              rows +
              "</tbody></table>"
            : "";
        return (
          '<details class="record" id="r-' +
          e.day +
          "-" +
          Number(e.official) +
          '" ' +
          (openDay === e.day ||
          (!annual && matchMedia("(max-width:900px)").matches)
            ? "open"
            : "") +
          "><summary>" +
          e.day +
          "　" +
          label(e) +
          "</summary>" +
          table +
          "<p>" +
          (known ? "生效日 " + e.start + "　" : "") +
          sourceLink(e.source, e.notice ? "官方公告" : "窗口日期依据") +
          "　" +
          (known ? sourceLink(sourceURL(), regionInfo() ? sourceName() : "中石化查询") : "") +
          "</p>" +
          (annual
            ? '<button data-month="' + e.day + '">查看当月 ↗</button>'
            : "") +
          "</details>"
        );
      })
      .join("") || '<p class="empty">本周期暂无调价记录。</p>';
}
function render() {
  const start = annual ? selected.slice(0, 4) + "-01-01" : monthStart(),
    end = annual ? selected.slice(0, 4) + "-12-31" : monthEnd(start);
  const events = model.events.filter(
    (e) =>
      e.day >= start &&
      e.day <= end &&
      (e.official || e.ids.some((id) => active.has(id)))
  );
  if (!dateMenu.open) $("date").value = selected;
  $("date-caption").textContent = selected;
  $("date-caption").dateTime = selected;
  $("period").textContent = selected.slice(0, annual ? 4 : 7);
  $("month").setAttribute("aria-pressed", !annual);
  $("year").setAttribute("aria-pressed", annual);
  $("prev").disabled = start <= first;
  $("next-period").disabled = end >= last;
  const params = filterParams();
  if (savedFilters !== params.toString()) {
    savedFilters = params.toString();
    history.replaceState({...history.state, oilFilters: Object.fromEntries(params)}, "");
  }
  drawPage(start, end, events);
}
function move(direction) {
  const d = new Date(monthStart());
  d.setUTCMonth(d.getUTCMonth() + direction * (annual ? 12 : 1));
  const day = d.toISOString().slice(0, 10);
  go(day < first ? first : day);
}
async function refresh() {
  async function read(file) {
    const response = await fetch("./data/" + file + ".json", {cache: "no-store"});
    if (!response.ok) throw Error("数据读取失败");
    return response.json();
  }
  const firstLoad = !national;
  [guangdong, national] = await Promise.all([read("guangdong"), read("regions"), refreshExtra?.()]);
  rateDates = Object.fromEntries(Object.entries(national.rates).map(([code, rows]) => [code, Object.keys(rows).sort()]));
  if (firstLoad) {
    if (!regionChosen && Object.hasOwn(national.regions, initial.region)) region = initial.region;
    const index = Number(initial.zone);
    if (!regionChosen && Number.isInteger(index) && regionInfo()?.zones[index]) zoneIndex = index;
    if (/^\d{4}-\d{2}-\d{2}$/.test(initial.date) && Number.isFinite(Date.parse(initial.date)) &&
        shift(initial.date, 0) === initial.date) selected = initial.date;
    annual = initial.view === "year";
  }
  setRegion(firstLoad, firstLoad && !regionChosen ? initial.fuels : undefined);
}
function setRegion(resetFuels, initialFuels) {
  const info = regionInfo(), zone = zoneInfo();
  const mainland = !info || info.currency === "CNY";
  data = info ? {windows: mainland ? guangdong.windows : {}, notices: {}, quotes: zone.quotes} : guangdong;
  const current = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
  }).format(new Date());
  if (!selected || selected === today) selected = current;
  today = current;
  model = info ? regionalTimeline(zone, data.windows, info.currency) : timeline(data, today);
  grades = model.fuels || defaultGrades;
  if (resetFuels) {
    active.clear();
    const restored = initialFuels?.split(",");
    grades.filter(g => !restored || restored.includes(g.id)).forEach(g => active.add(g.id));
  }
  renderFuels();
  markRegion();
  $("zone-picker").hidden = !info || info.zones.length < 2;
  $("zone-label").textContent = mainland ? "价区" : "报价来源";
  $("zone").replaceChildren(...(info?.zones || []).map((z, i) => new Option(z.name, i, false, i === zoneIndex)));
  $("description").textContent = place() + describeRegion;
  $("price-source").href = sourceURL();
  $("price-source").textContent = (info ? sourceName() : "中石化报价") + " ↗";
  first = Number(today.slice(0, 4)) - 1 + "-01-01";
  let coverage = "";
  if (zone) {
    const from = model.first > first ? model.first : first;
    coverage = from > model.end ? "当前可选日期内暂无报价" : "可查报价 " + from + " 至 " + model.end + "（缺失日期留空）";
  }
  $("scope-note").textContent = [zone?.note, coverage].filter(Boolean).join(" · ");
  const windows = Object.keys(data.windows).sort();
  last = [monthEnd(shift(today, 1)), ...Object.values(data.quotes).map(row => row.end),
    ...Object.keys(data.notices).map(d => shift(d, 1))].sort().at(-1);
  if (windows.length) {
    const afterWindow = shift(windows.at(-1), 1);
    if (afterWindow > last) last = afterWindow;
  }
  if (selected < first) selected = first;
  if (selected > last) selected = last;
  if (dateMenu.open) showPickerMonth(selected);
  $("edition").textContent = today + " · " + place();
  $("updated").textContent =
    info ? "报价资料截至 " + (zone.observed || national.checked) : "政府公告核对 " +
    (data.checked.government?.slice(0, 10) || "待更新") +
    " · 中石化核对 " +
    (data.checked.sinopec?.slice(0, 10) || "待更新");
  render();
}
let regionChosen = false;
const regionMenu = $("region-menu");
const dateMenu = $("date-menu");
const regionNames =
  "广东 北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆 香港 澳门 台湾".split(
    " "
  );
$("region-options").innerHTML = regionNames
  .map(
    (name) =>
      `<button type="button" aria-current="${name === region}">${name}</button>`
  )
  .join("");
function markRegion() {
  $("region-caption").textContent = region;
  for (const button of $("region-options").children)
    button.setAttribute("aria-current", String(button.textContent === region));
}
function closePicker(menu) {
  menu.open = false;
  menu.querySelector("summary").focus();
}
$("region-options").onclick = (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  regionChosen = true;
  region = button.textContent;
  zoneIndex = 0;
  if (national) setRegion(true);
  else markRegion();
  closePicker(regionMenu);
};
$("zone").onchange = event => {
  zoneIndex = Number(event.target.value);
  setRegion(true);
};
let pickerMonth;
function showPickerMonth(day) {
  pickerMonth = day.slice(0, 7) + "-01";
  const end = monthEnd(pickerMonth);
  $("picker-period").textContent = pickerMonth.slice(0, 7);
  $("picker-prev").disabled = pickerMonth <= first;
  $("picker-next").disabled = end >= last;
  const blanks = (new Date(pickerMonth).getUTCDay() + 6) % 7;
  let days = "<span></span>".repeat(blanks);
  for (let d = pickerMonth; d <= end; d = shift(d, 1)) {
    days += `<button type="button" data-pick="${d}" aria-label="${d}" aria-pressed="${
      d === selected
    }" ${d < first || d > last ? "disabled" : ""}>${d.slice(8)}</button>`;
  }
  $("picker-days").innerHTML = days;
}
dateMenu.ontoggle = () => {
  if (dateMenu.open && selected) {
    if (document.activeElement !== $("date")) $("date").value = selected;
    $("date").setCustomValidity("");
    showPickerMonth(selected);
  }
};
$("picker-prev").onclick = () => showPickerMonth(shift(pickerMonth, -1));
$("picker-next").onclick = () =>
  showPickerMonth(shift(monthEnd(pickerMonth), 1));
function pickDate(day) {
  if (!day || day < first || day > last) return;
  go(day);
  closePicker(dateMenu);
}
$("picker-days").onclick = (event) => {
  const button = event.target.closest("[data-pick]");
  if (button) pickDate(button.dataset.pick);
};
$("picker-today").onclick = () => pickDate(today);
document.addEventListener("click", (event) => {
  for (const menu of [dateMenu, regionMenu]) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of [dateMenu, regionMenu]) if (menu.open) closePicker(menu);
});
function renderFuels() {
  $("fuels").innerHTML = grades
  .map(
    (g) =>
      '<label class="chip"><input type="checkbox" value="' +
      g.id +
      (active.has(g.id) ? '" checked>' : '">') +
      g.name +
      "</label>"
  )
  .join("");
}
$("fuels").onchange = (e) => {
  if (e.target.checked) active.add(e.target.value);
  else active.delete(e.target.value);
  render();
};
function applyTypedDate() {
  const input = $("date");
  const day = input.value;
  const stamp = Date.parse(day);
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(stamp) &&
    new Date(stamp).toISOString().slice(0, 10) === day &&
    day >= first &&
    day <= last;
  input.setCustomValidity(
    valid ? "" : `请输入 ${first} 至 ${last} 之间的有效日期（yyyy-MM-dd）`
  );
  if (input.reportValidity()) pickDate(day);
}
$("date").onchange = applyTypedDate;
$("date").oninput = (e) => e.target.setCustomValidity("");
$("date").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyTypedDate();
  }
};
$("month").onclick = () => {
  annual = false;
  render();
};
$("year").onclick = () => {
  annual = true;
  render();
};
$("today").onclick = () => go(today, true);
$("prev").onclick = () => move(-1);
$("next-period").onclick = () => move(1);
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-day],[data-month]");
  if (btn) go(btn.dataset.day || btn.dataset.month, Boolean(btn.dataset.month));
});
const load = () =>
  refresh()
    .then(() => {
      $("error").textContent = "";
    })
    .catch(() => {
      $("error").textContent = "暂时无法读取油价数据，请稍后刷新。";
    });
let drawPage;
export async function startPage(renderer, description, refreshPageData) {
  refreshExtra = refreshPageData;
  drawPage = renderer;
  describeRegion = description;
  await load();
  if (performance.getEntriesByType("navigation")[0]?.type === "back_forward" && history.state?.scroll != null)
    window.scrollTo(0, history.state.scroll);
  setInterval(load, 15 * 60 * 1000);
}

export { $, guangdong, active, annual, converted, currency, data, dot, eventsOn, exchange, first, go, label, last, model, money, national, place, region, render, renderRecords, selected, shift, sourceName, stepPath, tablePrice, today, visible, zoneInfo, amount, tone, monthStart, monthEnd };
