const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. Add Smart Dropout Hiding & Hidden Students Manager
const hiddenStudentsModule = `
/* =====================================================================
   v41: إدارة وحجب الطلاب المنقطعين عن الحضور (Smart Dropout Hiding)
   ===================================================================== */
function getStudentOverallAttendance(studentId, lessonId){
  const lid = lessonId;
  let totalAttended = 0, totalSessions = 0;
  const targetArchs = (state.archive || []).filter(a => a.lessonId === lid || a.id === lid);
  targetArchs.forEach(a => {
    const ps = pastSessions(a.sessions || []);
    totalSessions += ps.length;
    const recs = (a.records && a.records[studentId]) || {};
    ps.forEach(s => {
      const rec = recs[s.id] || {};
      if(isPresentStatus(rec.status, effectiveStatuses(a))) totalAttended++;
    });
  });
  const curL = state.lessons.find(x => x.id === lid);
  if(curL){
    const ps = pastSessions(curL.sessions || []);
    totalSessions += ps.length;
    const recs = (curL.records && curL.records[studentId]) || {};
    ps.forEach(s => {
      const rec = recs[s.id] || {};
      if(isPresentStatus(rec.status, effectiveStatuses(curL))) totalAttended++;
    });
  }
  const pct = totalSessions > 0 ? Math.round((totalAttended / totalSessions) * 100) : 0;
  return { totalAttended, totalSessions, pct, archiveMonthCount: targetArchs.length };
}

function openHiddenStudentsModal(lesson, isArchive = false, archIdx = null){
  if(!lesson) return;
  if(!Array.isArray(lesson.hiddenStudents)) lesson.hiddenStudents = [];
  const hiddenIds = lesson.hiddenStudents;
  const allStudents = lesson.students || [];
  const hiddenStudents = allStudents.filter(st => hiddenIds.includes(st.id));

  let listHtml = '';
  if(hiddenStudents.length === 0){
    listHtml = '<div class="empty-state" style="padding:30px 10px;text-align:center"><p class="muted">لا يوجد طلاب محجوبون في هذا الدرس حالياً.</p></div>';
  } else {
    listHtml = '<div style="max-height:340px;overflow-y:auto;padding:2px;display:flex;flex-direction:column;gap:8px">'
      + hiddenStudents.map((st, i) => {
        const stats = getStudentOverallAttendance(st.id, lesson.lessonId || lesson.id);
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#f8fafc;border:1px solid var(--border);border-radius:8px;flex-wrap:wrap;gap:8px">'
          + '<div>'
          +   '<div style="font-weight:700;font-size:13.5px">' + (i + 1) + '. ' + esc(st.name) + '</div>'
          +   '<div style="font-size:11px;color:var(--muted);margin-top:2px">📱 ' + esc(localPhone(st.phone)) + ' · نسبة الحضور الكلية عبر الشهور: <b style="color:' + (stats.pct >= 50 ? '#15803d' : '#b91c1c') + '">' + stats.pct + '% (' + stats.totalAttended + '/' + stats.totalSessions + ')</b></div>'
          + '</div>'
          + '<button class="btn btn-outline btn-sm unhide-st-btn" data-id="' + st.id + '" style="color:#15803d;border-color:#86efac;font-weight:700">✅ استعادة للجدول</button>'
          + '</div>';
      }).join('')
      + '</div>';
  }

  const modalHtml = '<div style="text-align:right;direction:rtl">'
    + '<p class="muted" style="margin-top:0;font-size:12.5px;line-height:1.6">'
    +   '💡 الطلاب المحجوبون يتم إخفاؤهم من جدول الحضور والمراسلة الجماعية حتى لا يشغلوا مساحة أو يتم إرسال رسائل لهم بالخطأ، مع إمكانية استعادتهم في أي وقت.'
    + '</p>'
    + '<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">'
    +   '<button class="btn btn-primary btn-sm" id="btn_smart_dropout_hide" style="font-size:12px;font-weight:700">⚡ حجب ذكي للمنقطعين عن الشهور السابقة</button>'
    +   (hiddenStudents.length > 0 ? '<button class="btn btn-outline btn-sm" id="btn_unhide_all" style="font-size:12px;font-weight:700;color:#15803d">✅ استعادة الكل للجدول</button>' : '')
    + '</div>'
    + listHtml
    + '<div class="modal-actions" style="margin-top:14px">'
    +   '<button class="btn" id="btn_hidden_close">إغلاق</button>'
    + '</div>'
    + '</div>';

  openModal('🚫 إدارة الطلاب المحجوبين (' + hiddenStudents.length + ' طالب)', modalHtml);

  $$('.unhide-st-btn').forEach(btn => {
    btn.onclick = () => {
      const sid = btn.dataset.id;
      lesson.hiddenStudents = (lesson.hiddenStudents || []).filter(x => x !== sid);
      saveState();
      if(isArchive && archIdx !== null) renderArchiveDetail(archIdx);
      else renderLessonDetail();
      openHiddenStudentsModal(lesson, isArchive, archIdx);
      showToastMessage('✅ تم استعادة الطالب للجدول بنجاح.');
    };
  });

  if($('#btn_unhide_all')){
    $('#btn_unhide_all').onclick = () => {
      if(!window.confirm('هل تريد استعادة جميع الطلاب المحجوبين إلى الجدول؟')) return;
      lesson.hiddenStudents = [];
      saveState();
      if(isArchive && archIdx !== null) renderArchiveDetail(archIdx);
      else renderLessonDetail();
      closeModal();
      showToastMessage('✅ تم استعادة جميع الطلاب للجدول بنجاح.');
    };
  }

  if($('#btn_smart_dropout_hide')){
    $('#btn_smart_dropout_hide').onclick = () => {
      openSmartDropoutHidingModal(lesson, isArchive, archIdx);
    };
  }

  if($('#btn_hidden_close')) $('#btn_hidden_close').onclick = closeModal;
}

function openSmartDropoutHidingModal(lesson, isArchive = false, archIdx = null){
  if(!lesson) return;
  const allStudents = lesson.students || [];
  if(!Array.isArray(lesson.hiddenStudents)) lesson.hiddenStudents = [];

  let candidates = allStudents.map(st => {
    const stats = getStudentOverallAttendance(st.id, lesson.lessonId || lesson.id);
    const isAlreadyHidden = lesson.hiddenStudents.includes(st.id);
    return { student: st, stats, isAlreadyHidden };
  });

  function renderCandidates(thresholdPct){
    const filtered = candidates.filter(c => !c.isAlreadyHidden && c.stats.totalSessions > 0 && c.stats.pct <= thresholdPct);
    const listWrap = $('#dropout_candidates_list');
    if(!listWrap) return;
    if(filtered.length === 0){
      listWrap.innerHTML = '<div class="empty-state" style="padding:20px 10px;text-align:center"><p class="muted">لا يوجد طلاب تنطبق عليهم نسبة الحضور المحددة (أقل من أو تساوي ' + thresholdPct + '% عبر كافة الشهور).</p></div>';
      if($('#btn_apply_smart_hide')) $('#btn_apply_smart_hide').disabled = true;
      return;
    }
    if($('#btn_apply_smart_hide')) $('#btn_apply_smart_hide').disabled = false;
    listWrap.innerHTML = '<div style="display:flex;flex-direction:column;gap:6px">'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:var(--text);margin-bottom:4px">'
      +   '<span>تم العثور على <b>' + filtered.length + '</b> طالب منقطع:</span>'
      +   '<label style="cursor:pointer;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="chk_sel_all_dropouts" checked> تحديد الكل</label>'
      + '</div>'
      + filtered.map(c => {
        return '<label style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:#fff;border:1px solid var(--border);border-radius:6px;cursor:pointer">'
          + '<div style="display:flex;align-items:center;gap:8px">'
          +   '<input type="checkbox" class="dropout-chk" value="' + c.student.id + '" checked>'
          +   '<div>'
          +     '<span style="font-weight:700;font-size:13px">' + esc(c.student.name) + '</span>'
          +     '<span style="font-size:11px;color:var(--muted);margin-right:8px">📱 ' + esc(localPhone(c.student.phone)) + '</span>'
          +   '</div>'
          + '</div>'
          + '<span style="font-size:11.5px;font-weight:800;color:#b91c1c;background:#fee2e2;padding:2px 8px;border-radius:999px">' + c.stats.pct + '% حضور (' + c.stats.totalAttended + '/' + c.stats.totalSessions + ' حصة)</span>'
          + '</label>';
      }).join('')
      + '</div>';

    const chkAll = $('#chk_sel_all_dropouts');
    if(chkAll){
      chkAll.onchange = (e) => {
        $$('.dropout-chk').forEach(cb => { cb.checked = e.target.checked; });
      };
    }
  }

  const modalHtml = '<div style="text-align:right;direction:rtl">'
    + '<p style="font-size:13px;line-height:1.6;color:var(--text);margin-top:0">'
    +   '⚡ يقوم الحجب الذكي بحساب نسبة حضور كل طالب <b>عبر كافة الشهور الماضية والحالية</b> لعزل الطلاب المنقطعين عن الحضور نهائياً.'
    + '</p>'
    + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;padding:8px 10px;background:#f8fafc;border:1px solid var(--border);border-radius:8px;flex-wrap:wrap">'
    +   '<label style="font-size:12px;font-weight:700">حجب الطلاب بنسبة حضور أقل من أو تساوي:</label>'
    +   '<select id="sel_dropout_threshold" style="padding:4px 10px;font-size:12px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +     '<option value="0">0% (لم يحضر أي حصة نهائياً)</option>'
    +     '<option value="15" selected>15% فأقل (حضور نادر جداً)</option>'
    +     '<option value="25">25% فأقل (حضور ربع الحصص فقط)</option>'
    +     '<option value="40">40% فأقل</option>'
    +   '</select>'
    + '</div>'
    + '<div id="dropout_candidates_list" style="max-height:300px;overflow-y:auto;padding:2px"></div>'
    + '<div class="modal-actions" style="margin-top:16px">'
    +   '<button class="btn btn-primary" id="btn_apply_smart_hide" style="background:#b91c1c;border-color:#b91c1c">🚫 حجب الطلاب المحددين</button>'
    +   '<button class="btn btn-outline" id="btn_cancel_smart_hide">إلغاء</button>'
    + '</div>'
    + '</div>';

  openModal('⚡ الحجب الذكي للمنقطعين عن الحضور', modalHtml);
  renderCandidates(15);

  const selThresh = $('#sel_dropout_threshold');
  if(selThresh){
    selThresh.onchange = (e) => {
      renderCandidates(parseInt(e.target.value, 10) || 0);
    };
  }

  $('#btn_apply_smart_hide').onclick = () => {
    const checkedIds = $$('.dropout-chk:checked').map(cb => cb.value);
    if(checkedIds.length === 0){
      alert('يرجى تحديد طالب واحد على الأقل لحجبه.');
      return;
    }
    checkedIds.forEach(id => {
      if(!lesson.hiddenStudents.includes(id)) lesson.hiddenStudents.push(id);
    });
    saveState();
    if(isArchive && archIdx !== null) renderArchiveDetail(archIdx);
    else renderLessonDetail();
    closeModal();
    showToastMessage('🚫 تم حجب ' + checkedIds.length + ' طالب منقطع بنجاح.');
  };

  $('#btn_cancel_smart_hide').onclick = () => openHiddenStudentsModal(lesson, isArchive, archIdx);
}
`;

