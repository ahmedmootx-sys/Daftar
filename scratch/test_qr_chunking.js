const fs = require('fs');
const assert = require('assert');

// Load functions from app.js by mocking minimal browser environment
const mockWindow = {
  AudioContext: class {
    createOscillator() { return { type: '', frequency: { setValueAtTime: () => {} }, connect: () => {}, start: () => {}, stop: () => {} }; }
    createGain() { return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }; }
    get currentTime() { return 0; }
    get destination() { return {}; }
  }
};

global.window = mockWindow;
global.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
global.navigator = { mediaDevices: { getUserMedia: () => Promise.resolve() } };

// Read app.js code
const appCode = fs.readFileSync('app.js', 'utf8');

// We can evaluate functions in a VM context
const vm = require('vm');
const context = {
  console,
  window: mockWindow,
  document: global.document,
  navigator: global.navigator,
  setTimeout,
  clearTimeout,
  Date,
  Math,
  parseInt,
  JSON,
  Array,
  Object,
  Set,
  todayStr: () => '2026-10-13',
  esc: (s) => String(s || ''),
  normalizeForSearch: (s) => String(s || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\s\-_]+/g, ' '),
  normalizePhone: (p) => String(p || '').replace(/\D/g, ''),
  effectiveStatuses: (lesson) => [
    { key: 'present', label: 'حاضر', color: '#15803d', countsAsPresent: true },
    { key: 'absent', label: 'غائب', color: '#b91c1c', countsAsPresent: false },
    { key: 'late', label: 'متأخر', color: '#d97706', countsAsPresent: true }
  ],
  isPresentStatus: (statusKey, effStatuses) => {
    if (statusKey === 'present') return true;
    if (statusKey === 'late') return true;
    if (!effStatuses) return statusKey === 'present';
    const found = effStatuses.find(s => s.key === statusKey);
    return found ? (found.countsAsPresent !== false) : false;
  }
};

vm.createContext(context);

// Extract the attendance merge section
const startMarker = '/* ---------- وظائف تصدير واستيراد ودمج الحضور ---------- */';
const endMarker = '/* ---------- المودال ---------- */';
const startIndex = appCode.indexOf(startMarker);
const endIndex = appCode.indexOf(endMarker);
const mergeSectionCode = appCode.substring(startIndex, endIndex);

vm.runInContext(mergeSectionCode, context);

console.log('Testing computeAttendanceChunks...');
const testStudents = [];
for (let i = 1; i <= 35; i++) {
  testStudents.push({ id: 'st_' + i, name: 'طالب ' + i, phone: '010000000' + (i < 10 ? '0' + i : i) });
}

// 1. computeAttendanceChunks test
const chunks15 = context.computeAttendanceChunks(testStudents, 15);
assert.strictEqual(chunks15.length, 3, '35 students chunked by 15 should produce 3 chunks');
assert.strictEqual(chunks15[0].length, 15, 'Chunk 1 should have 15 students');
assert.strictEqual(chunks15[1].length, 15, 'Chunk 2 should have 15 students');
assert.strictEqual(chunks15[2].length, 5, 'Chunk 3 should have 5 students');
console.log('✔ computeAttendanceChunks chunks size 15 passed');

const chunks10 = context.computeAttendanceChunks(testStudents, 10);
assert.strictEqual(chunks10.length, 4, '35 students chunked by 10 should produce 4 chunks');
assert.strictEqual(chunks10[3].length, 5, 'Chunk 4 should have 5 students');
console.log('✔ computeAttendanceChunks chunks size 10 passed');

const chunksAll = context.computeAttendanceChunks(testStudents, 100);
assert.strictEqual(chunksAll.length, 1, 'Size > length should produce 1 chunk');
assert.strictEqual(chunksAll[0].length, 35);
console.log('✔ computeAttendanceChunks chunks size > length passed');

// 2. createAttendanceTransferPayload test
const sampleLesson = {
  id: 'lesson_1',
  lessonName: 'رياضيات الصف الثالث',
  sessions: [
    { id: 'sess_1', label: 'حصة 1', date: '2026-10-01' },
    { id: 'sess_2', label: 'حصة 2', date: '2026-10-08' }
  ],
  students: testStudents,
  records: {
    'st_1': { 'sess_1': { status: 'present', note: 'ممتاز' }, 'sess_2': { status: 'absent' } },
    'st_2': { 'sess_1': { status: 'absent' }, 'sess_2': { status: 'present' } },
    'st_16': { 'sess_1': { status: 'present' } }
  }
};

