import { ROOMS } from './rooms-data.js';

const MAP_LABELS = {
  bano1: 'Baño 1',
  master: 'Master',
  estudio: 'Estudio',
  hab2: 'Hab. 2',
  recibidor: '',
  hab3: 'Hab. 3',
  cocina: 'Cocina',
  bano2: 'Baño 2',
  comedor: 'Comedor',
  sala: 'Sala',
  terraza: 'Terraza',
};

export function createMinimap(canvas, onTeleportXZ) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Map house X=[0 .. 22.6] -> horizontal [padX .. W-padX], Z=[-6.41 .. 0] -> vertical [padY .. H-padY]
  const padX = 12;
  const padY = 18;
  const scale = Math.min((W - padX * 2) / 22.6, (H - padY * 2) / 6.41);
  const offX = (W - 22.6 * scale) * 0.5;
  const offY = (H - 6.41 * scale) * 0.5;

  function toPx(x, z) {
    return [offX + x * scale, offY + (z + 6.41) * scale];
  }

  function toWorld(px, py) {
    const x = (px - offX) / scale;
    const z = (py - offY) / scale - 6.41;
    return [x, z];
  }

  function drawBox(x0, x1, z0, z1, fill, stroke = '#44403c', lw = 1, label = '') {
    const [rx, ry] = toPx(x0, z0);
    const rw = (x1 - x0) * scale;
    const rh = (z1 - z0) * scale;
    ctx.fillStyle = fill;
    ctx.fillRect(rx, ry, rw, rh);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.strokeRect(rx, ry, rw, rh);
    }
    if (label && rw > 22 && rh > 13) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx + 1, ry + 1, rw - 2, rh - 2);
      ctx.clip();
      ctx.fillStyle = '#1c1917';
      const fontSize = rw < 34 ? 6.8 : 7.8;
      ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, rx + rw * 0.5, ry + rh * 0.5);
      ctx.restore();
    }
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    const [wx, wz] = toWorld(px, py);
    if (wx >= 0.4 && wx <= 22.1 && wz >= -6.0 && wz <= -0.4) {
      // Avoid teleporting directly inside Tragaluz or Stairwell voids
      const inTragaluz = wx > 2.4 && wx < 5.65 && wz < -3.30;
      const inStairs = wx > 10.0 && wx < 13.7 && wz < -3.45;
      const inNotch = wx > 21.25 && wz < -3.45;
      if (!inTragaluz && !inStairs && !inNotch) {
        onTeleportXZ(wx, wz);
      }
    }
  });

  function render(camPos, yawRad, isBeforeMode, activeRoomName = '') {
    ctx.clearRect(0, 0, W, H);

    // Outer shell
    drawBox(0, 22.59, -6.41, 0, '#f5f5f4', '#1c1917', 2);

    if (isBeforeMode) {
      drawBox(0.15, 10.05, -6.26, -0.15, '#93c5fd', '#3b82f6', 1, 'Piso Azul');
      drawBox(10.05, 22.44, -6.26, -0.15, '#fdba74', '#ea580c', 1, 'Terracota (Sin techo)');
      drawBox(0.15, 1.50, -6.26, -3.36, '#e2e8f0', '#475569', 1, 'Baño');
      drawBox(0.15, 5.58, -3.28, -0.15, '#dbeafe', '#475569', 1, 'Cuarto actual');
    } else {
      for (const r of ROOMS) {
        if (r.id === 'galeria' || r.id === 'planta_baja') continue;
        const b = r.bounds;
        const lbl = MAP_LABELS[r.id] ?? r.shortName;
        drawBox(b.x0, b.x1, b.z0, b.z1, r.mapColor, 'rgba(68,64,60,0.65)', 0.9, lbl);
      }
      // Corridor & Galería fill (continuous 1.10 m clear width)
      drawBox(3.85, 6.00, -3.36, -2.22, '#f5f5f4', 'rgba(120,113,108,0.35)', 0.6, '');
      drawBox(5.58, 10.05, -3.62, -2.40, '#f5f5f4', 'rgba(120,113,108,0.35)', 0.6, '');
    }

    // Voids: Tragaluz & Escalera & Notch
    drawBox(2.49, 5.58, -6.26, -3.36, '#e0f2fe', '#0284c7', 1.2, 'Tragaluz');
    drawBox(10.05, 13.65, -6.26, -3.51, '#d6d3d1', '#292524', 1.2, 'Escalera');
    drawBox(21.34, 22.59, -6.26, -3.51, '#1e293b', '#0f172a', 1, '');

    // Player cone of vision & pulsing dot
    const [px, py] = toPx(camPos.x, camPos.z);
    // In Three.js camera looks toward (-sin(yaw), 0, -cos(yaw))
    const dirX = -Math.sin(yawRad);
    const dirZ = -Math.cos(yawRad);
    const mapAngle = Math.atan2(dirZ, dirX);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(mapAngle);

    const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    coneGrad.addColorStop(0, 'rgba(234, 88, 12, 0.55)');
    coneGrad.addColorStop(1, 'rgba(234, 88, 12, 0.0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 28, -0.48, 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Footer orientation caption
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '500 9px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('← Fondo', offX, H - 5);
    ctx.textAlign = 'right';
    ctx.fillText('Terraza / Calle →', W - offX, H - 5);
    if (activeRoomName) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(activeRoomName, W * 0.5, 9);
    }
  }

  return { render };
}