if(!code.includes('function openHiddenStudentsModal(')){
  code = code.replace(
    '/* =====================================================================\n   v30: المتغيرات العامة والدوال الجديدة',
    hiddenStudentsModule + '\n/* =====================================================================\n   v30: المتغيرات العامة والدوال الجديدة'
  );
}

// 2. Add student selection & filtering to showAnalytics (تقرير الشهر)
const oldShowAnalytics = `function showAnalytics(students, sessions, records, title, statuses){
  const stList = statuses || state.settings.statuses;
  const dated = sessions.filter(s => s.date);
  const minDate = dated.length ? dated.reduce((a,b) => a.date < b.date ? a : b).date : '';
  const maxDate = dated.length ? dated.reduce((a,b) => a.date > b.date ? a : b).date : '';

  const filterHTML = dated.length
    ? '<div class="range-filter"><span>📅 فترة التقرير:</span>'
      + '<label>من <input type="date" id="rangeFrom" value="'+minDate+'"></label>'
      + '<label>إلى <input type="date" id="rangeTo" value="'+maxDate+'"></label>'
      + '</div>'
    : '';

  openModal('📊 تحليل ' + title, filterHTML + '<div id="analyticsTableWrap"></div>');`;

const newShowAnalytics = `function showAnalytics(students, sessions, records, title, statuses){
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

  const studentFilterHTML = '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px;margin:8px 0;flex-wrap:wrap">'
    + '<label style="font-size:12px;font-weight:700">👥 تضمين الطلاب في التقرير:</label>'
    + '<select id="rep_student_scope" style="padding:4px 8px;font-size:12px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +   '<option value="all">جميع الطلاب (' + students.length + ')</option>'
    +   '<option value="attended">الطلاب الحاضرون فقط (نسبة > 0%)</option>'
    +   '<option value="regular">الطلاب المنتظمون (نسبة ≥ 50%)</option>'
    +   (selectedStudentIds.size > 0 ? '<option value="current_selection">الطلاب المحددون حالياً (' + selectedStudentIds.size + ')</option>' : '')
    +   '<option value="custom">تحديد مخصص بالأسماء...</option>'
    + '</select>'
    + '<button class="btn btn-outline btn-sm" id="btn_pick_rep_students" style="display:none;padding:2px 8px;font-size:11.5px;font-weight:700">✏️ اختيار الأسماء (<span id="rep_picked_count">' + students.length + '</span>)</button>'
    + '</div>';

  openModal('📊 تقرير وتحليل ' + title, filterHTML + studentFilterHTML + '<div id="analyticsTableWrap"></div>');`;

