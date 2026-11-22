const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. normalizeState L.statuses & a.statuses
const oldLNorm = `statusLabels: (L.statusLabels && typeof L.statusLabels === 'object') ? L.statusLabels : {},`;
const newLNorm = `statusLabels: (L.statusLabels && typeof L.statusLabels === 'object') ? L.statusLabels : {},
        statuses: Array.isArray(L.statuses) ? L.statuses.map(s => ({
          id: s.id || uid('st'),
          label: s.label || 'حالة',
          color: s.color || '#2563eb',
          type: s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent')
        })) : undefined,`;
if(code.includes(oldLNorm) && !code.includes('statuses: Array.isArray(L.statuses)')){
  code = code.replace(oldLNorm, newLNorm);
}

const oldANorm = `archivedAt: a.archivedAt || new Date().toISOString()`;
const newANorm = `statuses: Array.isArray(a.statuses) ? a.statuses.map(s => ({
        id: s.id || uid('st'),
        label: s.label || 'حالة',
        color: s.color || '#2563eb',
        type: s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent')
      })) : undefined,
      statusLabels: (a.statusLabels && typeof a.statusLabels === 'object') ? a.statusLabels : {},
      archivedAt: a.archivedAt || new Date().toISOString()`;
if(code.includes(oldANorm) && !code.includes('statuses: Array.isArray(a.statuses)')){
  code = code.replace(oldANorm, newANorm);
}

// 2. archiveLessonMonth snapshotting statuses
const oldArchPush = `examGroups: JSON.parse(JSON.stringify(lesson.examGroups || [])),
    groups: JSON.parse(JSON.stringify(lesson.groups || [])),
    archivedAt: new Date().toISOString()`;
const newArchPush = `examGroups: JSON.parse(JSON.stringify(lesson.examGroups || [])),
    groups: JSON.parse(JSON.stringify(lesson.groups || [])),
    statuses: lesson.statuses ? JSON.parse(JSON.stringify(lesson.statuses)) : (lesson.statusLabels ? effectiveStatuses(lesson) : undefined),
    statusLabels: lesson.statusLabels ? JSON.parse(JSON.stringify(lesson.statusLabels)) : {},
    archivedAt: new Date().toISOString()`;
if(code.includes(oldArchPush) && !code.includes('statuses: lesson.statuses ? JSON.parse')){
  code = code.replace(oldArchPush, newArchPush);
}

// 3. statusSelectHTML
const oldStatusSelect = `function statusSelectHTML(studentId, sessionId, current, archIdx, statuses){
  const sd = statuses || state.settings.statuses;
  let cls = 'status-select s-empty';
  if(current){
    if(current === 'st_done') cls = 'status-select s-done';
    else if(current === 'st_apology') cls = 'status-select s-apology';
    else if(current === 'st_noanswer') cls = 'status-select s-noanswer';
    else cls = 'status-select s-custom';
  }
  let opts = '<option value="">-</option>';
  sd.forEach(s => {
    opts += '<option value="'+esc(s.id)+'"' + (s.id===current?' selected':'') + '>'+esc(s.label)+'</option>';
  });
  const archAttr = (archIdx !== undefined && archIdx !== null) ? ' data-arch="'+archIdx+'"' : '';
  return '<select class="'+cls+'" data-act="status"'+archAttr+' data-sid="'+studentId+'" data-ssid="'+sessionId+'">'+opts+'</select>';
}`;

const newStatusSelect = `function statusSelectHTML(studentId, sessionId, current, archIdx, statuses){
  const sd = statuses || state.settings.statuses;
  let cls = 'status-select s-empty';
  if(current){
    if(isPresentStatus(current, sd)) cls = 'status-select s-done';
    else if(isApologyStatus(current, sd)) cls = 'status-select s-apology';
    else if(isAbsentStatus(current, sd)) cls = 'status-select s-noanswer';
    else cls = 'status-select s-custom';
  }
  let opts = '<option value="">-</option>';
  sd.forEach(s => {
    opts += '<option value="'+esc(s.id)+'"' + (s.id===current?' selected':'') + '>'+esc(s.label)+'</option>';
  });
  const archAttr = (archIdx !== undefined && archIdx !== null) ? ' data-arch="'+archIdx+'"' : '';
  return '<select class="'+cls+'" data-act="status"'+archAttr+' data-sid="'+studentId+'" data-ssid="'+sessionId+'">'+opts+'</select>';
}`;

code = code.replace(oldStatusSelect, newStatusSelect);

// 4. updateStatusCellUI
const oldCellUI = `function updateStatusCellUI(sel){
  const cur = sel.value;
  sel.className = 'status-select ' + (cur === 'st_done' ? 's-done' : cur === 'st_apology' ? 's-apology' : cur === 'st_noanswer' ? 's-noanswer' : cur ? 's-custom' : 's-empty');
}`;

