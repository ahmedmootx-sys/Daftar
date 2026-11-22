const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. Helpers
const helperDefs = `
/* ---------- دوال فحص وتحديد نوع الحالة (حاضر / اعتذار / غائب) ---------- */
function isPresentStatus(statusId, statuses){
  if(!statusId) return false;
  const list = statuses || (typeof state !== 'undefined' && state.settings && state.settings.statuses) || [];
  const s = list.find(x => x.id === statusId);
  if(s){
    if(s.type === 'present') return true;
    if(s.type === 'apology' || s.type === 'absent') return false;
  }
  return statusId === 'st_done';
}

function isApologyStatus(statusId, statuses){
  if(!statusId) return false;
  const list = statuses || (typeof state !== 'undefined' && state.settings && state.settings.statuses) || [];
  const s = list.find(x => x.id === statusId);
  if(s){
    if(s.type === 'apology') return true;
    if(s.type === 'present' || s.type === 'absent') return false;
  }
  return statusId === 'st_apology';
}

function isAbsentStatus(statusId, statuses){
  if(!statusId) return false;
  return !isPresentStatus(statusId, statuses);
}
`;

if(!code.includes('function isPresentStatus(')){
  code = code.replace('/* ---------- أدوات مساعدة ---------- */', '/* ---------- أدوات مساعدة ---------- */\n' + helperDefs);
}

// 2. defaultStatuses
const oldDefStatusStart = 'function defaultStatuses(){';
const oldDefStatusEnd = 'function nowMonth(){';
const newDefStatuses = `function defaultStatuses(){
  return [
    { id:'st_done',     label:'تم',          color:'#15803d', type:'present' },
    { id:'st_apology',  label:'اعتذار',       color:'#b45309', type:'apology' },
    { id:'st_noanswer', label:'لم يتم الرد',   color:'#dc2626', type:'absent' }
  ];
}
`;
const p1 = code.indexOf(oldDefStatusStart);
const p2 = code.indexOf(oldDefStatusEnd, p1);
if(p1 !== -1 && p2 !== -1){
  code = code.slice(0, p1) + newDefStatuses + code.slice(p2);
}

