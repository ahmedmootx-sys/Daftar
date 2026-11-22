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

console.log('--- Testing Custom Status Color & Footer Counter Fix ---');

// Define custom statuses like in user screenshots
const customStatuses = [
  { id: 'st_done', label: 'حاضر', color: '#15803d', type: 'present' },
  { id: 'st_samaa', label: 'سمع', color: '#ea580c', type: 'present' },
  { id: 'st_noanswer', label: 'لم يستجب', color: '#dc2626', type: 'absent' }
];

// 1. Test statusSelectHTML for "سمع"
const selectHTML = statusSelectHTML('stu_12', 'sess_1', 'st_samaa', null, customStatuses);
console.log('Select HTML for سمع:', selectHTML);

if(!selectHTML.includes('s-custom') || !selectHTML.includes('rgba(234,88,12,0.15)') || !selectHTML.includes('color:#ea580c')){
  throw new Error('Custom status "سمع" did not retain its custom color in statusSelectHTML!');
}

// 2. Test statusSelectHTML for "حاضر"
const selectDoneHTML = statusSelectHTML('stu_13', 'sess_1', 'st_done', null, customStatuses);
console.log('Select HTML for حاضر:', selectDoneHTML);
if(!selectDoneHTML.includes('s-done')){
  throw new Error('Status "حاضر" did not get s-done class');
}

// 3. Test footer count calculation
const dummyStudents = [];
const records = {};
for(let i = 1; i <= 13; i++){
  const sid = 'stu_' + i;
  dummyStudents.push({ id: sid, name: 'طالب ' + i });
  records[sid] = {};
  if(i <= 6){
    records[sid]['sess_1'] = { status: 'st_done' }; // 6 حاضر
  } else if(i <= 10){
    records[sid]['sess_1'] = { status: 'st_samaa' }; // 4 سمع
  } else {
    records[sid]['sess_1'] = { status: 'st_noanswer' }; // 3 لم يستجب
  }
}

let c = 0;
dummyStudents.forEach(st => {
  const rec = (records[st.id] && records[st.id]['sess_1']) || {};
  if(isPresentStatus(rec.status, customStatuses)) c++;
});

console.log('Attended count for sess_1:', c, 'out of', dummyStudents.length);
if(c !== 10){
  throw new Error('Total attended should be 10 (6 حاضر + 4 سمع)');
}

console.log('✅ ALL VERIFICATION TESTS PASSED SUCCESSFULLY!');
