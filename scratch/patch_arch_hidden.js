const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// Update renderArchiveDetail to exclude hiddenStudents and show toolbar button
const oldArchDisplayStudents = `let displayStudents = a.students.slice();
  if(archiveGroupFilterQuery && archiveGroupFilterQuery !== '__none__'){
    displayStudents = displayStudents.filter(st => st.groupId === archiveGroupFilterQuery);
  } else if(archiveGroupFilterQuery === '__none__'){
    displayStudents = displayStudents.filter(st => !st.groupId);
  }`;

const newArchDisplayStudents = `if(!Array.isArray(a.hiddenStudents)) a.hiddenStudents = [];
  const hiddenArchList = a.hiddenStudents || [];
  let displayStudents = a.students.slice().filter(st => !hiddenArchList.includes(st.id));
  if(archiveGroupFilterQuery && archiveGroupFilterQuery !== '__none__'){
    displayStudents = displayStudents.filter(st => st.groupId === archiveGroupFilterQuery);
  } else if(archiveGroupFilterQuery === '__none__'){
    displayStudents = displayStudents.filter(st => !st.groupId);
  }`;

code = code.replace(oldArchDisplayStudents, newArchDisplayStudents);

const oldArchToolbarButtons = `<button id="archSeqMsgBtn" class="btn btn-outline" title="مراسلة تسلسلية عبر واتساب">📲 مراسلة جماعية</button>`;
const newArchToolbarButtons = `<button id="archSeqMsgBtn" class="btn btn-outline" title="مراسلة تسلسلية عبر واتساب">📲 مراسلة جماعية</button>
    ` + `+ (hiddenArchList.length > 0 ? '<button id="archHiddenStudentsBtn" class="btn btn-outline" style="color:#b91c1c;border-color:#fca5a5;font-weight:700">🚫 المحجوبون (' + hiddenArchList.length + ')</button>' : '')`;

code = code.replace(oldArchToolbarButtons, newArchToolbarButtons);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Archive hidden students support patched successfully.');
