const fs = require('fs');

console.log('Testing render timing...');
const start = Date.now();
// generate 200 student rows
let html = '';
for(let i = 0; i < 200; i++) {
  html += '<tr class="student-row"><td>' + i + '</td><td>طالب رقم ' + i + '</td><td>01012345678</td></tr>';
}
console.log('Generated 200 rows in:', (Date.now() - start), 'ms, length:', html.length);
