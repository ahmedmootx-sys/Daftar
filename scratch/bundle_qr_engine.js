const fs = require('fs');

const appPath = 'app.js';
let appCode = fs.readFileSync(appPath, 'utf8');
const jsqrMin = fs.readFileSync('scratch/jsqr.min.js', 'utf8');

// 1. Insert jsQR before qrcodegen
const qrcodegenHeader = `/* =====================================================================
   🔄 محرك توليد أكواد QR ومحرك دمج الحضور بين الأجهزة (v42)
   ===================================================================== */`;

if (!appCode.includes('var jsQR =') && !appCode.includes('jsqr.min')) {
  const jsqrBundle = `/* =====================================================================
   📷 محرك قراءة ومسح أكواد QR فائق السرعة أوفلاين (jsQR Engine)
   ===================================================================== */
var jsQR = (function() {
  var module = { exports: {} };
  var exports = module.exports;
${jsqrMin}
  return module.exports || (typeof jsQR !== 'undefined' ? jsQR : null);
})();
try { window.jsQR = jsQR; } catch(e) {}

`;
  appCode = appCode.replace(qrcodegenHeader, jsqrBundle + qrcodegenHeader);
  console.log('✔ Inserted jsQR engine');
} else {
  console.log('ℹ jsQR engine already present');
}

// 2. Add compressAttendancePayloadForQR and normalizeAttendancePayload after computeAttendanceChunks
const chunkMarker = `function computeAttendanceChunks(students, size) {`;
const newHelpers = `function compressAttendancePayloadForQR(payload) {
  if (!payload) return '';
  const isSingle = (payload.scope === 'single_session' && payload.session);
  const targetSession = isSingle ? payload.session : (payload.sessions && payload.sessions[0]);
  const sessId = targetSession ? targetSession.id : 'sess_1';

  const stList = (payload.students || []).map(st => {
    const rec = (payload.records && payload.records[st.id] && payload.records[st.id][sessId]) || {};
    let sVal = 0;
    if (rec.status === 'present' || rec.status === 'st_done') sVal = 1;
    else if (rec.status === 'late') sVal = 2;
    else if (rec.status) sVal = rec.status;

    if (rec.note) {
      return [st.id, st.name, st.phone || '', sVal, rec.note];
    } else if (st.phone) {
      return [st.id, st.name, st.phone, sVal];
    } else {
      return [st.id, st.name, '', sVal];
    }
  });

  const compact = {
    _df: 1,
    lId: payload.lessonId,
    sId: sessId,
    lbl: targetSession ? targetSession.label : '',
    dt: targetSession ? (targetSession.date || '') : '',
    ch: payload.chunk ? [payload.chunk.part, payload.chunk.totalParts] : null,
    st: stList
  };

  return JSON.stringify(compact);
}

function normalizeAttendancePayload(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.type === 'daftar-attendance-transfer' || (p.records && !p._df)) {
    return p;
  }
  if (p._df === 1) {
    const sessId = p.sId || 'sess_1';
    const sessObj = { id: sessId, label: p.lbl || 'حصة', date: p.dt || '' };
    const students = [];
    const records = {};

    (p.st || []).forEach(item => {
      const stId = item[0];
      const stName = item[1] || '';
      const stPhone = item[2] || '';
      const rawStatus = item[3];
      const note = item[4] || '';

      students.push({ id: stId, name: stName, phone: stPhone });

      let status = 'present';
      if (rawStatus === 1 || rawStatus === 'present' || rawStatus === '1') status = 'present';
      else if (rawStatus === 0 || rawStatus === 'absent' || rawStatus === '0') status = 'absent';
      else if (rawStatus === 2 || rawStatus === 'late' || rawStatus === '2') status = 'late';
      else if (typeof rawStatus === 'string') status = rawStatus;

      if (!records[stId]) records[stId] = {};
      records[stId][sessId] = { status: status, note: note };
    });

    return {
      type: 'daftar-attendance-transfer',
      version: 2,
      lessonId: p.lId,
      session: sessObj,
      sessions: [sessObj],
      students: students,
      records: records,
      chunk: p.ch ? { part: p.ch[0], totalParts: p.ch[1] } : null
    };
  }
  return null;
}

`;

