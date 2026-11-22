const fs = require('fs');

function isPresentStatus(status, statuses) {
  if (!status) return false;
  const list = statuses || [
    { id: 'st_done', label: 'حاضر', color: '#15803d', type: 'present' },
    { id: 'st_apology', label: 'اعتذار', color: '#b45309', type: 'apology' },
    { id: 'st_noanswer', label: 'لم يتم الرد', color: '#dc2626', type: 'absent' }
  ];
  const s = list.find(x => x.id === status);
  if (s) {
    if (s.type) return s.type === 'present';
    return s.id === 'st_done' || (s.color && s.color.toLowerCase() === '#15803d');
  }
  return status === 'st_done';
}

function normalizeForSearch(str) {
  if (!str) return '';
  return String(str).trim().toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ');
}

function normalizePhone(p) {
  if (!p) return '';
  return String(p).replace(/\D/g, '');
}

function createAttendanceTransferPayload(lesson, sessionId, scope = 'single_session') {
  if (!lesson) return null;
  const isSingle = (scope === 'single_session' && sessionId);
  const targetSessions = isSingle
    ? (lesson.sessions || []).filter(s => s.id === sessionId)
    : (lesson.sessions || []);

  const sessIds = targetSessions.map(s => s.id);
  const filteredRecords = {};

  (lesson.students || []).forEach(st => {
    const stRec = lesson.records && lesson.records[st.id];
    if (stRec) {
      sessIds.forEach(sid => {
        if (stRec[sid] && stRec[sid].status) {
          if (!filteredRecords[st.id]) filteredRecords[st.id] = {};
          filteredRecords[st.id][sid] = JSON.parse(JSON.stringify(stRec[sid]));
        }
      });
    }
  });

  return {
    type: 'daftar-attendance-transfer',
    version: 1,
    exportedAt: new Date().toISOString(),
    lessonId: lesson.id,
    lessonName: lesson.name,
    scope: isSingle ? 'single_session' : 'all_sessions',
    session: isSingle ? targetSessions[0] : null,
    sessions: targetSessions,
    students: (lesson.students || []).map(st => ({ id: st.id, name: st.name, phone: st.phone || '' })),
    records: filteredRecords
  };
}

function mergeAttendanceData(targetLesson, payload) {
  if (!targetLesson || !payload || !payload.records) {
    throw new Error('بيانات الحضور غير صالحة أو فارغة.');
  }

  const eff = targetLesson.statuses || null;
  const incStudents = payload.students || [];
  const incSessions = payload.sessions || (payload.session ? [payload.session] : []);
  const incRecords = payload.records || {};

  if (!targetLesson.records) targetLesson.records = {};

  let updatedCount = 0;
  let newPresentCount = 0;
  let matchedStudentsCount = 0;
  let unmatchedStudents = [];

  // 1. Map incoming sessions to target sessions
  const sessionMap = {}; // incSessionId -> targetSession
  incSessions.forEach(inSess => {
    let match = (targetLesson.sessions || []).find(s => s.id === inSess.id);
    if (!match && inSess.date) {
      match = (targetLesson.sessions || []).find(s => s.date === inSess.date);
    }
    if (!match && inSess.label) {
      match = (targetLesson.sessions || []).find(s => s.label === inSess.label);
    }
    if (match) {
      sessionMap[inSess.id] = match;
    }
  });

  // 2. Map incoming students to target students
  const studentMap = {}; // incStudentId -> targetStudent
  incStudents.forEach(inSt => {
    let match = (targetLesson.students || []).find(st => st.id === inSt.id);
    if (!match && inSt.name) {
      const normName = normalizeForSearch(inSt.name);
      match = (targetLesson.students || []).find(st => normalizeForSearch(st.name) === normName);
    }
    if (!match && inSt.phone) {
      const normP = normalizePhone(inSt.phone);
      if (normP) {
        match = (targetLesson.students || []).find(st => normalizePhone(st.phone) === normP);
      }
    }
    if (match) {
      studentMap[inSt.id] = match;
      matchedStudentsCount++;
    } else {
      unmatchedStudents.push(inSt.name || inSt.id);
    }
  });

  // 3. Perform the smart non-destructive merge ("الحاضر يغلب")
  Object.keys(incRecords).forEach(inStId => {
    const targetStudent = studentMap[inStId];
    if (!targetStudent) return;

    if (!targetLesson.records[targetStudent.id]) {
      targetLesson.records[targetStudent.id] = {};
    }

    const inStRecords = incRecords[inStId];
    Object.keys(inStRecords).forEach(inSessId => {
      const targetSess = sessionMap[inSessId];
      if (!targetSess) return;

      const curRec = targetLesson.records[targetStudent.id][targetSess.id] || {};
      const incRec = inStRecords[inSessId] || {};

      if (!incRec.status) return;

      const incIsPresent = isPresentStatus(incRec.status, eff);
      const curIsPresent = isPresentStatus(curRec.status, eff);

      let shouldUpdate = false;

      // Case A: Incoming is Present and Current is not Present -> Mark Present!
      if (incIsPresent && !curIsPresent) {
        shouldUpdate = true;
        newPresentCount++;
      }
      // Case B: Current has NO status, but incoming has a status (e.g. apology, absent, custom) -> Populate!
      else if (!curRec.status && incRec.status) {
        shouldUpdate = true;
      }
      // Case C: Preserve notes if current is empty
      if (!curRec.note && incRec.note) {
        curRec.note = incRec.note;
      }

      if (shouldUpdate) {
        targetLesson.records[targetStudent.id][targetSess.id] = {
          ...curRec,
          status: incRec.status,
          note: curRec.note || incRec.note || ''
        };
        updatedCount++;
      }
    });
  });

  return {
    updatedCount,
    newPresentCount,
    matchedStudentsCount,
    unmatchedStudents,
    sessionsCount: Object.keys(sessionMap).length,
    sessionLabel: payload.session ? payload.session.label : (incSessions.length + ' حصة')
  };
}

