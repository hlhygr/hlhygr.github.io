// The printed address must also work for someone receiving an image from a local preview.
const website = "https://hlhygr.github.io/fuel-calendar/";
const introduction = "在每升，查广东每日油价，回看每一轮涨跌。";
const dialog = document.getElementById("share-preview");
const image = document.getElementById("share-image");
const save = document.getElementById("save-image");
const send = document.getElementById("send-image");
const status = document.getElementById("share-status");
let generation = 0;
let currentFile;
let imageURL;

function drawCard(day, rows, windowText) {
  const canvas = document.createElement("canvas");
  const width = 540;
  const rowHeight = 66;
  const windowY = 154 + rows.length * rowHeight;
  const footerY = windowY + 56;
  const height = footerY + 120;
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "#faf9f5";
  ctx.fillRect(0, 0, width, height);

  function text(value, x, y, size, weight = 400, color = "#242421") {
    ctx.font =
      weight + " " + size + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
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
  text(day, width - 28, 43, 20, 600);
  ctx.textAlign = "left";
  rule(66);
  text("广东油价", 28, 122, 42, 800);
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
    text(row.price, width - 28, y + 39, 27, 650);
  });
  rule(windowY);
  ctx.textAlign = "left";
  text("下一次调价窗口", 28, windowY + 35, 18, 600);
  ctx.textAlign = "right";
  text(windowText, width - 28, windowY + 35, 20, 600);
  ctx.fillStyle = "#f6e3bb";
  ctx.fillRect(0, footerY, width, height - footerY);
  ctx.textAlign = "left";
  text(introduction, 28, footerY + 45, 21, 600);
  text(website, 28, footerY + 83, 20);
  return canvas;
}

export async function previewPrices(day, rows, nextWindow) {
  dialog.showModal();
  image.hidden = true;
  save.hidden = true;
  send.hidden = true;
  status.textContent = "正在生成图片…";
  // Discard an older encoding result if the preview was closed and reopened.
  const request = ++generation;
  try {
    const windowText = nextWindow
      ? (nextWindow.notice ? "" : "预计 ") + nextWindow.day
      : "待公布";
    const canvas = drawCard(day, rows, windowText);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!dialog.open || request !== generation) return;
    if (!blob) throw new Error("PNG encoding failed");
    currentFile = new File([blob], "每升-广东油价-" + day + ".png", {
      type: blob.type,
    });
    imageURL = URL.createObjectURL(blob);
    image.alt =
      day +
      " 广东生效价，" +
      rows.map((row) => row.name + " " + row.price).join("，") +
      "。下一次调价窗口：" +
      windowText;
    image.src = imageURL;
    image.hidden = false;
    save.href = imageURL;
    save.download = currentFile.name;
    save.hidden = false;
    send.hidden = !(
      navigator.share && navigator.canShare?.({ files: [currentFile] })
    );
    status.textContent = "";
  } catch {
    status.textContent = "生成图片失败，请关闭后再试一次。";
  }
}

dialog.addEventListener("close", () => {
  generation++;
  if (imageURL) URL.revokeObjectURL(imageURL);
  image.removeAttribute("src");
  save.removeAttribute("href");
  imageURL = undefined;
  currentFile = undefined;
});
send.onclick = async () => {
  if (!currentFile) return;
  try {
    await navigator.share({ files: [currentFile], title: "每升 · 广东油价" });
  } catch (error) {
    if (error.name !== "AbortError")
      status.textContent = "系统分享暂不可用，可以保存图片后发送。";
  }
};
