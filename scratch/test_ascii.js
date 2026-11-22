const fs = require('fs');
const vm = require('vm');

// Load qrcodegen from app.js
const appCode = fs.readFileSync('app.js', 'utf8');
const qrcodegenSection = appCode.substring(
  appCode.indexOf('var qrcodegen = (function()'),
  appCode.indexOf('/* ---------- وظائف تصدير واستيراد ودمج الحضور ---------- */')
);
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(qrcodegenSection, ctx);

const qr = ctx.qrcodegen.encodeText('HELLO WORLD 123', ctx.qrcodegen.QrCode.Ecc.MEDIUM);
console.log('qrcodegen size:', qr.size);

// Print the modules as ASCII
let ascii = '';
for (let y = 0; y < qr.size; y++) {
  let row = '';
  for (let x = 0; x < qr.size; x++) {
    row += qr.modules[y][x] ? '██' : '  ';
  }
  ascii += row + '\n';
}
console.log(ascii.slice(0, 500));