// Test the merge logic
const lessonTarget = {
  id: 'L1',
  name: 'رياضيات',
  students: [
    { id: 's1', name: 'أحمد سعيد', phone: '01011111111' },
    { id: 's2', name: 'محمود حسن', phone: '01022222222' },
    { id: 's3', name: 'إبراهيم علي', phone: '01033333333' },
    { id: 's4', name: 'سارة خالد', phone: '01044444444' }
  ],
  sessions: [
    { id: 'ss1', label: 'حصة 1', date: '2026-10-01' }
  ],
  records: {
    s1: { ss1: { status: 'st_done' } }, // Ahmed is Present
    s2: { ss1: { status: 'st_noanswer' } } // Mahmoud is Absent
  }
};

const lessonSource = {
  id: 'L1',
  name: 'رياضيات',
  students: [
    { id: 's1_other', name: 'أحمد سعيد', phone: '01011111111' },
    { id: 's2_other', name: 'محمود حسن', phone: '01022222222' },
    { id: 's3_other', name: 'إبراهيم علي', phone: '01033333333' },
    { id: 's4_other', name: 'سارة خالد', phone: '01044444444' }
  ],
  sessions: [
    { id: 'ss1_other', label: 'حصة 1', date: '2026-10-01' }
  ],
  records: {
    s2_other: { ss1_other: { status: 'st_done' } }, // Mahmoud was recorded Present by Person B!
    s3_other: { ss1_other: { status: 'st_apology', note: 'مريض' } },
    s4_other: { ss1_other: { status: 'st_done' } }
  }
};

const payload = createAttendanceTransferPayload(lessonSource, 'ss1_other', 'single_session');
console.log('Payload generated:', payload.scope, 'records count:', Object.keys(payload.records).length);

const result = mergeAttendanceData(lessonTarget, payload);
console.log('Merge Result:', result);

console.log('Final target records:');
console.log('s1 (Ahmed):', lessonTarget.records.s1.ss1);
console.log('s2 (Mahmoud):', lessonTarget.records.s2.ss1);
console.log('s3 (Ibrahim):', lessonTarget.records.s3.ss1);
console.log('s4 (Sara):', lessonTarget.records.s4.ss1);

if (lessonTarget.records.s1.ss1.status !== 'st_done' ||
    lessonTarget.records.s2.ss1.status !== 'st_done' ||
    lessonTarget.records.s3.ss1.status !== 'st_apology' ||
    lessonTarget.records.s4.ss1.status !== 'st_done') {
  throw new Error('Merge assertion failed!');
}

console.log('✅ ALL TEST SCENARIOS PASSED WITH 100% ACCURACY!');
