import { forecastFor, refreshForecast, showForecast, showForecastReview } from "./forecast.js?v=a0194d9d52";
import { previewPrices, website } from "./share.js?v=69a5501f41";
import {
  $, guangdong, active, annual, converted, data, eventsOn, exchange, first, label, last, model,
  money, national, place, region, renderRecords, selected, shift, sourceName,
  stepPath, today, visible, zoneInfo, amount, tone, monthStart, monthEnd, currency,
  dot, representativeGrade, shortName, setRegion, beijingDate, filterParams, startPage, readPreference, writePreference,
} from "./viewer.js?v=790075d8a9";
function priceHistory(grade) {
  const end = selected > today ? today : selected;
  const from = shift(end, -29);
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
  const range = currency() + low.toFixed(2) + (low === high ? "" : "–" + high.toFixed(2)) + "/L";
  const flat = low === high && known.length === values.length;
  const caption = flat ? "近 30 日持平" : "近 30 日 " + range;
  const description = `${grade.name} · 截至 ${end} · 近 30 日有 ${known.length} 天报价 · ${range}`;
  return `<figure class="price-history" title="${description}"><svg viewBox="0 0 120 25" preserveAspectRatio="none" role="img" aria-label="${description}"><path d="${path}" fill="none" stroke="${grade.color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><figcaption>${caption}</figcaption></figure>`;
}
const volume = $("litres");
const savedLitres = readPreference("litres");
if (Number.isFinite(savedLitres) && savedLitres > 0) volume.value = savedLitres;
let litres = volume.valueAsNumber;
volume.oninput = () => {
  if (!volume.validity.valid) return;
  litres = volume.valueAsNumber;
  writePreference("litres", litres);
  markVolume();
  if (model) renderPrices();
};
volume.onchange = () => { if (!volume.validity.valid) volume.value = litres; };
volume.onblur = volume.onchange;
const volumeMenu = $("volume-menu");
const budget = $("budget");
let byBudget = readPreference("calculationMode") === "budget";
const savedBudget = readPreference("budget");
if (Number.isFinite(savedBudget) && savedBudget > 0) budget.value = savedBudget;
function showCalculationMode() {
  $("by-volume").setAttribute("aria-pressed", !byBudget);
  $("by-budget").setAttribute("aria-pressed", byBudget);
  $("budget-field").hidden = !byBudget;
  $("volume-field").hidden = volumeMenu.hidden = byBudget;
  volumeMenu.open = false;
}
for (const button of [$("by-volume"), $("by-budget")]) {
  button.onclick = () => {
    byBudget = button.id === "by-budget";
    writePreference("calculationMode", byBudget ? "budget" : "volume");
    showCalculationMode();
    if (model) renderPrices();
  };
}
showCalculationMode();
budget.oninput = () => {
  if (budget.validity.valid) writePreference("budget", budget.valueAsNumber);
  if (model) renderPrices();
};
function markVolume() {
  for (const button of volumeMenu.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", Number(button.value) === litres);
  }
}
markVolume();
volumeMenu.onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  volume.value = button.value;
  volume.dispatchEvent(new Event("input"));
  volumeMenu.open = false;
  volumeMenu.querySelector("summary").focus();
};

