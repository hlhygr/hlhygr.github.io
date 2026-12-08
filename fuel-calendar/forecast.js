export const disclaimer = "仅为个人预测，非官方发布，仅供参考";
let snapshot;

export async function refreshForecast() {
  try {
    const response = await fetch("./data/forecast.json", { cache: "no-store" });
    if (response.ok) snapshot = await response.json();
  } catch {
    // A temporary outage must not interrupt the calendar or erase a dated report.
  }
}

export function forecastFor(windowDay, today) {
  if (!windowDay || windowDay < today || snapshot?.window !== windowDay) return;
  const estimates = snapshot.estimates.filter(s => s.date <= today && Number.isFinite(s.yuanPerTon))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!estimates.length) return;
  const saved = snapshot.assessment;
  let assessment;
  if (saved && saved.asOf <= today && snapshot.updatedAt?.slice(0, 10) <= today) {
    const {marketFact, ...judgment} = saved;
    const sources = [...estimates, ...snapshot.context.filter(s => s.date <= today)];
    if (marketFact && snapshot.market) sources.push({...snapshot.market, fact: marketFact});
    assessment = {...judgment, sources};
  } else {
    assessment = assessLegacySnapshot(snapshot, estimates, today);
  }
  const isoTime = snapshot.updatedAt;
  const updateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\+08:00$/.test(isoTime)
    ? isoTime.slice(0, 16).replace("T", " ") : "";
  return {...assessment, windowDay, updateTime};
}

// Compatibility for published snapshots created before forecast.py stored its assessment.
function assessLegacySnapshot(data, estimates, today) {
  const latest = estimates.filter(s => s.date === estimates[0].date);
  const directions = new Set(latest.map(s => Math.abs(s.yuanPerTon) < 50 ? "持平" : s.yuanPerTon > 0 ? "上调" : "下调"));
  const result = directions.size > 1 ? "涨跌待定" : "预计" + [...directions][0];
  const reason = latest[0].date + " 的测算中，" + latest.map(s => s.outlet + "对应" +
    (s.yuanPerTon === 0 ? "变动 " : s.yuanPerTon < 0 ? "下调 " : "上调 ") + Math.abs(s.yuanPerTon) + " 元/吨").join("，") + "。" +
    (directions.size > 1 ? "按每吨 50 元的调价门槛判断，各方测算指向不同结果。" :
      directions.has("持平") ? "幅度低于每吨 50 元的调价门槛，本轮倾向于维持原价。" :
      "幅度已达到每吨 50 元的调价门槛，剩余计价日仍可能改变方向。");
  const sources = [...estimates, ...data.context.filter(s => s.date <= today)];
  const domesticDate = latest[0].date;
  const market = data.market;
  let conclusion = result;
  let asOf = domesticDate;
  let outlook = "境外收盘报道待核实";
  let analysis = "当前判断依据国内本轮测算，尚缺本轮可核实的境外收盘报道。";
  if (market?.date <= today && market.session <= market.date &&
      Number.isFinite(market.changePct) && Number.isFinite(market.usd)) {
    const sign = Math.sign(market.changePct);
    const move = sign > 0 ? "上涨" : sign < 0 ? "下跌" : "持平";
    const fact = market.session + " 布伦特原油收于 " + market.usd + " 美元/桶，" +
      (sign ? "较前一交易日" + move + " " + Math.abs(market.changePct) + "%。" : "与前一交易日持平。");
    sources.push({...market, fact});
    asOf = market.date > domesticDate ? market.date : domesticDate;
    const counter = (sign < 0 && directions.has("上调")) || (sign > 0 && directions.has("下调"));
    outlook = "布伦特" + move;
    analysis = fact;
    if (market.date < domesticDate) {
      analysis += "这次收盘早于最新国内测算，仅作本轮走势回顾。";
    } else if (directions.size > 1) {
      analysis += "国内测算分处不同调价区间，单日外盘收盘价还不足以判断哪一方更接近全周期均价。";
    } else if (counter && market.session > domesticDate) {
      conclusion = [...directions][0] + "待确认";
      analysis += "收盘发生在最新国内测算之后，方向与原判断相反。需等新的计价周期测算确认原来的调价方向。";
    } else if (directions.has("持平")) {
      analysis += sign < 0 ? "外盘回落减轻了上调压力。国内测算仍在搁浅区间，目前倾向于维持原价。" :
        sign > 0 ? "外盘反弹带来上行压力。国内测算仍在搁浅区间，需观察随后测算是否触及调价门槛。" :
        "外盘持平，国内测算仍在搁浅区间。";
    } else {
      analysis += counter ? "外盘与国内测算方向相反，临近窗口仍有变数。" :
        sign ? "外盘与国内测算方向一致。" : "外盘持平，当前方向主要来自国内测算。";
    }
  }
  for (const source of sources) {
    if (source.risk) analysis += source.risk;
  }
  return {result: conclusion, reason, asOf, outlook, analysis, sources};
}

