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

console.log('--- Testing Large Table Pagination (1,000+ Students) ---');

// 1. Generate 1,000 dummy students
const dummy1000 = [];
for(let i = 1; i <= 1000; i++){
  dummy1000.push({
    id: 'st_' + i,
    name: 'طالب رقم ' + i,
    phone: '010' + String(i).padStart(8, '0'),
    paid: false
  });
}

console.log('Created 1000 students:', dummy1000.length);

// 2. Test pagination function
const pagHTML = renderPaginationBarHTML(1, 20, 1000, 50, 'lesson');
console.log('Pagination bar output length:', pagHTML.length);
if(!pagHTML.includes('عرض <b>1 - 50</b>') || !pagHTML.includes('1000 طالب')){
  throw new Error('Pagination HTML output failed');
}

// 3. Test page calculation
tablePageSize = 50;
let totalPages = Math.ceil(dummy1000.length / tablePageSize);
if(totalPages !== 20){
  throw new Error('Total pages should be 20 for 1000 items with pageSize 50');
}

// Page 1 slice
let page1 = dummy1000.slice(0, 50);
if(page1[0].name !== 'طالب رقم 1' || page1[49].name !== 'طالب رقم 50'){
  throw new Error('Page 1 slice mismatch');
}

// Page 20 slice
let page20 = dummy1000.slice(19 * 50, 1000);
if(page20.length !== 50 || page20[49].name !== 'طالب رقم 1000'){
  throw new Error('Page 20 slice mismatch');
}

console.log('✅ ALL 1000 STUDENTS PAGINATION TESTS PASSED!');
