const fs = require('fs');
let code = fs.readFileSync('app.js', 'utf8');

// Use replacer functions so $$ isn't turned into $ by String.prototype.replace
code = code.replace(
  `$('.unhide-st-btn').forEach(btn => {`,
  () => `$$('.unhide-st-btn').forEach(btn => {`
);

code = code.replace(
  `$('.dropout-chk').forEach(cb => { cb.checked = e.target.checked; });`,
  () => `$$('.dropout-chk').forEach(cb => { cb.checked = e.target.checked; });`
);

code = code.replace(
  `const checkedIds = $('.dropout-chk:checked').map(cb => cb.value);`,
  () => `const checkedIds = $$('.dropout-chk:checked').map(cb => cb.value);`
);

code = code.replace(
  `$('.dropdown-menu').forEach(m => { m.hidden = true; });\n    sortArchiveMonthByAttendance(idx);`,
  () => `$$('.dropdown-menu').forEach(m => { m.hidden = true; });\n    sortArchiveMonthByAttendance(idx);`
);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Fixed all $ to $$ in app.js');
