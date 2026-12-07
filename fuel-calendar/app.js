import { grades, shift, sino, timeline } from "./model.js";
const $ = (id) => document.getElementById(id);
const money = (value) =>
  value == null ? "暂无报价" : "¥ " + value.toFixed(2) + "/L";
const amount = (value) =>
  value == null
    ? "无法比较"
    : (value > 0 ? "+" : value < 0 ? "−" : "") + money(Math.abs(value));
const tone = (value) => (value > 0 ? "positive" : value < 0 ? "negative" : "");
const short = (day) => day.slice(5).replace("-", ".");
const all = grades.map((g) => g.id);
const sinoURL = "https://cx.sinopecsales.com/yjkqiantai/core/toHistoryOilPrice";
let data,
  model,
  today,
  first,
  last,
  selected,
  annual = false;
const active = new Set(all);
const visible = () => grades.filter((g) => active.has(g.id));
const dateCN = (d) =>
  d.slice(0, 4) +
  "年" +
  Number(d.slice(5, 7)) +
  "月" +
  Number(d.slice(8)) +
  "日";
const monthStart = () => selected.slice(0, 7) + "-01";
const monthEnd = (day) =>
  new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);
const label = (e) =>
  !e.official
    ? "中石化报价变动"
    : e.notice?.hold
    ? "本轮未调整"
    : e.notice
    ? "调价窗口"
    : e.day >= today
    ? "预计窗口 · 待公布"
    : "调价窗口 · 待更新";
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
function renderPrices() {
  $("price-heading").textContent =
    (selected === today ? "今日" : short(selected)) + "生效价";
  $("prices").innerHTML =
    visible()
      .map((g) => {
        let v = selected > today ? null : model.price(selected, g.id);
        return (
          '<article class="quote"><b>' +
          dot(g) +
          g.name +
          "</b><div><strong>" +
          (v == null ? "—" : "¥ " + v.toFixed(2)) +
          "</strong>" +
          (v == null ? "" : " /L") +
          "</div><small>" +
          (v == null ? (selected > today ? "待公布 · " : "暂无报价 · ") : "") +
          (sino(g.id) ? "中石化报价" : "广东最高零售价") +
          "</small></article>"
        );
      })
      .join("") || '<p class="empty">勾选油品即可查看价格。</p>';
  const notes = eventsOn(selected).map(
    (e) =>
      label(e) + (e.official && e.notice ? " · " + e.start + " 00:00 生效" : "")
  );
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
  $("effective").innerHTML = notes
    .map((n) => '<p class="note">' + n + "</p>")
    .join("");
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
          (i + 1) +
          " 月 ↗</button>"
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
      if (e.day <= today && (e.notice || !e.official || data.quotes[e.start]))
        for (const g of visible().filter((g) => e.ids.includes(g.id))) {
          const { delta } = model.comparison(e, g.id);
          lines +=
            '<span class="amount ' +
            tone(delta) +
            '">' +
            (g.id === "a98" ? "爱跑98" : g.id + "#") +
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
        dateCN(day) +
        '" aria-pressed="' +
        (day === selected) +
        '" ' +
        (day < first || day > last ? "disabled" : "") +
        ">" +
        Number(day.slice(8)) +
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
function renderRecords(events, openDay) {
  $("count").textContent = events.length + " 条记录";
  $("records").innerHTML =
    events
      .slice()
      .reverse()
      .map((e) => {
        const known =
          e.day <= today && (e.notice || !e.official || data.quotes[e.start]);
        const rows = visible()
          .filter((g) => e.ids.includes(g.id))
          .map((g) => {
            const { before, after, delta } = model.comparison(e, g.id);
            return (
              "<tr><td>" +
              dot(g) +
              g.name +
              "</td><td>" +
              money(before) +
              "</td><td>" +
              money(after) +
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
          short(e.day) +
          "　" +
          label(e) +
          "</summary>" +
          table +
          "<p>" +
          (known ? "生效日 " + e.start + "　" : "") +
          sourceLink(e.source, e.notice ? "官方公告" : "窗口日期依据") +
          "　" +
          (known ? sourceLink(sinoURL, "中石化查询") : "") +
          "</p>" +
          (annual
            ? '<button data-month="' + e.day + '">查看当月 ↗</button>'
            : "") +
          "</details>"
        );
      })
      .join("") || '<p class="empty">本周期暂无调价记录。</p>';
}
function renderChart(start, end, events) {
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
    let path = "",
      lastValue = null;
    values.forEach((v, i) => {
      if (v != null)
        path +=
          lastValue == null
            ? "M" + x(i) + " " + y(v) + "l0.1 0"
            : "H" + x(i) + "V" + y(v);
      else if (lastValue != null) path += "H" + x(i);
      lastValue = v;
    });
    svg +=
      '<path fill="none" stroke="' +
      g.color +
      '" stroke-width="2.4" ' +
      (g.id === "a98" ? 'stroke-dasharray="5 5"' : "") +
      ' d="' +
      path +
      '"/>';
  }
  for (let i = 0; i <= 4; i++) {
    const idx = Math.round((total * i) / 4);
    svg +=
      '<text x="' +
      x(idx) +
      '" y="' +
      (H - 4) +
      '" text-anchor="' +
      (i === 4 ? "end" : i === 0 ? "start" : "middle") +
      '">' +
      short(shift(start, idx)) +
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
      '" cy="12" r="3" fill="#775968"/></g>';
  }
  $("chart").innerHTML =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" style="font:11px monospace;fill:#666" aria-label="各油品生效价阶梯趋势">' +
    svg +
    "</svg>";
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
  $("date").value = selected;
  $("period").textContent = annual
    ? selected.slice(0, 4) + " 年"
    : selected.slice(0, 4) + " 年 " + Number(selected.slice(5, 7)) + " 月";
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
async function refresh() {
  const response = await fetch("./data/guangdong.json", { cache: "no-store" });
  if (!response.ok) throw Error("数据读取失败");
  data = await response.json();
  model = timeline(data);
  const current = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
  }).format(new Date());
  if (!selected || selected === today) selected = current;
  today = current;
  first = Number(today.slice(0, 4)) - 1 + "-01-01";
  last = [today, ...Object.keys(data.windows), ...Object.keys(data.notices)]
    .sort()
    .at(-1);
  $("date").min = first;
  $("date").max = last;
  $("edition").textContent = dateCN(today) + " · 广东";
  const next = model.events.find(
    (e) => e.official && e.day >= today && !e.notice
  );
  $("next").innerHTML = next
    ? "<span>下一次调价窗口</span><b>" +
      short(next.day) +
      "</b><small>预计 " +
      next.day +
      " 24:00 · 待公布</small>"
    : "<span>下一次调价窗口</span><b>待公布</b>";
  $("updated").textContent =
    "政府公告核对 " +
    (data.checked.government?.slice(0, 10) || "待更新") +
    " · 中石化核对 " +
    (data.checked.sinopec?.slice(0, 10) || "待更新");
  render();
}
for (const region of "北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆 香港 澳门 台湾".split(
  " "
)) {
  const option = new Option(region, region);
  option.disabled = true;
  $("region").add(option);
}
$("fuels").innerHTML = grades
  .map(
    (g) =>
      '<label class="chip"><input type="checkbox" value="' +
      g.id +
      '" checked>' +
      g.name +
      "</label>"
  )
  .join("");
$("fuels").onchange = (e) => {
  if (e.target.checked) active.add(e.target.value);
  else active.delete(e.target.value);
  render();
};
$("date").onchange = (e) => go(e.target.value);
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
