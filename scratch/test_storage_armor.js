const assert = require('assert');

// Mock localStorage
const localStorageStore = {};
const localStorage = {
  getItem: (k) => localStorageStore[k] || null,
  setItem: (k, v) => { localStorageStore[k] = String(v); },
  removeItem: (k) => { delete localStorageStore[k]; },
  clear: () => { for (const k in localStorageStore) delete localStorageStore[k]; }
};

const STORAGE_KEY = '***';

function defaultState() {
  return {
    version: 6,
    settings: {
      appTitle: 'جدول حضور وغياب',
      tgBots: [],
      tgBotToken: '',
      tgChatId: ''
    },
    lessons: [],
    archive: []
  };
}

function normalizeState(raw) {
  if (!raw) return defaultState();
  const settings = Object.assign({}, raw.settings || {});
  if (!Array.isArray(settings.tgBots)) settings.tgBots = [];
  const lessons = Array.isArray(raw.lessons) ? raw.lessons : [];
  const archive = Array.isArray(raw.archive) ? raw.archive : [];
  return {
    version: 6,
    settings,
    lessons,
    archive
  };
}

// Simulated IndexedDB
const idbStore = {};
async function idbSaveAppState(stateObj) {
  idbStore['latestState'] = JSON.parse(JSON.stringify(stateObj));
  if ((stateObj.lessons && stateObj.lessons.length > 0) || (stateObj.archive && stateObj.archive.length > 0)) {
    idbStore['snapshot_backup'] = { state: JSON.parse(JSON.stringify(stateObj)), savedAt: new Date().toISOString() };
  }
}
async function idbGetAppState() {
  return idbStore['latestState'] || null;
}
async function idbGetSnapshotBackup() {
  return (idbStore['snapshot_backup'] && idbStore['snapshot_backup'].state) || null;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') {
          const norm = normalizeState(s);
          if ((norm.lessons && norm.lessons.length > 0) || (norm.archive && norm.archive.length > 0)) {
            try { localStorage.setItem('daftar_emergency_backup', raw); } catch(e) {}
            return norm;
          }
        }
      } catch (err) {
        try { localStorage.setItem('daftar_corrupt_rescue', raw); } catch(e) {}
      }
    }

    const emRaw = localStorage.getItem('daftar_emergency_backup');
    if (emRaw) {
      try {
        const emObj = JSON.parse(emRaw);
        if (emObj && typeof emObj === 'object') {
          const emNorm = normalizeState(emObj);
          if ((emNorm.lessons && emNorm.lessons.length > 0) || (emNorm.archive && emNorm.archive.length > 0)) {
            return emNorm;
          }
        }
      } catch(e) {}
    }

    return null;
  } catch (e) {
    return null;
  }
}

let state = null;

function saveState(immediate = false) {
  const doLocalStorageSave = () => {
    try {
      const json = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, json);
      if ((state.lessons && state.lessons.length > 0) || (state.archive && state.archive.length > 0)) {
        try { localStorage.setItem('daftar_emergency_backup', json); } catch(e) {}
      }
    } catch(e) {}
  };
  const doIdbSave = () => {
    idbSaveAppState(state);
  };
  doLocalStorageSave();
  doIdbSave();
}

async function checkAndRestoreIndexedDBBackup() {
  if (!state || ((!state.lessons || state.lessons.length === 0) && (!state.archive || state.archive.length === 0))) {
    try {
      const idbState = await idbGetAppState();
      let restored = null;
      if (idbState && ((idbState.lessons && idbState.lessons.length > 0) || (idbState.archive && idbState.archive.length > 0))) {
        restored = normalizeState(idbState);
      } else {
        const snap = await idbGetSnapshotBackup();
        if (snap && ((snap.lessons && snap.lessons.length > 0) || (snap.archive && snap.archive.length > 0))) {
          restored = normalizeState(snap);
        }
      }

      if (restored && ((restored.lessons && restored.lessons.length > 0) || (restored.archive && restored.archive.length > 0))) {
        state = restored;
        saveState(true);
        return true;
      }
    } catch(e) {}
  }
  return false;
}

