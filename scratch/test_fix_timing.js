const fs = require('fs');
const vm = require('vm');
const jsQR = require('./jsqr.min.js');

let qrcodegenCode = fs.readFileSync('app.js', 'utf8');
const qrcodegenSection = qrcodegenCode.substring(
  qrcodegenCode.indexOf('var qrcodegen = (function()'),
  qrcodegenCode.indexOf('/* ---------- وظائف تصدير واستيراد ودمج الحضور ---------- */')
);

// Fix the timing pattern in the test
const fixedCode = qrcodegenSection.replace(
  `    for (var i = 0; i < size; i++) {
      this.setFunctionModule(6, i, i % 2 == 0);
      this.setFunctionModule(i, 6, i % 2 == 0);
    }`,
  `    for (var i = 7; i < size - 7; i++) {
      this.setFunctionModule(6, i, i % 2 == 0);
      this.setFunctionModule(i, 6, i % 2 == 0);
    }`
);

const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fixedCode, ctx);

const qr = ctx.qrcodegen.encodeText('HELLO WORLD 123', ctx.qrcodegen.QrCode.Ecc.MEDIUM);
console.log('Fixed QR size:', qr.size);

// Print the modules as ASCII
let ascii = '';
for (let y = 0; y < 8; y++) {
  let row = '';
  for (let x = 0; x < qr.size; x++) {
    row += qr.modules[y][x] ? '██' : '  ';
  }
  ascii += row + '\n';
}
console.log('Top 8 rows of fixed QR:\n' + ascii);

// Now test with jsQR
const border = 4;
const size = qr.size;
const total = size + border * 2;
const scale = 8;
const w = total * scale;
const h = total * scale;
const imgData = new Uint8ClampedArray(w * h * 4);

for (let y = 0; y < h; y++) {
  const my = Math.floor(y / scale) - border;
  for (let x = 0; x < w; x++) {
    const mx = Math.floor(x / scale) - border;
    let isBlack = false;
    if (my >= 0 && my < size && mx >= 0 && mx < size) {
      isBlack = qr.modules[my][mx];
    }
    const color = isBlack ? 0 : 255;
    const idx = (y * w + x) * 4;
    imgData[idx] = color;
    imgData[idx + 1] = color;
    imgData[idx + 2] = color;
    imgData[idx + 3] = 255;
  }
}

const decoded = jsQR(imgData, w, h);
console.log('Decoded text by jsQR:', decoded ? decoded.data : 'NULL');
