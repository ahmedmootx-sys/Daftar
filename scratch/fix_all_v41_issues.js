const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. Fix single dollar bugs in openHiddenStudentsModal & openSmartDropoutHidingModal
code = code.replace(
  `$('.unhide-st-btn').forEach(btn => {`,
  `$$('.unhide-st-btn').forEach(btn => {`
);

code = code.replace(
  `$('.dropout-chk').forEach(cb => { cb.checked = e.target.checked; });`,
  `$$('.dropout-chk').forEach(cb => { cb.checked = e.target.checked; });`
);

code = code.replace(
  `const checkedIds = $('.dropout-chk:checked').map(cb => cb.value);`,
  `const checkedIds = $$('.dropout-chk:checked').map(cb => cb.value);`
);

code = code.replace(
  `$('.dropdown-menu').forEach(m => { m.hidden = true; });\n    sortArchiveMonthByAttendance(idx);`,
  `$$('.dropdown-menu').forEach(m => { m.hidden = true; });\n    sortArchiveMonthByAttendance(idx);`
);

// 2. Rewrite showAnalytics with clean, real-time reactive student filtering
const oldShowAnalyticsStart = `function showAnalytics(students, sessions, records, title, statuses){`;
const oldShowAnalyticsEnd = `/* ---------- التقرير الشامل عبر الشهور المؤرشفة والدرجات (v34) ---------- */`;