const payloadChunk1 = context.createAttendanceTransferPayload(
  sampleLesson,
  'sess_1',
  'single_session',
  chunks15[0],
  { part: 1, totalParts: 3, chunkSize: 15, fromIndex: 1, toIndex: 15 }
);

assert.strictEqual(payloadChunk1.type, 'daftar-attendance-transfer');
assert.strictEqual(payloadChunk1.chunk.part, 1);
assert.strictEqual(payloadChunk1.chunk.totalParts, 3);
assert.strictEqual(payloadChunk1.students.length, 15);
assert.ok(payloadChunk1.records['st_1'], 'st_1 should be in chunk 1');
assert.ok(payloadChunk1.records['st_2'], 'st_2 should be in chunk 1');
assert.strictEqual(payloadChunk1.records['st_16'], undefined, 'st_16 should NOT be in chunk 1');
console.log('✔ createAttendanceTransferPayload chunk 1 passed');

const payloadChunk2 = context.createAttendanceTransferPayload(
  sampleLesson,
  'sess_1',
  'single_session',
  chunks15[1],
  { part: 2, totalParts: 3, chunkSize: 15, fromIndex: 16, toIndex: 30 }
);
assert.strictEqual(payloadChunk2.chunk.part, 2);
assert.ok(payloadChunk2.records['st_16'], 'st_16 should be in chunk 2');
console.log('✔ createAttendanceTransferPayload chunk 2 passed');

// 3. mergeAttendanceData test
const targetLesson = {
  id: 'lesson_1_on_phone_2',
  lessonName: 'رياضيات الصف الثالث',
  sessions: [
    { id: 'sess_1', label: 'حصة 1', date: '2026-10-01' },
    { id: 'sess_2', label: 'حصة 2', date: '2026-10-08' }
  ],
  students: testStudents.map(s => ({ ...s })),
  records: {
    // st_1 is currently absent on phone 2, but present in chunk 1
    'st_1': { 'sess_1': { status: 'absent' } },
    // st_2 is present on phone 2, but absent in chunk 1 -> must remain present!
    'st_2': { 'sess_1': { status: 'present' } },
    // st_3 is empty on phone 2
    'st_3': {}
  }
};

const mergeResult1 = context.mergeAttendanceData(targetLesson, payloadChunk1);
console.log('Merge Result 1:', mergeResult1);
assert.strictEqual(targetLesson.records['st_1']['sess_1'].status, 'present', 'st_1 should be upgraded to present');
assert.strictEqual(targetLesson.records['st_1']['sess_1'].note, 'ممتاز', 'st_1 note should be transferred');
assert.strictEqual(targetLesson.records['st_2']['sess_1'].status, 'present', 'st_2 must remain present (presence prevails)');
assert.strictEqual(mergeResult1.newPresentCount, 1, 'Exactly 1 new present student (st_1)');
console.log('✔ mergeAttendanceData Part 1 passed');

// Merge Part 2
const mergeResult2 = context.mergeAttendanceData(targetLesson, payloadChunk2);
console.log('Merge Result 2:', mergeResult2);
assert.strictEqual(targetLesson.records['st_16']['sess_1'].status, 'present', 'st_16 should be upgraded to present from part 2');
assert.strictEqual(mergeResult2.newPresentCount, 1, 'st_16 is newly present');
console.log('✔ mergeAttendanceData Part 2 passed');

// Test phone and name matching
const mismatchedIdPayload = {
  type: 'daftar-attendance-transfer',
  sessions: [{ id: 'other_sess_id', label: 'حصة 1', date: '2026-10-01' }],
  students: [
    { id: 'different_id_30', name: 'طالب 30', phone: '01000000030' }
  ],
  records: {
    'different_id_30': { 'other_sess_id': { status: 'present' } }
  }
};
const mergeResult3 = context.mergeAttendanceData(targetLesson, mismatchedIdPayload);
assert.strictEqual(targetLesson.records['st_30']['sess_1'].status, 'present', 'st_30 should be matched by name/phone');
console.log('✔ mergeAttendanceData name/phone matching passed');

console.log('ALL TESTS PASSED SUCCESSFULLY! 🎉');