const newCellUI = `function updateStatusCellUI(sel, statuses){
  const cur = sel.value;
  const list = statuses || (typeof state !== 'undefined' && state.settings && state.settings.statuses);
  let cls = 'status-select s-empty';
  if(cur){
    if(isPresentStatus(cur, list)) cls = 'status-select s-done';
    else if(isApologyStatus(cur, list)) cls = 'status-select s-apology';
    else if(isAbsentStatus(cur, list)) cls = 'status-select s-noanswer';
    else cls = 'status-select s-custom';
  }
  sel.className = cls;
}`;

code = code.replace(oldCellUI, newCellUI);

// 5. updateSessionCounterUI
const oldCounterUI = `function updateSessionCounterUI(ssid){
  const L = curLesson();
  if(!L) return;
  let c = 0;
  L.students.forEach(st => {
    const rec = (L.records[st.id] && L.records[st.id][ssid]) || {};
    if(rec.status === 'st_done') c++;
  });`;

const newCounterUI = `function updateSessionCounterUI(ssid){
  const L = curLesson();
  if(!L) return;
  const eff = effectiveStatuses(L);
  let c = 0;
  L.students.forEach(st => {
    const rec = (L.records[st.id] && L.records[st.id][ssid]) || {};
    if(isPresentStatus(rec.status, eff)) c++;
  });`;

code = code.replace(oldCounterUI, newCounterUI);

// 6. renderLessonDetail stPct & footer count
code = code.replace(
  `const stPct = ps.length ? Math.round(ps.filter(s => (L.records[st.id]||{})[s.id] && L.records[st.id][s.id].status === 'st_done').length / ps.length * 100) : 0;`,
  `const stPct = ps.length ? Math.round(ps.filter(s => (L.records[st.id]||{})[s.id] && isPresentStatus(L.records[st.id][s.id].status, eff)).length / ps.length * 100) : 0;`
);

code = code.replace(
  `students.forEach(st => { const rec = (L.records[st.id] && L.records[st.id][s.id]) || {}; if(rec.status === 'st_done') c++; });`,
  `students.forEach(st => { const rec = (L.records[st.id] && L.records[st.id][s.id]) || {}; if(isPresentStatus(rec.status, eff)) c++; });`
);

// 7. archiveTableHTML stPct & footer count
code = code.replace(
  `const stPct = ps.length ? Math.round(ps.filter(s => (a.records[st.id] || {})[s.id] && a.records[st.id][s.id].status === 'st_done').length / ps.length * 100) : 0;`,
  `const stPct = ps.length ? Math.round(ps.filter(s => (a.records[st.id] || {})[s.id] && isPresentStatus(a.records[st.id][s.id].status, eff)).length / ps.length * 100) : 0;`
);

code = code.replace(
  `students.forEach(st => { const rec = (a.records[st.id] && a.records[st.id][s.id]) || {}; if(rec.status === 'st_done') c++; });`,
  `students.forEach(st => { const rec = (a.records[st.id] && a.records[st.id][s.id]) || {}; if(isPresentStatus(rec.status, eff)) c++; });`
);

// 8. sessionSummary & buildStudentSummaryText
const oldSessionSummary = `function sessionSummary(lesson, session, statuses){
  const sd = state.settings;
  const eff = statuses || state.settings.statuses;
  const labelOf = (id) => { const st = eff.find(x => x.id === id); return st ? st.label : id; };
  const groups = {};
  lesson.students.forEach(st => {
    const rec = (lesson.records[st.id] && lesson.records[st.id][session.id]) || {};
    const key = rec.status || '__none__';
    if(!groups[key]) groups[key] = [];
    groups[key].push(st.name);
  });
  const orderKeys = ['st_done','st_apology','st_noanswer'];
  const iconMap = { st_done:'✅ ' + labelOf('st_done'), st_apology:'😢 ' + labelOf('st_apology'), st_noanswer:'❌ ' + labelOf('st_noanswer') };
  let text = '📋 ملخص حصة: ' + session.label + (session.dateLabel ? ' (' + session.dateLabel + ')' : '') + '\\n';
  text += '📍 ' + lesson.name + '\\n';
  if(session.event) text += '📝 ' + session.event + (session.eventNote ? ' - ' + session.eventNote : '') + '\\n';
  const printed = {};
  orderKeys.forEach(k => {
    const list = groups[k] || [];
    if(!list.length) return;
    text += '\\n' + (iconMap[k] || '❓') + ' (' + list.length + '):\\n' + list.map(n => '• ' + n).join('\\n');
    printed[k] = true;
  });
  Object.keys(groups).forEach(k => {
    if(k === '__none__' || printed[k] || orderKeys.indexOf(k) >= 0) return;
    const list = groups[k];
    text += '\\n\\n' + labelOf(k) + ' (' + list.length + '):\\n' + list.map(n => '• ' + n).join('\\n');
    printed[k] = true;
  });
  const un = groups['__none__'] || [];
  if(un.length) text += '\\n\\n➖ بدون تسجيل (' + un.length + '):\\n' + un.map(n => '• ' + n).join('\\n');
  text = text.trim();`;