const newShowAnalyticsBlock = `function showAnalytics(students, sessions, records, title, statuses){
  const stList = statuses || state.settings.statuses;
  const dated = sessions.filter(s => s.date);
  const minDate = dated.length ? dated.reduce((a,b) => a.date < b.date ? a : b).date : '';
  const maxDate = dated.length ? dated.reduce((a,b) => a.date > b.date ? a : b).date : '';

  let selectedCustomStudentIds = new Set(students.map(st => st.id));

  const filterHTML = dated.length
    ? '<div class="range-filter"><span>📅 فترة التقرير:</span>'
      + '<label>من <input type="date" id="rangeFrom" value="'+minDate+'"></label>'
      + '<label>إلى <input type="date" id="rangeTo" value="'+maxDate+'"></label>'
      + '</div>'
    : '';

  const studentFilterHTML = '<div style="background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:8px 0">'
    + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +   '<label style="font-size:12px;font-weight:700">👥 تضمين الطلاب في التقرير:</label>'
    +   '<select id="rep_student_scope" style="padding:4px 8px;font-size:12px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +     '<option value="all">جميع الطلاب (' + students.length + ')</option>'
    +     '<option value="attended">الطلاب الحاضرون فقط (نسبة > 0%)</option>'
    +     '<option value="regular">الطلاب المنتظمون (نسبة ≥ 50%)</option>'
    +     (selectedStudentIds.size > 0 ? '<option value="current_selection">الطلاب المحددون حالياً (' + selectedStudentIds.size + ')</option>' : '')
    +     '<option value="custom">تحديد مخصص بالأسماء...</option>'
    +   '</select>'
    + '</div>'
    + '<div id="rep_custom_picker_wrap" style="display:none;margin-top:8px;padding-top:8px;border-top:1px dashed var(--border)">'
    +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'
    +     '<span style="font-size:11.5px;font-weight:700;color:var(--primary)">اختر الطلاب المراد تضمينهم في التقرير:</span>'
    +     '<label style="cursor:pointer;font-size:11.5px;font-weight:700"><input type="checkbox" id="chk_picker_all" checked> تحديد / إلغاء الكل</label>'
    +   '</div>'
    +   '<div style="max-height:160px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;padding:2px">'
    +     students.map((st, i) => '<label style="display:flex;align-items:center;gap:6px;padding:4px 8px;background:#fff;border:1px solid var(--border);border-radius:6px;cursor:pointer;font-size:12px">'
    +       '<input type="checkbox" class="rep-custom-st-chk" value="' + st.id + '" checked>'
    +       '<span style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (i + 1) + '. ' + esc(st.name) + '</span>'
    +     '</label>').join('')
    +   '</div>'
    + '</div>'
    + '</div>';

  openModal('📊 تقرير وتحليل ' + title, filterHTML + studentFilterHTML + '<div id="analyticsTableWrap"></div>');
  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  actions.innerHTML =
    '<div style="width:100%;margin-bottom:8px;text-align:right">'
    + '<label class="switch-row" style="font-size:12px;font-weight:700;display:inline-flex;align-items:center;cursor:pointer">'
    +   '<input type="checkbox" id="rep_group_by_groups" style="margin-left:6px">'
    +   '<span>🗂️ تقسيم وترتيب حسب المجموعات في ورقة واحدة</span>'
    + '</label>'
    + '</div>'
    + '<button class="btn btn-outline" id="analyticsCsv">⬇️ Excel (CSV)</button>'
    + '<button class="btn btn-outline" id="analyticsPdf">🖨️ PDF (A4)</button>'
    + '<button class="btn" id="analyticsClose">إغلاق</button>';
  $('#modalBody').appendChild(actions);

  let curSessions = sessions;
  function applyRange(){
    const from = $('#rangeFrom') ? $('#rangeFrom').value : '';
    const to = $('#rangeTo') ? $('#rangeTo').value : '';
    curSessions = sessions.filter(s => {
      if(!s.date) return true;
      if(from && s.date < from) return false;
      if(to && s.date > to) return false;
      return true;
    });

    let targetStudents = students;
    const scope = $('#rep_student_scope') ? $('#rep_student_scope').value : 'all';
    const allRows = computeStats(students, curSessions, records, statuses);
    if(scope === 'attended'){
      targetStudents = allRows.filter(r => r.pct > 0).map(r => r.st);
    } else if(scope === 'regular'){
      targetStudents = allRows.filter(r => r.pct >= 50).map(r => r.st);
    } else if(scope === 'current_selection'){
      targetStudents = students.filter(st => selectedStudentIds.has(st.id));
    } else if(scope === 'custom'){
      targetStudents = students.filter(st => selectedCustomStudentIds.has(st.id));
    }

    const rows = computeStats(targetStudents, curSessions, records, statuses);
    let body = '<div class="table-wrap"><table class="stats-table"><thead><tr><th>الطالب</th>';
    stList.forEach(s => body += '<th>'+esc(s.label)+'</th>');
    body += '<th>نسبة الحضور</th></tr></thead><tbody>';
    rows.forEach(r => {
      body += '<tr><td style="text-align:right;font-weight:700">'+esc(r.st.name)+'</td>';
      stList.forEach(s => body += '<td>'+(r.counts[s.id]||0)+'</td>');
      body += '<td><div class="bar" style="display:inline-block"><i style="width:'+r.pct+'%"></i></div> <b>'+r.pct+'%</b></td></tr>';
    });
    body += '</tbody></table></div>';
    body += '<p class="muted" style="font-size:12px;margin:6px 0 0">الطلاب المعروضون: <b>' + targetStudents.length + '</b> من إجمالي ' + students.length + ' طالب' + (dated.length ? ' · الحصص المحسوبة: ' + curSessions.filter(s => s.date).length + ' من ' + sessions.length : '') + '</p>';
    $('#analyticsTableWrap').innerHTML = body;

    $('#analyticsCsv').onclick = () => { const gMode = $('#rep_group_by_groups') ? $('#rep_group_by_groups').checked : false; exportCSV(targetStudents, curSessions, records, title, statuses, gMode); };
    $('#analyticsPdf').onclick = () => { const gMode = $('#rep_group_by_groups') ? $('#rep_group_by_groups').checked : false; printReport(targetStudents, curSessions, records, title, statuses, gMode); };
  }
  applyRange();
  if($('#rangeFrom')) $('#rangeFrom').onchange = applyRange;
  if($('#rangeTo')) $('#rangeTo').onchange = applyRange;

  const scopeSel = $('#rep_student_scope');
  const customWrap = $('#rep_custom_picker_wrap');
  if(scopeSel){
    scopeSel.onchange = () => {
      if(scopeSel.value === 'custom'){
        if(customWrap) customWrap.style.display = 'block';
      } else {
        if(customWrap) customWrap.style.display = 'none';
      }
      applyRange();
    };
  }

  const chkAll = $('#chk_picker_all');
  if(chkAll){
    chkAll.onchange = (e) => {
      const isChecked = e.target.checked;
      $$('.rep-custom-st-chk').forEach(cb => { cb.checked = isChecked; });
      selectedCustomStudentIds.clear();
      if(isChecked){
        students.forEach(st => selectedCustomStudentIds.add(st.id));
      }
      applyRange();
    };
  }

  $$('.rep-custom-st-chk').forEach(cb => {
    cb.onchange = () => {
      if(cb.checked) selectedCustomStudentIds.add(cb.value);
      else selectedCustomStudentIds.delete(cb.value);
      if(chkAll) chkAll.checked = (selectedCustomStudentIds.size === students.length);
      applyRange();
    };
  });

  $('#analyticsClose').onclick = closeModal;
}

`;

