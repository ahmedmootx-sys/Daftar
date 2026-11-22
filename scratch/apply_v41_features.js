const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. Bump version and add Changelog v41
code = code.replace(
  `const APP_VERSION = 'v40';`,
  `const APP_VERSION = 'v41';`
);

const v41Changelog = `  v41: [
    '🔢 كتابة عدد صفوف الصفحة يدوياً: إمكانية كتابة أي رقم مخصص لعدد الطلاب المعروضين في الصفحة الواحدة في الدروس التي تزيد عن 25 طالباً',
    '📊 تقارير مخصصة لطلاب محددين (شهري وشامل): خيارات فلترة ذكية لإنشاء وتصدير تقرير الشهر والتقرير الشامل للحاضرين فقط أو اختيار وتحديد طلاب معينين بالاسم (PDF / Excel) في الدروس والشهور المؤرشفة',
    '🚫 حجب الطلاب المنقطعين عن الحضور: إمكانية حجب وإخفاء الطلاب الذين انقطعوا أو لم يحضروا لفترات طويلة عبر الشهور الماضية، لعزلهم عن المراسلة الجماعية والجداول، مع زر إدارة واستعادة مخصص'
  ],`;

code = code.replace(`const CHANGELOG = {\n  v40: [`, `const CHANGELOG = {\n${v41Changelog}\n  v40: [`);

// 2. Update renderPaginationBarHTML with custom page size input and threshold > 25
const newPaginationFunc = `function renderPaginationBarHTML(currentPage, totalPages, totalCount, pageSize, prefixId){
  if(totalCount <= 25) return '';
  const startIdx = (pageSize > 0 && totalCount > 0) ? (currentPage - 1) * pageSize + 1 : (totalCount > 0 ? 1 : 0);
  const endIdx = (pageSize > 0 && totalCount > 0) ? Math.min(totalCount, currentPage * pageSize) : totalCount;

  let pageOptions = '';
  if(totalPages > 1){
    for(let p = 1; p <= totalPages; p++){
      pageOptions += '<option value="' + p + '"' + (p === currentPage ? ' selected' : '') + '>صفحة ' + p + ' من ' + totalPages + '</option>';
    }
  }

  const currentSizeVal = (pageSize > 0) ? pageSize : totalCount;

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
    +     '<span style="font-size:11px;color:var(--muted)">أو مخصص:</span>'
    +     '<input type="number" class="page-size-custom-input" data-prefix="' + prefixId + '" min="1" max="' + totalCount + '" value="' + currentSizeVal + '" style="width:65px;padding:3px 6px;text-align:center;font-weight:700;border:1px solid var(--border);border-radius:6px;font-size:11.5px" title="اكتب عدد الطلاب واضغط Enter">'
    +     '<span style="font-size:11px;font-weight:700">طالب</span>'
    +   '</div>'
    +   (totalPages > 1 ? '<div style="display:flex;align-items:center;gap:4px">'
    +     '<button class="btn btn-outline btn-sm page-nav-btn" data-prefix="' + prefixId + '" data-dir="prev" ' + (currentPage <= 1 ? 'disabled' : '') + ' style="padding:3px 10px;font-size:12px;font-weight:700" title="الصفحة السابقة">◀ السابق</button>'
    +     '<select class="page-jump-select" data-prefix="' + prefixId + '" style="padding:3px 8px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">' + pageOptions + '</select>'
    +     '<button class="btn btn-outline btn-sm page-nav-btn" data-prefix="' + prefixId + '" data-dir="next" ' + (currentPage >= totalPages ? 'disabled' : '') + ' style="padding:3px 10px;font-size:12px;font-weight:700" title="الصفحة التالية">التالي ▶</button>'
    +   '</div>' : '')
    + '</div>'
    + '</div>';
}`;

const pStart = code.indexOf('function renderPaginationBarHTML(');
const pEnd = code.indexOf('function downloadReportPrintableHTML(', pStart);
if(pStart !== -1 && pEnd !== -1){
  code = code.slice(0, pStart) + newPaginationFunc + '\n\n' + code.slice(pEnd);
}