const newSessionSummary = `function sessionSummary(lesson, session, statuses){
  const sd = state.settings;
  const eff = statuses || (lesson ? effectiveStatuses(lesson) : state.settings.statuses);
  const labelOf = (id) => { const st = eff.find(x => x.id === id); return st ? st.label : id; };
  const iconOf = (id) => {
    const st = eff.find(x => x.id === id);
    if(!st) return '❓ ' + id;
    if(st.type === 'present' || id === 'st_done') return '✅ ' + st.label;
    if(st.type === 'apology' || id === 'st_apology') return '⚠️ ' + st.label;
    return '❌ ' + st.label;
  };
  const groups = {};
  lesson.students.forEach(st => {
    const rec = (lesson.records[st.id] && lesson.records[st.id][session.id]) || {};
    const key = rec.status || '__none__';
    if(!groups[key]) groups[key] = [];
    groups[key].push(st.name);
  });
  let text = '📋 ملخص حصة: ' + session.label + (session.dateLabel ? ' (' + session.dateLabel + ')' : '') + '\\n';
  text += '📍 ' + (lesson.lessonName || lesson.name) + '\\n';
  if(session.event) text += '📝 ' + session.event + (session.eventNote ? ' - ' + session.eventNote : '') + '\\n';
  const printed = {};
  eff.forEach(stObj => {
    const k = stObj.id;
    const list = groups[k] || [];
    if(!list.length) return;
    text += '\\n' + iconOf(k) + ' (' + list.length + '):\\n' + list.map(n => '• ' + n).join('\\n');
    printed[k] = true;
  });
  Object.keys(groups).forEach(k => {
    if(k === '__none__' || printed[k]) return;
    const list = groups[k];
    text += '\\n\\n' + labelOf(k) + ' (' + list.length + '):\\n' + list.map(n => '• ' + n).join('\\n');
    printed[k] = true;
  });
  const un = groups['__none__'] || [];
  if(un.length) text += '\\n\\n➖ بدون تسجيل (' + un.length + '):\\n' + un.map(n => '• ' + n).join('\\n');
  text = text.trim();`;

code = code.replace(oldSessionSummary, newSessionSummary);

// 9. Student Profile & sequential messaging
code = code.replace(
  `const doneCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && lesson.records[student.id][s.id].status === 'st_done').length;
  const apolCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && lesson.records[student.id][s.id].status === 'st_apology').length;
  const noansCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && lesson.records[student.id][s.id].status === 'st_noanswer').length;`,
  `const eff = effectiveStatuses(lesson);
  const doneCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && isPresentStatus(lesson.records[student.id][s.id].status, eff)).length;
  const apolCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && isApologyStatus(lesson.records[student.id][s.id].status, eff)).length;
  const noansCount = ps.filter(s => (lesson.records[student.id]||{})[s.id] && isAbsentStatus(lesson.records[student.id][s.id].status, eff)).length;`
);

// 10. Dashboard counts
code = code.replace(
  `if(rec.status === 'st_done') totalPastAttended++;`,
  `if(isPresentStatus(rec.status, effectiveStatuses(L))) totalPastAttended++;`
);

code = code.replace(
  `if((L.records[st.id] && L.records[st.id][s.id] && L.records[st.id][s.id].status === 'st_done')) done++;`,
  `if((L.records[st.id] && L.records[st.id][s.id] && isPresentStatus(L.records[st.id][s.id].status, effectiveStatuses(L)))) done++;`
);

// 11. archManageMenu add archStatusesBtn
const oldArchManageMenu = `<button id="archSortAttendanceBtn" class="dropdown-item">📈 ترتيب حسب الحضور</button>
      <button id="archEditMonthBtn" class="dropdown-item">🗓️ تعديل بيانات الشهر</button>`;

const newArchManageMenu = `<button id="archStatusesBtn" class="dropdown-item">🏷️ حالات هذا الشهر</button>
      <button id="archSortAttendanceBtn" class="dropdown-item">📈 ترتيب حسب الحضور</button>
      <button id="archEditMonthBtn" class="dropdown-item">🗓️ تعديل بيانات الشهر</button>`;

if(!code.includes('id="archStatusesBtn"')){
  code = code.replace(oldArchManageMenu, newArchManageMenu);
}

