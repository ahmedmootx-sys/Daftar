const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const jsqrRaw = fs.readFileSync('scratch/jsqr.min.js', 'utf8');

// Test running in a simulated browser context
const sandbox = {
  window: {},
  console
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(jsqrRaw, sandbox);

assert.strictEqual(typeof sandbox.jsQR, 'function', 'sandbox.jsQR should be a function');
console.log('✔ jsQR cleanly assigned to window/global in browser context!');