code = code.replace(oldShowAnalytics, newShowAnalytics);

// Update applyRange inside showAnalytics to filter students dynamically
const oldApplyRangeBody = `const rows = computeStats(students, curSessions, records, statuses);
    let body = '<div class="table-wrap"><table class="stats-table"><thead><tr><th>الطالب</th>';
    stList.forEach(s => body += '<th>'+esc(s.label)+'</th>');
    body += '<th>نسبة الحضور</th></tr></thead><tbody>';
    rows.forEach(r => {
      body += '<tr><td style="text-align:right;font-weight:700">'+esc(r.st.name)+'</td>';
      stList.forEach(s => body += '<td>'+(r.counts[s.id]||0)+'</td>');
      body += '<td><div class="bar" style="display:inline-block"><i style="width:'+r.pct+'%"></i></div> <b>'+r.pct+'%</b></td></tr>';
    });
    body += '</tbody></table></div>';
    if(dated.length){
      const shown = curSessions.filter(s => s.date).length;
      body += '<p class="muted" style="font-size:12px;margin:6px 0 0">الحصص المحسوبة: ' + shown + ' من ' + sessions.length + '</p>';
    }
    $('#analyticsTableWrap').innerHTML = body;
  }
  applyRange();
  if($('#rangeFrom')) $('#rangeFrom').onchange = applyRange;
  if($('#rangeTo')) $('#rangeTo').onchange = applyRange;

  $('#analyticsCsv').onclick = () => { const gMode = $('#rep_group_by_groups') ? $('#rep_group_by_groups').checked : false; exportCSV(students, curSessions, records, title, statuses, gMode); };
  $('#analyticsPdf').onclick = () => { const gMode = $('#rep_group_by_groups') ? $('#rep_group_by_groups').checked : false; printReport(students, curSessions, records, title, statuses, gMode); };`;

