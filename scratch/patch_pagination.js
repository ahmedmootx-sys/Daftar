const fs = require('fs');

// 1. Update index.html to add pagination wrap containers
let html = fs.readFileSync('index.html', 'utf8');

if(!html.includes('id="lessonPagWrapTop"')){
  html = html.replace(
    '<div id="attendanceWrap" class="table-wrap">',
    '<div id="lessonPagWrapTop"></div>\n      <div id="attendanceWrap" class="table-wrap">'
  );
}
if(!html.includes('id="lessonPagWrapBottom"')){
  html = html.replace(
    '</table>\n      </div>',
    '</table>\n      </div>\n      <div id="lessonPagWrapBottom"></div>'
  );
}
if(!html.includes('id="examsPagWrapTop"')){
  html = html.replace(
    '<div class="table-wrap">\n          <table id="examsTable">',
    '<div id="examsPagWrapTop"></div>\n        <div class="table-wrap">\n          <table id="examsTable">'
  );
}
if(!html.includes('id="examsPagWrapBottom"')){
  html = html.replace(
    '<tbody id="examsBody"></tbody>\n          </table>\n        </div>',
    '<tbody id="examsBody"></tbody>\n          </table>\n        </div>\n        <div id="examsPagWrapBottom"></div>'
  );
}

fs.writeFileSync('index.html', html, 'utf8');
console.log('index.html updated with pagination wrappers.');

// 2. Update app.js
let app = fs.readFileSync('app.js', 'utf8');

// Update renderPaginationBarHTML to support modern look, page jump, and top/bottom sync
const newPaginationFunc = `function renderPaginationBarHTML(currentPage, totalPages, totalCount, pageSize, prefixId){
  if(totalCount <= 25 && (pageSize === 50 || pageSize === 25)) return '';
  const startIdx = (pageSize > 0 && totalCount > 0) ? (currentPage - 1) * pageSize + 1 : (totalCount > 0 ? 1 : 0);
  const endIdx = (pageSize > 0 && totalCount > 0) ? Math.min(totalCount, currentPage * pageSize) : totalCount;

  let pageOptions = '';
  if(totalPages > 1){
    for(let p = 1; p <= totalPages; p++){
      pageOptions += '<option value="' + p + '"' + (p === currentPage ? ' selected' : '') + '>صفحة ' + p + ' من ' + totalPages + '</option>';
    }
  }

  return '<div class="pagination-bar" style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px;margin:8px 0;flex-wrap:wrap;gap:8px;direction:rtl">'
    + '<div style="font-size:12px;font-weight:700;color:var(--text);display:flex;align-items:center;gap:6px">'
    +   '📄 عرض <b>' + (totalCount ? startIdx + ' - ' + endIdx : 0) + '</b> من إجمالي <span class="badge-count" style="background:#e0e7ff;color:#3730a3;padding:2px 7px;border-radius:999px;font-weight:800">' + totalCount + ' طالب</span>'
    + '</div>'
    + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +   '<div style="display:flex;align-items:center;gap:5px">'
    +     '<label style="font-size:11.5px;font-weight:700">عدد الصفوف:</label>'
    +     '<select class="page-size-select" data-prefix="' + prefixId + '" style="padding:4px 8px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +       '<option value="25"' + (pageSize === 25 ? ' selected' : '') + '>25 طالب</option>'
    +       '<option value="50"' + (pageSize === 50 ? ' selected' : '') + '>50 طالب</option>'
    +       '<option value="100"' + (pageSize === 100 ? ' selected' : '') + '>100 طالب</option>'
    +       '<option value="200"' + (pageSize === 200 ? ' selected' : '') + '>200 طالب</option>'
    +       '<option value="0"' + (pageSize === 0 ? ' selected' : '') + '>عرض الكل (' + totalCount + ')</option>'
    +     '</select>'
    +   '</div>'
    +   (totalPages > 1 ? '<div style="display:flex;align-items:center;gap:4px">'
    +     '<button class="btn btn-outline btn-sm page-nav-btn" data-prefix="' + prefixId + '" data-dir="prev" ' + (currentPage <= 1 ? 'disabled' : '') + ' style="padding:3px 10px;font-size:12px;font-weight:700" title="الصفحة السابقة">◀ السابق</button>'
    +     '<select class="page-jump-select" data-prefix="' + prefixId + '" style="padding:3px 8px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">' + pageOptions + '</select>'
    +     '<button class="btn btn-outline btn-sm page-nav-btn" data-prefix="' + prefixId + '" data-dir="next" ' + (currentPage >= totalPages ? 'disabled' : '') + ' style="padding:3px 10px;font-size:12px;font-weight:700" title="الصفحة التالية">التالي ▶</button>'
    +   '</div>' : '')
    + '</div>'
    + '</div>';
}`;