// 3. effectiveStatuses & lessonStatusesEditor
const oldEffStart = '/* ---------- حالات الدرس (تسمية خاصة لكل درس) ---------- */';
const oldEffEnd = 'function computeStats(students, sessions, records, statuses){';
const newEffBlock = `/* ---------- حالات الدرس (تخصيص كامل لكل درس) ---------- */
function effectiveStatuses(lesson){
  const base = state.settings.statuses;
  if(!lesson) return base;
  if(Array.isArray(lesson.statuses) && lesson.statuses.length > 0){
    return lesson.statuses.map(s => ({
      id: s.id || uid('st'),
      label: s.label || 'حالة',
      color: s.color || '#2563eb',
      type: s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent')
    }));
  }
  if(lesson.statusLabels && typeof lesson.statusLabels === 'object' && Object.keys(lesson.statusLabels).length > 0){
    return base.map(s => ({
      id: s.id,
      label: lesson.statusLabels[s.id] || s.label,
      color: s.color,
      type: s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent')
    }));
  }
  return base;
}

function lessonStatusesEditor(lesson, isArchive = false, archIdx = null){
  const eff = effectiveStatuses(lesson);
  let localStatuses = JSON.parse(JSON.stringify(eff));

  function renderRows(){
    const container = $('#ls_rows_container');
    if(!container) return;
    container.innerHTML = localStatuses.map((s, idx) => {
      const type = s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent');
      return '<div class="status-edit-row" data-idx="' + idx + '" style="background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid var(--border);margin-bottom:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
        + '<input type="color" class="ls-color" value="' + esc(s.color || '#2563eb') + '" title="لون الحالة" style="width:40px;height:36px;border:1px solid var(--border);border-radius:6px;cursor:pointer;padding:2px">'
        + '<input type="text" class="ls-label" value="' + esc(s.label) + '" placeholder="اسم الحالة (مثال: استماع صوتي)" style="flex:2;min-width:130px;font-weight:700;padding:6px 10px;border-radius:6px;border:1px solid var(--border)">'
        + '<select class="ls-type" style="flex:1.5;min-width:140px;font-size:12px;font-weight:700;padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:#fff">'
        +   '<option value="present"' + (type === 'present' ? ' selected' : '') + '>🟢 حاضر (يُحسب حضور)</option>'
        +   '<option value="apology"' + (type === 'apology' ? ' selected' : '') + '>🟡 اعتذار (غياب بعذر)</option>'
        +   '<option value="absent"' + (type === 'absent' ? ' selected' : '') + '>🔴 غائب (غياب بدون عذر)</option>'
        + '</select>'
        + (localStatuses.length > 1 ? '<button class="del-status ls-del" data-idx="' + idx + '" title="حذف الحالة" style="padding:6px 10px;font-size:12px;border:none;border-radius:6px;background:#fee2e2;color:#991b1b;cursor:pointer;font-weight:700">✕</button>' : '')
        + '</div>';
    }).join('');

    $$('#ls_rows_container .ls-color').forEach((inp, i) => {
      inp.oninput = (e) => { if(localStatuses[i]) localStatuses[i].color = e.target.value; };
    });
    $$('#ls_rows_container .ls-label').forEach((inp, i) => {
      inp.oninput = (e) => { if(localStatuses[i]) localStatuses[i].label = e.target.value; };
    });
    $$('#ls_rows_container .ls-type').forEach((sel, i) => {
      sel.onchange = (e) => { if(localStatuses[i]) localStatuses[i].type = e.target.value; };
    });
    $$('#ls_rows_container .ls-del').forEach((btn) => {
      btn.onclick = () => {
        const i = parseInt(btn.dataset.idx, 10);
        if(!isNaN(i) && localStatuses.length > 1){
          localStatuses.splice(i, 1);
          renderRows();
        }
      };
    });
  }

  const modalHtml = '<div style="text-align:right;direction:rtl">'
    + '<p class="muted" style="margin-top:0;font-size:12.5px;line-height:1.6">'
    +   '💡 يمكنك إضافة أو تعديل حالات الحضور لهذا الدرس وتحديد معنى كل حالة (هل تُحسب كـ <b>حاضر</b> أم <b>غائب</b> أم <b>اعتذار</b>) ليتم احتساب نسب الحضور والإحصائيات والتقارير بدقة.'
    + '</p>'
    + '<div id="ls_rows_container" style="max-height:340px;overflow-y:auto;padding:2px"></div>'
    + '<button class="btn btn-outline btn-sm" id="ls_add_btn" style="margin-top:6px;width:100%;justify-content:center;font-weight:700">➕ إضافة حالة جديدة للدرس</button>'
    + '<div class="modal-actions" style="margin-top:16px">'
    +   '<button class="btn btn-primary" id="ls_save_btn">💾 حفظ التخصيص للدرس</button>'
    +   '<button class="btn btn-outline" id="ls_reset_btn">🔄 استخدام العام (الافتراضي)</button>'
    +   '<button class="btn btn-outline" id="ls_cancel_btn">إلغاء</button>'
    + '</div>'
    + '</div>';

  const lessonDisplayName = lesson.lessonName || lesson.name || 'الدرس';
  openModal('🏷️ تخصيص حالات الحضور لدرس «' + esc(lessonDisplayName) + '»', modalHtml);
  renderRows();

  $('#ls_add_btn').onclick = () => {
    const newId = 'st_custom_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    localStatuses.push({
      id: newId,
      label: 'حالة جديدة',
      color: STATUS_COLORS[localStatuses.length % STATUS_COLORS.length] || '#2563eb',
      type: 'present'
    });
    renderRows();
  };

  $('#ls_reset_btn').onclick = () => {
    if(!window.confirm('هل تريد إلغاء التخصيص والعودة لاستخدام الحالات العامة لجميع الدروس؟')) return;
    delete lesson.statuses;
    delete lesson.statusLabels;
    saveState();
    if(isArchive && archIdx !== null && archIdx !== undefined){
      renderArchiveDetail(archIdx);
    } else {
      renderLessonDetail();
    }
    closeModal();
    showToastMessage('✅ تم استعادة الحالات الافتراضية للدرس.');
  };

  $('#ls_save_btn').onclick = () => {
    const cleaned = localStatuses.map(s => ({
      id: s.id || uid('st'),
      label: (s.label || '').trim() || 'حالة',
      color: s.color || '#2563eb',
      type: s.type || 'present'
    }));
    if(cleaned.length === 0){
      alert('يجب أن يحتوي الدرس على حالة واحدة على الأقل.');
      return;
    }
    lesson.statuses = cleaned;
    delete lesson.statusLabels;
    saveState();
    if(isArchive && archIdx !== null && archIdx !== undefined){
      renderArchiveDetail(archIdx);
    } else {
      renderLessonDetail();
    }
    closeModal();
    showToastMessage('✅ تم حفظ تخصيص حالات الدرس بنجاح.');
  };

  $('#ls_cancel_btn').onclick = closeModal;
}

`;
const ep1 = code.indexOf(oldEffStart);
const ep2 = code.indexOf(oldEffEnd, ep1);
if(ep1 !== -1 && ep2 !== -1){
  code = code.slice(0, ep1) + newEffBlock + code.slice(ep2);
}

