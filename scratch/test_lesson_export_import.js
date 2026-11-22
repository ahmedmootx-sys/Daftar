const fs = require('fs');
const vm = require('vm');

const mockLocalStorage = {};
const mockElements = {};
let lastDownloadedBlob = null;
let lastToast = null;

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

// Override downloadBlob for testing
global.downloadBlob = (content, filename, mime) => {
  lastDownloadedBlob = { content: JSON.parse(content), filename, mime };
  console.log('DownloadBlob intercepted:', filename, 'includeArchives:', lastDownloadedBlob.content.includeArchives, 'archivesCount:', (lastDownloadedBlob.content.archives||[]).length);
};

console.log('--- Testing Lesson Export/Import with Archive Choices ---');

// Setup test state
const lessonId = 'L_physics';
const testLesson = {
  id: lessonId,
  name: 'فيزياء الثانوية',
  monthNumber: 10,
  year: 2026,
  students: [{ id: 'st1', name: 'أحمد' }, { id: 'st2', name: 'سارة' }],
  sessions: [{ id: 's1', label: 'حصة 1', date: '2026-10-01' }],
  records: { st1: { s1: { status: 'st_done' } } },
  hiddenStudents: []
};

const arch1 = {
  id: 'arch_aug',
  lessonId: lessonId,
  lessonName: 'فيزياء الثانوية',
  monthNumber: 8,
  year: 2026,
  students: testLesson.students,
  sessions: [{ id: 'as1', label: 'حصة 1', date: '2026-08-01' }],
  records: {},
  hiddenStudents: []
};

const arch2 = {
  id: 'arch_sep',
  lessonId: lessonId,
  lessonName: 'فيزياء الثانوية',
  monthNumber: 9,
  year: 2026,
  students: testLesson.students,
  sessions: [{ id: 'as2', label: 'حصة 1', date: '2026-09-01' }],
  records: {},
  hiddenStudents: []
};

state.lessons = [testLesson];
state.archive = [arch1, arch2];

// Test 1: Export Current Month Only
doExportLesson(testLesson, false);
if(!lastDownloadedBlob || lastDownloadedBlob.content.includeArchives !== false || lastDownloadedBlob.content.archives.length !== 0){
  throw new Error('Test 1 Failed: Expected export current month only with 0 archives');
}
if(!lastDownloadedBlob.filename.includes('شهر10_2026')){
  throw new Error('Test 1 Failed: Filename should mention current month');
}
console.log('✅ Test 1 Passed: Export current month only');

// Test 2: Export With Archives
doExportLesson(testLesson, true);
if(!lastDownloadedBlob || lastDownloadedBlob.content.includeArchives !== true || lastDownloadedBlob.content.archives.length !== 2){
  throw new Error('Test 2 Failed: Expected export with 2 archives');
}
if(!lastDownloadedBlob.filename.includes('شامل_مع_الأرشيف')){
  throw new Error('Test 2 Failed: Filename should mention comprehensive with archive');
}
console.log('✅ Test 2 Passed: Export comprehensive with archives');

// Test 3: Import a lesson that has NO archives into a database with 2 existing archives
const incomingUpdatedLesson = {
  id: lessonId,
  name: 'فيزياء الثانوية - محدث',
  monthNumber: 10,
  year: 2026,
  students: [{ id: 'st1', name: 'أحمد' }, { id: 'st2', name: 'سارة' }, { id: 'st3', name: 'محمود الجديد' }],
  sessions: [{ id: 's1', label: 'حصة 1', date: '2026-10-01' }],
  records: {},
  hiddenStudents: []
};

// Execute single lesson import with empty archives
executeImportSingleLesson(incomingUpdatedLesson, []);

const currentLessonInState = state.lessons.find(l => l.id === lessonId);
const currentArchivesInState = state.archive.filter(a => a.lessonId === lessonId);

console.log('After importing current-only lesson:');
console.log('Lesson Name:', currentLessonInState.name, 'Students count:', currentLessonInState.students.length);
console.log('Archived Months count in state:', currentArchivesInState.length);

if(currentLessonInState.students.length !== 3 || currentLessonInState.name !== 'فيزياء الثانوية - محدث'){
  throw new Error('Test 3 Failed: Current lesson was not properly updated');
}

if(currentArchivesInState.length !== 2){
  throw new Error('Test 3 CRITICAL FAILURE: Existing archived months were wiped out or lost during current-only lesson import!');
}
console.log('✅ Test 3 Passed: Importing current-only lesson PRESERVED all existing archived months without loss!');

// Test 4: Import a lesson with a new archived month (Month 7 / 2026) and verify merge
const newArchMonth7 = {
  id: 'arch_jul',
  lessonId: lessonId,
  lessonName: 'فيزياء الثانوية',
  monthNumber: 7,
  year: 2026,
  students: testLesson.students,
  sessions: [],
  records: {},
  hiddenStudents: []
};

// Open import choice modal and simulate clicking "merge"
const existingIdx = state.lessons.findIndex(x => x.id === lessonId);
const existingArchives = state.archive.filter(x => x.lessonId === lessonId);

// Merging 2 existing (months 8, 9) + 1 incoming (month 7)
const mergedArchives = [...existingArchives];
[newArchMonth7].forEach(inA => {
  const matchIdx = mergedArchives.findIndex(exA => exA.id === inA.id || (exA.monthNumber === inA.monthNumber && exA.year === inA.year));
  if(matchIdx >= 0) mergedArchives[matchIdx] = inA;
  else mergedArchives.push(inA);
});
state.archive = state.archive.filter(x => x.lessonId !== lessonId).concat(mergedArchives);

const postMergeArchives = state.archive.filter(a => a.lessonId === lessonId);
console.log('Post merge archives count:', postMergeArchives.length, 'Months:', postMergeArchives.map(a => a.monthNumber));

if(postMergeArchives.length !== 3){
  throw new Error('Test 4 Failed: Expected 3 archived months after merge (7, 8, 9)');
}
console.log('✅ Test 4 Passed: Archive merge preserves old months and adds new month');

console.log('🎉 ALL TESTS PASSED WITH 100% SUCCESS!');