const oldPagFuncStart = 'function renderPaginationBarHTML(currentPage, totalPages, totalCount, pageSize, prefixId){';
const oldPagFuncEnd = 'function downloadReportPrintableHTML(title, innerReportHTML){';
const p1 = app.indexOf(oldPagFuncStart);
const p2 = app.indexOf(oldPagFuncEnd, p1);
if(p1 !== -1 && p2 !== -1){
  app = app.slice(0, p1) + newPaginationFunc + '\n\n' + app.slice(p2);
}

// Update renderExamsTable to render both top & bottom pagination
const oldExamsPagCode = `const examsPagWrap = $('#examsPagWrap');
  if(examsPagWrap) examsPagWrap.innerHTML = renderPaginationBarHTML(examsCurrentPage, totalExamsPages, totalExamsStudentsCount, tablePageSize, 'exams');`;

const newExamsPagCode = `const examsPagTop = $('#examsPagWrapTop') || $('#examsPagWrap');
  const examsPagBottom = $('#examsPagWrapBottom');
  const examsPagHtml = renderPaginationBarHTML(examsCurrentPage, totalExamsPages, totalExamsStudentsCount, tablePageSize, 'exams');
  if(examsPagTop) examsPagTop.innerHTML = examsPagHtml;
  if(examsPagBottom) examsPagBottom.innerHTML = examsPagHtml;`;

if(app.includes(oldExamsPagCode)){
  app = app.replace(oldExamsPagCode, newExamsPagCode);
}

// Update archiveTableHTML to use startIdx for true order rank and top/bottom pagination
const oldArchTableHead = `const archPagHtml = renderPaginationBarHTML(archiveCurrentPage, totalArchPages, totalArchStudentsCount, tablePageSize, 'arch');

  let h = archPagHtml + '<div class="table-wrap" style="margin-top:12px"><table id="archAttendanceTable"><thead><tr>';`;

const newArchTableHead = `const archPagHtml = renderPaginationBarHTML(archiveCurrentPage, totalArchPages, totalArchStudentsCount, tablePageSize, 'arch');
  const archStartIdx = (tablePageSize > 0 && totalArchStudentsCount > 0) ? (archiveCurrentPage - 1) * tablePageSize : 0;

  let h = archPagHtml + '<div class="table-wrap" style="margin-top:12px"><table id="archAttendanceTable"><thead><tr>';`;

if(app.includes(oldArchTableHead)){
  app = app.replace(oldArchTableHead, newArchTableHead);
}

app = app.replace(
  `value="' + (i + 1) + '" data-act="order" data-arch="' + idx + '"`,
  `value="' + (archStartIdx + i + 1) + '" data-act="order" data-arch="' + idx + '"`
);

app = app.replace(
  `h += '</tbody><tfoot id="archTableFoot">';`,
  `h += '</tbody><tfoot id="archTableFoot">';`
);

// Add bottom pagination to archiveTableHTML
app = app.replace(
  `h += '</tfoot></table></div>';
  return h;`,
  `h += '</tfoot></table></div>' + archPagHtml;
  return h;`
);

// Update archiveExamsTableHTML with pagination
const oldArchExamsTable = `function archiveExamsTableHTML(a, idx, filteredStudents){
  const sd = state.settings;
  const exams = a.exams || [];
  const hiddenList = a.hiddenExamStudents || [];
  const students = (filteredStudents || archiveStudents(a)).filter(st => !hiddenList.includes(st.id));

  if(exams.length === 0){
    return '<div class="empty-state" style="padding:40px 10px;text-align:center">'
      + '<h3>📝 لا توجد اختبارات مسجلة في هذا الشهر المؤرشف</h3>'
      + '<p class="muted">يمكنك إضافة اختبارات ورصد درجاتها مباشرة لهذا الشهر دون الحاجة لاستعادته.</p>'
      + '<button class="btn btn-primary" onclick="addExamModal(state.archive[' + idx + '], null, true, ' + idx + ')" style="margin-top:10px">➕ إضافة اختبار جديد</button>'
      + '</div>';
  }

  let h = '<div class="table-wrap" style="margin-top:12px"><table id="archExamsTable"><thead><tr>';`;

