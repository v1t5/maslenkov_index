import { scoreLabel, verdict, avatarFill } from "./core.js";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
export async function makeCard(result) {
  await document.fonts.load('italic 800 72px "Exo 2"');
  const image = await loadImage(new URL("./assets/maslenkov-reference.png", import.meta.url).href);
  const canvas = document.createElement("canvas");
  canvas.width = 1200; canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const lime = "#c6ff49", purple = "#b463f5", white = "#faf7ff";
  ctx.fillStyle = "#111019"; ctx.fillRect(0, 0, 1200, 800);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  function text(value, y, size, color, max = 1090) {
    ctx.fillStyle = color;
    ctx.font = "italic 800 " + size + 'px "Exo 2", sans-serif';
    while (ctx.measureText(value).width > max && size > 16) ctx.font = "italic 800 " + (--size) + 'px "Exo 2", sans-serif';
    ctx.fillText(value, 600, y);
  }
  ctx.strokeStyle = purple; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(67, 55); ctx.lineTo(1133, 55); ctx.lineTo(1160, 83); ctx.lineTo(1133, 142); ctx.lineTo(67, 142); ctx.lineTo(40, 83); ctx.closePath(); ctx.stroke();
  text("УРОВЕНЬ РАЗРАБОТЧИКА", 101, 62, white);
  for (let i = 0; i < 5; i++) {
    const x = 176 + i * 212, y = 282, radius = 89;
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
    ctx.filter = "grayscale(1) brightness(0.35)";
    ctx.drawImage(image, 96, 218, 210, 210, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
    ctx.strokeStyle = "#5c576c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
    const fill = avatarFill(result.value, i);
    if (fill > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x - radius - 4, y - radius - 4, (radius * 2 + 8) * fill, radius * 2 + 8); ctx.clip();
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(image, 96, 218, 210, 210, x - radius, y - radius, radius * 2, radius * 2);
      ctx.restore();
      ctx.strokeStyle = lime; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  const label = scoreLabel(result.value);
  const line = label.number + " " + label.surname;
  ctx.font = 'italic 800 112px "Exo 2", sans-serif';
  let size = 112;
  while (ctx.measureText(line).width > 1080) ctx.font = "italic 800 " + (--size) + 'px "Exo 2", sans-serif';
  const width = ctx.measureText(line).width, numberWidth = ctx.measureText(label.number + " ").width;
  ctx.textAlign = "left";
  ctx.fillStyle = lime; ctx.fillText(label.number + " ", (1200 - width) / 2, 466);
  ctx.fillStyle = white; ctx.fillText(label.surname, (1200 - width) / 2 + numberWidth, 466);
  ctx.textAlign = "center";
  ctx.strokeStyle = purple; ctx.lineWidth = 3;
  ctx.strokeRect(110, 547, 980, 77);
  text(verdict(result.value).title, 586, 39, white, 920);
  text(verdict(result.value).badge, 676, 32, lime);
  ctx.font = "23px sans-serif"; ctx.fillStyle = "#b9b2c7";
  ctx.fillText(result.correct + " из 20 · Насколько ты Масленков?", 600, 744);
  return canvas;
}
export async function downloadCard(result) {
  const canvas = await makeCard(result);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "maslenkov-" + result.correct + "-of-20.png";
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
