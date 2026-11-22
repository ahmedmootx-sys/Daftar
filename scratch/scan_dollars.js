const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

console.log('--- Scanning for $(...) with array methods ---');
lines.forEach((l, i) => {
  if (l.match(/\$\('[^']+'\)\.(forEach|map|filter)/) || l.match(/\$\("[^"]+"\)\.(forEach|map|filter)/)) {
    console.log(`Line ${i + 1}: ${l.trim()}`);
  }
});
