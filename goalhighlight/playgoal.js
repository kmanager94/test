import { drawPitch } from "./drawPitch.js";

const logoCache = new Map(); // shared so logos stay loaded between plays

export function playGoal(ctx, data, onComplete) {
  let frame = 0;
  const framesPerSegment = 40; // higher = slower animation
  const totalSegments = (data.ballPath?.length || 0) - 1;
  const totalFrames = framesPerSegment * Math.max(totalSegments, 0);

  if (!data.ballPath || totalSegments < 1) {
    drawPitch(ctx);
    return;
  }

  function draw() {
    const segment = Math.min(totalSegments - 1, Math.floor(frame / framesPerSegment));
    const t = (frame % framesPerSegment) / framesPerSegment;

    renderFrame(segment, t);

    frame++;
    if (frame < totalFrames) {
      requestAnimationFrame(draw);
    } else {
      // Final state: draw full trace at completion
      renderFrame(totalSegments - 1, 1);
      if (typeof onComplete === "function") {
        onComplete();
      }
    }
  }

  function renderFrame(segment, t) {
    ctx.clearRect(0, 0, 1000, 600);
    drawPitch(ctx);
    drawStaticLogos(ctx, data, logoCache);
    drawPartialPath(ctx, data.ballPath, segment, t);

    // Animate ball
    if (segment < totalSegments) {
      const p1 = data.ballPath[segment];
      const p2 = data.ballPath[segment + 1];

      const bx = (p1.x + (p2.x - p1.x) * t) * 10;
      const by = (p1.y + (p2.y - p1.y) * t) * 10;

      ctx.beginPath();
      ctx.fillStyle = "#fff";
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    drawProgressLogos(ctx, data, segment, t, logoCache);
  }

  draw();
}

function drawPartialPath(ctx, path, segment, t) {
  if (!path?.length || path.length < 2) return;
  const totalSegments = path.length - 1;
  const seg = Math.min(Math.max(segment, 0), totalSegments);
  const doneSegments = Math.max(0, Math.min(seg, totalSegments - 1));

  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.beginPath();

  const start = path[0];
  ctx.moveTo(start.x * 10, start.y * 10);

  for (let i = 1; i <= doneSegments; i++) {
    ctx.lineTo(path[i].x * 10, path[i].y * 10);
  }

  if (seg < totalSegments) {
    const p1 = path[seg];
    const p2 = path[seg + 1];
    const mx = (p1.x + (p2.x - p1.x) * t) * 10;
    const my = (p1.y + (p2.y - p1.y) * t) * 10;
    ctx.lineTo(mx, my);
  }

  ctx.stroke();
}

function getLogoEntry(url, cache) {
  let entry = cache.get(url);
  if (!entry) {
    const img = new Image();
    entry = { img, status: "loading" };
    cache.set(url, entry);
    img.crossOrigin = "anonymous";
    img.onload = () => {
      entry.status = "ready";
    };
    img.onerror = () => {
      entry.status = "error";
    };
    img.src = url;
  }
  return entry;
}

function drawProgressLogos(ctx, data, segment, t, cache) {
  if (!data.ballPath.length) return;

  const { url, label } = getActiveLogo(data.team, data);
  const size = 26;
  const half = size / 2;
  const visitedCount = Math.min(segment + 1 + (t > 0 ? 1 : 0), data.ballPath.length);
  const totalSegments = data.ballPath.length - 1;
  const isFinalSegment = segment === totalSegments - 1;

  for (let i = 0; i < visitedCount; i++) {
    const p = data.ballPath[i];
    const isLastPoint = i === data.ballPath.length - 1;
    if (isLastPoint) {
      drawSoccerBall(ctx, p.x * 10, p.y * 10, half);
    } else {
      drawLogoCircle(ctx, p.x * 10, p.y * 10, half, label, url, cache);
    }
  }

  if (segment < data.ballPath.length - 1) {
    const p1 = data.ballPath[segment];
    const p2 = data.ballPath[segment + 1];
    const mx = (p1.x + (p2.x - p1.x) * t) * 10;
    const my = (p1.y + (p2.y - p1.y) * t) * 10;
    if (isFinalSegment) {
      drawSoccerBall(ctx, mx, my, half);
    } else {
      drawLogoCircle(ctx, mx, my, half, label, url, cache);
    }
  }
}

function drawLogoCircle(ctx, x, y, radius, label, url, cache) {
  if (url) {
    const entry = getLogoEntry(url, cache);
    if (entry.status === "ready") {
      drawImageContain(ctx, entry.img, x, y, radius * 2);
      return;
    }
    // If loading, wait instead of drawing placeholder over user logo
    return;
  }

  ctx.beginPath();
  ctx.fillStyle = "#202b20";
  ctx.strokeStyle = "#dfe5df";
  ctx.lineWidth = 2;
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#dfe5df";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
}

function getActiveLogo(team, data) {
  const side = team === "away" ? "A" : "H";
  const url = side === "A" ? data.awayLogo : data.homeLogo;
  return { label: side, url };
}

function drawSoccerBall(ctx, x, y, radius) {
  ctx.save();
  ctx.font = `${Math.max(10, radius * 1.6)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("⚽️", x, y + radius * 0.08);
  ctx.restore();
}

function drawStaticLogos(ctx, data, cache) {
  const radius = 40; // match editor logos to avoid overlap
  drawLogoCircle(ctx, 70, 70, radius, "H", data.homeLogo, cache);
  drawLogoCircle(ctx, 930, 70, radius, "A", data.awayLogo, cache);
}

function drawImageContain(ctx, image, centerX, centerY, boxSize) {
  const scale = Math.min(boxSize / image.width, boxSize / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  ctx.drawImage(image, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
}
