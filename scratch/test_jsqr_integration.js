const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

// 1. Load qrcodegen from app.js
const appCode = fs.readFileSync('app.js', 'utf8');
const qrcodegenSection = appCode.substring(
  appCode.indexOf('var qrcodegen = (function()'),
  appCode.indexOf('/* ---------- وظائف تصدير واستيراد ودمج الحضور ---------- */')
);

// 2. Load jsQR from scratch/jsqr.min.js
const jsqrCode = fs.readFileSync('scratch/jsqr.min.js', 'utf8');

const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(qrcodegenSection, sandbox);
vm.runInContext(jsqrCode, sandbox);

console.log('qrcodegen loaded:', typeof sandbox.qrcodegen.encodeText);
console.log('jsQR loaded:', typeof sandbox.jsQR);

// 3. Generate QR code
const testPayload = JSON.stringify({
  v: 2,
  lessonId: 'l1',
  session: 'حصة 1',
  students: [['st_1', 'أحمد', 1], ['st_2', 'محمود', 1]]
});

const qr = sandbox.qrcodegen.encodeText(testPayload, sandbox.qrcodegen.QrCode.Ecc.LOW);
const size = qr.size;
const border = 4;
const fullSize = size + border * 2;

// Render QR to RGBA byte array (like canvas.getImageData)
const scale = 4;
const imgWidth = fullSize * scale;
const imgHeight = fullSize * scale;
const imgData = new Uint8ClampedArray(imgWidth * imgHeight * 4);

for (let y = 0; y < imgHeight; y++) {
  const qrY = Math.floor(y / scale) - border;
  for (let x = 0; x < imgWidth; x++) {
    const qrX = Math.floor(x / scale) - border;
    let isBlack = false;
    if (qrY >= 0 && qrY < size && qrX >= 0 && qrX < size) {
      isBlack = qr.modules[qrY][qrX];
    }
    const color = isBlack ? 0 : 255;
    const idx = (y * imgWidth + x) * 4;
    imgData[idx] = color;     // R
    imgData[idx + 1] = color; // G
    imgData[idx + 2] = color; // B
    imgData[idx + 3] = 255;   // A
  }
}

// 4. Decode with jsQR
const decoded = sandbox.jsQR(imgData, imgWidth, imgHeight);
assert.ok(decoded, 'jsQR should decode the image');
assert.strictEqual(decoded.data, testPayload, 'Decoded text must match testPayload exactly');
console.log('✔ jsQR successfully decoded payload: ' + decoded.data);
console.log('INTEGRATION TEST PASSED 100%! 🎉');