const newApplyRangeBody = `let targetStudents = students;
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
  const pickBtn = $('#btn_pick_rep_students');
  if(scopeSel){
    scopeSel.onchange = () => {
      if(scopeSel.value === 'custom'){
        if(pickBtn) pickBtn.style.display = 'inline-flex';
        openCustomStudentPickerModal();
      } else {
        if(pickBtn) pickBtn.style.display = 'none';
        applyRange();
      }
    };
  }

  if(pickBtn) pickBtn.onclick = () => openCustomStudentPickerModal();

  function openCustomStudentPickerModal(){
    const pickerHtml = '<div style="text-align:right;direction:rtl">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      +   '<span style="font-weight:700;font-size:12.5px">حدد الطلاب المراد تضمينهم:</span>'
      +   '<label style="cursor:pointer;font-size:12px"><input type="checkbox" id="chk_picker_all" ' + (selectedCustomStudentIds.size === students.length ? 'checked' : '') + '> تحديد الكل</label>'
      + '</div>'
      + '<div style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding:2px">'
      +   students.map((st, i) => '<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;background:#f8fafc;border:1px solid var(--border);border-radius:6px;cursor:pointer">'
      +     '<input type="checkbox" class="rep-custom-st-chk" value="' + st.id + '" ' + (selectedCustomStudentIds.has(st.id) ? 'checked' : '') + '>'
      +     '<span style="font-weight:700;font-size:12.5px">' + (i + 1) + '. ' + esc(st.name) + '</span>'
      +   '</label>').join('')
      + '</div>'
      + '<div class="modal-actions" style="margin-top:14px">'
      +   '<button class="btn btn-primary" id="btn_save_rep_picker">تأكيد الاختيار</button>'
      + '</div>'
      + '</div>';

    const prevBody = $('#modalBody').innerHTML;
    const prevTitle = $('#modalTitle').textContent;
    openModal('👥 اختيار طلاب التقرير', pickerHtml);

    if($('#chk_picker_all')){
      $('#chk_picker_all').onchange = (e) => {
        $$('.rep-custom-st-chk').forEach(cb => { cb.checked = e.target.checked; });
      };
    }

    $('#btn_save_rep_picker').onclick = () => {
      selectedCustomStudentIds.clear();
      $$('.rep-custom-st-chk:checked').forEach(cb => selectedCustomStudentIds.add(cb.value));
      openModal(prevTitle, prevBody);
      applyRange();
    };
  }`;

