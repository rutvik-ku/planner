// Pure Node script (no external deps) to generate crisp golden star PNG app icons for Lockin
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

// 5-point star vertices normalized in [0..1]
const STAR_PTS = [];
for (let i = 0; i < 10; i++) {
  const angle = -Math.PI / 2 + (i * Math.PI) / 5;
  const radius = i % 2 === 0 ? 0.345 : 0.148;
  STAR_PTS.push([0.5 + Math.cos(angle) * radius, 0.515 + Math.sin(angle) * radius]);
}

function signedDistPoly(px, py, pts) {
  let inside = false;
  let minDist = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[j];
    if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) {
      inside = !inside;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    minDist = Math.min(minDist, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return inside ? -minDist : minDist;
}

function generatePng(size, outPath) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const aa = 1.6 / size;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    const ny = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);

      // Warm dark obsidian background with subtle golden center aura
      const distC = Math.hypot(nx - 0.5, ny - 0.5);
      const bgGlow = Math.exp(-distC * distC * 6.5);
      let r = 8 + bgGlow * 34;
      let g = 8 + bgGlow * 25;
      let b = 7 + bgGlow * 10;

      // Soft golden halo around star
      const sd = signedDistPoly(nx, ny, STAR_PTS);
      if (sd > -aa) {
        const halo = Math.exp(-Math.pow(Math.max(0, sd) / 0.11, 2)) * 0.42;
        r += halo * 232;
        g += halo * 184;
        b += halo * 95;
      }

      // Metallic golden star fill with smooth anti-aliased edge
      if (sd < aa) {
        const alpha = Math.max(0, Math.min(1, (aa - sd) / (2 * aa)));
        // Diagonal sunlit gradient from pale champagne gold (#fff0bd) to burnished gold (#9e6d1e)
        const t = Math.max(0, Math.min(1, (nx - 0.25) * 0.65 + (ny - 0.18) * 0.92));
        let sr = 255 * (1 - t) + 168 * t;
        let sg = 236 * (1 - t) + 116 * t;
        let sb = 168 * (1 - t) + 36 * t;

        // Subtle faceted highlight sheen around center-top
        const centerDist = Math.hypot(nx - 0.45, ny - 0.41);
        const sheen = Math.exp(-centerDist * centerDist * 18) * 0.32;
        sr += sheen * (255 - sr);
        sg += sheen * (248 - sg);
        sb += sheen * (220 - sb);

        r = r * (1 - alpha) + sr * alpha;
        g = g * (1 - alpha) + sg * alpha;
        b = b * (1 - alpha) + sb * alpha;
      }

      // Hairline warm gold border
      const edge = Math.min(nx, 1 - nx, ny, 1 - ny);
      if (edge > 0.032 && edge < 0.042) {
        r += 48;
        g += 36;
        b += 16;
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
  ihdr[8] = 8;
  ihdr[9] = 6;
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