function roundDelta(id) {
  const price = model.price(selected, id);
  if (price == null) return null;
  const round = zoneInfo()
    ? {start: Object.keys(data.quotes).sort().findLast(day => day <= selected)}
    : model.events.findLast(e => e.start <= selected && e.ids.includes(id));
  if (!round?.start) return null;
  const {after, delta} = model.comparison(round, id);
  return after === price ? delta : null;
}
function tankDifference(delta) {
  if (delta == null) return "";
  if (!delta) return "加 " + litres + " L 与上一轮同价";
  const cents = Math.round(Math.round(Math.abs(delta) * 100) * Math.round(litres * 10) / 10);
  return "加 " + litres + " L 比上一轮" + (delta < 0 ? "少花 " : "多花 ") +
    currency() + " " + (cents / 100).toFixed(2);
}
function tankEstimate(price, delta) {
  if (!byBudget) return tankDifference(delta);
  if (!(price > 0) || !budget.validity.valid) return "";
  return currency() + " " + budget.valueAsNumber + " 约可加 " + (budget.valueAsNumber / price).toFixed(2) + " L";
}
function renderPrices() {
  const fx = exchange(selected);
  const pendingGrades = new Set();
  $("budget-currency").textContent = currency();
  budget.setAttribute("aria-label", "加油预算（" + currency() + "）");
  $("share-price").disabled = selected > today || !visible().some(g => model.price(selected, g.id) != null);

  $("price-heading").textContent =
    (selected === today ? "今日" : selected + " ") + (region === "香港" ? "挂牌价" : "生效价");
  $("prices").innerHTML =
    visible()
      .map((g) => {
        const v = model.price(selected, g.id);
        const pending = v == null ? model.pendingPrice?.(selected, g.id) : null;
        const shown = v ?? pending;
        if (pending != null) pendingGrades.add(g.id);
        const status = pending != null ? "上一轮已核实价 · 本轮待确认 · "
          : v == null ? (selected > today ? "待公布 · " : "暂无报价 · ")
          : selected > today ? "本轮执行价 · " : "";
        const delta = roundDelta(g.id);
        const estimate = tankEstimate(v, delta);
        return (
          '<article class="quote"><b>' +
          dot(g) +
          g.name +
          "</b><div><strong>" +
          (shown == null ? "—" : currency() + " " + shown.toFixed(2)) +
          "</strong>" +
          (shown == null ? "" : " /L") +
          "</div><small>" +
          status +
          sourceName(g.id) +
          "</small>" +
          (converted(v, fx) ? "<small>" + converted(v, fx) + "</small>" : "") +
          (delta == null ? "" : `<small class="round-cost ${tone(delta)}">较上一轮 ` + amount(delta) + "</small>") +
          (estimate ? `<small class="${byBudget ? "" : tone(delta)}">${estimate}</small>` : "") +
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
      (g) => !pendingGrades.has(g.id) && model.price(selected, g.id) == null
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
  if (selected > today && $("prices").querySelector(".price-history")) notes.push("近 30 日走势截至 " + today);
  const latest = zoneInfo() && [model.end, national.checked, today].sort()[0];
  $("effective").innerHTML = notes
    .map((n) => '<p class="note">' + n + "</p>")
    .join("") + (latest && selected > latest && latest >= first
      ? '<button class="recent-price" data-day="' + latest + '">查看 ' + latest + ' 报价 ↗</button>' : "");
}
function renderGrid(forecast, periodEvents, currentDay) {
  if (annual) {
    const grade = representativeGrade(visible());
    const mainland = currency() === "¥";
    const months = Array.from({length: 12}, (_, i) => {
      const month = selected.slice(0, 4) + "-" + String(i + 1).padStart(2, "0");
      const start = month + "-01", end = monthEnd(start);
      const count = periodEvents.filter(e => e.day.startsWith(month) && (!mainland || e.official)).length;
      const isCurrent = currentDay.startsWith(month);
      const countText = count ? count + (mainland ? " 个调价窗口" : " 条报价记录") : "暂无记录";
      let quote = "";
      if (grade && start <= currentDay) {
        const value = model.price(isCurrent ? currentDay : end, grade.id);
        if (value != null) quote = `<small>${shortName(grade)} ${isCurrent ? "今日" : "月末"} ${money(value)}</small>`;
      }
      return `<button data-month="${start}" ${start > last ? "disabled" : ""} ${isCurrent ? 'aria-current="date"' : ""}>
        <b>${month} ↗</b><span>${countText}</span>${quote}</button>`;
    });
    $("grid").innerHTML = '<div class="years">' + months.join("") + "</div>";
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
            shortName(g) +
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
        '" ' + (day === currentDay ? 'aria-current="date" title="今天" ' : '') + 'data-day="' +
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
        (forecastDay ? `<a href="#forecast" aria-label="查看本轮调价预测：${forecast.result}">
          <span class="full-result">${forecast.result}</span><span class="short-result">${forecast.result.includes("待") ? "待定" : forecast.result.replace("预计", "")}</span> ↗</a></div>` : "")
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
function windowCountdown(windowDay, now) {
  const days = (Date.parse(windowDay) - Date.parse(now)) / 86400000;
  if (days === 0) return "预计今晚 24:00";
  if (days === 1) return "还有 1 天 · 预计明晚 24:00";
  return "还有 " + days + " 天 · " + (days === 2 ? "预计后天" : "预计窗口日") + " 24:00";
}
function currentWindow(day) {
  if (currency() !== "¥") return;
  return model.events.find(e => e.official && e.day >= day && !guangdong.notices[e.day]);
}
function calendarDownload(day) {
  const date = day.replaceAll("-", "");
  const url = new URL(website);
  const filters = filterParams();
  url.search = new URLSearchParams({region, zone: filters.get("zone"), date: day});
  url.hash = "calendar";
  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Meisheng//Fuel Calendar//ZH",
    "BEGIN:VEVENT", "UID:fuel-" + date + "@hlhygr.github.io", "DTSTAMP:" + stamp,
    "DTSTART:" + date + "T010000Z", "DURATION:PT15M", "TRANSP:TRANSPARENT",
    "SUMMARY:每升 · 今日成品油调价窗口", "DESCRIPTION:预计北京时间 24:00 调价，请查看最新公告。",
    ...("URL:" + url.href).match(/.{1,70}/g).map((part, i) => i ? " " + part : part),
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:查看本轮调价",
    "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""];
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(lines.join("\r\n"));
}
function renderCalendar(start, end, events) {
  const day = beijingDate();
  const next = currentWindow(day);
  const forecast = forecastFor(next?.day, day);
  showForecastReview(guangdong, day, currency() === "¥");
  $("forecast-link").hidden = !next;
  $("forecast-link").textContent = next ? next.day + " 调价预测 · " +
    (forecast ? forecast.result + " ↗" : "等待本轮报道") : "";
  if (forecast) $("forecast-link").href = "#forecast";
  else $("forecast-link").removeAttribute("href");
  $("next").innerHTML = next
    ? "<span>下一次调价窗口</span><b>" +
      next.day +
      "</b><small>" + windowCountdown(next.day, day) + " · 待公布</small>"
    : currency() === "¥" ? "<span>下一次调价窗口</span><b>待公布</b>" : "<span>下一次调价</span><b>以当地公告为准</b>";
  if (forecast) {
    const jump = document.createElement("a");
    jump.href = "#forecast";
    jump.textContent = forecast.result + " ↗";
    $("next").append(jump);
  }
  if (next) {
    const link = document.createElement("a");
    link.href = calendarDownload(next.day);
    link.download = "每升-调价提醒-" + next.day + ".ics";
    link.textContent = "添加到日历 ↗";
    link.title = "调价日北京时间 09:00 提醒";
    $("next").append(link);
  }
  if (forecast?.updateTime) {
    const time = document.createElement("time");
    time.className = "forecast-updated";
    $("next").append(time);
  }
  showForecast(forecast);
  renderPrices();
  renderGrid(forecast, events, day);
  renderRecords(events, selected);
  $("history-link").href = "./history.html?" + filterParams();
}
$("share-price").onclick = () => {
  const rows = visible().map(grade => {
    const delta = roundDelta(grade.id);
    return {
      name: grade.name,
      color: grade.color,
      source: sourceName(grade.id),
      converted: converted(model.price(selected, grade.id), exchange(selected)),
      price: money(model.price(selected, grade.id)),
      difference: tankEstimate(model.price(selected, grade.id), delta),
      tone: tone(delta),
    };
  });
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
  const checkDay = () => {
    const day = beijingDate();
    if (day !== today && model) setRegion(false);
  };
  document.addEventListener("visibilitychange", checkDay);
  function atMidnight() {
    const ms = Date.parse(shift(beijingDate(), 1) + "T00:00:00+08:00") - Date.now();
    setTimeout(() => { checkDay(); atMidnight(); }, Math.max(ms, 1));
  }
  atMidnight();
}
