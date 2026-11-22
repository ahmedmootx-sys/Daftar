const { execSync } = require('child_process');
const fs = require('fs');

execSync('npx -y qrcode -o scratch/out.png "HELLO WORLD 123"');
console.log('Created out.png exists:', fs.existsSync('scratch/out.png'));
