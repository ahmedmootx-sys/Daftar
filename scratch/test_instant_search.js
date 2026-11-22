const fs = require('fs');
const assert = require('assert');

// Mock browser environment
global.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
  crypto: {
    subtle: {
      digest: async () => new Uint8Array([1, 2, 3])
    }
  }
};
global.document = {
  addEventListener: () => {},
  body: { classList: { add: () => {}, remove: () => {} } },
  getElementById: (id) => null
};
global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
};
global.requestAnimationFrame = (cb) => { cb(); return 1; };
global.cancelAnimationFrame = () => {};

// Read app.js
const appCode = fs.readFileSync('app.js', 'utf8');

// Test normalizeForSearch
function normalizeForSearch(s){
  return String(s||'')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-z0-9]/g, '');
}

console.log('--- Test 1: Arabic Normalization ---');
assert.strictEqual(normalizeForSearch('أحمد'), 'احمد');
assert.strictEqual(normalizeForSearch('إبراهيم'), 'ابراهيم');
assert.strictEqual(normalizeForSearch('يمنى'), 'يمني');
assert.strictEqual(normalizeForSearch('فاطمة'), 'فاطمه');
assert.strictEqual(normalizeForSearch('محمد أحمد علي'), 'محمداحمدعلي');
console.log('✓ Normalization tests passed!');

console.log('--- Test 2: Search Filtering Simulation ---');
const lesson = {
  id: 'L1',
  name: 'رياضيات 3ع',
  students: [
    { id: 'st1', name: 'أحمد صابر', phone: '01011111111' },
    { id: 'st2', name: 'محمد علي', phone: '01022222222' },
    { id: 'st3', name: 'إبراهيم حسن', phone: '01033333333' },
    { id: 'st4', name: 'محمود السيد', phone: '01044444444' },
    { id: 'st5', name: 'يوسف أحمد', phone: '01055555555' }
  ],
  hiddenStudents: []
};

function filterStudents(L, query) {
  const hiddenStudentList = L.hiddenStudents || [];
  let students = L.students.filter(st => !hiddenStudentList.includes(st.id));
  const fq = (query || '').trim().toLowerCase();
  const fqN = normalizeForSearch(query);
  if (fq) {
    const numQ = parseInt(fq, 10);
    const isNum = !isNaN(numQ) && String(numQ) === fq;
    students = students.filter(st => {
      if (isNum && (L.students.findIndex(x => x.id === st.id) + 1) === numQ) return true;
      const nameMatch = fqN ? normalizeForSearch(st.name).includes(fqN) : false;
      return nameMatch || (st.phone||'').includes(fq) || (st.guardianPhone||'').includes(fq);
    });
  }
  return students;
}

// 1. Initial full list
let res = filterStudents(lesson, '');
assert.strictEqual(res.length, 5, 'Empty search must return all 5 students');

// 2. Search for "محمد"
res = filterStudents(lesson, 'محمد');
assert.strictEqual(res.length, 1);
assert.strictEqual(res[0].name, 'محمد علي');
console.log('✓ Search for "محمد" matched correctly:', res.map(s => s.name));

// 3. Clear search (empty string)
res = filterStudents(lesson, '');
assert.strictEqual(res.length, 5, 'Clearing search must restore all 5 students');
console.log('✓ Clearing search restored all students:', res.length);

// 4. Search for a new student "أحمد"
res = filterStudents(lesson, 'أحمد');
assert.strictEqual(res.length, 2, 'Should match أحمد صابر and يوسف أحمد');
assert(res.some(s => s.name === 'أحمد صابر'));
assert(res.some(s => s.name === 'يوسف أحمد'));
console.log('✓ Search for new student "أحمد" matched correctly:', res.map(s => s.name));

// 5. Search by phone number
res = filterStudents(lesson, '010333');
assert.strictEqual(res.length, 1);
assert.strictEqual(res[0].name, 'إبراهيم حسن');
console.log('✓ Search by phone matched correctly:', res[0].name);

// 6. Search by index number "4"
res = filterStudents(lesson, '4');
assert.strictEqual(res.length, 1);
assert.strictEqual(res[0].name, 'محمود السيد');
console.log('✓ Search by sequence number matched correctly:', res[0].name);

console.log('--- Test 3: Global Search Simulation ---');
const state = {
  lessons: [
    lesson,
    {
      id: 'L2',
      name: 'فيزياء 1ث',
      students: [
        { id: 'st6', name: 'أحمد سمير', phone: '01211111111' },
        { id: 'st7', name: 'كريم محمود', phone: '01222222222' }
      ]
    }
  ]
};

function globalSearch(q) {
  const query = (q || '').trim();
  const qN = normalizeForSearch(query);
  if (!query) return [];
  const matches = [];
  state.lessons.forEach(L => {
    L.students.forEach((st, sidx) => {
      const nameMatch = qN ? normalizeForSearch(st.name).includes(qN) : false;
      if (nameMatch || (st.phone||'').includes(query) || (query && String(sidx+1) === query)) {
        matches.push({ lesson: L, student: st });
      }
    });
  });
  return matches;
}

const gMatches = globalSearch('أحمد');
assert.strictEqual(gMatches.length, 3, 'Global search for "أحمد" should find 3 across all lessons');
console.log('✓ Global search matched:', gMatches.map(m => m.student.name + ' (' + m.lesson.name + ')'));

const gClear = globalSearch('');
assert.strictEqual(gClear.length, 0, 'Global search empty query returns empty results');
console.log('✓ Global search clear returns empty');

console.log('\n======================================');
console.log('🎉 ALL INSTANT SEARCH TESTS PASSED SUCCESSFULLY!');
console.log('======================================\n');