// RUN TESTS
async function runTests() {
  console.log('Testing Storage Armor...');

  // Setup initial populated state with bots and lessons
  state = {
    version: 6,
    settings: {
      appTitle: 'جدول حضور وغياب',
      tgBots: [{ id: 'bot_1', name: 'بوت مستر أحمد', token: '12345:TOKEN', chatId: '98765' }],
      tgBotToken: '12345:TOKEN',
      tgChatId: '98765'
    },
    lessons: [{ id: 'L1', name: 'فيزياء 3ث', students: [{ id: 's1', name: 'أحمد علي' }] }],
    archive: [{ id: 'a1', lessonName: 'فيزياء 3ث شهر 9', students: [{ id: 's1', name: 'أحمد علي' }] }]
  };

  saveState(true);

  // Test 1: Verify data is saved in both localStorage and IndexedDB
  assert(localStorage.getItem(STORAGE_KEY) !== null, 'LocalStorage primary key must be set');
  assert(localStorage.getItem('daftar_emergency_backup') !== null, 'Emergency backup key must be set');
  assert(idbStore['latestState'] !== undefined, 'IndexedDB latestState must be set');
  assert(idbStore['snapshot_backup'] !== undefined, 'IndexedDB snapshot_backup must be set');
  console.log('✔ Test 1 passed: Multi-tier persistence saved state everywhere');

  // Test 2: Simulate complete LocalStorage wipe (browser eviction / user cleared site data)
  localStorage.clear();
  assert(localStorage.getItem(STORAGE_KEY) === null, 'LocalStorage is now wiped');

  state = loadState() || defaultState();
  assert(state.lessons.length === 0, 'Initial loadState after wipe returned defaultState');

  // Now trigger asynchronous checkAndRestoreIndexedDBBackup
  const restored = await checkAndRestoreIndexedDBBackup();
  assert(restored === true, 'checkAndRestoreIndexedDBBackup must report true');
  assert(state.lessons.length === 1, 'Restored state must have 1 lesson');
  assert(state.lessons[0].name === 'فيزياء 3ث', 'Lesson name must match');
  assert(state.archive.length === 1, 'Restored state must have 1 archive month');
  assert(state.settings.tgBots.length === 1, 'Restored state must have Telegram bot');
  assert(state.settings.tgBots[0].token === '12345:TOKEN', 'Bot token must be preserved');
  assert(localStorage.getItem(STORAGE_KEY) !== null, 'LocalStorage must be automatically restored');
  console.log('✔ Test 2 passed: Auto-recovery from IndexedDB upon total localStorage wipe');

  // Test 3: Simulate corrupted primary LocalStorage key with valid emergency key
  localStorage.setItem(STORAGE_KEY, '{invalid json truncated...');
  state = loadState() || defaultState();
  assert(state.lessons.length === 1, 'Emergency backup in localStorage restored state on corrupt primary');
  assert(localStorage.getItem('daftar_corrupt_rescue') === '{invalid json truncated...', 'Corrupt raw was safely rescued');
  console.log('✔ Test 3 passed: Corrupt primary key auto-recovered from emergency backup');

  // Test 4: Telegram bot preservation in backups
  const backupJson = JSON.stringify(state, null, 2);
  const parsedBackup = JSON.parse(backupJson);
  assert(parsedBackup.settings.tgBots.length === 1, 'Backup JSON must contain tgBots');
  assert(parsedBackup.settings.tgBots[0].token === '12345:TOKEN', 'Backup JSON must contain valid token');
  console.log('✔ Test 4 passed: Telegram bots fully preserved in backup');

  console.log('ALL STORAGE ARMOR TESTS PASSED! 🎉');
}

runTests();
