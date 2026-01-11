export function drawPitch(ctx) {
  ctx.fillStyle = "#9fce9f";
  ctx.fillRect(0, 0, 1000, 600);

  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;

  // Outline
  ctx.strokeRect(20, 20, 960, 560);

  // Half line
  ctx.beginPath();
  ctx.moveTo(500, 20);
  ctx.lineTo(500, 580);
  ctx.stroke();

  // Center circle
  ctx.beginPath();
  ctx.arc(500, 300, 70, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty box (right) flush to end line
  ctx.strokeRect(820, 180, 160, 240);
  // Penalty box (left) flush to end line
  ctx.strokeRect(20, 180, 160, 240);
  // Six-yard box (right) flush to end line
  ctx.strokeRect(920, 240, 60, 120);
  // Six-yard box (left) flush to end line
  ctx.strokeRect(20, 240, 60, 120);

  // Goal nets aligned with six-yard boxes (drawn outside pitch, smaller than six-yard height)
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  // Left goal net
  ctx.strokeRect(6, 260, 14, 80);
  ctx.fillRect(6, 260, 14, 80);
  // Right goal net
  ctx.strokeRect(980, 260, 14, 80);
  ctx.fillRect(980, 260, 14, 80);
  ctx.restore();

  // Penalty arcs (centered on penalty spots, drawn into the field)
  const arcRadius = 80;
  const spotY = 300;
  const leftBoxFront = 20 + 160; // front line of left penalty area
  const rightBoxFront = 820; // front line of right penalty area
  const leftSpotX = 20 + 160 * (11 / 18);
  const rightSpotX = 980 - 160 * (11 / 18);
  const leftArcAngle = Math.acos(
    Math.min(1, Math.max(-1, (leftBoxFront - leftSpotX) / arcRadius))
  );
  const rightArcAngle = Math.acos(
    Math.min(1, Math.max(-1, (rightSpotX - rightBoxFront) / arcRadius))
  );

  ctx.beginPath();
  ctx.arc(leftSpotX, spotY, arcRadius, -leftArcAngle, leftArcAngle);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rightSpotX, spotY, arcRadius, Math.PI - rightArcAngle, Math.PI + rightArcAngle);
  ctx.stroke();

  // Corner arcs inside the touchlines
  const cornerRadius = 18;
  // Top-left
  ctx.beginPath();
  ctx.arc(20, 20, cornerRadius, 0, Math.PI / 2);
  ctx.stroke();
  // Top-right
  ctx.beginPath();
  ctx.arc(980, 20, cornerRadius, Math.PI / 2, Math.PI);
  ctx.stroke();
  // Bottom-left
  ctx.beginPath();
  ctx.arc(20, 580, cornerRadius, -Math.PI / 2, 0);
  ctx.stroke();
  // Bottom-right
  ctx.beginPath();
  ctx.arc(980, 580, cornerRadius, Math.PI, Math.PI * 1.5);
  ctx.stroke();
}