const sIdx1 = code.indexOf(oldShowAnalyticsStart);
const sIdx2 = code.indexOf(oldShowAnalyticsEnd, sIdx1);
if(sIdx1 !== -1 && sIdx2 !== -1){
  code = code.slice(0, sIdx1) + newShowAnalyticsBlock + code.slice(sIdx2);
}

// 3. Rewrite showComprehensiveReport with clean, real-time reactive student filtering & custom picker
const oldCompStart = `function showComprehensiveReport(lesson, initialMode){`;
const oldCompEnd = `function exportComprehensiveCSV(lesson, data, mode, groupByGroups){`;

const newCompBlock = `function showComprehensiveReport(lesson, initialMode){
  const allDates = [];
  state.archive.filter(a => a.lessonId === lesson.id).forEach(a => {
    (a.sessions||[]).forEach(s => { if(s.date) allDates.push(s.date); });
    (a.exams||[]).forEach(ex => { if(ex.date) allDates.push(ex.date); });
  });
  (lesson.sessions||[]).forEach(s => { if(s.date) allDates.push(s.date); });
  (lesson.exams||[]).forEach(ex => { if(ex.date) allDates.push(ex.date); });

  const minDate = allDates.length ? allDates.reduce((a,b) => a < b ? a : b) : '';
  const maxDate = allDates.length ? allDates.reduce((a,b) => a > b ? a : b) : '';
  const hasDates = allDates.length > 0;

  let currentCompMode = initialMode || 'attendance'; // 'attendance' | 'exams' | 'combined'
  const allLessonStudents = lesson.students || [];
  let compCustomStudentIds = new Set(allLessonStudents.map(st => st.id));

  const filterHTML = hasDates
    ? '<div class="range-filter"><span>📅 فترة التقرير:</span>'
      + '<label>من <input type="date" id="compRangeFrom" value="'+minDate+'"></label>'
      + '<label>إلى <input type="date" id="compRangeTo" value="'+maxDate+'"></label>'
      + '</div>'
    : '';

  const modeTabsHTML = '<div class="comp-mode-tabs">'
    + '<button type="button" class="comp-mode-btn' + (currentCompMode === 'attendance' ? ' active' : '') + '" data-mode="attendance">📅 نسب الحضور</button>'
    + '<button type="button" class="comp-mode-btn' + (currentCompMode === 'exams' ? ' active' : '') + '" data-mode="exams">📝 درجات الاختبارات</button>'
    + '<button type="button" class="comp-mode-btn' + (currentCompMode === 'combined' ? ' active' : '') + '" data-mode="combined">📊 عرض مدمج (حضور + اختبارات)</button>'
    + '</div>';

  const studentFilterHTML = '<div style="background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:8px 0">'
    + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +   '<label style="font-size:12px;font-weight:700">👥 تضمين الطلاب في التقرير الشامل:</label>'
    +   '<select id="comp_student_scope" style="padding:4px 8px;font-size:12px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +     '<option value="all">جميع طلاب الدرس (' + allLessonStudents.length + ')</option>'
    +     '<option value="attended">الطلاب الحاضرون فقط (نسبة > 0%)</option>'
    +     '<option value="regular">الطلاب المنتظمون (نسبة ≥ 50%)</option>'
    +     (selectedStudentIds.size > 0 ? '<option value="current_selection">الطلاب المحددون حالياً (' + selectedStudentIds.size + ')</option>' : '')
    +     '<option value="custom">تحديد مخصص بالأسماء...</option>'
    +   '</select>'
    + '</div>'
    + '<div id="comp_custom_picker_wrap" style="display:none;margin-top:8px;padding-top:8px;border-top:1px dashed var(--border)">'
    +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'
    +     '<span style="font-size:11.5px;font-weight:700;color:var(--primary)">اختر الطلاب المراد تضمينهم في التقرير الشامل:</span>'
    +     '<label style="cursor:pointer;font-size:11.5px;font-weight:700"><input type="checkbox" id="chk_comp_picker_all" checked> تحديد / إلغاء الكل</label>'
    +   '</div>'
    +   '<div style="max-height:160px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;padding:2px">'
    +     allLessonStudents.map((st, i) => '<label style="display:flex;align-items:center;gap:6px;padding:4px 8px;background:#fff;border:1px solid var(--border);border-radius:6px;cursor:pointer;font-size:12px">'
    +       '<input type="checkbox" class="comp-custom-st-chk" value="' + st.id + '" checked>'
    +       '<span style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (i + 1) + '. ' + esc(st.name) + '</span>'
    +     '</label>').join('')
    +   '</div>'
    + '</div>'
    + '</div>';

  const groupToggleHTML = (Array.isArray(lesson.groups) && lesson.groups.length > 0)
    ? '<div style="margin:8px 0;padding:6px 10px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px">'
      + '<label class="switch-row" style="font-size:12px;font-weight:700;display:flex;align-items:center;cursor:pointer">'
      +   '<input type="checkbox" id="comp_group_by_groups" style="margin-left:6px">'
      +   '<span>🗂️ تقسيم وترتيب الطلاب حسب مجموعات الدرس في ورقة واحدة (PDF / Excel)</span>'
      + '</label>'
      + '</div>'
    : '';

  openModal('📊 تقرير شامل - ' + esc(lesson.name), filterHTML + modeTabsHTML + studentFilterHTML + groupToggleHTML + '<div id="compTableWrap"></div>');
  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  actions.innerHTML = '<button class="btn btn-outline" id="compCsv">⬇️ Excel (CSV)</button><button class="btn btn-primary" id="compPdf">📄 حفظ كـ PDF / طباعة A4</button><button class="btn btn-outline" id="compDownloadHtml" title="تنزيل نسخة ويب للطباعة جاهزة للمطبعة">📥 تنزيل للطباعة (للمطبعة)</button><button class="btn" id="compClose">إغلاق</button>';
  $('#modalBody').appendChild(actions);

  let curData = null;
  let activeFilteredData = null;

  function applyRange(){
    const from = $('#compRangeFrom') ? $('#compRangeFrom').value : '';
    const to = $('#compRangeTo') ? $('#compRangeTo').value : '';
    curData = comprehensiveData(lesson, from, to);
    if(!curData){
      $('#compTableWrap').innerHTML = '<p class="muted">لا توجد شهور مؤرشفة ولا حصص أو اختبارات في هذه الفترة.</p>';
      return;
    }
    let { months, rows } = curData;
    const compScope = $('#comp_student_scope') ? $('#comp_student_scope').value : 'all';
    if(compScope === 'attended'){
      rows = rows.filter(r => r.pct > 0 || (r.totExamPct !== null && r.totExamPct > 0));
    } else if(compScope === 'regular'){
      rows = rows.filter(r => r.pct >= 50);
    } else if(compScope === 'current_selection'){
      rows = rows.filter(r => selectedStudentIds.has(r.st.id));
    } else if(compScope === 'custom'){
      rows = rows.filter(r => compCustomStudentIds.has(r.st.id));
    }

    activeFilteredData = { months, rows, range: curData.range };

    let t = '<div class="table-wrap" style="max-height:55vh;overflow:auto"><table class="stats-table comp-table"><thead><tr><th class="sticky-col">الطالب</th>';
    months.forEach(a => t += '<th>' + a.monthNumber + '/' + a.year + '</th>');
    
    if(currentCompMode === 'attendance'){
      t += '<th>النسبة الكلية</th></tr></thead><tbody>';
      rows.forEach(r => {
        t += '<tr><td class="sticky-col"><span class="comp-st-name">' + esc(r.st.name) + '</span><span class="comp-st-phone">' + esc(localPhone(r.st.phone)) + '</span></td>';
        r.per.forEach(p => t += '<td><span class="comp-count">' + p.done + '/' + p.total + '</span><b>' + p.pct + '%</b></td>');
        t += '<td><b>' + r.pct + '%</b></td></tr>';
      });
    } else if(currentCompMode === 'exams'){
      t += '<th>متوسط الاختبارات</th></tr></thead><tbody>';
      rows.forEach(r => {
        t += '<tr><td class="sticky-col"><span class="comp-st-name">' + esc(r.st.name) + '</span><span class="comp-st-phone">' + esc(localPhone(r.st.phone)) + '</span></td>';
        r.per.forEach(p => {
          if(p.isHiddenFromExams){
            t += '<td><span class="muted" style="font-size:10px">🚫 مستبعد</span></td>';
          } else if(p.examAvgPct !== null){
            const clr = p.examAvgPct >= 50 ? '#15803d' : '#b91c1c';
            t += '<td><span class="comp-count">' + p.examCount + ' اختبار</span><b style="color:' + clr + '">' + p.examAvgPct + '%</b></td>';
          } else {
            t += '<td><span class="muted">-</span></td>';
          }
        });
        const totClr = r.totExamPct !== null ? (r.totExamPct >= 50 ? '#15803d' : '#b91c1c') : 'var(--muted)';
        t += '<td><b style="color:' + totClr + '">' + (r.totExamPct !== null ? r.totExamPct + '%' : '-') + '</b></td></tr>';
      });
    } else { // combined
      t += '<th>الإجمالي (حضور / اختبارات)</th></tr></thead><tbody>';
      rows.forEach(r => {
        t += '<tr><td class="sticky-col"><span class="comp-st-name">' + esc(r.st.name) + '</span><span class="comp-st-phone">' + esc(localPhone(r.st.phone)) + '</span></td>';
        r.per.forEach(p => {
          const exText = p.isHiddenFromExams ? '<span class="muted" style="font-size:10px">🚫 مستبعد</span>' : (p.examAvgPct !== null ? '<b style="color:' + (p.examAvgPct >= 50 ? '#15803d' : '#b91c1c') + '">' + p.examAvgPct + '%</b>' : '<span class="muted">-</span>');
          t += '<td>'
            + '<div class="comp-combined-cell">'
            +   '<span class="comp-comb-att"><span class="comp-count">' + p.done + '/' + p.total + '</span><b>' + p.pct + '%</b></span>'
            +   '<span class="comp-comb-exam">' + exText + '</span>'
            + '</div>'
            + '</td>';
        });
        const combExamText = r.totExamPct !== null ? (r.totExamPct >= 50 ? '#15803d' : '#b91c1c') : 'var(--muted)';
        t += '<td>'
          + '<div class="comp-combined-cell">'
          +   '<span class="comp-comb-att"><b>' + r.pct + '%</b></span>'
          +   '<span class="comp-comb-exam"><b style="color:' + combExamText + '">' + (r.totExamPct !== null ? r.totExamPct + '%' : '-') + '</b></span>'
          + '</div>'
          + '</td></tr>';
      });
    }
    t += '</tbody></table></div>';
    t += '<p class="muted" style="font-size:12px;margin:6px 0 0">الطلاب المعروضون: <b>' + rows.length + '</b> من إجمالي ' + allLessonStudents.length + ' طالب</p>';
    $('#compTableWrap').innerHTML = t;
  }
  applyRange();

  $$('.comp-mode-btn').forEach(btn => {
    btn.onclick = () => {
      $$('.comp-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentCompMode = btn.dataset.mode;
      applyRange();
    };
  });

  if($('#compRangeFrom')) $('#compRangeFrom').onchange = applyRange;
  if($('#compRangeTo')) $('#compRangeTo').onchange = applyRange;

  const compScopeSel = $('#comp_student_scope');
  const compCustomWrap = $('#comp_custom_picker_wrap');
  if(compScopeSel){
    compScopeSel.onchange = () => {
      if(compScopeSel.value === 'custom'){
        if(compCustomWrap) compCustomWrap.style.display = 'block';
      } else {
        if(compCustomWrap) compCustomWrap.style.display = 'none';
      }
      applyRange();
    };
  }

  const compChkAll = $('#chk_comp_picker_all');
  if(compChkAll){
    compChkAll.onchange = (e) => {
      const isChecked = e.target.checked;
      $$('.comp-custom-st-chk').forEach(cb => { cb.checked = isChecked; });
      compCustomStudentIds.clear();
      if(isChecked){
        allLessonStudents.forEach(st => compCustomStudentIds.add(st.id));
      }
      applyRange();
    };
  }

  $$('.comp-custom-st-chk').forEach(cb => {
    cb.onchange = () => {
      if(cb.checked) compCustomStudentIds.add(cb.value);
      else compCustomStudentIds.delete(cb.value);
      if(compChkAll) compChkAll.checked = (compCustomStudentIds.size === allLessonStudents.length);
      applyRange();
    };
  });

  $('#compCsv').onclick = () => {
    const isGrouped = $('#comp_group_by_groups') ? $('#comp_group_by_groups').checked : false;
    if(activeFilteredData) exportComprehensiveCSV(lesson, activeFilteredData, currentCompMode, isGrouped);
  };
  $('#compPdf').onclick = () => {
    const isGrouped = $('#comp_group_by_groups') ? $('#comp_group_by_groups').checked : false;
    if(activeFilteredData) printComprehensiveReport(lesson, activeFilteredData, currentCompMode, isGrouped);
  };
  if($('#compDownloadHtml')){
    $('#compDownloadHtml').onclick = () => {
      if(!activeFilteredData) return;
      downloadComprehensivePrintableHTML(lesson, activeFilteredData, currentCompMode);
    };
  }
  $('#compClose').onclick = closeModal;
}

`;

const cIdx1 = code.indexOf(oldCompStart);
const cIdx2 = code.indexOf(oldCompEnd, cIdx1);
if(cIdx1 !== -1 && cIdx2 !== -1){
  code = code.slice(0, cIdx1) + newCompBlock + code.slice(cIdx2);
}

fs.writeFileSync('app.js', code, 'utf8');
console.log('All v41 issues successfully patched.');
