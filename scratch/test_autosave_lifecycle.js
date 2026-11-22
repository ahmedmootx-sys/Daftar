const assert = require('assert');

// Mock IndexedDB
const idb = {};
async function idbGet(k) { return idb[k] || null; }
async function idbSet(k, v) { idb[k] = v; }
async function idbDel(k) { delete idb[k]; }

let fileHandle = null;
let autoSaveReady = false;
let alertMsg = null;
let toastMsg = null;
let showSaveFilePickerCalls = 0;

function alert(msg) { alertMsg = msg; }
function showToastMessage(msg) { toastMsg = msg; }

const state = {
  version: 6,
  settings: {
    tgBots: [{ id: 'b1', name: 'بوت 1', token: 'T1' }]
  },
  lessons: [{ id: 'L1', name: 'درس 1' }]
};

async function writeToFile() {
  if (!fileHandle) return false;
  try {
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(state, null, 2));
    await writable.close();
    autoSaveReady = true;
    return true;
  } catch (e) {
    autoSaveReady = false;
    return false;
  }
}

async function enableAutoSave(forceNewPicker = false) {
  try {
    let handle = forceNewPicker ? null : fileHandle;
    let writeSuccess = false;

    // 1. If we have an existing handle, test it first
    if (handle) {
      try {
        let perm = 'prompt';
        if (handle.queryPermission) perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted' && handle.requestPermission) {
          perm = await handle.requestPermission({ mode: 'readwrite' });
        }
        if (perm === 'granted') {
          fileHandle = handle;
          writeSuccess = await writeToFile();
        }
      } catch (e) {
        writeSuccess = false;
      }
    }

    // 2. If no handle or old handle failed to write (stale/disconnected), prompt for a fresh file
    if (!writeSuccess) {
      try {
        handle = await mockShowSaveFilePicker();
      } catch (pickErr) {
        if (pickErr && pickErr.name === 'AbortError') return;
        throw pickErr;
      }

      if (!handle) return;

      fileHandle = handle;
      try {
        if (handle.requestPermission) await handle.requestPermission({ mode: 'readwrite' });
      } catch (e) {}

      writeSuccess = await writeToFile();
      if (!writeSuccess) {
        fileHandle = null;
        await idbDel('fileHandle');
        alert('⚠️ تعذّرت الكتابة المباشرة للملف على هذا الجهاز/المتصفح (بسبب قيود نظام التشغيل على حفظ الملفات التلقائي).\n\n💡 لا تقلق: بياناتك وبوتاتك محفوظة بالكامل وبشكل دائم داخل المتصفح وقاعدة بيانات الذاكرة الدائمة (IndexedDB) ولن تُفقد، ويمكنك تنزيل نسخة احتياطية من زر «💾 حفظ نسخة احتياطية» متى أردت.');
        return;
      }
    }

    await idbSet('fileHandle', fileHandle);
    autoSaveReady = true;
    showToastMessage('✅ تم تفعيل الحفظ التلقائي في الملف بنجاح.');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    fileHandle = null;
    try { await idbDel('fileHandle'); } catch (err) {}
    alert('تعذّر تفعيل الحفظ التلقائي: ' + (e.message || e));
  }
}

// Mock file pickers
let mockWritableFails = false;
async function mockShowSaveFilePicker() {
  showSaveFilePickerCalls++;
  return {
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => {
      if (mockWritableFails) throw new Error('OS Permission Denied');
      let content = '';
      return {
        write: async (chunk) => { content += chunk; },
        close: async () => {}
      };
    }
  };
}

async function runAutoSaveTests() {
  console.log('Testing Auto-Save Lifecycle...');

  // Setup a stale/broken fileHandle from a previous session
  fileHandle = {
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => {
      // Simulate broken handle on Android / revived IndexedDB
      throw new Error('NotFoundError: file no longer exists or handle is stale');
    }
  };
  await idbSet('fileHandle', fileHandle);

  // Test: Trigger enableAutoSave with the broken handle
  mockWritableFails = false;
  showSaveFilePickerCalls = 0;
  await enableAutoSave();

  assert(showSaveFilePickerCalls === 1, 'Must prompt for a fresh file picker when stale handle fails');
  assert(autoSaveReady === true, 'Auto-save must be successfully ready with the new handle');
  assert(toastMsg.includes('تم تفعيل الحفظ التلقائي'), 'Toast message should confirm activation');
  assert(idb['fileHandle'] !== undefined, 'New handle must be persisted in IndexedDB');
  console.log('✔ Stale handle successfully recovered and fresh file picker activated');

  // Test: What if mobile OS blocks createWritable completely?
  fileHandle = null;
  mockWritableFails = true;
  alertMsg = null;
  await enableAutoSave();

  assert(fileHandle === null, 'Handle must be reset to null when write is blocked');
  assert(idb['fileHandle'] === undefined, 'IndexedDB handle must be cleared');
  assert(alertMsg && alertMsg.includes('لا تقلق: بياناتك وبوتاتك محفوظة بالكامل'), 'Comforting explanatory message displayed');
  console.log('✔ Blocked OS write gracefully caught without throwing or corrupting state');

  console.log('ALL AUTOSAVE LIFECYCLE TESTS PASSED! 🎉');
}

runAutoSaveTests();
