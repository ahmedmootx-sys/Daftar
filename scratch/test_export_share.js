const assert = require('assert');

function formatExportFileSize(bytes) {
  if (!bytes || bytes < 0) return '0 بايت';
  if (bytes < 1024) return bytes + ' بايت';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' ك.ب';
  return (bytes / (1024 * 1024)).toFixed(2) + ' م.ب';
}

function getExportBadgeInfo(filename) {
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.daftar-att')) return { text: 'حضور', bg: '#7c3aed' };
  if (lower.endsWith('.json')) return { text: 'JSON', bg: '#2563eb' };
  if (lower.endsWith('.csv')) return { text: 'CSV', bg: '#059669' };
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return { text: 'HTML', bg: '#ea580c' };
  return { text: 'ملف', bg: '#475569' };
}

// 1. File size formatting tests
assert.strictEqual(formatExportFileSize(0), '0 بايت');
assert.strictEqual(formatExportFileSize(500), '500 بايت');
assert.strictEqual(formatExportFileSize(2048), '2.0 ك.ب');
assert.strictEqual(formatExportFileSize(2.5 * 1024 * 1024), '2.50 م.ب');
console.log('✔ formatExportFileSize passed');

// 2. Badge info tests
assert.strictEqual(getExportBadgeInfo('lesson.json').text, 'JSON');
assert.strictEqual(getExportBadgeInfo('att.daftar-att').text, 'حضور');
assert.strictEqual(getExportBadgeInfo('report.csv').text, 'CSV');
assert.strictEqual(getExportBadgeInfo('report.html').text, 'HTML');
assert.strictEqual(getExportBadgeInfo('something.unknown').text, 'ملف');
console.log('✔ getExportBadgeInfo passed');

// 3. Fallback test when Web Share is not supported
let modalOpened = false;
let actualDownloaded = false;

const mockNavigatorWithoutShare = {};
function canShareBlobMock(nav) {
  try {
    if (!nav.share || !nav.canShare) return false;
    return true;
  } catch (e) {
    return false;
  }
}

function testRouting(nav, opts = {}) {
  modalOpened = false;
  actualDownloaded = false;
  if (!opts.forceDownload && canShareBlobMock(nav)) {
    modalOpened = true;
  } else {
    actualDownloaded = true;
  }
}

testRouting(mockNavigatorWithoutShare);
assert.strictEqual(modalOpened, false);
assert.strictEqual(actualDownloaded, true);
console.log('✔ Direct download on desktop / unsupported nav passed');

const mockNavigatorWithShare = {
  share: () => Promise.resolve(),
  canShare: () => true
};
testRouting(mockNavigatorWithShare);
assert.strictEqual(modalOpened, true);
assert.strictEqual(actualDownloaded, false);
console.log('✔ Modal opened on mobile / supported nav passed');

testRouting(mockNavigatorWithShare, { forceDownload: true });
assert.strictEqual(modalOpened, false);
assert.strictEqual(actualDownloaded, true);
console.log('✔ forceDownload bypasses modal passed');

console.log('All tests passed successfully! 🎉');
