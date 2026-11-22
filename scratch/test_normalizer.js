const assert = require('assert');

// 1. Test normalizeAttendancePayload
function normalizeAttendancePayload(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.type === 'daftar-attendance-transfer' || (p.records && !p._df)) {
    return p;
  }
  if (p._df === 1) {
    const sessId = p.sId || 'sess_1';
    const sessObj = { id: sessId, label: p.lbl || 'حصة', date: p.dt || '' };
    const students = [];
    const records = {};

    (p.st || []).forEach(item => {
      const stId = item[0];
      const stName = item[1] || '';
      const stPhone = item[2] || '';
      const rawStatus = item[3];
      const note = item[4] || '';

      students.push({ id: stId, name: stName, phone: stPhone });

      let status = 'present';
      if (rawStatus === 1 || rawStatus === 'present' || rawStatus === '1') status = 'present';
      else if (rawStatus === 0 || rawStatus === 'absent' || rawStatus === '0') status = 'absent';
      else if (rawStatus === 2 || rawStatus === 'late' || rawStatus === '2') status = 'late';
      else if (typeof rawStatus === 'string') status = rawStatus;

      if (!records[stId]) records[stId] = {};
      records[stId][sessId] = { status: status, note: note };
    });

    return {
      type: 'daftar-attendance-transfer',
      version: 2,
      lessonId: p.lId,
      session: sessObj,
      sessions: [sessObj],
      students: students,
      records: records,
      chunk: p.ch ? { part: p.ch[0], totalParts: p.ch[1] } : null
    };
  }
  return null;
}

const compactPayload = {
  _df: 1,
  lId: 'l1',
  sId: 'ss1',
  lbl: 'حصة 1',
  dt: '2026-10-15',
  ch: [1, 3],
  st: [
    ['st_1', 'أحمد محمد', '01012345678', 1, 'ممتاز'],
    ['st_2', 'محمود علي', '', 0, '']
  ]
};

const expanded = normalizeAttendancePayload(compactPayload);
assert.strictEqual(expanded.type, 'daftar-attendance-transfer');
assert.strictEqual(expanded.session.label, 'حصة 1');
assert.strictEqual(expanded.chunk.part, 1);
assert.strictEqual(expanded.chunk.totalParts, 3);
assert.strictEqual(expanded.students.length, 2);
assert.strictEqual(expanded.records['st_1']['ss1'].status, 'present');
assert.strictEqual(expanded.records['st_1']['ss1'].note, 'ممتاز');
assert.strictEqual(expanded.records['st_2']['ss1'].status, 'absent');
console.log('✔ normalizeAttendancePayload test passed');

// Test backward compatibility with v1 verbose payload
const verbosePayload = {
  type: 'daftar-attendance-transfer',
  records: { 'st_1': { 'sess_1': { status: 'present' } } }
};
const unchanged = normalizeAttendancePayload(verbosePayload);
assert.strictEqual(unchanged, verbosePayload);
console.log('✔ verbose payload compatibility passed');

console.log('ALL NORMALIZER TESTS PASSED! 🎉');
