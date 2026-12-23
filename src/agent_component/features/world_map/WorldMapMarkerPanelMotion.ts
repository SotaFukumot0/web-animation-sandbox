import { easeOutCubic } from "../../core/lib/Easing";
import type { WorldMapMarkerData } from "./WorldMapMarkers";

// Times in milliseconds, offsets in canvas pixels.
const slide = { duration: 640, from: { x: -96, y: 0 }, stagger: 110 };
const blink = { count: 2, cyclesPerAnimation: 4, strength: 0.7 };
const rectangle = { expand: 400, fade: 520 };
const title = { extend: 360, slide: 520, lineWidth: 18 };

function progress(time: number, duration: number) {
  return Math.max(0, Math.min(1, time / duration));
}

function easeOutQuint(t: number) {
  return 1 - (1 - t) ** 5;
}

function blinkOpacity(t: number) {
  const cycle = Math.min(t * blink.cyclesPerAnimation, blink.count);
  const pulse = Math.sin(Math.PI * cycle) ** 2;
  return 1 - blink.strength * pulse;
}

export function drawPanel(ctx: CanvasRenderingContext2D, marker: WorldMapMarkerData, time: number) {
  const { width, height } = ctx.canvas;
  const boxed = marker.panelMotion === "rectangle";
  ctx.save();
  if (boxed) {
    ctx.beginPath();
    ctx.rect(0, 0, width * easeOutCubic(progress(time, rectangle.expand)), height);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, width, height);
  }
  ctx.fillStyle = "#000";
  function row(text: string, font: string, baseline: number, index: number) {
    const rowTime = time - (boxed ? rectangle.expand : slide.stagger * index);
    if (rowTime < 0) return;
    const t = progress(rowTime, boxed ? rectangle.fade : slide.duration);
    const remaining = boxed ? 0 : 1 - easeOutQuint(t);
    ctx.globalAlpha = blinkOpacity(t);
    ctx.font = font;
    ctx.fillText(
      text,
      32 + slide.from.x * remaining,
      baseline + slide.from.y * remaining,
      width - 64,
    );
  }
  row(String(marker.id), "bold 40px monospace", 52, 0);
  row(marker.name, "bold 136px system-ui", 190, 1);
  if (marker.description) row(marker.description, "500 30px system-ui", 254, 2);
  ctx.restore();
  return time >= (boxed ? rectangle.expand + rectangle.fade : slide.duration + slide.stagger * 2);
}

export function drawTitle(ctx: CanvasRenderingContext2D, text: string, time: number) {
  const { width, height } = ctx.canvas;
  const line = easeOutCubic(progress(time, title.extend));
  const slideProgress = progress(time - title.extend, title.slide);
  const remaining = 1 - easeOutQuint(slideProgress);
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.font = "bold 190px system-ui";
  ctx.textAlign = "center";
  const length = Math.min(width - 48, ctx.measureText(text).width);
  const left = (width - length) / 2;
  ctx.fillRect(left, height - 24, length * line, title.lineWidth);
  ctx.beginPath();
  ctx.rect(left - 12, 0, length + 24, height - 24);
  ctx.clip();
  ctx.globalAlpha = easeOutCubic(slideProgress);
  ctx.fillText(text, width / 2 + (length + 12) * remaining, height - 78, width - 48);
  ctx.restore();
  return slideProgress === 1;
}
