import { disclaimer } from "./forecast.js?v=a0194d9d52";
// The printed address must also work for someone receiving an image from a local preview.
export const website = "https://hlhygr.github.io/fuel-calendar/";
const introduction = "在每升，查各地每日油价，回看每一轮涨跌。";
const dialog = document.getElementById("share-preview");
const image = document.getElementById("share-image");
const save = document.getElementById("save-image");
const copy = document.getElementById("copy-image");
const send = document.getElementById("send-image");
const status = document.getElementById("share-status");
let generation = 0;
let currentFile;
let imageURL;

function drawCard(day, rows, windowText, place, fxDate, forecast, pending) {
  const canvas = document.createElement("canvas");
  const width = 540;
  const rowHeight = rows.some(row => row.difference) ? 86 : 66;
  const windowY = 154 + rows.length * rowHeight;
  const footerY = windowY + (forecast ? 150 : pending ? 96 : 56);
  const height = footerY + 120;
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "#faf9f5";
  ctx.fillRect(0, 0, width, height);

  const styles = getComputedStyle(document.documentElement);
  const mono = styles.getPropertyValue("--mono").trim();
  function text(value, x, y, size, weight = 400, color = "#242421", font = '"PingFang SC", "Microsoft YaHei", sans-serif') {
    ctx.font =
      weight + " " + size + "px " + font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  function rule(y) {
    ctx.fillStyle = "#cac7bd";
    ctx.fillRect(28, y, width - 56, 1);
  }
  const logo = document.querySelector(".brand img");
  if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 26, 19, 32, 32);
  text("每升", 62, 44, 21, 700);
  ctx.textAlign = "right";
  text(day, width - 28, 43, 20, 600, "#242421", mono);
  ctx.textAlign = "left";
  rule(66);
  text(place + "油价", 28, 122, place.length > 9 ? 21 : place.length > 5 ? 28 : 42, 800);
  ctx.textAlign = "right";
  text("当日生效价", width - 28, 120, 16, 500, "#65645f");
  rows.forEach((row, index) => {
    const y = 147 + index * rowHeight;
    rule(y);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(34, y + 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "left";
    text(row.name, 48, y + 32, 21, 650);
    text(row.source, 48, y + 53, 14, 400, "#65645f");
    ctx.textAlign = "right";
    text(row.price, width - 28, y + (row.converted ? 29 : 39), 27, 650, "#242421", mono);
    if (row.converted) text(row.converted, width - 28, y + 53, 15, 400, "#65645f", mono);
    if (row.difference) {
      const ink = row.tone ? styles.getPropertyValue("--" + row.tone).trim() : "#65645f";
      text(row.difference, width - 28, y + 75, 15, 500, ink);
    }
  });
  rule(windowY);
  ctx.textAlign = "left";
  text("当前下一次调价窗口", 28, windowY + 35, 18, 600);
  ctx.textAlign = "right";
  text(windowText, width - 28, windowY + 35, 20, 600, "#242421", mono);
  if (forecast) {
    ctx.textAlign = "left";
    text("内地汽柴油 · " + forecast.result, 28, windowY + 70, 22, 700);
    ctx.textAlign = "right";
    text("依据 " + forecast.asOf + " 报道", width - 28, windowY + 70, 14, 400, "#514d44");
    ctx.textAlign = "left";
    text(forecast.outlook, 28, windowY + 96, 16, 500);
    if (forecast.updateTime) {
      ctx.textAlign = "right";
      text("更新 " + forecast.updateTime + "（北京时间）", width - 28, windowY + 96, 14, 400, "#514d44");
      ctx.textAlign = "left";
    }
    text(disclaimer, 28, windowY + 125, 16, 500, "#514d44");
  } else if (pending) {
    ctx.textAlign = "left";
    text("调价预测 · 等待本轮报道", 28, windowY + 70, 18);
  }
  ctx.fillStyle = "#f6e3bb";
  ctx.fillRect(0, footerY, width, height - footerY);
  ctx.textAlign = "left";
  text(introduction, 28, footerY + 45, 21, 600);
  text(website, 28, footerY + 83, 20);
  if (fxDate) text("参考汇率 " + fxDate, 28, footerY + 106, 13);
  return canvas;
}

export async function previewPrices(day, rows, nextWindow, place, fxDate, localSchedule, forecast) {
  releaseImage();
  dialog.showModal();
  image.hidden = true;
  save.hidden = true;
  copy.hidden = true;
  send.hidden = true;
  status.textContent = "正在生成图片…";
  // Discard an older encoding result if the preview was closed and reopened.
  const request = ++generation;
  try {
    const windowText = nextWindow
      ? (nextWindow.notice ? "" : "预计 ") + nextWindow.day
      : localSchedule ? "以当地公告为准" : "待公布";
    const pending = Boolean(nextWindow && !forecast);
    const canvas = drawCard(day, rows, windowText, place, fxDate, forecast, pending);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!dialog.open || request !== generation) return;
    if (!blob) throw new Error("PNG encoding failed");
    currentFile = new File([blob], "每升-" + place + "油价-" + day + ".png", {
      type: blob.type,
    });
    imageURL = URL.createObjectURL(blob);
    image.alt =
      day +
      " " + place + "生效价，" +
      rows.map((row) => [row.name, row.price, row.converted, row.difference].filter(Boolean).join(" ")).join("，") +
      "。下一次调价窗口：" +
      windowText + (forecast ? "。" + forecast.result + "。" + forecast.outlook + "。" + (forecast.updateTime ? "北京时间更新 " + forecast.updateTime + "。" : "") + disclaimer : pending ? "。调价预测 · 等待本轮报道" : "");
    image.src = imageURL;
    image.hidden = false;
    save.href = imageURL;
    save.download = currentFile.name;
    save.hidden = false;
    copy.hidden = !(window.isSecureContext && navigator.clipboard?.write && window.ClipboardItem &&
      (typeof ClipboardItem.supports !== "function" || ClipboardItem.supports("image/png")));
    send.hidden = !(
      navigator.share && navigator.canShare?.({ files: [currentFile] })
    );
    status.textContent = "";
  } catch {
    status.textContent = "生成图片失败，请关闭后再试一次。";
  }
}

dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});

save.addEventListener("click", () => {
  // Let the browser start downloading the blob before close releases its URL.
  const request = generation;
  setTimeout(() => {
    if (dialog.open && request === generation) dialog.close();
  }, 0);
});

function releaseImage() {
  if (imageURL) URL.revokeObjectURL(imageURL);
  image.removeAttribute("src");
  save.removeAttribute("href");
  imageURL = undefined;
  currentFile = undefined;
}
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  generation++;
  releaseImage();
});
send.onclick = async () => {
  if (!currentFile) return;
  const request = generation;
  try {
    await navigator.share({ files: [currentFile], title: currentFile.name.replace(".png", "") });
    if (dialog.open && request === generation) dialog.close();
  } catch (error) {
    if (dialog.open && request === generation && error.name !== "AbortError")
      status.textContent = "系统分享暂不可用，可以保存图片后发送。";
  }
};

copy.onclick = async () => {
  if (!currentFile) return;
  const request = generation;
  try {
    await navigator.clipboard.write([new ClipboardItem({"image/png": currentFile})]);
    if (request === generation) status.textContent = "图片已复制，可以粘贴发送。";
  } catch {
    if (request === generation) status.textContent = "未能复制图片，可以保存后发送。";
  }
};
