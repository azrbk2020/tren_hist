import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure Node PNG generator with anti-aliased vector-like rendering for exact PWA icon dimensions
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

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.72 : 0.88; // Maskable keeps content strictly inside 80% safe zone
  const cx = size / 2;
  const cy = size / 2;

  const bgR = 30, bgG = 58, bgB = 95; // #1E3A5F
  const goldR = 212, goldG = 175, goldB = 55; // #D4AF37
  const pageR = 248, pageG = 250, pageB = 252; // #F8FAFC
  const redR = 185, redG = 28, redB = 28; // #B91C1C

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Normalized coordinates centered at (0,0) in [-1, 1]
      const nx = (x - cx) / (cx * scale);
      const ny = (y - cy) / (cy * scale);

      let r = bgR, g = bgG, b = bgB, a = 255;

      // Subtle vertical gradient on navy background
      const grad = Math.round((y / size) * 14 - 7);
      r = Math.max(0, Math.min(255, bgR - grad));
      g = Math.max(0, Math.min(255, bgG - grad));
      b = Math.max(0, Math.min(255, bgB - grad));

      // Rounded rect mask for non-maskable icons
      if (!maskable) {
        const cornerR = size * 0.18;
        const dx = Math.max(0, Math.abs(x - cx) - (cx - cornerR));
        const dy = Math.max(0, Math.abs(y - cy) - (cy - cornerR));
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > cornerR + 1) {
          a = 0;
        } else if (dist > cornerR - 1) {
          a = Math.round(255 * Math.max(0, Math.min(1, cornerR + 1 - dist)));
        }
      }

      // Outer gold border frame
      if (Math.abs(nx) < 0.86 && Math.abs(ny) < 0.86 && (Math.abs(nx) > 0.83 || Math.abs(ny) > 0.83)) {
        r = goldR; g = goldG; b = goldB;
      }

      // Open Book / Codex silhouette
      if (Math.abs(nx) <= 0.56 && ny >= -0.30 && ny <= 0.52) {
        const arch = 0.08 * (1 - Math.abs(nx) / 0.56);
        const topEdge = -0.28 + (Math.abs(nx) < 0.05 ? 0.06 : 0) - arch * 0.3;
        const botEdge = 0.48 + (Math.abs(nx) < 0.05 ? 0.06 : 0) - arch * 0.3;
        if (ny >= topEdge && ny <= botEdge) {
          // Spine shadow
          if (Math.abs(nx) < 0.025) {
            r = bgR; g = bgG; b = bgB;
          } else {
            r = pageR; g = pageG; b = pageB;
            // Text lines on left and right pages
            const inLeft = nx >= -0.44 && nx <= -0.11;
            const inRight = nx >= 0.11 && nx <= 0.44;
            if (inLeft || inRight) {
              const line1 = Math.abs(ny - (-0.08)) < 0.028;
              const line2 = Math.abs(ny - 0.07) < 0.028;
              const line3 = Math.abs(ny - 0.22) < 0.028 && Math.abs(nx) < 0.36;
              if (line1 || line2 || line3) {
                r = bgR; g = bgG; b = bgB;
              }
            }
          }
        }
      }

      // Crimson seal emblem above book
      const sealDist = Math.sqrt(nx * nx + (ny + 0.52) * (ny + 0.52));
      if (sealDist <= 0.14) {
        r = redR; g = redG; b = redB;
        if (sealDist >= 0.115) {
          r = goldR; g = goldG; b = goldB;
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  return encodePNG(size, size, rgba);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), renderIcon(180, true));
console.log('Generated PWA PNG icons in public/');