const sourceList = document.getElementById("forecast-sources");
const scrollHint = document.getElementById("sources-scroll-hint");
function updateSourceScroll() {
  const remaining = sourceList.scrollHeight - sourceList.clientHeight;
  const scrollable = remaining > 1;
  const moreBelow = scrollable && remaining - sourceList.scrollTop > 1;
  sourceList.classList.toggle("more-below", moreBelow);
  sourceList.tabIndex = scrollable ? 0 : -1;
  scrollHint.hidden = !scrollable;
  scrollHint.textContent = scrollable ? (moreBelow ? "向下滚动查看更多 ↓" : "已到底 · 可向上滚动 ↑") : "";
}
sourceList.addEventListener("scroll", updateSourceScroll, {passive: true});
new ResizeObserver(updateSourceScroll).observe(sourceList);

export function showForecast(forecast) {
  const section = document.getElementById("forecast");
  const stamp = forecast?.updateTime ? "更新时间 " + forecast.updateTime + "（北京时间）" : "";
  for (const time of document.querySelectorAll(".forecast-updated")) {
    time.textContent = stamp;
    time.hidden = !stamp;
    if (stamp) time.dateTime = snapshot.updatedAt;
    else time.removeAttribute("datetime");
  }
  section.hidden = !forecast;
  if (!forecast) return;
  const { result, reason, windowDay, sources } = forecast;
  document.getElementById("forecast-title").textContent = windowDay + " · " + result;
  document.getElementById("forecast-reason").textContent = reason;
  document.getElementById("forecast-analysis").textContent = forecast.analysis;
  document.getElementById("forecast-disclaimer").textContent = disclaimer;
  const items = sources.map(source => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = source.title + " ↗";
    item.append(source.date + " · " + source.outlet + "　", link);
    if (source.fact) {
      const fact = document.createElement("p");
      fact.textContent = source.fact;
      item.append(fact);
    }
    return item;
  });
  const position = sourceList.dataset.window === windowDay ? sourceList.scrollTop : 0;
  document.getElementById("sources-heading").textContent = `事实来源（${items.length}）`;
  sourceList.replaceChildren(...items);
  sourceList.dataset.window = windowDay;
  sourceList.scrollTop = position;
  updateSourceScroll();
}

export function showForecastReview(calendar, today, mainland) {
  const section = document.getElementById("forecast-review");
  section.hidden = true;
  if (!mainland || !snapshot) return;
  const days = [...new Set([...Object.keys(calendar.windows), ...Object.keys(calendar.notices)])].sort();
  const day = days.findLast(d => d < today || (d === today && calendar.notices[d]));
  if (!day) return;
  const notice = calendar.notices[day];
  let prediction = snapshot.archive?.[day];
  // A legacy snapshot can still be the last forecast before the collector rolls over.
  if (!prediction && snapshot.window === day && snapshot.assessment && snapshot.updatedAt?.slice(0, 10) < day)
    prediction = {result: snapshot.assessment.result, updatedAt: snapshot.updatedAt};
  if (!prediction || !notice?.url) return;
  let actual = "持平";
  if (!notice.hold) {
    let previous;
    for (let i = days.indexOf(day) - 1; i >= 0; i--) {
      const earlier = calendar.notices[days[i]];
      if (earlier?.hold) continue;
      previous = earlier?.prices;
      break;
    }
    const directions = ["92", "0"].map(id => {
      const before = previous?.[id], after = notice.prices?.[id];
      if (before == null || after == null) return null;
      return after > before ? "上调" : after < before ? "下调" : "持平";
    });
    if (directions.includes(null)) return;
    actual = directions[0] === directions[1] ? directions[0] :
      "92 号汽油" + directions[0] + "、0 号柴油" + directions[1];
  }
  document.getElementById("review-result").textContent = day + " · " + prediction.result +
    "｜公告结果（广东）" + actual;
  document.getElementById("review-time").textContent = "窗口日前最后预测 " +
    prediction.updatedAt.slice(0, 16).replace("T", " ") + "（北京时间）";
  document.getElementById("review-notice").href = notice.url;
  section.hidden = false;
}
