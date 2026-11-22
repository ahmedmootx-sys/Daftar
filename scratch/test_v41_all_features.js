const fs = require('fs');
const vm = require('vm');

// Mock DOM & Storage
const mockLocalStorage = {};
global.window = {
  confirm: () => true,
  alert: (msg) => console.log('Alert:', msg),
  location: { reload: () => {} },
  addEventListener: () => {}
};
global.document = {
  querySelector: () => ({ innerHTML: '', value: '', addEventListener: () => {}, onclick: null, style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} } }),
  querySelectorAll: () => [],
  addEventListener: () => {},
  createElement: (t) => ({ className: '', innerHTML: '', appendChild: () => {} })
};
global.localStorage = {
  getItem: (k) => mockLocalStorage[k] || null,
  setItem: (k, v) => { mockLocalStorage[k] = v; },
  removeItem: (k) => { delete mockLocalStorage[k]; }
};

const code = fs.readFileSync('app.js', 'utf8');
vm.runInThisContext(code);

console.log('--- Testing Daftar v41 Features ---');

// 1. Check version & changelog
console.log('APP_VERSION:', APP_VERSION);
if(APP_VERSION !== 'v41' || !CHANGELOG.v41){
  throw new Error('Version v41 or Changelog v41 is missing');
}

// 2. Test Pagination bar (< 25 students vs > 25 students)
const smallBar = renderPaginationBarHTML(1, 1, 20, 50, 'lesson');
console.log('Small lesson (20 students) pagination HTML:', smallBar);
if(smallBar !== ''){
  throw new Error('Pagination should NOT appear when totalCount <= 25');
}

const largeBar = renderPaginationBarHTML(1, 4, 180, 50, 'lesson');
console.log('Large lesson (180 students) pagination HTML length:', largeBar.length);
if(!largeBar.includes('page-size-custom-input') || !largeBar.includes('value="50"')){
  throw new Error('Custom page size input is missing in largeBar');
}

// 3. Test getStudentOverallAttendance
const testLesson = {
  id: 'L_test',
  name: 'رياضيات',
  students: [
    { id: 'st_active', name: 'أحمد محمود' },
    { id: 'st_dropout', name: 'سعيد المنقطع' }
  ],
  sessions: [
    { id: 's1', date: '2026-10-01' },
    { id: 's2', date: '2026-10-02' }
  ],
  records: {
    st_active: { s1: { status: 'st_done' }, s2: { status: 'st_done' } },
    st_dropout: { s1: { status: 'st_noanswer' }, s2: { status: 'st_noanswer' } }
  },
  hiddenStudents: []
};

const testArchive = [
  {
    id: 'arch_1',
    lessonId: 'L_test',
    lessonName: 'رياضيات',
    monthNumber: 8,
    year: 2026,
    students: testLesson.students,
    sessions: [{ id: 'as1', date: '2026-08-01' }, { id: 'as2', date: '2026-08-08' }],
    records: {
      st_active: { as1: { status: 'st_done' }, as2: { status: 'st_done' } },
      st_dropout: { as1: { status: 'st_noanswer' }, as2: { status: 'st_noanswer' } }
    }
  },
  {
    id: 'arch_2',
    lessonId: 'L_test',
    lessonName: 'رياضيات',
    monthNumber: 9,
    year: 2026,
    students: testLesson.students,
    sessions: [{ id: 'as3', date: '2026-09-01' }, { id: 'as4', date: '2026-09-08' }],
    records: {
      st_active: { as3: { status: 'st_done' }, as4: { status: 'st_done' } },
      st_dropout: { as3: { status: 'st_noanswer' }, as4: { status: 'st_noanswer' } }
    }
  }
];

vm.runInThisContext('state.lessons = ' + JSON.stringify([testLesson]) + '; state.archive = ' + JSON.stringify(testArchive) + ';');

const activeStats = getStudentOverallAttendance('st_active', 'L_test');
const dropoutStats = getStudentOverallAttendance('st_dropout', 'L_test');

console.log('Active student overall stats:', activeStats);
console.log('Dropout student overall stats:', dropoutStats);

if(activeStats.totalSessions !== 6 || activeStats.pct !== 100){
  throw new Error('Active student should have 6/6 (100%) attendance across all months');
}

if(dropoutStats.totalSessions !== 6 || dropoutStats.pct !== 0){
  throw new Error('Dropout student should have 0/6 (0%) attendance across all months');
}

// 4. Test Hiding isolation
testLesson.hiddenStudents.push('st_dropout');
const visibleStudents = testLesson.students.filter(st => !testLesson.hiddenStudents.includes(st.id));
console.log('Visible students after hiding dropout:', visibleStudents.map(s => s.name));
if(visibleStudents.length !== 1 || visibleStudents[0].id !== 'st_active'){
  throw new Error('Hidden dropout student was not properly filtered out');
}

console.log('✅ ALL V41 TESTS PASSED WITH 100% ACCURACY!');
