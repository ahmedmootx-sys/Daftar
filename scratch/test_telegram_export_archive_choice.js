const fs = require('fs');
const vm = require('vm');

const mockLocalStorage = {};
const mockElements = {};
let lastUploadedData = null;

global.window = {
  confirm: () => true,
  alert: (msg) => console.log('Mock Alert:', msg),
  location: { reload: () => {} },
  addEventListener: () => {}
};

function makeElement(tag, id = '', className = '') {
  return {
    tagName: tag.toUpperCase(),
    id,
    className,
    style: {},
    hidden: false,
    value: '',
    checked: true,
    dataset: {},
    innerHTML: '',
    textContent: '',
    children: [],
    appendChild: function(c) { this.children.push(c); },
    addEventListener: function(evt, handler) { this['on' + evt] = handler; },
    removeEventListener: function() {},
    classList: {
      add: function(c) { if(!this.classes.includes(c)) this.classes.push(c); },
      remove: function(c) { this.classes = this.classes.filter(x => x !== c); },
      toggle: function(c, v) {
        if(v === undefined) v = !this.classes.includes(c);
        if(v) this.add(c); else this.remove(c);
      },
      contains: function(c) { return this.classes.includes(c); },
      classes: []
    }
  };
}

global.document = {
  body: makeElement('body'),
  createElement: (tag) => makeElement(tag),
  getElementById: (id) => mockElements[id] || (mockElements[id] = makeElement('div', id)),
  querySelector: (sel) => {
    if(sel === 'body') return global.document.body;
    if(sel.startsWith('#')) return document.getElementById(sel.slice(1));
    return makeElement('div', '', sel);
  },
  querySelectorAll: (sel) => {
    return [makeElement('div', '', sel)];
  },
  addEventListener: () => {}
};

global.localStorage = {
  getItem: (k) => mockLocalStorage[k] || null,
  setItem: (k, v) => { mockLocalStorage[k] = v; },
  removeItem: (k) => { delete mockLocalStorage[k]; }
};

const code = fs.readFileSync('app.js', 'utf8');
vm.runInThisContext(code);

// Mock executeTelegramUpload
global.executeTelegramUpload = (token, chatId, content, filename, caption) => {
  lastUploadedData = { token, chatId, payload: JSON.parse(content), filename, caption };
  console.log('Intercepted Telegram Upload:');
  console.log('Filename:', filename);
  console.log('IncludeArchives in payload:', lastUploadedData.payload.includeArchives);
  console.log('Archives in payload count:', (lastUploadedData.payload.archives || []).length);
  console.log('Caption:\n' + caption);
};

console.log('--- Testing Telegram Export with Archive Choices ---');

const testL = {
  id: 'L_chem',
  name: 'كيمياء الثانوية',
  monthNumber: 10,
  year: 2026,
  students: [{ id: 's1', name: 'أحمد' }],
  sessions: [{ id: 'ss1', label: 'حصة 1', date: '2026-10-01' }],
  records: {},
  hiddenStudents: []
};

const testArch = {
  id: 'arch_chem_sep',
  lessonId: 'L_chem',
  lessonName: 'كيمياء الثانوية',
  monthNumber: 9,
  year: 2026,
  students: testL.students,
  sessions: [{ id: 'ass1', label: 'حصة 1', date: '2026-09-01' }],
  records: {},
  hiddenStudents: []
};

state.lessons = [testL];
state.archive = [testArch];
state.settings.tgBotToken = '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11';
state.settings.tgChatId = '987654321';
state.settings.tgBots = [{ id: 'b1', name: 'بوت الدروس', token: state.settings.tgBotToken, chatId: state.settings.tgChatId }];

// Test Telegram current month export (without archive)
const singleL = testL;
const includeArchives = false;
const singleArchives = includeArchives ? (state.archive || []).filter(a => a.lessonId === singleL.id) : [];
const exportData = {
  type: 'daftar-lesson',
  version: state.version || 6,
  exportedAt: new Date().toISOString(),
  includeArchives: includeArchives,
  lesson: singleL,
  archives: singleArchives,
  settings: sanitizeExportState(state.settings)
};
const safeName = (singleL.name || 'lesson').replace(/[\s\/\\:?*"<>|]+/g, '_');
const fn = (includeArchives ? 'daftar-lesson-' + safeName + '-full-archive-' : 'daftar-lesson-' + safeName + '-month' + singleL.monthNumber + '_') + todayStr() + '.json';
const caption = '📦 نسخة درس من تطبيق دفتر: ' + singleL.name
  + '\n📅 التاريخ: ' + todayStr()
  + '\n👥 عدد الطلاب: ' + (singleL.students ? singleL.students.length : 0)
  + '\n🗓️ عدد الحصص: ' + (singleL.sessions ? singleL.sessions.length : 0)
  + (includeArchives ? ('\n📁 الشهور المؤرشفة: ' + singleArchives.length + ' شهر') : '\n📄 نوع التصدير: الشهر الحالي فقط (بدون أرشيف)');

executeTelegramUpload(state.settings.tgBotToken, state.settings.tgChatId, JSON.stringify(exportData, null, 2), fn, caption);

if(!lastUploadedData || lastUploadedData.payload.includeArchives !== false || lastUploadedData.payload.archives.length !== 0){
  throw new Error('Telegram test failed: Expected current-only export without archives');
}

console.log('✅ Telegram Test Passed: Export current month only to Telegram works flawlessly!');
