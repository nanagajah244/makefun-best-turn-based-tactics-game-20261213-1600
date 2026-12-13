// render.js — canvas drawing for Lantern Wardens: marsh terrain, unit
// silhouettes per class, translucent move/attack overlays that never hide
// the board, HP bars and floating combat text. All art is code-drawn shapes.

export const TILE = 60;

const TILE_COLORS = {
  '.': ['#3d5a45', '#41604a'],
  'F': ['#274d33', '#2b5438'],
  'H': ['#8a6d3b', '#94763f'],
  'M': ['#2e5f5d', '#336664'],
  'W': ['#5b5566', '#625b6e'],
  'S': ['#6b5a2e', '#756334'],
  '~': ['#173a4d', '#1a4054'],
};

function drawTerrainTile(ctx, code, px, py, x, y, overview) {
  const colors = TILE_COLORS[code];
  ctx.fillStyle = colors[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(10,18,14,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

  if (code === 'F') {
    ctx.fillStyle = '#173d24';
    for (const [ox, oy, s] of [[14, 34, 16], [34, 22, 20], [44, 42, 14]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s);
      ctx.lineTo(px + ox - s * 0.55, py + oy + s * 0.6);
      ctx.lineTo(px + ox + s * 0.55, py + oy + s * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#0f2c1a';
    ctx.fillRect(px + 31, py + 40, 5, 9);
  } else if (code === 'H') {
    ctx.strokeStyle = 'rgba(60,42,14,0.75)';
    ctx.lineWidth = 3;
    for (const oy of [24, 38]) {
      ctx.beginPath();
      ctx.moveTo(px + 14, py + oy + 8);
      ctx.lineTo(px + 32, py + oy - 6);
      ctx.lineTo(px + 50, py + oy + 8);
      ctx.stroke();
    }
  } else if (code === 'M') {
    ctx.strokeStyle = 'rgba(150,220,205,0.55)';
    ctx.lineWidth = 2.5;
    for (const oy of [20, 34, 48]) {
      ctx.beginPath();
      ctx.arc(px + 20, py + oy, 9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + 44, py + oy, 9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,160,110,0.8)';
    for (const ox of [12, 52]) {
      ctx.beginPath();
      ctx.moveTo(px + ox, py + 52);
      ctx.quadraticCurveTo(px + ox + 3, py + 34, px + ox - 2, py + 22);
      ctx.stroke();
    }
  } else if (code === 'W') {
    ctx.fillStyle = '#4a4457';
    ctx.fillRect(px + 5, py + 10, TILE - 10, TILE - 20);
    ctx.strokeStyle = 'rgba(20,16,28,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 10, TILE - 10, TILE - 20);
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 27); ctx.lineTo(px + TILE - 5, py + 27);
    ctx.moveTo(px + 5, py + 44); ctx.lineTo(px + TILE - 5, py + 44);
    ctx.moveTo(px + 24, py + 10); ctx.lineTo(px + 24, py + 27);
    ctx.moveTo(px + 42, py + 27); ctx.lineTo(px + 42, py + 44);
    ctx.moveTo(px + 24, py + 44); ctx.lineTo(px + 24, py + TILE - 10);
    ctx.stroke();
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(120,190,230,0.5)';
    ctx.lineWidth = 2.5;
    for (const oy of [22, 40]) {
      ctx.beginPath();
      ctx.moveTo(px + 8, py + oy);
      ctx.quadraticCurveTo(px + 22, py + oy - 7, px + 36, py + oy);
      ctx.quadraticCurveTo(px + 48, py + oy + 6, px + 57, py + oy);
      ctx.stroke();
    }
  } else if (code === 'S') {
    const glow = ctx.createRadialGradient(px + 32, py + 32, 4, px + 32, py + 32, 34);
    glow.addColorStop(0, 'rgba(255,214,110,0.85)');
    glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#3a2f18';
    ctx.fillRect(px + 28, py + 30, 8, 24);
    ctx.fillStyle = '#ffd66e';
    ctx.beginPath();
    ctx.arc(px + 32, py + 24, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6d1f';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(px + 32, py + 24, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (overview && code !== '.') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(code, px + 5, py + 18);
  }
}

function drawSilhouette(ctx, unit, cx, cy) {
  const r = unit.classId === 'brute' ? 21 : 18;
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = 'rgba(8,10,16,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (unit.classId === 'lancer') {
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.8, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.85); ctx.closePath();
  } else if (unit.classId === 'warden' || unit.classId === 'brute') {
    ctx.moveTo(cx - r * 0.85, cy - r * 0.8);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.8);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
    ctx.quadraticCurveTo(cx + r * 0.85, cy + r * 0.9, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.85, cy + r * 0.9, cx - r * 0.85, cy + r * 0.25);
    ctx.closePath();
  } else if (unit.classId === 'skirmisher') {
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.85, cy); ctx.closePath();
  } else if (unit.classId === 'mage') {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.55;
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  if (unit.classId === 'archer' || unit.classId === 'slinger') {
    ctx.strokeStyle = 'rgba(8,10,16,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 4, cy, r * 0.78, -Math.PI * 0.62, Math.PI * 0.62);
    ctx.stroke();
  }
  if (unit.classId === 'lancer') {
    ctx.strokeStyle = '#fff7dd';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy + 12);
    ctx.lineTo(cx + 20, cy - 22);
    ctx.stroke();
  }
  if (unit.classId === 'mender') {
    ctx.fillStyle = '#d64541';
    ctx.fillRect(cx - 3.5, cy - 11, 7, 22);
    ctx.fillRect(cx - 11, cy - 3.5, 22, 7);
  }
  if (unit.classId === 'brute') {
    ctx.strokeStyle = '#e8dff5';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 14); ctx.quadraticCurveTo(cx - 24, cy - 24, cx - 18, cy - 30);
    ctx.moveTo(cx + 14, cy - 14); ctx.quadraticCurveTo(cx + 24, cy - 24, cx + 18, cy - 30);
    ctx.stroke();
  }
}

