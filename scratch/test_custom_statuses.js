const fs = require('fs');
const vm = require('vm');

// Prepare DOM mock
const mockLocalStorage = {};
global.window = {
  confirm: () => true,
  alert: (msg) => console.log('Alert:', msg),
  location: { reload: () => {} },
  addEventListener: () => {}
};
global.document = {
  querySelector: () => ({ innerHTML: '', value: '', addEventListener: () => {}, onclick: null }),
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

console.log('--- Testing Custom Status System ---');

// 1. Check default state
const s = defaultState();
console.log('Default statuses:', s.settings.statuses);
if(s.settings.statuses.length !== 3 || s.settings.statuses[0].type !== 'present'){
  throw new Error('Default statuses must have type present');
}

// 2. Test isPresentStatus, isApologyStatus, isAbsentStatus
console.log('st_done is present?', isPresentStatus('st_done', s.settings.statuses));
console.log('st_apology is apology?', isApologyStatus('st_apology', s.settings.statuses));
console.log('st_noanswer is absent?', isAbsentStatus('st_noanswer', s.settings.statuses));

if(!isPresentStatus('st_done') || isPresentStatus('st_apology') || isPresentStatus('st_noanswer')){
  throw new Error('Default status checks failed');
}

// 3. Custom status scenario: 2 Present statuses ('st_live' and 'st_audio')
const customStatuses = [
  { id: 'st_live', label: 'حضور مباشر', color: '#15803d', type: 'present' },
  { id: 'st_audio', label: 'استماع صوتي', color: '#0891b2', type: 'present' },
  { id: 'st_apology', label: 'اعتذار مسبق', color: '#b45309', type: 'apology' },
  { id: 'st_absent', label: 'غائب', color: '#dc2626', type: 'absent' }
];

console.log('st_live is present?', isPresentStatus('st_live', customStatuses));
console.log('st_audio is present?', isPresentStatus('st_audio', customStatuses));
console.log('st_apology is apology?', isApologyStatus('st_apology', customStatuses));
console.log('st_absent is absent?', isAbsentStatus('st_absent', customStatuses));

if(!isPresentStatus('st_live', customStatuses) || !isPresentStatus('st_audio', customStatuses)){
  throw new Error('Custom present statuses should both be recognized as present');
}

// 4. Test computeStats
const dummyStudents = [
  { id: 'stu1', name: 'أحمد محمود' },
  { id: 'stu2', name: 'محمد علي' }
];
const dummySessions = [
  { id: 's1', label: 'حصة 1' },
  { id: 's2', label: 'حصة 2' },
  { id: 's3', label: 'حصة 3' },
  { id: 's4', label: 'حصة 4' }
];
const dummyRecords = {
  stu1: {
    s1: { status: 'st_live' },
    s2: { status: 'st_audio' },
    s3: { status: 'st_audio' },
    s4: { status: 'st_live' }
  },
  stu2: {
    s1: { status: 'st_live' },
    s2: { status: 'st_apology' },
    s3: { status: 'st_absent' },
    s4: { status: 'st_audio' }
  }
};

const stats = computeStats(dummyStudents, dummySessions, dummyRecords, customStatuses);
console.log('Computed stats for stu1:', stats[0]);
console.log('Computed stats for stu2:', stats[1]);

if(stats[0].done !== 4 || stats[0].pct !== 100){
  throw new Error('Student 1 should have 4/4 attended (100%)');
}
if(stats[1].done !== 2 || stats[1].pct !== 50){
  throw new Error('Student 2 should have 2/4 attended (50%)');
}

// 5. Test effectiveStatuses with lesson.statuses
const testLesson = {
  id: 'L1',
  name: 'فقه 1',
  statuses: customStatuses
};
const eff = effectiveStatuses(testLesson);
if(eff.length !== 4 || eff[1].id !== 'st_audio' || eff[1].type !== 'present'){
  throw new Error('effectiveStatuses failed to return lesson statuses');
}

console.log('✅ ALL TESTS PASSED SUCCESSFULLY!');