// 3. Normalize hiddenStudents in lessons and archive
code = code.replace(
  `hiddenExamStudents: Array.isArray(L.hiddenExamStudents) ? L.hiddenExamStudents : [],`,
  `hiddenExamStudents: Array.isArray(L.hiddenExamStudents) ? L.hiddenExamStudents : [],
        hiddenStudents: Array.isArray(L.hiddenStudents) ? L.hiddenStudents : [],`
);

code = code.replace(
  `hiddenExamStudents: [],`,
  `hiddenExamStudents: [],\n      hiddenStudents: [],`
);

code = code.replace(
  `if(!Array.isArray(L.hiddenExamStudents)) L.hiddenExamStudents = [];`,
  `if(!Array.isArray(L.hiddenExamStudents)) L.hiddenExamStudents = [];\n    if(!Array.isArray(L.hiddenStudents)) L.hiddenStudents = [];`
);

code = code.replace(
  `hiddenExamStudents: Array.isArray(a.hiddenExamStudents) ? a.hiddenExamStudents : [],`,
  `hiddenExamStudents: Array.isArray(a.hiddenExamStudents) ? a.hiddenExamStudents : [],
      hiddenStudents: Array.isArray(a.hiddenStudents) ? a.hiddenStudents : [],`
);

// 4. Exclude hidden students in renderLessonDetail & sequential messaging
code = code.replace(
  `let students = L.students;`,
  `if(!Array.isArray(L.hiddenStudents)) L.hiddenStudents = [];
  const hiddenStudentList = L.hiddenStudents || [];
  const hiddenBtn = $('#hiddenStudentsBtn');
  if(hiddenBtn){
    if(hiddenStudentList.length > 0){
      hiddenBtn.style.display = 'inline-flex';
      const countEl = $('#hiddenCount');
      if(countEl) countEl.textContent = hiddenStudentList.length;
    } else {
      hiddenBtn.style.display = 'none';
    }
  }
  let students = L.students.filter(st => !hiddenStudentList.includes(st.id));`
);

// Exclude in openSequentialMessagingModal
code = code.replace(
  `sources.push({
      id: 'lesson_' + l.id,
      type: 'lesson',
      name: l.name,
      label: '📚 درس: ' + l.name + ' (الشهر الحالي ' + l.monthNumber + '/' + l.year + ')',
      studentCount: (l.students || []).length,
      raw: l
    });`,
  `const activeStudents = (l.students || []).filter(st => !(l.hiddenStudents || []).includes(st.id));
    sources.push({
      id: 'lesson_' + l.id,
      type: 'lesson',
      name: l.name,
      label: '📚 درس: ' + l.name + ' (الشهر الحالي ' + l.monthNumber + '/' + l.year + ')',
      studentCount: activeStudents.length,
      raw: { ...l, students: activeStudents }
    });`
);

// Exclude in archive openSequentialMessagingModal source
code = code.replace(
  `sources.push({
      id: 'arch_' + a.id,
      type: 'archive',
      name: a.lessonName + ' (' + a.monthNumber + '/' + a.year + ')',
      label: '🏛️ أرشيف: ' + a.lessonName + ' (شهر ' + a.monthNumber + '/' + a.year + ')',
      studentCount: (a.students || []).length,
      raw: a
    });`,
  `const activeArchSt = (a.students || []).filter(st => !(a.hiddenStudents || []).includes(st.id));
    sources.push({
      id: 'arch_' + a.id,
      type: 'archive',
      name: a.lessonName + ' (' + a.monthNumber + '/' + a.year + ')',
      label: '🏛️ أرشيف: ' + a.lessonName + ' (شهر ' + a.monthNumber + '/' + a.year + ')',
      studentCount: activeArchSt.length,
      raw: { ...a, students: activeArchSt }
    });`
);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Part 1 applied successfully.');
