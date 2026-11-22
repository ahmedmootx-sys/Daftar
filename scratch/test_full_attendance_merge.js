const fs = require('fs');
const vm = require('vm');

const mockLocalStorage = {};
const mockElements = {};
let lastDownloadedBlob = null;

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

console.log('--- Comprehensive Verification of Attendance Merge & QR Engine ---');

// 1. Verify QR Code generation
const qrSample = qrcodegen.encodeText('DAFTAR_TEST_ATTENDANCE');
const qrSvg = qrSample.toSvgString();
console.log('QR SVG generated successfully! Length:', qrSvg.length);
if (!qrSvg.includes('<svg') || !qrSvg.includes('</svg>')) {
  throw new Error('QR SVG generation failed');
}

// 2. Setup Device A Lesson (Teacher 1)
const lessonA = {
  id: 'L_merge_test',
  name: 'لغة عربية - الصف الأول',
  students: [
    { id: 'st_1', name: 'أحمد محمود', phone: '01011111111' },
    { id: 'st_2', name: 'سعيد عبد الله', phone: '01022222222' },
    { id: 'st_3', name: 'مريم علي', phone: '01033333333' },
    { id: 'st_4', name: 'يوسف حسن', phone: '01044444444' }
  ],
  sessions: [
    { id: 'sess_1', label: 'حصة 1', date: '2026-10-01' },
    { id: 'sess_2', label: 'حصة 2', date: '2026-10-08' }
  ],
  records: {
    st_1: { sess_1: { status: 'st_done' } }, // Ahmed is Present in sess 1 on Phone A
    st_2: { sess_1: { status: 'st_noanswer' } } // Saeed was recorded Absent on Phone A
  },
  hiddenStudents: []
};

// 3. Setup Device B Lesson (Teacher 2 / Assistant)
const lessonB = {
  id: 'L_merge_test',
  name: 'لغة عربية - الصف الأول',
  students: [
    { id: 'st_other_1', name: 'أحمد محمود', phone: '01011111111' },
    { id: 'st_other_2', name: 'سعيد عبد الله', phone: '01022222222' },
    { id: 'st_other_3', name: 'مريم علي', phone: '01033333333' },
    { id: 'st_other_4', name: 'يوسف حسن', phone: '01044444444' }
  ],
  sessions: [
    { id: 'sess_b_1', label: 'حصة 1', date: '2026-10-01' },
    { id: 'sess_b_2', label: 'حصة 2', date: '2026-10-08' }
  ],
  records: {
    st_other_2: { sess_b_1: { status: 'st_done' } }, // Saeed arrived late, Phone B marked him Present!
    st_other_3: { sess_b_1: { status: 'st_apology', note: 'اعتذار مسبق' } },
    st_other_4: { sess_b_1: { status: 'st_done' } }
  },
  hiddenStudents: []
};

// Generate transfer payload from Phone B for Session 1
const payloadB = createAttendanceTransferPayload(lessonB, 'sess_b_1', 'single_session');
console.log('Payload B Session 1 generated:');
console.log('Scope:', payloadB.scope, 'Students in payload:', payloadB.students.length);

// Merge into Phone A
const mergeReport = mergeAttendanceData(lessonA, payloadB);
console.log('Merge Report:', mergeReport);

// Verify results in Lesson A
console.log('Merged records in Lesson A:');
console.log('st_1 (Ahmed):', lessonA.records.st_1.sess_1);
console.log('st_2 (Saeed):', lessonA.records.st_2.sess_1);
console.log('st_3 (Maryam):', lessonA.records.st_3.sess_1);
console.log('st_4 (Youssef):', lessonA.records.st_4.sess_1);

if (lessonA.records.st_1.sess_1.status !== 'st_done') {
  throw new Error('Ahmed should stay Present');
}
if (lessonA.records.st_2.sess_1.status !== 'st_done') {
  throw new Error('Saeed should become Present (Presence prevails)');
}
if (lessonA.records.st_3.sess_1.status !== 'st_apology' || lessonA.records.st_3.sess_1.note !== 'اعتذار مسبق') {
  throw new Error('Maryam should be Apology with note');
}
if (lessonA.records.st_4.sess_1.status !== 'st_done') {
  throw new Error('Youssef should be Present');
}

if (mergeReport.newPresentCount !== 2 || mergeReport.updatedCount !== 3 || mergeReport.matchedStudentsCount !== 4) {
  throw new Error('Merge report numbers did not match expected counts');
}

console.log('✅ ALL ATTENDANCE MERGE TEST CASES PASSED WITH 100% SUCCESS!');
