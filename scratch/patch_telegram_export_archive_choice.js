const fs = require('fs');

let code = fs.readFileSync('app.js', 'utf8');

const oldTgBackupStart = `async function telegramBackup(){`;
const oldTgBackupEnd = `async function executeTelegramUpload(token, chatId, content, filename, caption){`;

const newTgBackup = `async function telegramBackup(){
  const bots = state.settings.tgBots || [];
  if(bots.length === 0 && (!state.settings.tgBotToken || !state.settings.tgChatId)){
    addTgBotModal();
    return;
  }

  let activeBot = bots.find(b => b.id === state.settings.activeTgBotId) || bots[0];
  if(!activeBot && state.settings.tgBotToken && state.settings.tgChatId){
    activeBot = { id: 'default', name: 'البوت الأساسي', token: state.settings.tgBotToken, chatId: state.settings.tgChatId };
  }

  const lessons = state.lessons || [];
  const archives = state.archive || [];
  const totalStudents = lessons.reduce((sum, l) => sum + (l.students ? l.students.length : 0), 0);

  let botSelectorHTML = '';
  if(bots.length > 0){
    botSelectorHTML = '<div class="form-row" style="margin-bottom:12px">'
      + '<label style="font-weight:800;font-size:12.5px;display:flex;justify-content:space-between;align-items:center">'
      +   '<span>🤖 إرسال عبر البوت / المحادثة:</span>'
      +   '<button type="button" class="btn btn-sm btn-outline" id="tg_modal_add_bot" style="font-size:11px;padding:2px 8px">➕ إضافة بوت آخر</button>'
      + '</label>'
      + '<select id="tg_modal_bot_select" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border);font-weight:700">'
      +   bots.map(b => '<option value="' + b.id + '"' + (b.id === (activeBot ? activeBot.id : '') ? ' selected' : '') + '>' + esc(b.name) + ' (Chat ID: ' + esc(b.chatId) + ')</option>').join('')
      + '</select>'
      + '</div>';
  }

  const expName = state.settings.lastTgExporter || state.settings.ownerName || '';
  let modalHTML = '<div class="reset-box" style="line-height:1.6;text-align:right">'
    + botSelectorHTML
    + '<div class="form-row" style="margin-bottom:12px">'
    +   '<label style="font-weight:800;font-size:12.5px;display:block;margin-bottom:4px">'
    +     '👤 اسم المُصدِّر / المعلم (يظهر في رسالة تيليجرام):'
    +   '</label>'
    +   '<input type="text" id="tg_exporter_name" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border);font-weight:700" placeholder="مثال: أ/ أحمد صابر" value="' + esc(expName) + '">'
    + '</div>'
    + '<p style="font-size:13px;color:var(--text);margin-bottom:12px">'
    +   'حدد البيانات التي ترغب في تصديرها وإرسالها إلى محادثتك على تيليجرام:'
    + '</p>'
    + '<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">'
    +   '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;background:#fff;border:1px solid var(--border);border-radius:10px;padding:10px 12px">'
    +     '<input type="radio" name="tg_scope" value="all" checked id="tg_scope_all" style="margin-top:3px">'
    +     '<div>'
    +       '<div style="font-weight:800;font-size:13px;color:var(--text)">📦 النسخة الكاملة للتطبيق</div>'
    +       '<div class="muted" style="font-size:11px;margin-top:2px">تشمل كل الدروس (' + lessons.length + ')، وجميع الطلاب (' + totalStudents + ')، والأرشيف، والإعدادات.</div>'
    +     '</div>'
    +   '</label>'
    +   '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;background:#fff;border:1px solid var(--border);border-radius:10px;padding:10px 12px">'
    +     '<input type="radio" name="tg_scope" value="selected" id="tg_scope_selected" style="margin-top:3px">'
    +     '<div>'
    +       '<div style="font-weight:800;font-size:13px;color:var(--text)">📚 تحديد درس أو دروس حالية معينة</div>'
    +       '<div class="muted" style="font-size:11px;margin-top:2px">اختر درساً محدداً أو عدة دروس مع خيار تصدير الشهر الحالي فقط أو مع الأرشيف.</div>'
    +     '</div>'
    +   '</label>'
    +   '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;background:#fff;border:1px solid var(--border);border-radius:10px;padding:10px 12px">'
    +     '<input type="radio" name="tg_scope" value="archive" id="tg_scope_archive" style="margin-top:3px">'
    +     '<div>'
    +       '<div style="font-weight:800;font-size:13px;color:var(--text)">📁 تصدير شهر مؤرشف معين (من الأرشيف)</div>'
    +       '<div class="muted" style="font-size:11px;margin-top:2px">اختر شهراً مؤرشفاً مستقلاً لإرساله كملف .daftar-month عبر بوت تيليجرام.</div>'
    +     '</div>'
    +   '</label>'
    + '</div>'
    + '<div id="tg_lessons_picker" style="display:none;background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:14px">'
    +   (lessons.length === 0
          ? '<p class="muted" style="font-size:12px;margin:0">لا توجد دروس حالياً للاختيار منها.</p>'
          : '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
            + '<span style="font-size:12px;font-weight:800">قائمة الدروس:</span>'
            + '<div style="display:flex;gap:6px">'
            +   '<button type="button" class="btn btn-sm btn-outline" id="tg_btn_select_all" style="font-size:11px;padding:2px 8px">تحديد الكل</button>'
            +   '<button type="button" class="btn btn-sm btn-outline" id="tg_btn_deselect_all" style="font-size:11px;padding:2px 8px">إلغاء</button>'
            + '</div>'
            + '</div>'
            + '<div style="display:flex;flex-direction:column;gap:6px;max-height:160px;overflow-y:auto;padding-right:4px">'
            +   lessons.map(l => {
                  const lArchCount = archives.filter(a => a.lessonId === l.id).length;
                  return '<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;background:#fff;padding:6px 8px;border-radius:6px;border:1px solid var(--border)">'
                    + '<input type="checkbox" class="tg-lesson-cb" value="' + l.id + '" checked style="accent-color:var(--primary)">'
                    + '<span>' + esc(l.name) + ' <small class="muted">(' + (l.students ? l.students.length : 0) + ' طالب' + (lArchCount > 0 ? ' · ' + lArchCount + ' أرشيف' : '') + ')</small></span>'
                    + '</label>';
                }).join('')
            + '</div>'
            + '<div style="margin-top:10px;padding:8px 10px;background:#fff;border:1px solid var(--border);border-radius:8px">'
            +   '<div style="font-size:12px;font-weight:800;color:var(--text);margin-bottom:6px">📦 خيارات الشهور المؤرشفة للدروس المحددة:</div>'
            +   '<div style="display:flex;flex-direction:column;gap:6px">'
            +     '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;cursor:pointer">'
            +       '<input type="radio" name="tg_lesson_archive_choice" value="current_only" checked style="accent-color:var(--primary)">'
            +       '<span>📄 تصدير الشهر الحالي فقط (ملف خفيف بدون الشهور المؤرشفة)</span>'
            +     '</label>'
            +     '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;cursor:pointer">'
            +       '<input type="radio" name="tg_lesson_archive_choice" value="with_archives" style="accent-color:var(--primary)">'
            +       '<span>📦 تصدير شامل (الشهر الحالي + كافة الشهور المؤرشفة المتاحة)</span>'
            +     '</label>'
            +   '</div>'
            + '</div>'
        )
    + '</div>'
    + '<div id="tg_archive_picker" style="display:none;background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:14px">'
    +   (archives.length === 0
          ? '<p class="muted" style="font-size:12px;margin:0">لا توجد شهور مؤرشفة حالياً في الأرشيف.</p>'
          : '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
            + '<span style="font-size:12px;font-weight:800">اختر الشهر المؤرشف:</span>'
            + '</div>'
            + '<div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;padding-right:4px">'
            +   archives.map((a, aIdx) => '<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;background:#fff;padding:8px 10px;border-radius:6px;border:1px solid var(--border)">'
                  + '<input type="radio" name="tg_arch_radio" value="' + aIdx + '"' + (aIdx === 0 ? ' checked' : '') + ' style="accent-color:var(--primary)">'
                  + '<span>📁 ' + esc(a.lessonName || 'درس') + ' — شهر ' + a.monthNumber + '/' + a.year + ' (' + (a.students ? a.students.length : 0) + ' طالب · ' + (a.sessions ? a.sessions.length : 0) + ' حصص)</span>'
                  + '</label>').join('')
            + '</div>'
        )
    + '</div>'
    + '<div class="modal-actions">'
    +   '<button class="btn btn-primary" id="tg_btn_proceed">🚀 إرسال إلى تيليجرام الآن</button>'
    +   '<button class="btn btn-outline" id="tg_btn_cancel">إلغاء</button>'
    + '</div>'
    + '</div>';

  openModal('🚀 إرسال نسخة إلى تيليجرام الآن', modalHTML);

  if($('#tg_modal_add_bot')){
    $('#tg_modal_add_bot').onclick = () => {
      closeModal();
      addTgBotModal();
    };
  }

  const scopeAll = $('#tg_scope_all');
  const scopeSel = $('#tg_scope_selected');
  const scopeArch = $('#tg_scope_archive');
  const picker = $('#tg_lessons_picker');
  const archPicker = $('#tg_archive_picker');

  function updatePickerVis(){
    if(picker) picker.style.display = (scopeSel && scopeSel.checked) ? 'block' : 'none';
    if(archPicker) archPicker.style.display = (scopeArch && scopeArch.checked) ? 'block' : 'none';
  }
  if(scopeAll) scopeAll.onchange = updatePickerVis;
  if(scopeSel) scopeSel.onchange = updatePickerVis;
  if(scopeArch) scopeArch.onchange = updatePickerVis;

  if($('#tg_btn_select_all')){
    $('#tg_btn_select_all').onclick = () => {
      $$('.tg-lesson-cb').forEach(cb => { cb.checked = true; });
    };
  }
  if($('#tg_btn_deselect_all')){
    $('#tg_btn_deselect_all').onclick = () => {
      $$('.tg-lesson-cb').forEach(cb => { cb.checked = false; });
    };
  }
  $('#tg_btn_cancel').onclick = closeModal;

  $('#tg_btn_proceed').onclick = () => {
    let chosenToken = state.settings.tgBotToken || '';
    let chosenChatId = state.settings.tgChatId || '';

    const botSel = $('#tg_modal_bot_select');
    if(botSel && botSel.value){
      const foundBot = bots.find(b => b.id === botSel.value);
      if(foundBot){
        chosenToken = foundBot.token;
        chosenChatId = foundBot.chatId;
        state.settings.activeTgBotId = foundBot.id;
        state.settings.tgBotToken = foundBot.token;
        state.settings.tgChatId = foundBot.chatId;
        saveState();
      }
    }

    if(!chosenToken || !chosenChatId){
      alert('يرجى تحديد أو إضافة بوت صالح به Bot Token و Chat ID.');
      return;
    }

    const expNameInput = $('#tg_exporter_name');
    const exporterName = expNameInput ? expNameInput.value.trim() : '';
    if(exporterName){
      state.settings.lastTgExporter = exporterName;
      saveState();
    }
    const exporterLine = exporterName ? ('\\n👤 تم التصدير بواسطة: ' + exporterName) : '';

    const isSelected = scopeSel && scopeSel.checked;
    const isArchive = scopeArch && scopeArch.checked;
    let exportData, fn, caption;

    if(isArchive){
      const checkedArchRadio = $('input[name="tg_arch_radio"]:checked');
      if(!checkedArchRadio || !archives.length){
        alert('يرجى اختيار شهر مؤرشف لتصديره.');
        return;
      }
      const aIdx = parseInt(checkedArchRadio.value, 10);
      const singleA = archives[aIdx];
      if(!singleA){
        alert('الشهر المؤرشف غير موجود.');
        return;
      }
      exportData = {
        type: 'daftar_single_month',
        app: 'Daftar',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        isSingleMonthExport: true,
        archiveMonth: singleA,
        archive: singleA,
        settings: {
          statuses: state.settings.statuses,
          customFields: state.settings.customFields
        }
      };
      const safeName = (singleA.lessonName || 'lesson').replace(/[\\s\\/\\\\:?*"<>|]+/g, '_');
      fn = 'daftar-month-' + safeName + '-M' + singleA.monthNumber + '_' + singleA.year + '-' + todayStr() + '.daftar-month';
      caption = '📁 تصدير شهر مؤرشف من تطبيق دفتر: ' + (singleA.lessonName || 'درس')
        + '\\n📅 الشهر: ' + singleA.monthNumber + '/' + singleA.year
        + '\\n👥 عدد الطلاب: ' + (singleA.students ? singleA.students.length : 0)
        + '\\n🗓️ عدد الحصص: ' + (singleA.sessions ? singleA.sessions.length : 0)
        + exporterLine;
    } else if(isSelected){
      const checkedIds = $$('.tg-lesson-cb:checked').map(cb => cb.value);
      if(checkedIds.length === 0){
        alert('يرجى تحديد درس واحد على الأقل لتصديره إلى تيليجرام.');
        return;
      }
      const archiveChoice = $('input[name="tg_lesson_archive_choice"]:checked') ? $('input[name="tg_lesson_archive_choice"]:checked').value : 'current_only';
      const includeArchives = (archiveChoice === 'with_archives');
      const selectedLessons = lessons.filter(l => checkedIds.includes(l.id));

      if(selectedLessons.length === 1){
        const singleL = selectedLessons[0];
        const singleArchives = includeArchives ? (state.archive || []).filter(a => a.lessonId === singleL.id) : [];
        exportData = {
          type: 'daftar-lesson',
          version: state.version || 6,
          exportedAt: new Date().toISOString(),
          includeArchives: includeArchives,
          lesson: singleL,
          archives: singleArchives,
          settings: sanitizeExportState(state.settings)
        };
        const safeName = (singleL.name || 'lesson').replace(/[\\s\\/\\\\:?*"<>|]+/g, '_');
        fn = (includeArchives ? 'daftar-lesson-' + safeName + '-full-archive-' : 'daftar-lesson-' + safeName + '-month' + singleL.monthNumber + '_') + todayStr() + '.json';
        caption = '📦 نسخة درس من تطبيق دفتر: ' + singleL.name
          + '\\n📅 التاريخ: ' + todayStr()
          + '\\n👥 عدد الطلاب: ' + (singleL.students ? singleL.students.length : 0)
          + '\\n🗓️ عدد الحصص: ' + (singleL.sessions ? singleL.sessions.length : 0)
          + (includeArchives ? ('\\n📁 الشهور المؤرشفة: ' + singleArchives.length + ' شهر') : '\\n📄 نوع التصدير: الشهر الحالي فقط (بدون أرشيف)')
          + exporterLine;
      } else {
        const checkedLessonIds = selectedLessons.map(l => l.id);
        const selectedArchives = includeArchives ? (state.archive || []).filter(a => checkedLessonIds.includes(a.lessonId)) : [];
        exportData = {
          type: 'daftar_lessons_export',
          version: state.version || 6,
          exportedAt: new Date().toISOString(),
          includeArchives: includeArchives,
          lessons: selectedLessons,
          archives: selectedArchives,
          archive: selectedArchives,
          settings: sanitizeExportState(state.settings)
        };
        fn = 'daftar-' + selectedLessons.length + '-lessons-' + (includeArchives ? 'with-archive-' : 'current-only-') + todayStr() + '.json';
        caption = '📦 نسخة دروس مختارة من تطبيق دفتر (' + selectedLessons.length + ' دروس)'
          + '\\n📅 التاريخ: ' + todayStr()
          + '\\n📚 الدروس: ' + selectedLessons.map(l => l.name).join('، ')
          + (includeArchives ? ('\\n📁 تم تضمين ' + selectedArchives.length + ' شهر مؤرشف') : '\\n📄 نوع التصدير: الشهور الحالية فقط (بدون أرشيف)')
          + exporterLine;
      }
    } else {
      exportData = sanitizeExportState(state);
      fn = 'daftar-backup-' + todayStr() + '.json';
      caption = '📦 نسخة احتياطية كاملة من تطبيق دفتر'
        + '\\n📅 التاريخ: ' + todayStr()
        + '\\n📚 عدد الدروس: ' + lessons.length
        + '\\n👥 إجمالي الطلاب: ' + totalStudents
        + exporterLine;
    }

    closeModal();
    executeTelegramUpload(chosenToken, chosenChatId, JSON.stringify(exportData, null, 2), fn, caption);
  };
}
`;

const idx1 = code.indexOf(oldTgBackupStart);
const idx2 = code.indexOf(oldTgBackupEnd, idx1);

if(idx1 === -1 || idx2 === -1){
  console.error('Could not find telegramBackup boundaries');
  process.exit(1);
}

code = code.slice(0, idx1) + newTgBackup + code.slice(idx2);
fs.writeFileSync('app.js', code, 'utf8');
console.log('Successfully updated telegramBackup in app.js');
