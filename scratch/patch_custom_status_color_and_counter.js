const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

// 1. Add hexToRgba helper
const hexToRgbaFunc = `
function hexToRgba(hex, alpha){
  if(!hex || typeof hex !== 'string') return hex;
  let c = hex.replace('#', '').trim();
  if(c.length === 3) c = c.split('').map(x => x + x).join('');
  if(c.length !== 6) return hex;
  const num = parseInt(c, 16);
  if(isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}
`;

if(!code.includes('function hexToRgba(')){
  code = code.replace(
    '/* ---------- دوال فحص وتحديد نوع الحالة (حاضر / اعتذار / غائب) ---------- */',
    '/* ---------- دوال فحص وتحديد نوع الحالة (حاضر / اعتذار / غائب) ---------- */\n' + hexToRgbaFunc
  );
}

// 2. Update statusSelectHTML
const oldStatusSelectHTML = `function statusSelectHTML(studentId, sessionId, current, archIdx, statuses){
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

const newStatusSelectHTML = `function statusSelectHTML(studentId, sessionId, current, archIdx, statuses){
  const sd = statuses || state.settings.statuses;
  let cls = 'status-select s-empty';
  let inlineStyle = '';
  if(current){
    const sObj = sd ? sd.find(x => x.id === current) : null;
    if(sObj && sObj.color && sObj.color !== '#15803d' && sObj.color !== '#b45309' && sObj.color !== '#dc2626'){
      cls = 'status-select s-custom';
      inlineStyle = ' style="background:' + hexToRgba(sObj.color, 0.15) + ';border-color:' + hexToRgba(sObj.color, 0.4) + ';color:' + sObj.color + ';"';
    } else if(isPresentStatus(current, sd)){
      cls = 'status-select s-done';
    } else if(isApologyStatus(current, sd)){
      cls = 'status-select s-apology';
    } else if(isAbsentStatus(current, sd)){
      cls = 'status-select s-noanswer';
    } else {
      cls = 'status-select s-custom';
    }
  }
  let opts = '<option value="">-</option>';
  sd.forEach(s => {
    opts += '<option value="'+esc(s.id)+'"' + (s.id===current?' selected':'') + '>'+esc(s.label)+'</option>';
  });
  const archAttr = (archIdx !== undefined && archIdx !== null) ? ' data-arch="'+archIdx+'"' : '';
  return '<select class="'+cls+'"'+inlineStyle+' data-act="status"'+archAttr+' data-sid="'+studentId+'" data-ssid="'+sessionId+'">'+opts+'</select>';
}`;

code = code.replace(oldStatusSelectHTML, newStatusSelectHTML);

// 3. Update updateStatusCellUI
const oldUpdateStatusCellUI = `function updateStatusCellUI(sel, statuses){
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

const newUpdateStatusCellUI = `function updateStatusCellUI(sel, statuses){
  const cur = sel.value;
  const list = statuses || (typeof state !== 'undefined' && state.settings && state.settings.statuses);
  if(!cur){
    sel.className = 'status-select s-empty';
    sel.style.background = '';
    sel.style.borderColor = '';
    sel.style.color = '';
    return;
  }
  const sObj = list ? list.find(x => x.id === cur) : null;
  if(sObj && sObj.color && sObj.color !== '#15803d' && sObj.color !== '#b45309' && sObj.color !== '#dc2626'){
    sel.className = 'status-select s-custom';
    sel.style.background = hexToRgba(sObj.color, 0.15);
    sel.style.borderColor = hexToRgba(sObj.color, 0.4);
    sel.style.color = sObj.color;
  } else if(isPresentStatus(cur, list)){
    sel.className = 'status-select s-done';
    sel.style.background = '';
    sel.style.borderColor = '';
    sel.style.color = '';
  } else if(isApologyStatus(cur, list)){
    sel.className = 'status-select s-apology';
    sel.style.background = '';
    sel.style.borderColor = '';
    sel.style.color = '';
  } else if(isAbsentStatus(cur, list)){
    sel.className = 'status-select s-noanswer';
    sel.style.background = '';
    sel.style.borderColor = '';
    sel.style.color = '';
  } else {
    sel.className = 'status-select s-custom';
    sel.style.background = '';
    sel.style.borderColor = '';
    sel.style.color = '';
  }
}`;

code = code.replace(oldUpdateStatusCellUI, newUpdateStatusCellUI);

// 4. Fix renderLessonDetail table footer counter calculation
const oldFooterCalc = `L.sessions.forEach(s => {
    let c = 0;
    L.students.forEach(st => {
      const rec = (L.records[st.id] && L.records[st.id][s.id]) || {};
      if(rec.status === 'st_done') c++;
    });
    tf += '<td title="عدد الطلاب الحاضرين (علامة تم) من إجمالي الطلاب"><b>' + c + ' / ' + L.students.length + '</b></td>';
  });`;

const newFooterCalc = `L.sessions.forEach(s => {
    let c = 0;
    L.students.forEach(st => {
      const rec = (L.records[st.id] && L.records[st.id][s.id]) || {};
      if(isPresentStatus(rec.status, eff)) c++;
    });
    tf += '<td title="عدد الطلاب الحاضرين من إجمالي الطلاب"><b>' + c + ' / ' + L.students.length + '</b></td>';
  });`;

code = code.replace(oldFooterCalc, newFooterCalc);

// 5. Update document change event listener to pass effectiveStatuses to updateStatusCellUI
const oldChangeEventStatus = `a.records[sid][ssid].status = st.value;
        saveState();
        updateStatusCellUI(st);`;

const newChangeEventStatus = `a.records[sid][ssid].status = st.value;
        saveState();
        updateStatusCellUI(st, effectiveStatuses(a));`;

code = code.replace(oldChangeEventStatus, newChangeEventStatus);

const oldChangeEventStatusLesson = `L.records[sid][ssid].status = st.value;
        saveState();
        updateStatusCellUI(st);`;

const newChangeEventStatusLesson = `L.records[sid][ssid].status = st.value;
        saveState();
        updateStatusCellUI(st, effectiveStatuses(L));`;

code = code.replace(oldChangeEventStatusLesson, newChangeEventStatusLesson);

// 6. Fix comprehensiveData calculation
code = code.replace(
  `ps.forEach(s => { if(recs[s.id] && recs[s.id].status === 'st_done') done++; });`,
  `ps.forEach(s => { if(recs[s.id] && isPresentStatus(recs[s.id].status, effectiveStatuses(lesson))) done++; });`
);

code = code.replace(
  `ps.forEach(s => { if(recs[s.id] && recs[s.id].status === 'st_done') done++; });`,
  `ps.forEach(s => { if(recs[s.id] && isPresentStatus(recs[s.id].status, effectiveStatuses(lesson))) done++; });`
);

// 7. Fix buildStudentSummaryText
code = code.replace(
  `if(rec.status === 'st_done') done++;`,
  `if(isPresentStatus(rec.status, eff)) done++;`
);

fs.writeFileSync('app.js', code, 'utf8');
console.log('Patch successfully applied to app.js');
