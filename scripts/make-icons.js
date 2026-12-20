// 앱 아이콘(PNG) 생성기: node scripts/make-icons.js  (외부 패키지 없음)
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
mkdirSync(OUT, { recursive: true });

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// 한 점의 색(0~1 좌표). scale: 내용 크기 배율(maskable은 안전영역 안으로 줄임)
function shade(u, v, scale) {
  let col = mix([18, 6, 40], [92, 20, 170], Math.min(1, Math.max(0, (u + v) / 2 + 0.1)));
  const x = (u - 0.5) / scale, y = (v - 0.5) / scale;
  const r = Math.hypot(x, y);
  const ring = Math.abs(r - 0.25) < 0.055;
  // 꼬리(Q의 획): 우하향 대각선
  const perp = (x - y) / Math.SQRT2, along = (x + y) / Math.SQRT2;
  const tail = Math.abs(perp) < 0.05 && along > 0.2 && along < 0.42;
  if (ring) col = mix([0, 240, 255], [255, 255, 255], Math.max(0, Math.min(1, (0.5 - v) * 2 + 0.3)));
  if (tail) col = [255, 80, 220];
  return col;
}
function render(size, scale) {
  const SS = 3, buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const c = shade((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, scale);
      r += c[0]; g += c[1]; b += c[2];
    }
    const o = (py * size + px) * 4, n = SS * SS;
    buf[o] = r / n; buf[o + 1] = g / n; buf[o + 2] = b / n; buf[o + 3] = 255;
  }
  return png(size, size, buf);
}
const jobs = [["icon-192.png", 192, 1], ["icon-512.png", 512, 1], ["icon-maskable-512.png", 512, 0.78], ["apple-touch-icon.png", 180, 1], ["../../ios-app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1]];
for (const [name, size, scale] of jobs) { writeFileSync(path.join(OUT, name), render(size, scale)); console.log("생성", name); }
