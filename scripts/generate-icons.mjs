// Pure Node script (no external deps) to generate crisp aurora PNG app icons
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function clamp(v, lo = 0, hi = 255) {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function generatePng(size, outPath) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    const ny = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);
      // Deep obsidian night sky with top emerald aurora glow
      const radial = Math.hypot((nx - 0.5) * 1.1, (ny - 0.22) * 1.3);
      const glow = Math.exp(-radial * radial * 3.8);
      // Sweeping aurora ribbon wave
      const waveY = 0.27 + 0.06 * Math.sin(nx * Math.PI * 2.2 - 0.4);
      const ribbon = Math.exp(-Math.pow((ny - waveY) / 0.08, 2)) * (0.4 + 0.6 * Math.sin(nx * Math.PI));

      let r = 4 + glow * 10 + ribbon * 28;
      let g = 10 + glow * 44 + ribbon * 135;
      let b = 8 + glow * 32 + ribbon * 90;

      // Subtle mountain ridge at bottom
      const m1 = 0.80 - Math.max(0, 0.22 - Math.abs(nx - 0.30) * 1.1);
      const m2 = 0.82 - Math.max(0, 0.26 - Math.abs(nx - 0.66) * 0.95);
      const ridge = Math.min(m1, m2);
      if (ny > ridge) {
        const shade = Math.max(0, 1 - (ny - ridge) * 7);
        r = 5 + shade * 10;
        g = 15 + shade * 30;
        b = 12 + shade * 22;
      }

      // Glowing emerald ring in center
      const dRing = Math.abs(Math.hypot(nx - 0.5, ny - 0.51) - 0.21);
      if (dRing < 0.04) {
        const ringAlpha = Math.max(0, 1 - dRing / 0.024);
        const halo = Math.exp(-Math.pow(dRing / 0.028, 2)) * 0.55;
        r = r + halo * 52 + ringAlpha * 16;
        g = g + halo * 211 + ringAlpha * 170;
        b = b + halo * 153 + ringAlpha * 115;
      }

      // Crisp white checkmark
      const d1 = distToSegment(nx, ny, 0.41, 0.51, 0.475, 0.575);
      const d2 = distToSegment(nx, ny, 0.475, 0.575, 0.595, 0.445);
      const dc = Math.min(d1, d2);
      if (dc < 0.028) {
        const alpha = Math.max(0, Math.min(1, (0.026 - dc) / 0.008));
        r = r * (1 - alpha) + 240 * alpha;
        g = g * (1 - alpha) + 253 * alpha;
        b = b * (1 - alpha) + 244 * alpha;
      }

      // Subtle border
      const edge = Math.min(nx, 1 - nx, ny, 1 - ny);
      if (edge > 0.02 && edge < 0.032) {
        r += 16;
        g += 72;
        b += 50;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = clamp(r);
      raw[idx + 1] = clamp(g);
      raw[idx + 2] = clamp(b);
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${size}x${size})`);
}

generatePng(192, 'public/icon-192.png');
generatePng(512, 'public/icon-512.png');
generatePng(180, 'public/apple-touch-icon.png');
