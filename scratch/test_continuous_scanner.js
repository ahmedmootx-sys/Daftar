const assert = require('assert');

// Simulate the scanner logic from openCameraQRScannerModal
function createScannerSimulation(lesson, mergeAttendanceData) {
  const scannedParts = new Set();
  let totalExpectedParts = null;
  const cumulativeResult = {
    updatedCount: 0,
    newPresentCount: 0,
    matchedStudentsCount: 0,
    unmatchedStudents: [],
    partsCount: 0,
    sessionLabel: ''
  };
  let lastScannedRaw = '';
  let lastScannedTime = 0;
  let finished = false;

  function onBarcodeDetected(raw, timestamp) {
    if (finished) return { status: 'already_finished' };

    // Duplicate prevention within 2500ms
    if (raw === lastScannedRaw && (timestamp - lastScannedTime) < 2500) {
      return { status: 'ignored_duplicate' };
    }

    let payload = null;
    try {
      payload = JSON.parse(raw);
    } catch (e) {
      return { status: 'invalid_json' };
    }

    if (!payload || !payload.records) {
      return { status: 'invalid_payload' };
    }

    lastScannedRaw = raw;
    lastScannedTime = timestamp;

    const res = mergeAttendanceData(lesson, payload);
    cumulativeResult.updatedCount += res.updatedCount;
    cumulativeResult.newPresentCount += res.newPresentCount;
    cumulativeResult.matchedStudentsCount += res.matchedStudentsCount;
    (res.unmatchedStudents || []).forEach(u => {
      if (!cumulativeResult.unmatchedStudents.includes(u)) cumulativeResult.unmatchedStudents.push(u);
    });
    cumulativeResult.partsCount++;
    cumulativeResult.sessionLabel = res.sessionLabel || cumulativeResult.sessionLabel;

    if (payload.chunk) {
      const p = payload.chunk.part;
      const tot = payload.chunk.totalParts || 1;
      totalExpectedParts = tot;
      scannedParts.add(p);

      if (scannedParts.size >= tot) {
        finished = true;
        return { status: 'completed_all_parts', part: p, total: tot, cumulative: cumulativeResult };
      }
      return { status: 'part_merged', part: p, total: tot, scannedCount: scannedParts.size, cumulative: cumulativeResult };
    } else {
      scannedParts.add(1);
      finished = true;
      return { status: 'single_code_completed', cumulative: cumulativeResult };
    }
  }

  return { onBarcodeDetected, getScannedParts: () => [...scannedParts], getCumulative: () => cumulativeResult };
}

// Dummy mock merge function
function mockMerge(lesson, payload) {
  return {
    updatedCount: (payload.students || []).length,
    newPresentCount: 5,
    matchedStudentsCount: (payload.students || []).length,
    unmatchedStudents: [],
    sessionLabel: 'حصة 1'
  };
}

const sim = createScannerSimulation({}, mockMerge);

const rawPart1 = JSON.stringify({
  type: 'daftar-attendance-transfer',
  chunk: { part: 1, totalParts: 3 },
  students: [{ id: '1' }, { id: '2' }],
  records: { '1': { 'sess_1': { status: 'present' } } }
});

const rawPart2 = JSON.stringify({
  type: 'daftar-attendance-transfer',
  chunk: { part: 2, totalParts: 3 },
  students: [{ id: '3' }, { id: '4' }],
  records: { '3': { 'sess_1': { status: 'present' } } }
});

const rawPart3 = JSON.stringify({
  type: 'daftar-attendance-transfer',
  chunk: { part: 3, totalParts: 3 },
  students: [{ id: '5' }, { id: '6' }],
  records: { '5': { 'sess_1': { status: 'present' } } }
});

// Test scan part 1 at t = 1000ms
let r1 = sim.onBarcodeDetected(rawPart1, 1000);
assert.strictEqual(r1.status, 'part_merged');
assert.strictEqual(r1.part, 1);
assert.strictEqual(r1.scannedCount, 1);
console.log('✔ Part 1 scanned');

// Test immediate duplicate scan of part 1 at t = 1500ms (< 2500ms delta)
let rDup = sim.onBarcodeDetected(rawPart1, 1500);
assert.strictEqual(rDup.status, 'ignored_duplicate');
console.log('✔ Duplicate part 1 within 500ms correctly ignored');

// Test scan part 2 at t = 2000ms (different barcode)
let r2 = sim.onBarcodeDetected(rawPart2, 2000);
assert.strictEqual(r2.status, 'part_merged');
assert.strictEqual(r2.part, 2);
assert.strictEqual(r2.scannedCount, 2);
console.log('✔ Part 2 scanned');

// Test scan part 3 at t = 3000ms
let r3 = sim.onBarcodeDetected(rawPart3, 3000);
assert.strictEqual(r3.status, 'completed_all_parts');
assert.strictEqual(r3.cumulative.partsCount, 3);
assert.strictEqual(r3.cumulative.newPresentCount, 15);
console.log('✔ Part 3 scanned and automatically completed all parts');

console.log('Continuous scanner simulation passed 100%!');