const newArchExamsTable = `function archiveExamsTableHTML(a, idx, filteredStudents){
  const sd = state.settings;
  const exams = a.exams || [];
  const hiddenList = a.hiddenExamStudents || [];
  const students = (filteredStudents || archiveStudents(a)).filter(st => !hiddenList.includes(st.id));

  if(exams.length === 0){
    return '<div class="empty-state" style="padding:40px 10px;text-align:center">'
      + '<h3>📝 لا توجد اختبارات مسجلة في هذا الشهر المؤرشف</h3>'
      + '<p class="muted">يمكنك إضافة اختبارات ورصد درجاتها مباشرة لهذا الشهر دون الحاجة لاستعادته.</p>'
      + '<button class="btn btn-primary" onclick="addExamModal(state.archive[' + idx + '], null, true, ' + idx + ')" style="margin-top:10px">➕ إضافة اختبار جديد</button>'
      + '</div>';
  }

  const totalExamsCount = students.length;
  let pagedStudents = students;
  let totalExamsPages = 1;
  if(tablePageSize > 0 && totalExamsCount > tablePageSize){
    totalExamsPages = Math.ceil(totalExamsCount / tablePageSize);
    if(archExamsCurrentPage > totalExamsPages) archExamsCurrentPage = totalExamsPages;
    if(archExamsCurrentPage < 1) archExamsCurrentPage = 1;
    const startIdx = (archExamsCurrentPage - 1) * tablePageSize;
    pagedStudents = students.slice(startIdx, startIdx + tablePageSize);
  } else {
    archExamsCurrentPage = 1;
  }
  const archExamsPagHtml = renderPaginationBarHTML(archExamsCurrentPage, totalExamsPages, totalExamsCount, tablePageSize, 'archExams');
  const startIdx = (tablePageSize > 0 && totalExamsCount > 0) ? (archExamsCurrentPage - 1) * tablePageSize : 0;

  let h = archExamsPagHtml + '<div class="table-wrap" style="margin-top:12px"><table id="archExamsTable"><thead><tr>';`;

if(app.includes(oldArchExamsTable)){
  app = app.replace(oldArchExamsTable, newArchExamsTable);
}

app = app.replace(
  `students.forEach((st, i) => {
    const studentScores = (a.examScores && a.examScores[st.id]) || {};`,
  `pagedStudents.forEach((st, i) => {
    const studentScores = (a.examScores && a.examScores[st.id]) || {};`
);

app = app.replace(
  `<span class="student-num">' + (i + 1) + '.</span> `,
  `<span class="student-num">' + (startIdx + i + 1) + '.</span> `
);

app = app.replace(
  `h += '</tbody></table></div>';
  return h;`,
  `h += '</tbody></table></div>' + archExamsPagHtml;
  return h;`
);

// Add event handlers for pagination navigation and jump
const paginationDelegationCode = `
    // معالجة التنقل بالصفحات وتغيير عدد الصفوف في الجداول الضخمة (v41)
    const navBtn = e.target.closest('.page-nav-btn');
    if(navBtn && !navBtn.disabled){
      const prefix = navBtn.dataset.prefix;
      const dir = navBtn.dataset.dir;
      const delta = (dir === 'next' ? 1 : -1);
      if(prefix === 'lesson'){
        lessonCurrentPage += delta;
        renderLessonDetail();
      } else if(prefix === 'exams'){
        examsCurrentPage += delta;
        const L = curLesson();
        if(L) renderExamsTable(L);
      } else if(prefix === 'arch'){
        archiveCurrentPage += delta;
        if(currentArchiveIdx !== null) renderArchiveDetail(currentArchiveIdx);
      } else if(prefix === 'archExams'){
        archExamsCurrentPage += delta;
        if(currentArchiveIdx !== null) renderArchiveDetail(currentArchiveIdx);
      }
      return;
    }
`;

