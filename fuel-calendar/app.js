import { forecastFor, refreshForecast, showForecast } from "./forecast.js?v=cae0e6449d";
import { previewPrices } from "./share.js?v=fb572ae8a9";
import {
  $, guangdong, active, annual, converted, data, eventsOn, exchange, first, label, last, model,
  money, national, place, region, render, renderRecords, selected, shift, sourceName,
  stepPath, today, visible, zoneInfo, amount, tone, monthStart, monthEnd, currency,
  dot, filterParams, startPage,
} from "./viewer.js?v=d36bcace82";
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
        const v = model.price(selected, g.id);
        return (
          '<article class="quote"><b>' +
          dot(g) +
          g.name +
          "</b><div><strong>" +
          (v == null ? "—" : currency() + " " + v.toFixed(2)) +
          "</strong>" +
          (v == null ? "" : " /L") +
          "</div><small>" +
          (v == null ? (selected > today ? "待公布 · " : "暂无报价 · ") : selected > today ? "本轮执行价 · " : "") +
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
      label(e) + (e.official && e.notice ? " · " + e.start + " 00:00 生效" :
        e.official && selected >= today ? " · 预计当日 24:00 调价" : "")
  );
  if (fx && visible().some(g => model.price(selected, g.id) != null))
    notes.push("人民币折算采用 " + fx.date + " 参考汇率（Frankfurter）");
  if (zoneInfo() && currency() !== "¥" && selected > model.end && selected >= today) {
    const dates = Object.keys(data.quotes).sort();
    for (const g of visible()) {
      const date = dates.findLast(d => d <= today && data.quotes[d].prices[g.id] != null);
      if (date) {
        const value = data.quotes[date].prices[g.id];
        const referenceFX = exchange(date);
        const equivalent = converted(value, referenceFX);
        notes.push(g.name + "最近挂牌价 " + date + " · " + money(value) +
          (equivalent ? "（" + equivalent + (referenceFX ? "，汇率日期 " + referenceFX.date : "") + "）" : ""));
      }
    }
  } else if (selected <= today) {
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
function renderGrid(forecast) {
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
    const forecastDay = forecast?.windowDay === day;
    cells.push(
      (forecastDay ? '<div class="forecast-cell">' : "") +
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
        "</button>" +
        (forecastDay ? '<a href="#forecast" aria-label="查看本轮调价预测">' + forecast.result + ' ↗</a></div>' : "")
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
function beijingDate() {
  return new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Shanghai"}).format(new Date());
}
function currentWindow(day) {
  if (currency() !== "¥") return;
  return model.events.find(e => e.official && e.day >= day && !guangdong.notices[e.day]);
}
function renderCalendar(start, end, events) {
  const day = beijingDate();
  const next = currentWindow(day);
  const forecast = forecastFor(next?.day, day);
  showForecast(forecast);
  $("forecast-link").hidden = !next;
  $("forecast-link").textContent = next ? next.day + " 调价预测 · " +
    (forecast ? forecast.result + " ↗" : "等待本轮报道") : "";
  if (forecast) $("forecast-link").href = "#forecast";
  else $("forecast-link").removeAttribute("href");
  $("next").innerHTML = next
    ? "<span>下一次调价窗口</span><b>" +
      next.day +
      "</b><small>预计 24:00 · 待公布</small>"
    : currency() === "¥" ? "<span>下一次调价窗口</span><b>待公布</b>" : "<span>下一次调价</span><b>以当地公告为准</b>";
  renderPrices();
  renderGrid(forecast);
  renderRecords(events, selected);
  $("history-link").href = "./history.html?" + filterParams();
}
$("share-price").onclick = () => {
  const rows = visible().map((grade) => ({
    name: grade.name,
    color: grade.color,
    source: sourceName(grade.id),
    converted: converted(model.price(selected, grade.id), exchange(selected)),
    price: money(model.price(selected, grade.id)),
  }));
  const day = beijingDate();
  const next = currentWindow(day);
  previewPrices(selected, rows, next, place(), exchange(selected)?.date, currency() !== "¥", forecastFor(next?.day, day));
};
$("history-link").addEventListener("click", () => {
  history.replaceState({...history.state, scroll: window.scrollY}, "");
});
function redirectOldChart() {
  if (location.hash === "#trend") location.replace("./history.html" + location.search);
}
window.addEventListener("hashchange", redirectOldChart);
if (location.hash === "#trend") redirectOldChart();
else {
  await startPage(renderCalendar, "成品油价格与历次调价记录", refreshForecast);
  // Expire the calendar badge in an open tab at Beijing midnight, including after sleep.
  let renderedDay = beijingDate();
  const checkDay = () => {
    const day = beijingDate();
    if (day !== renderedDay && model) {
      renderedDay = day;
      render();
    }
  };
  document.addEventListener("visibilitychange", checkDay);
  function atMidnight() {
    const ms = Date.parse(shift(beijingDate(), 1) + "T00:00:00+08:00") - Date.now();
    setTimeout(() => { checkDay(); atMidnight(); }, Math.max(ms, 1));
  }
  atMidnight();
}