// 4. computeStats
const oldStatsStart = 'function computeStats(students, sessions, records, statuses){';
const oldStatsEnd = '/* ---------- حصص سابقة (تاريخها <= النهاردة) ---------- */';
const newStatsBlock = `function computeStats(students, sessions, records, statuses){
  const stList = statuses || state.settings.statuses;
  return students.map(st => {
    const recs = records[st.id] || {};
    const counts = {};
    stList.forEach(s => counts[s.id] = 0);
    let marked = 0;
    let done = 0;
    sessions.forEach(s => {
      const status = recs[s.id] && recs[s.id].status;
      if(status){
        marked++;
        counts[status] = (counts[status] || 0) + 1;
        if(isPresentStatus(status, stList)) done++;
      }
    });
    const total = sessions.length;
    const pct = total ? Math.round(done / total * 100) : 0;
    return { st, counts, marked, total, done, pct };
  });
}

`;
const sp1 = code.indexOf(oldStatsStart);
const sp2 = code.indexOf(oldStatsEnd, sp1);
if(sp1 !== -1 && sp2 !== -1){
  code = code.slice(0, sp1) + newStatsBlock + code.slice(sp2);
}

// 5. Bulk attendance
const oldBulkStart = '/* ---------- 1. التحضير السريع الجماعي (Bulk Attendance) ---------- */';
const oldBulkEnd = '/* ---------- 2. المراسلة التسلسلية الذكية (Sequential WhatsApp) ---------- */';
const newBulkBlock = `/* ---------- 1. التحضير السريع الجماعي (Bulk Attendance) ---------- */
function openBulkAttendanceModal(container, session, isArch = false, archIdx = null){
  if(!container || !session) return;
  const isArchive = isArch || (archIdx !== null && archIdx !== undefined) || (state.archive && state.archive.includes(container)) || currentArchiveIdx !== null;
  const eff = effectiveStatuses(container);

  const statusBtns = eff.map(s => {
    const icon = s.type === 'present' ? '🟢' : s.type === 'apology' ? '🟡' : '🔴';
    const bg = s.type === 'present' ? '#15803d' : s.type === 'apology' ? '#b45309' : '#b91c1c';
    return '<button class="btn" data-bulk-st="' + esc(s.id) + '" style="background:' + (s.color || bg) + ';color:#fff;justify-content:center">' + icon + ' تعيين الكل: ' + esc(s.label) + '</button>';
  }).join('');

  const html = '<div style="text-align:center;padding:8px">'
    + '<p style="font-size:14px;font-weight:700;margin-bottom:14px">تعيين حالة لجميع طلاب الحصة:<br><b style="color:var(--primary);font-size:15px">' + esc(session.label) + (session.dateLabel ? ' (' + esc(session.dateLabel) + ')' : '') + '</b></p>'
    + '<div style="display:flex;flex-direction:column;gap:10px;max-width:300px;margin:0 auto" id="bulk_btns_wrap">'
    +   statusBtns
    +   '<button class="btn btn-outline" id="bulk_set_clear" style="justify-content:center">🔄 تفريغ سجلات الحصة للجميع</button>'
    + '</div>'
    + '</div>';

  openModal('⚡ التحضير السريع الجماعي', html);

  function applyStatus(stCode){
    let targetStudents = Array.isArray(container.students) && container.students.length ? container.students : archiveStudents(container);
    const filterQuery = isArchive ? archiveGroupFilterQuery : groupFilterQuery;
    if(filterQuery && filterQuery !== '__none__'){
      targetStudents = targetStudents.filter(st => st.groupId === filterQuery);
    } else if(filterQuery === '__none__'){
      targetStudents = targetStudents.filter(st => !st.groupId);
    }
    if(!container.records) container.records = {};
    targetStudents.forEach(st => {
      if(!container.records[st.id]) container.records[st.id] = {};
      if(stCode === null){
        delete container.records[st.id][session.id];
      } else {
        container.records[st.id][session.id] = {
          status: stCode,
          note: (container.records[st.id][session.id] && container.records[st.id][session.id].note) || ''
        };
      }
    });
    saveState();
    if(isArchive){
      const effectiveIdx = (archIdx !== null && archIdx !== undefined) ? archIdx : (currentArchiveIdx !== null ? currentArchiveIdx : state.archive.indexOf(container));
      if(effectiveIdx >= 0) renderArchiveDetail(effectiveIdx);
    } else {
      renderLessonDetail();
    }
    closeModal();
    showToastMessage('✅ تم تطبيق الحالة على ' + targetStudents.length + ' طالب.');
  }

  $$('#bulk_btns_wrap button[data-bulk-st]').forEach(btn => {
    btn.onclick = () => applyStatus(btn.dataset.bulkSt);
  });
  if($('#bulk_set_clear')) $('#bulk_set_clear').onclick = () => applyStatus(null);
}

`;
const bp1 = code.indexOf(oldBulkStart);
const bp2 = code.indexOf(oldBulkEnd, bp1);
if(bp1 !== -1 && bp2 !== -1){
  code = code.slice(0, bp1) + newBulkBlock + code.slice(bp2);
}

fs.writeFileSync('app.js', code, 'utf8');
console.log('Patch part 1 executed successfully.');