code = code.replace(oldApplyRangeBody, newApplyRangeBody);

// 3. Add student filter to showComprehensiveReport
const oldCompGroupToggle = `const groupToggleHTML = (Array.isArray(lesson.groups) && lesson.groups.length > 0)
    ? '<div style="margin:8px 0;padding:6px 10px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px">'
      + '<label class="switch-row" style="font-size:12px;font-weight:700;display:flex;align-items:center;cursor:pointer">'
      +   '<input type="checkbox" id="comp_group_by_groups" style="margin-left:6px">'
      +   '<span>🗂️ تقسيم وترتيب الطلاب حسب مجموعات الدرس في ورقة واحدة (PDF / Excel)</span>'
      + '</label>'
      + '</div>'
    : '';`;

const newCompGroupToggle = `let compCustomStudentIds = new Set((lesson.students || []).map(st => st.id));

  const studentFilterHTML = '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px;margin:8px 0;flex-wrap:wrap">'
    + '<label style="font-size:12px;font-weight:700">👥 تضمين الطلاب في التقرير الشامل:</label>'
    + '<select id="comp_student_scope" style="padding:4px 8px;font-size:12px;font-weight:700;border-radius:6px;border:1px solid var(--border);background:#fff;cursor:pointer">'
    +   '<option value="all">جميع طلاب الدرس (' + (lesson.students || []).length + ')</option>'
    +   '<option value="attended">الطلاب الحاضرون فقط (نسبة > 0%)</option>'
    +   '<option value="regular">الطلاب المنتظمون (نسبة ≥ 50%)</option>'
    +   (selectedStudentIds.size > 0 ? '<option value="current_selection">الطلاب المحددون حالياً (' + selectedStudentIds.size + ')</option>' : '')
    +   '<option value="custom">تحديد مخصص بالأسماء...</option>'
    + '</select>'
    + '<button class="btn btn-outline btn-sm" id="btn_pick_comp_students" style="display:none;padding:2px 8px;font-size:11.5px;font-weight:700">✏️ اختيار الأسماء</button>'
    + '</div>';

  const groupToggleHTML = (Array.isArray(lesson.groups) && lesson.groups.length > 0)
    ? '<div style="margin:8px 0;padding:6px 10px;background:var(--card-bg,#f8fafc);border:1px solid var(--border);border-radius:8px">'
      + '<label class="switch-row" style="font-size:12px;font-weight:700;display:flex;align-items:center;cursor:pointer">'
      +   '<input type="checkbox" id="comp_group_by_groups" style="margin-left:6px">'
      +   '<span>🗂️ تقسيم وترتيب الطلاب حسب مجموعات الدرس في ورقة واحدة (PDF / Excel)</span>'
      + '</label>'
      + '</div>'
    : '';`;