const oldArchSortHandler = `if($('#archSortAttendanceBtn')) $('#archSortAttendanceBtn').onclick = () => {`;
const newArchStatusesHandler = `if($('#archStatusesBtn')) $('#archStatusesBtn').onclick = () => {
    $$('.dropdown-menu').forEach(m => { m.hidden = true; });
    lessonStatusesEditor(a, true, idx);
  };
  if($('#archSortAttendanceBtn')) $('#archSortAttendanceBtn').onclick = () => {`;

if(!code.includes('lessonStatusesEditor(a, true, idx)')){
  code = code.replace(oldArchSortHandler, newArchStatusesHandler);
}

// 12. Settings tab status rows with type select
const oldStatusListRender = `$('#statusList').innerHTML = sd.statuses.map(s =>
    '<div class="status-edit-row">'
    + '<input type="color" value="'+esc(s.color)+'" data-act="status-color" data-id="'+s.id+'">'
    + '<input type="text" value="'+esc(s.label)+'" data-act="status-label" data-id="'+s.id+'">'
    + '<button class="del-status" data-act="del-status" data-id="'+s.id+'">حذف</button>'
    + '</div>'
  ).join('');`;

const newStatusListRender = `$('#statusList').innerHTML = sd.statuses.map(s => {
    const type = s.type || (s.id === 'st_done' ? 'present' : s.id === 'st_apology' ? 'apology' : 'absent');
    return '<div class="status-edit-row">'
      + '<input type="color" value="'+esc(s.color)+'" data-act="status-color" data-id="'+s.id+'">'
      + '<input type="text" value="'+esc(s.label)+'" data-act="status-label" data-id="'+s.id+'">'
      + '<select data-act="status-type" data-id="'+s.id+'" style="font-size:12px;font-weight:700;padding:4px 6px;border-radius:6px;border:1px solid var(--border)">'
      +   '<option value="present"' + (type === 'present' ? ' selected' : '') + '>🟢 حاضر</option>'
      +   '<option value="apology"' + (type === 'apology' ? ' selected' : '') + '>🟡 اعتذار</option>'
      +   '<option value="absent"' + (type === 'absent' ? ' selected' : '') + '>🔴 غائب</option>'
      + '</select>'
      + '<button class="del-status" data-act="del-status" data-id="'+s.id+'">حذف</button>'
      + '</div>';
  }).join('');`;

code = code.replace(oldStatusListRender, newStatusListRender);

// 13. Settings status type event listener
const oldStatusColorEvent = `} else if(t.dataset.act === 'status-color'){
        const s = state.settings.statuses.find(x => x.id === t.dataset.id);
        if(s){ s.color = t.value; saveState(); renderLessonDetail(); }
      }`;

const newStatusColorEvent = `} else if(t.dataset.act === 'status-color'){
        const s = state.settings.statuses.find(x => x.id === t.dataset.id);
        if(s){ s.color = t.value; saveState(); renderLessonDetail(); }
      } else if(t.dataset.act === 'status-type'){
        const s = state.settings.statuses.find(x => x.id === t.dataset.id);
        if(s){ s.type = t.value; saveState(); renderLessonDetail(); renderArchive(); }
      }`;

if(!code.includes('status-type')){
  code = code.replace(oldStatusColorEvent, newStatusColorEvent);
}

// 14. Document status change listener in table
const oldStatusEventChange = `sts.forEach(s2 => { const rec = (a.records[s2.id] && a.records[s2.id][ssid]) || {}; if(rec.status === 'st_done') c++; });`;
const newStatusEventChange = `const effA = effectiveStatuses(a);
        sts.forEach(s2 => { const rec = (a.records[s2.id] && a.records[s2.id][ssid]) || {}; if(isPresentStatus(rec.status, effA)) c++; });`;
code = code.replace(oldStatusEventChange, newStatusEventChange);

// 15. Update changelog
code = code.replace(
  `v40: [
    '📦 أرشفة درجات واختبارات الشهر تلقائياً: عند الضغط على زر «أرشفة وإنهاء الشهر» يتم نقل كافة الاختبارات والدرجات والملاحظات ومجموعات الاختبار وحفظها داخل الشهر المؤرشف وتصفيرها للشهر الجديد',`,
  `v40: [
    '🏷️ تخصيص حالات وأزرار الحضور لكل درس: إمكانية إضافة وتعديل حالات حضور مخصصة لكل درس وتحديد نوع ومعنى كل حالة (حاضر / غائب / اعتذار) لاحتسابها تلقائياً وبدقة في نسب الحضور والإحصائيات والتحضير السريع (⚡) وكافة التقارير',
    '📦 أرشفة درجات واختبارات الشهر تلقائياً: عند الضغط على زر «أرشفة وإنهاء الشهر» يتم نقل كافة الاختبارات والدرجات والملاحظات ومجموعات الاختبار وحفظها داخل الشهر المؤرشف وتصفيرها للشهر الجديد',`
);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Patch part 2 completed successfully.');
