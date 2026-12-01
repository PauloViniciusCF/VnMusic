/**
 * Gera os ícones PNG do PWA sem dependências externas.
 * Uso: npm run icons
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = join(__dirname, '..', 'public', 'icons');

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filtro "None"
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function hex(color) {
  return [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ];
}

function roundRectCoverage(x, y, radius) {
  // Quadrado de 0..1 com cantos arredondados; devolve 1 dentro, 0 fora.
  const r = radius;
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r ? 1 : 0;
}

function renderIcon(size, { maskable }) {
  const ss = 3;
  const S = size * ss;
  const buffer = Buffer.alloc(size * size * 4);
  const bgA = hex('#0b1730');
  const bgB = hex('#05070d');
  const brandA = hex('#1d4ed8');
  const brandB = hex('#22d3ee');
  const white = [255, 255, 255];

  const circleRadius = maskable ? 0.3 : 0.345;
  const noteScale = maskable ? 0.86 : 1;

  for (let py = 0; py < S; py += 1) {
    for (let px = 0; px < S; px += 1) {
      const nx = px / S;
      const ny = py / S;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      // Fundo em gradiente diagonal.
      const bgT = clamp01((nx + ny) / 2);
      r = mix(bgA[0], bgB[0], bgT);
      g = mix(bgA[1], bgB[1], bgT);
      b = mix(bgA[2], bgB[2], bgT);

      // Brilho azul suave atrás do símbolo.
      const glowDx = nx - 0.5;
      const glowDy = ny - 0.44;
      const glow = Math.exp(-(glowDx * glowDx + glowDy * glowDy) * 11) * 0.5;
      r = mix(r, 37, glow);
      g = mix(g, 99, glow);
      b = mix(b, 235, glow);

      if (!maskable) {
        if (roundRectCoverage(nx, ny, 0.22) < 1) {
          a = 0;
        } else {
          a = 1;
        }
      } else {
        a = 1;
      }

      // Círculo da marca.
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const circleEdge = 1 - smoothstep(circleRadius - 0.004, circleRadius + 0.004, dist);
      if (circleEdge > 0) {
        const t = clamp01((nx * 0.6 + ny * 0.6));
        const cr = mix(brandA[0], brandB[0], t);
        const cg = mix(brandA[1], brandB[1], t);
        const cb = mix(brandA[2], brandB[2], t);
        r = mix(r, cr, circleEdge);
        g = mix(g, cg, circleEdge);
        b = mix(b, cb, circleEdge);
        a = Math.max(a, circleEdge);
      }

      // Anel interior subtil.
      const ring = Math.abs(dist - circleRadius + 0.014);
      if (ring < 0.003 && dist < circleRadius) {
        r = mix(r, 255, 0.22);
        g = mix(g, 255, 0.22);
        b = mix(b, 255, 0.22);
      }

      // Notas musicais (duas colcheias ligadas por uma barra).
      const sx = (nx - 0.5) / noteScale + 0.5;
      const sy = (ny - 0.5) / noteScale + 0.53;

      const drawEllipse = (cx, cy, rx, ry, angle) => {
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const ex = sx - cx;
        const ey = sy - cy;
        const rxr = ex * ca + ey * sa;
        const ryr = -ex * sa + ey * ca;
        return (rxr * rxr) / (rx * rx) + (ryr * ryr) / (ry * ry) <= 1;
      };

      const headLeft = drawEllipse(0.38, 0.68, 0.076, 0.055, (-20 * Math.PI) / 180);
      const headRight = drawEllipse(0.622, 0.638, 0.076, 0.055, (-20 * Math.PI) / 180);
      const stemLeft =
        sx >= 0.447 && sx <= 0.474 && sy >= 0.4 && sy <= 0.696;
      const stemRight =
        sx >= 0.689 && sx <= 0.716 && sy >= 0.36 && sy <= 0.656;
      const beam =
        sx >= 0.447 &&
        sx <= 0.716 &&
        sy >= 0.36 + (0.689 - sx) * 0.05 &&
        sy <= 0.43 + (0.689 - sx) * 0.05;
      const note = headLeft || headRight || stemLeft || stemRight || beam;

      if (note) {
        r = mix(r, white[0], 0.97);
        g = mix(g, white[1], 0.97);
        b = mix(b, white[2], 0.97);
      }

      // Acumula supersampling num buffer temporário por pixel de destino.
      const acc = supersampleAcc.get(size);
      const idx = ((py / ss) | 0) * size + ((px / ss) | 0);
      acc[idx * 5] += r;
      acc[idx * 5 + 1] += g;
      acc[idx * 5 + 2] += b;
      acc[idx * 5 + 3] += a;
      acc[idx * 5 + 4] += 1;
    }
  }

  const acc = supersampleAcc.get(size);
  for (let i = 0; i < size * size; i += 1) {
    const count = acc[i * 5 + 4] || 1;
    buffer[i * 4] = Math.round(acc[i * 5] / count);
    buffer[i * 4 + 1] = Math.round(acc[i * 5 + 1] / count);
    buffer[i * 4 + 2] = Math.round(acc[i * 5 + 2] / count);
    buffer[i * 4 + 3] = Math.round((acc[i * 5 + 3] / count) * 255);
  }
  supersampleAcc.delete(size);
  return encodePng(size, size, buffer);
}

// Buffer de acumulação por tamanho de saída (evita Float32 por pixel).
const supersampleAcc = new Map();

function render(size, options) {
  supersampleAcc.set(size, new Float64Array(size * size * 5));
  const png = renderIcon(size, options);
  return png;
}

mkdirSync(OUTPUT_DIR, { recursive: true });

const targets = [
  ['icon-192.png', 192, { maskable: false }],
  ['icon-512.png', 512, { maskable: false }],
  ['maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { maskable: true }],
];

for (const [name, size, options] of targets) {
  const png = render(size, options);
  writeFileSync(join(OUTPUT_DIR, name), png);
  console.log(`✓ public/icons/${name} (${(png.length / 1024).toFixed(1)} kB)`);
}
