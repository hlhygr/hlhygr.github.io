import { grades as defaultGrades, shift, sino, timeline, regionalTimeline } from "./model.js?v=03a9da927b";
const $ = (id) => document.getElementById(id);
let rateDates = {};
let describeRegion, refreshExtra;
const query = new URLSearchParams(location.search);
export function readPreference(key) {
  try { return JSON.parse(localStorage.getItem("fuel-calendar." + key)); }
  catch { return null; }
}
export function writePreference(key, value) {
  try { localStorage.setItem("fuel-calendar." + key, JSON.stringify(value)); }
  catch { /* Filters still work for this visit when storage is unavailable. */ }
}
const saved = readPreference("filters") || {};
const entry = history.state?.oilFilters ?? Object.fromEntries(query);
const initial = {...(!entry.region || entry.region === saved.region ? saved : {}), ...entry};
function rememberFilters() {
  writePreference("filters", {region, zoneName: national?.regions[region]?.zones[zoneIndex]?.name,
    fuels: [...active].join(",")});
}
export function filterParams() {
  const params = new URLSearchParams({region, zone: zoneIndex, date: selected, view: annual ? "year" : "month", fuels: [...active].join(",")});
  if (annualOnly && sourceMode !== "auto") params.set("source", sourceMode);
  return params;
}
let savedFilters;
let national, guangdong, region = "广东", zoneIndex = 0, grades = defaultGrades;
let archive, referenceZone;
let sourceMode = ["primary", "reference"].includes(initial.source) ? initial.source : "auto";
const regionInfo = () => referenceZone ? {currency: "CNY", zones: [referenceZone]} : national?.regions[region];
const zoneInfo = () => referenceZone || national?.regions[region]?.zones[zoneIndex];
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
const annualOnly = !$("month");
const active = new Set(grades.map(g => g.id));
const visible = () => grades.filter((g) => active.has(g.id));
function representativeGrade(grades) {
  return grades.find(g => g.id === "92") || grades[0];
}
const shortName = g => g.name.replace(" 号汽油", "#").replace(" 号柴油", "#柴油");
export function beijingDate() {
  return new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Shanghai"}).format(new Date());
}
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
  const changeYear = annualOnly && day.slice(0, 4) !== selected.slice(0, 4);
  selected = day;
  if (changeYear) {
    const previousZone = zoneIndex;
    selectMacauHistory(selected);
    setRegion(zoneIndex !== previousZone);
    return;
  }
  if (monthOnly && !annualOnly) annual = false;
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
export const recordId = event => `r-${event.day}-${Number(event.official)}`;
function renderRecords(events, openDay) {
  $("count").textContent = events.length + " 条记录";
  $("records").innerHTML =
    events
      .slice()
      .reverse()
      .map((e) => {
        const known =
          e.day <= today && (e.notice || !e.official || e.quoted || data.quotes[e.start]);
        const fuels = visible().filter(g => e.ids.includes(g.id));
        const grade = annual && representativeGrade(fuels);
        let summary = "";
        if (grade && known) {
          const {delta} = model.comparison(e, grade.id);
          const change = delta === 0 ? "持平" : amount(delta);
          summary = '<span class="round-summary ' + tone(delta) + '">' + shortName(grade) + ' ' + change + '</span>';
        }
        const rows = fuels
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
          '<details class="record" id="' + recordId(e) +
          '" ' +
          (openDay === e.day ||
          (!annual && matchMedia("(max-width:900px)").matches)
            ? "open"
            : "") +
          "><summary>" +
          e.day +
          "　" +
          label(e) + summary +
          "</summary>" +
          table +
          "<p>" +
          (known ? "生效日 " + e.start + "　" : "") +
          sourceLink(e.source, e.notice ? "官方公告" : "窗口日期依据") +
          "　" +
          (known ? sourceLink(zoneInfo()?.quotes[e.start]?.url || sourceURL(), regionInfo() ? sourceName() : "中石化查询") : "") +
          "</p>" +
          (annual && !annualOnly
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
  if (!annualOnly) {
    $("month").setAttribute("aria-pressed", !annual);
    $("year").setAttribute("aria-pressed", annual);
  }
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
function selectMacauHistory(day) {
  if (!annualOnly || region !== "澳门" || !day) return;
  const year = day.slice(0, 4);
  const zones = national.regions[region].zones;
  const coversYear = z => Object.entries(z.quotes).some(([start, row]) =>
    start <= year + "-12-31" && row.end >= year + "-01-01");
  if (coversYear(zones[zoneIndex])) return;
  const average = zones.findIndex(z => z.name === "全澳普通 98 均价" && coversYear(z));
  const next = average >= 0 ? average : zones.findIndex(coversYear);
  if (next >= 0) zoneIndex = next;
}
async function refresh() {
  async function read(file) {
    const response = await fetch("./data/" + file + ".json", {cache: "no-store"});
    if (!response.ok) throw Error("数据读取失败");
    return response.json();
  }
  const firstLoad = !national;
  [guangdong, national, archive] = await Promise.all([
    read("guangdong"), read("regions"), annualOnly ? read("mainland-history") : undefined, refreshExtra?.(),
  ]);
  rateDates = Object.fromEntries(Object.entries(national.rates).map(([code, rows]) => [code, Object.keys(rows).sort()]));
  if (firstLoad) {
    if (!regionChosen && Object.hasOwn(national.regions, initial.region)) region = initial.region;
    const zones = national.regions[region]?.zones;
    const index = initial.zone != null ? Number(initial.zone) : zones?.findIndex(z => z.name === initial.zoneName);
    if (!regionChosen && Number.isInteger(index) && regionInfo()?.zones[index]) zoneIndex = index;
    if (/^\d{4}-\d{2}-\d{2}$/.test(initial.date) && Number.isFinite(Date.parse(initial.date)) &&
        shift(initial.date, 0) === initial.date) selected = initial.date;
    annual = annualOnly || initial.view === "year";
    if (!zoneIndex) selectMacauHistory(selected);
  }
  setRegion(firstLoad, firstLoad && !regionChosen ? initial.fuels : undefined);
}
function renderQuotePicker(menu, options, selectedValue) {
  const selectedOption = options.find(([value]) => value === selectedValue);
  menu.hidden = options.length < 2;
  if (menu.hidden) {
    menu.open = false;
    return;
  }
  menu.querySelector(".quote-value").textContent = selectedOption[1];
  menu.querySelector(".quote-options").replaceChildren(...options.map(([value, name]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.value = value;
    button.textContent = name;
    button.setAttribute("aria-pressed", String(value === selectedValue));
    return button;
  }));
}
function setRegion(resetFuels, initialFuels) {
  const current = beijingDate();
  if (!selected || selected === today) selected = current;
  today = current;
  const available = archive?.regions[region];
  const originalZone = national.regions[region]?.zones[zoneIndex];
  const yearStart = selected.slice(0, 4) + "-01-01";
  const wasReference = Boolean(referenceZone);
  const primaryStartsLater = available && originalZone && Object.keys(originalZone.quotes).sort()[0] > yearStart;
  referenceZone = available && (sourceMode === "reference" || (sourceMode === "auto" && primaryStartsLater)) ? available : null;
  if (sourceMenu) {
    renderQuotePicker(sourceMenu, available ? [
      ["auto", "自动选择"],
      ["primary", region === "广东" ? "广东最高零售价及中石化报价" : "中石化报价"],
      ["reference", "搜油价 · 省级参考报价"],
    ] : [], sourceMode);
  }
  const info = regionInfo(), zone = zoneInfo();
  const mainland = !info || info.currency === "CNY";
  data = info ? {windows: mainland ? guangdong.windows : {}, notices: {}, quotes: zone.quotes} : guangdong;
  model = info ? regionalTimeline(zone, data.windows, info.currency) : timeline(data, today);
  grades = model.fuels || defaultGrades;
  if (resetFuels || wasReference !== Boolean(referenceZone)) {
    active.clear();
    const restored = initialFuels?.split(",");
    const matching = restored ? grades.filter(g => restored.includes(g.id)) : grades;
    (restored?.some(Boolean) && !matching.length ? grades : matching).forEach(g => active.add(g.id));
  }
  renderFuels();
  markRegion();
  $("zone-label").textContent = mainland ? "价区" : "报价来源";
  renderQuotePicker(zoneMenu, (info?.zones || []).map((z, i) => [i, z.name]), zoneIndex);
  $("description").textContent = place() + describeRegion;
  $("price-source").href = sourceURL();
  $("price-source").textContent = (info ? sourceName() : "中石化报价") + " ↗";
  first = Number(today.slice(0, 4)) - 1 + "-01-01";
  if (annualOnly) {
    const earliest = available ? Object.keys(available.quotes).sort()[0] :
      info ? info.zones.flatMap(z => Object.keys(z.quotes)).sort()[0] : model.events[0]?.day || today;
    first = earliest.slice(0, 4) + "-01-01";
  }
  let coverage = "";
  if (zone) {
    const from = model.first > first ? model.first : first;
    coverage = from > model.end ? "当前可选日期内暂无报价" : "可查报价 " + from + " 至 " + model.end + "（缺失日期留空）";
  }
  $("scope-note").textContent = [referenceZone ? "搜油价 · 省级参考报价" : zone?.note, coverage].filter(Boolean).join(" · ");
  const windows = Object.keys(data.windows).sort();
  last = [monthEnd(shift(today, 1)), ...Object.values(data.quotes).map(row => row.end),
    ...Object.keys(data.notices).map(d => shift(d, 1))].sort().at(-1);
  if (windows.length) {
    const afterWindow = shift(windows.at(-1), 1);
    if (afterWindow > last) last = afterWindow;
  }
  if (annualOnly) last = today.slice(0, 4) + "-12-31";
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
const sourceMenu = $("history-source-picker");
const zoneMenu = $("zone-picker");
const pickers = [...document.querySelectorAll("details.picker")];
const regionGroups = [
  ["内地", "广东 北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆"],
  ["港澳台", "香港 澳门 台湾"],
];
function renderRegions() {
  const query = $("region-search").value.trim();
  const groups = regionGroups.map(([label, list]) => {
    const names = list.split(" ").filter(name => name.includes(query) || label.includes(query));
    if (!names.length) return "";
    const buttons = names.map(name => `<button type="button" aria-current="${name === region}">${name}</button>`).join("");
    return `<div class="region-group" role="group" aria-label="${label}"><strong>${label}</strong>${buttons}</div>`;
  }).join("");
  $("region-options").innerHTML = groups;
  $("no-regions").hidden = Boolean(groups);
}
renderRegions();
$("region-search").oninput = renderRegions;
$("region-search").onkeydown = event => {
  if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229 && event.target.value.trim()) {
    event.preventDefault();
    $("region-options").querySelector("button")?.click();
  }
};
regionMenu.ontoggle = () => {
  if (!regionMenu.open && $("region-search").value) {
    $("region-search").value = "";
    renderRegions();
  }
};
function markRegion() {
  $("region-caption").textContent = region;
  for (const button of $("region-options").querySelectorAll("button"))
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
  if (national) {
    selectMacauHistory(selected);
    setRegion(true);
    rememberFilters();
  }
  else markRegion();
  closePicker(regionMenu);
};
for (const menu of [sourceMenu, zoneMenu].filter(Boolean)) {
  menu.addEventListener("click", event => {
    const option = event.target.closest("button");
    if (!option) return;
    if (menu === sourceMenu) sourceMode = option.value;
    else zoneIndex = Number(option.value);
    closePicker(menu);
    setRegion(true);
    if (menu === zoneMenu) rememberFilters();
  });
}
for (const menu of [sourceMenu, zoneMenu, $("volume-menu")].filter(Boolean)) {
  menu.addEventListener("keydown", event => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const options = [...menu.querySelectorAll("button")];
    const index = options.indexOf(document.activeElement);
    menu.open = true;
    let next = options.find(button => button.getAttribute("aria-pressed") === "true") || options[0];
    if (event.key === "Home") next = options[0];
    else if (event.key === "End") next = options.at(-1);
    else if (index >= 0) next = options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length];
    next.focus();
  });
}
let pickerMonth;
function showPickerMonth(day) {
  pickerMonth = day.slice(0, 7) + "-01";
  const end = monthEnd(pickerMonth);
  $("picker-period").textContent = pickerMonth.slice(0, 7);
  $("picker-prev").disabled = pickerMonth <= first;
  $("picker-next").disabled = end >= last;
  const blanks = (new Date(pickerMonth).getUTCDay() + 6) % 7;
  let days = "<span></span>".repeat(blanks);
  const current = beijingDate();
  for (let d = pickerMonth; d <= end; d = shift(d, 1)) {
    const isWindow = eventsOn(d).some(e => e.official);
    const description = [d, d === current ? "今天" : "", isWindow ? "调价窗口" : ""].filter(Boolean).join(" · ");
    days += `<button type="button" data-pick="${d}" ${isWindow ? 'class="window-day"' : ""} ${d === current ? 'aria-current="date"' : ""} title="${description}" aria-label="${description}" aria-pressed="${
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
  for (const menu of pickers) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of pickers) if (menu.open) closePicker(menu);
});
function renderFuels() {
  $("fuels").innerHTML = grades
  .map(
    (g) =>
      '<label class="chip"><input type="checkbox" value="' +
      g.id +
      (active.has(g.id) ? '" checked>' : '">') + dot(g) +
      g.name +
      "</label>"
  )
  .join("");
}
$("fuels").onchange = (e) => {
  if (e.target.checked) active.add(e.target.value);
  else active.delete(e.target.value);
  rememberFilters();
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
if (!annualOnly) {
  $("month").onclick = () => {
    annual = false;
    render();
  };
  $("year").onclick = () => {
    annual = true;
    render();
  };
}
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

export { representativeGrade, shortName, setRegion, $, guangdong, active, annual, converted, currency, data, dot, eventsOn, exchange, first, go, label, last, model, money, national, place, region, render, renderRecords, selected, shift, sourceName, stepPath, tablePrice, today, visible, zoneInfo, amount, tone, monthStart, monthEnd };
