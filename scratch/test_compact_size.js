const fs = require('fs');

const sampleStudents = [];
for (let i = 1; i <= 15; i++) {
  sampleStudents.push({
    id: 'st_' + i,
    name: 'طالب محمد ' + i,
    phone: '01012345678'
  });
}

// Compact format
const compact = {
  _df: 1,
  lId: 'l1',
  sId: 'ss1',
  lbl: 'حصة 1',
  dt: '2026-10-15',
  ch: [1, 2], // part 1 of 2
  // array of [id, name, phone, status, note]
  st: sampleStudents.map(s => [s.id, s.name, s.phone, 1]) // 1 = present
};

const str = JSON.stringify(compact);
console.log('Compact JSON byte size for 15 students:', Buffer.byteLength(str, 'utf8'));
console.log('Compact JSON string:\n', str);