code = code.replace(oldCompGroupToggle, newCompGroupToggle);

// Update openModal in showComprehensiveReport
code = code.replace(
  `openModal('📊 تقرير شامل - ' + esc(lesson.name), filterHTML + modeTabsHTML + groupToggleHTML + '<div id="compTableWrap"></div>');`,
  `openModal('📊 تقرير شامل - ' + esc(lesson.name), filterHTML + modeTabsHTML + studentFilterHTML + groupToggleHTML + '<div id="compTableWrap"></div>');`
);

// Update comp applyRange filtering
const oldCompApplyRangeStart = `const { months, rows } = curData;`;
const newCompApplyRangeStart = `let { months, rows } = curData;
    const compScope = $('#comp_student_scope') ? $('#comp_student_scope').value : 'all';
    if(compScope === 'attended'){
      rows = rows.filter(r => r.pct > 0 || (r.totExamPct !== null && r.totExamPct > 0));
    } else if(compScope === 'regular'){
      rows = rows.filter(r => r.pct >= 50);
    } else if(compScope === 'current_selection'){
      rows = rows.filter(r => selectedStudentIds.has(r.st.id));
    } else if(compScope === 'custom'){
      rows = rows.filter(r => compCustomStudentIds.has(r.st.id));
    }`;

code = code.replace(oldCompApplyRangeStart, newCompApplyRangeStart);

// 4. Custom Page Size input event delegation in app.js
const oldPageChangeCode = `// تغيير عدد صفوف الصفحة أو القفز لصفحة محددة (v41)`;
const newPageChangeCode = `// تغيير عدد صفوف الصفحة أو كتابة رقم مخصص أو القفز لصفحة محددة (v41)
    const customSizeInput = e.target.closest('.page-size-custom-input');
    if(customSizeInput){
      tablePageSize = Math.max(1, parseInt(customSizeInput.value, 10) || 50);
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
    }`;

code = code.replace(oldPageChangeCode, newPageChangeCode + '\n    ' + oldPageChangeCode);

// 5. Add custom page size input Enter key handler in document keydown
const keydownHandler = `
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' && e.target.matches('.page-size-custom-input')){
      e.target.blur();
    }
  });
`;

if(!code.includes("e.target.matches('.page-size-custom-input')")){
  code += '\n' + keydownHandler;
}

// 6. Add Toolbar Button for Hidden Students in renderLessonDetail & index.html
const oldLessonManageMenu = `<button id="lessonStatusesBtn" class="dropdown-item">🏷️ حالات هذا الدرس</button>`;
const newLessonManageMenu = `<button id="lessonStatusesBtn" class="dropdown-item">🏷️ حالات هذا الدرس</button>
            <button id="hiddenStudentsMenuBtn" class="dropdown-item">🚫 إدارة الطلاب المحجوبين</button>
            <button id="smartDropoutHideBtn" class="dropdown-item">⚡ حجب ذكي للمنقطعين</button>`;

if(!code.includes('id="hiddenStudentsMenuBtn"')){
  code = code.replace(oldLessonManageMenu, newLessonManageMenu);
}

// Wire hidden students buttons
const oldHiddenBtnWire = `if($('#hiddenExamStudentsBtn')) $('#hiddenExamStudentsBtn').onclick = () => { const L = curLesson(); if(L) openHiddenExamStudentsModal(L); };`;
const newHiddenBtnWire = `if($('#hiddenExamStudentsBtn')) $('#hiddenExamStudentsBtn').onclick = () => { const L = curLesson(); if(L) openHiddenExamStudentsModal(L); };
  if($('#hiddenStudentsBtn')) $('#hiddenStudentsBtn').onclick = () => { const L = curLesson(); if(L) openHiddenStudentsModal(L); };
  if($('#hiddenStudentsMenuBtn')) $('#hiddenStudentsMenuBtn').onclick = () => { const L = curLesson(); if(L) openHiddenStudentsModal(L); };
  if($('#smartDropoutHideBtn')) $('#smartDropoutHideBtn').onclick = () => { const L = curLesson(); if(L) openSmartDropoutHidingModal(L); };`;