function drawUnit(ctx, unit, view) {
  const cx = unit.x * TILE + TILE / 2;
  const cy = unit.y * TILE + TILE / 2 - 2;
  const actedDim = unit.side === 'warden' && unit.acted && view.phase === 'player';
  ctx.save();
  if (actedDim) ctx.globalAlpha = 0.45;
  if (unit.flash > 0) {
    ctx.fillStyle = 'rgba(255,240,200,' + (unit.flash * 0.75) + ')';
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fill();
  }
  // Side ring: warm gold for wardens, violet for raiders.
  ctx.strokeStyle = unit.side === 'warden' ? '#ffd66e' : '#d9a7ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();
  drawSilhouette(ctx, unit, cx, cy);
  if (unit.classId !== 'mender') {
    ctx.fillStyle = '#10131c';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(unit.letter, cx, cy + 1);
  }
  ctx.restore();

  if (view.selectedId === unit.id) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(unit.x * TILE + 3, unit.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
  }
  if (view.previewTargetId === unit.id) {
    ctx.strokeStyle = '#ff5252';
    ctx.lineWidth = 4;
    ctx.strokeRect(unit.x * TILE + 2, unit.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (actedDim) {
    ctx.fillStyle = '#b8f2c0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', cx + 20, cy - 14);
  }

  // HP bar with animated display value.
  const ratio = Math.max(0, Math.min(1, unit.displayHp / unit.maxHp));
  const bx = unit.x * TILE + 6;
  const by = unit.y * TILE + TILE - 12;
  ctx.fillStyle = 'rgba(8,10,16,0.88)';
  ctx.fillRect(bx - 1, by - 1, TILE - 10, 11);
  ctx.fillStyle = ratio > 0.5 ? '#69d66f' : ratio > 0.25 ? '#f2b544' : '#ef6461';
  ctx.fillRect(bx, by, (TILE - 12) * ratio, 9);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.max(0, unit.hp) + '/' + unit.maxHp, cx, by + 5);
}

export function drawBoard(ctx, state, view) {
  const map = state.map;
  const width = map.rows[0].length;
  const height = map.rows.length;
  ctx.save();
  if (view.shake > 0) {
    const s = view.shake * 5;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      drawTerrainTile(ctx, map.rows[y][x], x * TILE, y * TILE, x, y, view.overview);
    }
  }

  // Movement overlay: translucent blue, board still reads through it.
  if (view.reachable) {
    for (const tile of view.reachable.values()) {
      if (tile.cost === 0) continue;
      ctx.fillStyle = 'rgba(64,156,255,0.34)';
      ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tile.x * TILE + 2.5, tile.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  // Attack overlay: translucent red diamonds on targetable tiles.
  if (view.attackTiles) {
    for (const tile of view.attackTiles) {
      const cx = tile.x * TILE + TILE / 2;
      const cy = tile.y * TILE + TILE / 2;
      ctx.fillStyle = 'rgba(255,64,64,0.17)';
      ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,120,120,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, tile.y * TILE + 7);
      ctx.lineTo(tile.x * TILE + TILE - 7, cy);
      ctx.lineTo(cx, tile.y * TILE + TILE - 7);
      ctx.lineTo(tile.x * TILE + 7, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Path preview with step costs.
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((step, i) => {
      const cx = step.x * TILE + TILE / 2;
      const cy = step.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = view.path[view.path.length - 1];
    ctx.fillStyle = 'rgba(8,10,16,0.88)';
    ctx.beginPath();
    ctx.arc(last.x * TILE + TILE - 13, last.y * TILE + 13, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(last.cost), last.x * TILE + TILE - 13, last.y * TILE + 14);
  }

  for (const unit of state.units) {
    if (unit.alive) drawUnit(ctx, unit, view);
  }

  if (view.cursor) {
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 3;
    ctx.strokeRect(view.cursor.x * TILE + 2, view.cursor.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.hover && (!view.cursor || view.hover.x !== view.cursor.x || view.hover.y !== view.cursor.y)) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }

  // Floating combat text.
  ctx.textAlign = 'center';
  for (const floater of view.floaters) {
    const alpha = Math.max(0, Math.min(1, floater.life / 0.45));
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,10,16,0.9)';
    const fx = floater.x * TILE + TILE / 2;
    const fy = floater.y * TILE + 16 - floater.rise;
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
