// Generate a simple tray icon (16x16 PNG) and notification sound (MP3)
// Run: node generate-assets.js

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// --- Generate minimal PNG files ---
function createPNG(width, height, color) {
  // PNG structure: signature + IHDR + IDAT + IEND
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function crc32(buf) {
    let crc = 0xFFFFFFFF;
    const table = new Int32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c;
    }
    for (let i = 0; i < buf.length; i++) {
      crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const typeData = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeData));
    return Buffer.concat([len, typeData, crc]);
  }

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Image data (RGBA, with filter byte per row)
  const raw = [];
  for (let y = 0; y < height; y++) {
    raw.push(0); // filter: none
    for (let x = 0; x < width; x++) {
      // Simple tomato/circle shape
      const cx = width / 2, cy = height / 2, r = width / 2 - 1;
      const dx = x - cx + 0.5, dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= r) {
        raw.push(color[0], color[1], color[2], 255);
      } else {
        raw.push(0, 0, 0, 0);
      }
    }
  }

  const compressed = zlib.deflateSync(Buffer.from(raw));

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// Generate a simple WAV beep sound and convert approach
// For simplicity, we'll create a minimal WAV file and then note:
// Electron's Audio element can play WAV files too
function createWAV(durationSec, frequency, sampleRate) {
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2; // 16-bit = 2 bytes per sample
  const buffer = Buffer.alloc(44 + dataSize);

  // WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);      // chunk size
  buffer.writeUInt16LE(1, 20);       // PCM
  buffer.writeUInt16LE(1, 22);       // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32);       // block align
  buffer.writeUInt16LE(16, 34);      // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Generate a pleasant two-tone chime
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Envelope: fade in then fade out
    const envDur = durationSec / 4;
    let envelope;
    if (t < envDur) {
      envelope = t / envDur;
    } else {
      envelope = Math.exp(-3 * (t - envDur) / durationSec);
    }
    // Two-tone chime (C5 + E5)
    const freq1 = 523.25; // C5
    const freq2 = 659.25; // E5
    const sample = envelope * 0.4 * (
      Math.sin(2 * Math.PI * freq1 * t) * 0.6 +
      Math.sin(2 * Math.PI * freq2 * t) * 0.4
    );
    const intSample = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
    buffer.writeInt16LE(intSample, 44 + i * 2);
  }

  return buffer;
}

const assetsDir = path.join(__dirname, 'assets');

// Tray icons
const redColor = [233, 69, 96];    // #e94560 - matches app accent
const blackColor = [0, 0, 0];      // template icon for macOS

fs.writeFileSync(path.join(assetsDir, 'tray-icon.png'), createPNG(16, 16, redColor));
fs.writeFileSync(path.join(assetsDir, 'tray-iconTemplate.png'), createPNG(16, 16, blackColor));
fs.writeFileSync(path.join(assetsDir, 'tray-iconTemplate@2x.png'), createPNG(32, 32, blackColor));

// Notification sound (WAV, 1.5 second chime)
// Note: we name it .mp3 but it's actually WAV - Audio element handles both
// Actually let's keep it as .wav and update the reference
fs.writeFileSync(path.join(assetsDir, 'notification.wav'), createWAV(1.5, 523, 44100));

console.log('Assets generated:');
console.log('  - tray-icon.png (16x16, red)');
console.log('  - tray-iconTemplate.png (16x16, black template)');
console.log('  - tray-iconTemplate@2x.png (32x32, black template retina)');
console.log('  - notification.wav (1.5s chime)');