code = code.replace(oldHiddenBtnWire, newHiddenBtnWire);

// Add button to Student Profile card
const oldProfilePersonal = `if(student.address) personalHTML += '<div class="profile-row"><span class="profile-label">📍 السكن / العنوان</span><span class="profile-val">' + esc(student.address) + '</span></div>';`;
const newProfilePersonal = `if(student.address) personalHTML += '<div class="profile-row"><span class="profile-label">📍 السكن / العنوان</span><span class="profile-val">' + esc(student.address) + '</span></div>';
  const isHidden = (lesson.hiddenStudents || []).includes(student.id);
  personalHTML += '<div class="profile-row"><span class="profile-label">🚫 حالة الطالب</span><span class="profile-val">'
    + '<button class="btn btn-outline btn-sm" id="prof_toggle_hide" style="font-size:11.5px;font-weight:700;' + (isHidden ? 'color:#15803d;border-color:#86efac' : 'color:#b91c1c;border-color:#fca5a5') + '">'
    +   (isHidden ? '✅ إلغاء الحجب واستعادة للجدول' : '🚫 حجب الطالب من الجدول والمراسلة')
    + '</button></span></div>';`;

code = code.replace(oldProfilePersonal, newProfilePersonal);

const oldProfModalEnd = `$('#st_close').onclick = closeModal;
}`;
const newProfModalEnd = `if($('#prof_toggle_hide')){
    $('#prof_toggle_hide').onclick = () => {
      if(!Array.isArray(lesson.hiddenStudents)) lesson.hiddenStudents = [];
      if(lesson.hiddenStudents.includes(student.id)){
        lesson.hiddenStudents = lesson.hiddenStudents.filter(x => x !== student.id);
        showToastMessage('✅ تم استعادة الطالب للجدول.');
      } else {
        lesson.hiddenStudents.push(student.id);
        showToastMessage('🚫 تم حجب الطالب من الجدول والمراسلة.');
      }
      saveState();
      closeModal();
      renderLessonDetail();
    };
  }
  $('#st_close').onclick = closeModal;
}`;

code = code.replace(oldProfModalEnd, newProfModalEnd);

// In archive manage menu
const oldArchManageItems = `<button id="archStatusesBtn" class="dropdown-item">🏷️ حالات هذا الشهر</button>`;
const newArchManageItems = `<button id="archStatusesBtn" class="dropdown-item">🏷️ حالات هذا الشهر</button>
      <button id="archHiddenStudentsBtn" class="dropdown-item">🚫 إدارة الطلاب المحجوبين</button>
      <button id="archSmartDropoutBtn" class="dropdown-item">⚡ حجب ذكي للمنقطعين</button>`;

if(!code.includes('id="archHiddenStudentsBtn"')){
  code = code.replace(oldArchManageItems, newArchManageItems);
}

const oldArchStatusesWire = `if($('#archStatusesBtn')) $('#archStatusesBtn').onclick = () => {
    $$('.dropdown-menu').forEach(m => { m.hidden = true; });
    lessonStatusesEditor(a, true, idx);
  };`;

const newArchStatusesWire = `if($('#archStatusesBtn')) $('#archStatusesBtn').onclick = () => {
    $$('.dropdown-menu').forEach(m => { m.hidden = true; });
    lessonStatusesEditor(a, true, idx);
  };
  if($('#archHiddenStudentsBtn')) $('#archHiddenStudentsBtn').onclick = () => {
    $$('.dropdown-menu').forEach(m => { m.hidden = true; });
    openHiddenStudentsModal(a, true, idx);
  };
  if($('#archSmartDropoutBtn')) $('#archSmartDropoutBtn').onclick = () => {
    $$('.dropdown-menu').forEach(m => { m.hidden = true; });
    openSmartDropoutHidingModal(a, true, idx);
  };`;

code = code.replace(oldArchStatusesWire, newArchStatusesWire);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Part 2 applied successfully.');
