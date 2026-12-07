import { grades as defaultGrades, shift, sino, timeline, regionalTimeline } from "./model.js?v=1d8c3a3e38";
import { previewPrices } from "./share.js?v=8be1ed96f7";
const $ = (id) => document.getElementById(id);
let rateDates = {};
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
function stepPath(values, x, y) {
  let path = "";
  let previous = null;
  values.forEach((value, index) => {
    if (value != null) {
      path +=
        previous == null
          ? `M${x(index)} ${y(value)}l0.1 0`
          : `H${x(index)}V${y(value)}`;
    } else if (previous != null) {
      path += `H${x(index)}`;
    }
    previous = value;
  });
  return path;
}
function priceHistory(grade) {
  if (selected > today) return "";
  const from = shift(selected, -29);
  const values = Array.from({ length: 30 }, (_, i) => {
    const day = shift(from, i);
    return day < first ? null : model.price(day, grade.id);
  });
  const known = values.filter((v) => v != null);
  if (!known.length) return "";
  const low = Math.min(...known),
    high = Math.max(...known);
  const path = stepPath(
    values,
    (i) => 2 + i * 4,
    (v) => (high === low ? 12 : 22 - ((v - low) / (high - low)) * 20)
  );
  return `<figure class="price-history"><svg viewBox="0 0 120 25" preserveAspectRatio="none" role="img" aria-label="${grade.name}近30日走势"><path d="${path}" fill="none" stroke="${grade.color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><figcaption>近 30 日走势</figcaption></figure>`;
}
function renderPrices() {
  const fx = exchange(selected);
  $("share-price").disabled = selected > today || !visible().some(g => model.price(selected, g.id) != null);

  $("price-heading").textContent =
    (selected === today ? "今日" : selected + " ") + (region === "香港" ? "挂牌价" : "生效价");
  $("prices").innerHTML =
    visible()
      .map((g) => {
        let v = selected > today ? null : model.price(selected, g.id);
        return (
          '<article class="quote"><b>' +
          dot(g) +
          g.name +
          "</b><div><strong>" +
          (v == null ? "—" : currency() + " " + v.toFixed(2)) +
          "</strong>" +
          (v == null ? "" : " /L") +
          "</div><small>" +
          (v == null ? (selected > today ? "待公布 · " : "暂无报价 · ") : "") +
          sourceName(g.id) +
          "</small>" +
          (converted(v, fx) ? "<small>" + converted(v, fx) + "</small>" : "") +
          priceHistory(g) +
          "</article>"
        );
      })
      .join("") || '<p class="empty">勾选油品即可查看价格。</p>';
  const notes = eventsOn(selected).map(
    (e) =>
      label(e) + (e.official && e.notice ? " · " + e.start + " 00:00 生效" : "")
  );
  if (fx) notes.push("人民币折算采用 " + fx.date + " 参考汇率（Frankfurter）");
  if (selected <= today) {
    for (const g of visible().filter(
      (g) => model.price(selected, g.id) == null
    )) {
      const prev = model.events.findLast(
        (e) => e.start <= selected && model.price(e.start, g.id) != null
      );
      if (prev)
        notes.push(
          g.name +
            "最近核实 " +
            prev.start +
            " 生效，" +
            money(model.price(prev.start, g.id))
        );
    }
  }
  const latest = zoneInfo() && [model.end, national.checked, today].sort()[0];
  $("effective").innerHTML = notes
    .map((n) => '<p class="note">' + n + "</p>")
    .join("") + (latest && selected > latest && latest >= first
      ? '<button class="recent-price" data-day="' + latest + '">查看 ' + latest + ' 报价 ↗</button>' : "");
}
function renderGrid() {
  if (annual) {
    $("grid").innerHTML =
      '<div class="years">' +
      Array.from({ length: 12 }, (_, i) => {
        const day =
          selected.slice(0, 4) + "-" + String(i + 1).padStart(2, "0") + "-01";
        return (
          '<button data-month="' +
          day +
          '" ' +
          (day > last ? "disabled" : "") +
          ">" +
          day.slice(0, 7) +
          " ↗</button>"
        );
      }).join("") +
      "</div>";
    return;
  }
  const start = monthStart(),
    end = monthEnd(start);
  let cells = Array((new Date(start).getUTCDay() + 6) % 7).fill(
    '<div class="blank"></div>'
  );
  for (let day = start; day <= end; day = shift(day, 1)) {
    const events = eventsOn(day).filter(
      (e) => e.official || e.ids.some((id) => active.has(id))
    );
    let lines = "";
    for (const e of events) {
      lines += "<em>" + label(e).split(" · ")[0] + "</em>";
      if (e.day <= today && (e.notice || !e.official || e.quoted || data.quotes[e.start]))
        for (const g of visible().filter((g) => e.ids.includes(g.id))) {
          const { delta } = model.comparison(e, g.id);
          lines +=
            '<span class="amount ' +
            tone(delta) +
            '">' +
            g.name.replace(" 号汽油", "#").replace(" 号柴油", "#柴油") +
            " " +
            amount(delta) +
            "</span>";
        }
    }
    cells.push(
      '<button class="day ' +
        (events.length ? "event" : "") +
        '" data-day="' +
        day +
        '" aria-label="' +
        day +
        '" aria-pressed="' +
        (day === selected) +
        '" ' +
        (day < first || day > last ? "disabled" : "") +
        ">" +
        day.slice(8) +
        lines +
        "</button>"
    );
  }
  while (cells.length % 7) cells.push('<div class="blank"></div>');
  $("grid").innerHTML =
    '<div class="week">' +
    [..."一二三四五六日"].map((w) => "<div>周" + w + "</div>").join("") +
    '</div><div class="days">' +
    cells.join("") +
    "</div>";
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
  const stop = end < today ? end : today;
  const days = [];
  for (let d = start; d <= stop; d = shift(d, 1)) days.push(d);
  const series = visible().map((g) => ({
    g,
    values: days.map((d) => model.price(d, g.id)),
  }));
  const nums = series.flatMap((s) => s.values.filter((v) => v != null));
  $("legend").innerHTML = visible()
    .map((g) => "<span>" + dot(g) + g.name + "</span>")
    .join("");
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
    const path = stepPath(values, x, y);
    svg +=
      '<path class="trend-line" fill="none" stroke="' +
      g.color +
      '" stroke-width="2.4" ' +
      (g.id === "a98" ? 'stroke-dasharray="5 5"' : "") +
      ' d="' +
      path +
      '"/>';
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
      '" y="15" width="10" height="' +
      (H - 38) +
      '" fill="transparent"/><circle cx="' +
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
  const periodKey = [region, zoneIndex, start, end, ...active].join("/");
  if (chartPeriod !== periodKey || !chartHasPlayed) {
    chartPeriod = periodKey;
    chartHasPlayed = false;
    chartEntrance.observe($("chart").firstElementChild);
  }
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
  $("range").textContent = $("period").textContent;
  $("month").setAttribute("aria-pressed", !annual);
  $("year").setAttribute("aria-pressed", annual);
  $("prev").disabled = start <= first;
  $("next-period").disabled = end >= last;
  renderPrices();
  renderGrid();
  renderRecords(events, selected);
  renderChart(start, end, events);
}
function move(direction) {
  const d = new Date(monthStart());
  d.setUTCMonth(d.getUTCMonth() + direction * (annual ? 12 : 1));
  const day = d.toISOString().slice(0, 10);
  go(day < first ? first : day);
}
function chartAction(evt) {
  const key = evt.target.closest("[data-record]")?.dataset.record;
  if (!key) return;
  const record = $("r-" + key);
  record.open = true;
  record.scrollIntoView({ block: "center" });
  record.querySelector("summary").focus({ preventScroll: true });
}
function nextWindow(day) {
  return model.events.find(
    (event) =>
      event.official &&
      (event.day > day || (day === today && event.day === day && !event.notice))
  );
}
async function refresh() {
  async function read(file) {
    const response = await fetch("./data/" + file + ".json", {cache: "no-store"});
    if (!response.ok) throw Error("数据读取失败");
    return response.json();
  }
  const firstLoad = !national;
  [guangdong, national] = await Promise.all([read("guangdong"), read("regions")]);
  rateDates = Object.fromEntries(Object.entries(national.rates).map(([code, rows]) => [code, Object.keys(rows).sort()]));
  setRegion(firstLoad);
}
function setRegion(resetFuels) {
  const info = regionInfo(), zone = zoneInfo();
  const mainland = !info || info.currency === "CNY";
  data = info ? {windows: mainland ? guangdong.windows : {}, notices: {}, quotes: zone.quotes} : guangdong;
  model = info ? regionalTimeline(zone, data.windows, info.currency) : timeline(data);
  grades = model.fuels || defaultGrades;
  if (resetFuels) {
    active.clear();
    grades.forEach(g => active.add(g.id));
  }
  renderFuels();
  markRegion();
  $("zone-picker").hidden = !info || info.zones.length < 2;
  $("zone-label").textContent = mainland ? "价区" : "报价来源";
  $("zone").replaceChildren(...(info?.zones || []).map((z, i) => new Option(z.name, i, false, i === zoneIndex)));
  $("description").textContent = place() + "成品油价格与历次调价记录";
  $("chart-label").textContent = "生效价格 · " + currency() + "/L";
  $("price-source").href = sourceURL();
  $("price-source").textContent = (info ? sourceName() : "中石化报价") + " ↗";
  const current = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
  }).format(new Date());
  if (!selected || selected === today) selected = current;
  today = current;
  first = Number(today.slice(0, 4)) - 1 + "-01-01";
  let coverage = "";
  if (zone) {
    const from = model.first > first ? model.first : first;
    const to = model.end < national.checked ? model.end : national.checked;
    coverage = from > to ? "当前可选日期内暂无报价" : "可查报价 " + from + " 至 " + to + "（缺失日期留空）";
  }
  $("scope-note").textContent = [zone?.note, coverage].filter(Boolean).join(" · ");
  last = [today, ...Object.keys(data.windows), ...Object.keys(data.notices)]
    .sort()
    .at(-1);
  if (selected > last) selected = last;
  if (dateMenu.open) showPickerMonth(selected);
  $("edition").textContent = today + " · " + place();
  const next = nextWindow(today);
  $("next").innerHTML = next
    ? "<span>下一次调价窗口</span><b>" +
      next.day +
      "</b><small>预计 24:00 · 待公布</small>"
    : mainland ? "<span>下一次调价窗口</span><b>待公布</b>" : "<span>下一次调价</span><b>以当地公告为准</b>";
  $("updated").textContent =
    info ? "报价资料截至 " + (zone.observed || national.checked) : "政府公告核对 " +
    (data.checked.government?.slice(0, 10) || "待更新") +
    " · 中石化核对 " +
    (data.checked.sinopec?.slice(0, 10) || "待更新");
  render();
}
$("share-price").onclick = () => {
  const rows = visible().map((grade) => ({
    name: grade.name,
    color: grade.color,
    source: sourceName(grade.id),
    converted: converted(model.price(selected, grade.id), exchange(selected)),
    price: money(model.price(selected, grade.id)),
  }));
  previewPrices(selected, rows, nextWindow(selected), place(), exchange(selected)?.date, currency() !== "¥");
};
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
$("chart").onclick = chartAction;
$("chart").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    chartAction(e);
  }
};
const load = () =>
  refresh()
    .then(() => {
      $("error").textContent = "";
    })
    .catch(() => {
      $("error").textContent = "暂时无法读取油价数据，请稍后刷新。";
    });
await load();
setInterval(load, 15 * 60 * 1000);
let size = 0;
new ResizeObserver((entries) => {
  const width = entries[0].contentRect.width;
  if (width !== size && model) {
    size = width;
    render();
  }
}).observe($("chart"));