if (!appCode.includes('compressAttendancePayloadForQR')) {
  appCode = appCode.replace(chunkMarker, newHelpers + chunkMarker);
  console.log('✔ Added compressAttendancePayloadForQR and normalizeAttendancePayload');
}

// 3. Update updateQRCodeDisplay to encode compact payload
const oldJsonStr = `const jsonStr = JSON.stringify(currentPayload);`;
const newJsonStr = `const jsonStr = compressAttendancePayloadForQR(currentPayload);`;
if (appCode.includes(oldJsonStr)) {
  appCode = appCode.replace(oldJsonStr, newJsonStr);
  console.log('✔ Updated updateQRCodeDisplay to use compact QR string');
}

// 4. Update openCameraQRScannerModal with the complete dual engine (BarcodeDetector + jsQR fallback)
const startScannerMarker = `function openCameraQRScannerModal(lesson, isArchive = false, archIdx = null) {`;
const endScannerMarker = `/* ---------- المودال ---------- */`;

const startIdx = appCode.indexOf(startScannerMarker);
const endIdx = appCode.indexOf(endScannerMarker);

if (startIdx !== -1 && endIdx !== -1) {
  const newScannerCode = `function openCameraQRScannerModal(lesson, isArchive = false, archIdx = null) {
  const modalHTML = '<div style="text-align:center;direction:rtl;line-height:1.6">'
    + '<p style="font-size:12.5px;color:var(--text);margin-top:0">'
    +   'وجّه الكاميرا نحو كود QR المعروض على شاشة الهاتف الآخر:'
    + '</p>'
    + '<div style="position:relative;width:100%;max-width:320px;height:240px;margin:0 auto;background:#000;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.15)">'
    +   '<video id="qr_camera_video" autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video>'
    +   '<div id="qr_viewfinder_box" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:170px;height:170px;border:3px solid #22c55e;border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,0.45);transition:border-color .2s, box-shadow .2s;pointer-events:none">'
    +     '<div id="qr_laser_line" style="position:absolute;top:0;left:0;right:0;height:2px;background:#22c55e;box-shadow:0 0 10px #22c55e;animation:qrLaserAnim 2s infinite ease-in-out"></div>'
    +   '</div>'
    + '</div>'
    + '<style>@keyframes qrLaserAnim{0%{top:0%;opacity:0.8}50%{top:98%;opacity:1}100%{top:0%;opacity:0.8}}</style>'
    + '<div id="qr_scan_progress_wrap" style="margin-top:10px;min-height:48px">'
    +   '<div id="qr_scan_status" style="font-size:12px;color:var(--muted)">جاري تشغيل الكاميرا والبحث عن كود QR...</div>'
    +   '<div id="qr_parts_chips" style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:6px"></div>'
    + '</div>'
    + '<div class="modal-actions" style="margin-top:12px;display:flex;gap:8px;justify-content:center">'
    +   '<button class="btn btn-primary" id="btn_finish_qr_camera" style="font-weight:700">✅ إنهاء وعرض التقرير</button>'
    +   '<button class="btn btn-outline" id="btn_cancel_qr_camera">إلغاء</button>'
    + '</div>'
    + '</div>';

  openModal('📷 مسح كود QR الحضور', modalHTML);

  let stream = null;
  let animId = null;
  let isScanning = true;

  const scannedParts = new Set();
  let totalExpectedParts = null;
  const cumulativeResult = {
    updatedCount: 0,
    newPresentCount: 0,
    matchedStudentsCount: 0,
    unmatchedStudents: [],
    partsCount: 0,
    sessionLabel: ''
  };
  let lastScannedRaw = '';
  let lastScannedTime = 0;

  // In-memory canvas for fast pure JS decoding
  const scanCanvas = document.createElement('canvas');
  const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

  let barcodeDetector = null;
  if ('BarcodeDetector' in window) {
    try {
      barcodeDetector = new BarcodeDetector({ formats: ['qr_code'] });
    } catch (e) {
      barcodeDetector = null;
    }
  }

  function stopCamera() {
    isScanning = false;
    if (animId) cancelAnimationFrame(animId);
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
  }

  function finishAndShowSummary() {
    stopCamera();
    closeModal();
    if (cumulativeResult.partsCount > 0) {
      showMergeSuccessModal(lesson, cumulativeResult);
    }
  }

  function cancelCameraScan() {
    stopCamera();
    closeModal();
  }

  if ($('#btn_finish_qr_camera')) {
    $('#btn_finish_qr_camera').onclick = finishAndShowSummary;
  }
  if ($('#btn_cancel_qr_camera')) {
    $('#btn_cancel_qr_camera').onclick = cancelCameraScan;
  }

  const modalCloseBtn = $('#modalClose');
  const onModalCloseCleanup = () => {
    stopCamera();
    window.removeEventListener('keydown', onEscKey);
  };
  const onEscKey = (e) => {
    if (e.key === 'Escape') onModalCloseCleanup();
  };
  window.addEventListener('keydown', onEscKey);
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', onModalCloseCleanup, { once: true });

  const video = $('#qr_camera_video');
  const statusEl = $('#qr_scan_status');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (statusEl) statusEl.textContent = '❌ الكاميرا غير مدعومة في هذا المتصفح. يمكنك استخدام اختيار ملف الحضور أو لصق الكود.';
    return;
  }

  function handleDetectedRaw(raw, now) {
    if (!raw || !isScanning) return;

    // منع التكرار الفوري لنفس الكود خلال ثانيتين ونصف
    if (raw === lastScannedRaw && (now - lastScannedTime) < 2500) {
      if (isScanning) animId = requestAnimationFrame(scanFrame);
      return;
    }

    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      if (isScanning) animId = requestAnimationFrame(scanFrame);
      return;
    }

    const payload = normalizeAttendancePayload(parsed);
    if (!payload || !payload.records) {
      if (isScanning) animId = requestAnimationFrame(scanFrame);
      return;
    }

    // كود حضور صالح تم رصده!
    lastScannedRaw = raw;
    lastScannedTime = now;
    playQrBeepSound();

    // وميض أخضر لمحدد الكاميرا
    const vf = $('#qr_viewfinder_box');
    if (vf) {
      vf.style.borderColor = '#4ade80';
      vf.style.boxShadow = '0 0 24px #22c55e, 0 0 0 9999px rgba(0,0,0,0.55)';
      setTimeout(() => {
        if (vf) {
          vf.style.borderColor = '#22c55e';
          vf.style.boxShadow = '0 0 0 9999px rgba(0,0,0,0.45)';
        }
      }, 500);
    }

    try {
      const res = mergeAttendanceData(lesson, payload);
      saveState();
      if (isArchive && archIdx !== null) renderArchiveDetail(archIdx);
      else renderLessonDetail();

      cumulativeResult.updatedCount += res.updatedCount;
      cumulativeResult.newPresentCount += res.newPresentCount;
      cumulativeResult.matchedStudentsCount += res.matchedStudentsCount;
      (res.unmatchedStudents || []).forEach(u => {
        if (!cumulativeResult.unmatchedStudents.includes(u)) cumulativeResult.unmatchedStudents.push(u);
      });
      cumulativeResult.partsCount++;
      cumulativeResult.sessionLabel = res.sessionLabel || cumulativeResult.sessionLabel;

      if (payload.chunk) {
        const p = payload.chunk.part;
        const tot = payload.chunk.totalParts || 1;
        totalExpectedParts = tot;
        scannedParts.add(p);

        const stEl = $('#qr_scan_status');
        if (stEl) {
          stEl.innerHTML = '<div style="background:#dcfce7;color:#166534;border:1px solid #86efac;border-radius:8px;padding:6px 10px;font-size:12.5px;font-weight:700">'
            + '🟢 تم دمج الجزء (' + p + ' من ' + tot + ') بنجاح! (' + res.newPresentCount + ' حاضر جديد)<br>'
            + '<span style="font-size:11.5px;color:#15803d;font-weight:600">وجّه الكاميرا للجزء التالي على شاشة الهاتف الآخر...</span>'
            + '</div>';
        }

        const chipsEl = $('#qr_parts_chips');
        if (chipsEl && tot > 1) {
          let chHtml = '';
          for (let i = 1; i <= tot; i++) {
            const done = scannedParts.has(i);
            chHtml += '<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px;background:' + (done ? '#15803d' : '#e2e8f0') + ';color:' + (done ? '#fff' : '#64748b') + '">'
              + (done ? '✓ ' : '') + 'جزء ' + i
              + '</span>';
          }
          chipsEl.innerHTML = chHtml;
        }

        const finishBtn = $('#btn_finish_qr_camera');
        if (finishBtn) {
          finishBtn.textContent = '✅ إنهاء (تم دمج ' + scannedParts.size + ' من ' + tot + ')';
        }

        if (scannedParts.size >= tot) {
          if (stEl) {
            stEl.innerHTML = '<div style="background:#dcfce7;color:#166534;border:1px solid #86efac;border-radius:8px;padding:8px;font-size:13px;font-weight:800">'
              + '🎉 رائع! تم مسح ودمج جميع الأجزاء بالكامل (' + tot + ' من ' + tot + ')!'
              + '</div>';
          }
          setTimeout(() => {
            finishAndShowSummary();
          }, 1200);
          return;
        }
      } else {
        // كود كامل وحيد غير مقسم
        scannedParts.add(1);
        finishAndShowSummary();
        return;
      }
    } catch (err) {
      console.error('Merge error:', err);
    }

    if (isScanning) animId = requestAnimationFrame(scanFrame);
  }

  function scanWithJsQR(now) {
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (vw > 0 && vh > 0 && typeof jsQR === 'function') {
        let dw = vw;
        let dh = vh;
        if (dw > 640) {
          dw = 640;
          dh = Math.round((vh * 640) / vw);
        }
        if (scanCanvas.width !== dw || scanCanvas.height !== dh) {
          scanCanvas.width = dw;
          scanCanvas.height = dh;
        }
        scanCtx.drawImage(video, 0, 0, dw, dh);
        const imgData = scanCtx.getImageData(0, 0, dw, dh);
        const code = jsQR(imgData.data, dw, dh, { inversionAttempts: 'dontInvert' });
        if (code && code.data && isScanning) {
          handleDetectedRaw(code.data, now);
          return;
        }
      }
    } catch (err) {}
    if (isScanning) animId = requestAnimationFrame(scanFrame);
  }

  function scanFrame() {
    if (!isScanning) return;
    if (video && video.readyState >= video.HAVE_CURRENT_DATA) {
      const now = Date.now();
      if (barcodeDetector) {
        barcodeDetector.detect(video).then(barcodes => {
          if (barcodes && barcodes.length > 0 && isScanning) {
            handleDetectedRaw(barcodes[0].rawValue, now);
          } else if (isScanning) {
            scanWithJsQR(now);
          }
        }).catch(() => {
          if (isScanning) scanWithJsQR(now);
        });
      } else {
        scanWithJsQR(now);
      }
    } else {
      if (isScanning) animId = requestAnimationFrame(scanFrame);
    }
  }

  const cameraConstraints = {
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1280, min: 640 },
      height: { ideal: 720, min: 480 }
    }
  };

  navigator.mediaDevices.getUserMedia(cameraConstraints)
    .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }))
    .catch(() => navigator.mediaDevices.getUserMedia({ video: true }))
    .then(mediaStream => {
      stream = mediaStream;
      if (video) {
        video.srcObject = stream;
        video.play();
      }
      if (statusEl) {
        statusEl.innerHTML = '<span style="color:var(--text);font-weight:700">📷 وجّه الكاميرا نحو كود QR...</span>';
      }
      animId = requestAnimationFrame(scanFrame);
    })
    .catch(err => {
      if (statusEl) {
        statusEl.textContent = '⚠️ تعذّر فتح الكاميرا (يرجى السماح بصلاحية الكاميرا أو استخدام رفع ملف الحضور).';
      }
    });
}
`;

  appCode = appCode.substring(0, startIdx) + newScannerCode + appCode.substring(endIdx);
  console.log('✔ Updated openCameraQRScannerModal with dual BarcodeDetector + jsQR engine');
}

// 5. Update btn_apply_pasted_att and inp_att_merge_file to normalize payloads
appCode = appCode.replace(
  `processIncomingAttendancePayload(lesson, parsed, isArchive, archIdx);`,
  `processIncomingAttendancePayload(lesson, normalizeAttendancePayload(parsed) || parsed, isArchive, archIdx);`
);
appCode = appCode.replace(
  `processIncomingAttendancePayload(lesson, parsed, isArchive, archIdx);`,
  `processIncomingAttendancePayload(lesson, normalizeAttendancePayload(parsed) || parsed, isArchive, archIdx);`
);

fs.writeFileSync(appPath, appCode, 'utf8');
console.log('Successfully bundled and updated app.js!');