if(!app.includes('// معالجة التنقل بالصفحات وتغيير عدد الصفوف في الجداول الضخمة')){
  app = app.replace(
    `document.addEventListener('click', (e) => {`,
    `document.addEventListener('click', (e) => {\n` + paginationDelegationCode
  );
}

const paginationChangeCode = `
    // تغيير عدد صفوف الصفحة أو القفز لصفحة محددة (v41)
    const sizeSel = e.target.closest('.page-size-select');
    if(sizeSel){
      tablePageSize = parseInt(sizeSel.value, 10) || 0;
      lessonCurrentPage = 1;
      archiveCurrentPage = 1;
      examsCurrentPage = 1;
      archExamsCurrentPage = 1;
      if(currentArchiveIdx !== null && $('#archiveDetail') && $('#archiveDetail').style.display !== 'none'){
        renderArchiveDetail(currentArchiveIdx);
      } else {
        renderLessonDetail();
      }
      return;
    }
    const jumpSel = e.target.closest('.page-jump-select');
    if(jumpSel){
      const pNum = parseInt(jumpSel.value, 10) || 1;
      const prefix = jumpSel.dataset.prefix;
      if(prefix === 'lesson'){
        lessonCurrentPage = pNum;
        renderLessonDetail();
      } else if(prefix === 'exams'){
        examsCurrentPage = pNum;
        const L = curLesson();
        if(L) renderExamsTable(L);
      } else if(prefix === 'arch'){
        archiveCurrentPage = pNum;
        if(currentArchiveIdx !== null) renderArchiveDetail(currentArchiveIdx);
      } else if(prefix === 'archExams'){
        archExamsCurrentPage = pNum;
        if(currentArchiveIdx !== null) renderArchiveDetail(currentArchiveIdx);
      }
      return;
    }
`;

if(!app.includes('// تغيير عدد صفوف الصفحة أو القفز لصفحة محددة')){
  app = app.replace(
    `document.addEventListener('change', (e) => {`,
    `document.addEventListener('change', (e) => {\n` + paginationChangeCode
  );
}

// Bulk select all checkbox handler update
const bulkSelectAllHandler = `
    if(e.target.id === 'bulkSelectAll' || e.target.id === 'archBulkSelectAll'){
      const isArch = e.target.id === 'archBulkSelectAll';
      const isChecked = e.target.checked;
      const container = isArch ? state.archive[currentArchiveIdx] : curLesson();
      if(container){
        let allSt = isArch ? archiveStudents(container) : (container.students || []);
        const filterQuery = isArch ? archiveGroupFilterQuery : groupFilterQuery;
        if(filterQuery && filterQuery !== '__none__'){
          allSt = allSt.filter(st => st.groupId === filterQuery);
        } else if(filterQuery === '__none__'){
          allSt = allSt.filter(st => !st.groupId);
        }
        allSt.forEach(st => {
          if(isChecked) selectedStudentIds.add(st.id);
          else selectedStudentIds.delete(st.id);
        });
        const cntEl = isArch ? $('#archBulkSelectedCount') : $('#bulkSelectedCount');
        if(cntEl) cntEl.textContent = selectedStudentIds.size;
        $$('.bulk-select-cell input[type=checkbox]').forEach(cb => { cb.checked = isChecked; });
      }
      return;
    }
`;

if(!app.includes("if(e.target.id === 'bulkSelectAll'")){
  app = app.replace(
    `document.addEventListener('change', (e) => {`,
    `document.addEventListener('change', (e) => {\n` + bulkSelectAllHandler
  );
}

// Update changelog with pagination feature
app = app.replace(
  `v40: [`,
  `v40: [
    '📄 عرض الجداول الضخمة عبر التجزئة والتنقل بالصفحات: دعم كامل لأكثر من 1000 طالب مع تجزئة ذكية (25 / 50 / 100 / 200 / عرض الكل) في جداول الحضور والاختبارات الحالية والمؤرشفة وسلاسة تامة بالـ DOM',`
);

fs.writeFileSync('app.js', app, 'utf8');
console.log('app.js successfully updated with large table pagination!');
