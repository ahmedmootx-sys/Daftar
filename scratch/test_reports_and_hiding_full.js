const fs = require('fs');
const vm = require('vm');

// Setup full browser mock
const eventListeners = {};
const mockElements = {};

function makeElement(tag, id = '', className = '') {
  return {
    tagName: tag.toUpperCase(),
    id,
    className,
    style: {},
    hidden: false,
    value: '',
    checked: false,
    dataset: {},
    innerHTML: '',
    textContent: '',
    children: [],
    appendChild: function(c) { this.children.push(c); },
    addEventListener: function(evt, handler) {
      if(!eventListeners[evt]) eventListeners[evt] = [];
      eventListeners[evt].push(handler);
    },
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

global.window = {
  confirm: () => true,
  alert: (msg) => console.log('Mock Alert:', msg),
  location: { reload: () => {} },
  addEventListener: () => {}
};

global.document = {
  createElement: (tag) => makeElement(tag),
  getElementById: (id) => mockElements[id] || (mockElements[id] = makeElement('div', id)),
  querySelector: (sel) => {
    if(sel.startsWith('#')) return document.getElementById(sel.slice(1));
    return makeElement('div', '', sel);
  },
  querySelectorAll: (sel) => {
    return [makeElement('div', '', sel)];
  },
  addEventListener: () => {}
};

global.localStorage = {
  store: {},
  getItem: function(k) { return this.store[k] || null; },
  setItem: function(k, v) { this.store[k] = v; },
  removeItem: function(k) { delete this.store[k]; }
};

const code = fs.readFileSync('app.js', 'utf8');
vm.runInThisContext(code);

console.log('--- Comprehensive Simulation of v41 Reports & Smart Dropout Hiding ---');

// 1. Setup sample lesson & archive
const testLesson = {
  id: 'L_math',
  name: 'رياضيات الصف الثالث',
  students: [
    { id: 'st1', name: 'أحمد سعيد', phone: '+201011111111' },
    { id: 'st2', name: 'محمود حسن', phone: '+201022222222' },
    { id: 'st3', name: 'إبراهيم علي', phone: '+201033333333' },
    { id: 'st4', name: 'كريم المنقطع', phone: '+201044444444' }
  ],
  sessions: [
    { id: 's1', date: '2026-10-01', label: 'حصة 1' },
    { id: 's2', date: '2026-10-08', label: 'حصة 2' }
  ],
  records: {
    st1: { s1: { status: 'st_done' }, s2: { status: 'st_done' } },
    st2: { s1: { status: 'st_done' }, s2: { status: 'st_apology' } },
    st3: { s1: { status: 'st_noanswer' }, s2: { status: 'st_noanswer' } },
    st4: { s1: { status: 'st_noanswer' }, s2: { status: 'st_noanswer' } }
  },
  hiddenStudents: []
};

const testArchive = [
  {
    id: 'arch_sep',
    lessonId: 'L_math',
    lessonName: 'رياضيات الصف الثالث',
    monthNumber: 9,
    year: 2026,
    students: testLesson.students,
    sessions: [
      { id: 'as1', date: '2026-09-01', label: 'حصة 1' },
      { id: 'as2', date: '2026-09-08', label: 'حصة 2' }
    ],
    records: {
      st1: { as1: { status: 'st_done' }, as2: { status: 'st_done' } },
      st2: { as1: { status: 'st_done' }, as2: { status: 'st_done' } },
      st3: { as1: { status: 'st_done' }, as2: { status: 'st_noanswer' } },
      st4: { as1: { status: 'st_noanswer' }, as2: { status: 'st_noanswer' } }
    },
    hiddenStudents: []
  }
];

state.lessons = [testLesson];
state.archive = testArchive;

// 2. Test overall attendance calculation
const st1Stats = getStudentOverallAttendance('st1', 'L_math');
const st4Stats = getStudentOverallAttendance('st4', 'L_math');

console.log('st1 (Ahmed) Overall:', st1Stats);
console.log('st4 (Karim Dropout) Overall:', st4Stats);

if(st1Stats.pct !== 100 || st1Stats.totalAttended !== 4 || st1Stats.totalSessions !== 4){
  throw new Error('st1 calculation failed');
}
if(st4Stats.pct !== 0 || st4Stats.totalAttended !== 0 || st4Stats.totalSessions !== 4){
  throw new Error('st4 calculation failed');
}

// 3. Test Smart Dropout Candidates
const candidates = testLesson.students.map(st => {
  const stats = getStudentOverallAttendance(st.id, testLesson.id);
  const isAlreadyHidden = testLesson.hiddenStudents.includes(st.id);
  return { student: st, stats, isAlreadyHidden };
});

const dropoutsUnder15 = candidates.filter(c => !c.isAlreadyHidden && c.stats.totalSessions > 0 && c.stats.pct <= 15);
console.log('Dropouts under 15% threshold:', dropoutsUnder15.map(c => c.student.name));
if(dropoutsUnder15.length !== 1 || dropoutsUnder15[0].student.id !== 'st4'){
  throw new Error('Smart dropout identification failed');
}

// 4. Test Comprehensive Data generation
const compData = comprehensiveData(testLesson, '', '');
console.log('Comprehensive Data months count:', compData.months.length);
console.log('Comprehensive Data rows count:', compData.rows.length);

if(compData.rows.length !== 4){
  throw new Error('Comprehensive Data should contain 4 students');
}

console.log('✅ ALL VERIFICATIONS COMPLETED SUCCESSFULLY!');
