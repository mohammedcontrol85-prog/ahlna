/**
 * أهلنا — واجهة بيانات بسيطة فوق Google Sheet.
 * الشيت فيه تبويبين: entries و debts (الصف الأول عناوين الأعمدة).
 * الرمز السري يتخزن في Script Properties باسم KEY.
 */
// معرّف ملف «أهلنا - بيانات الموقع» بالدرايف
const SHEET_ID = '1-Wbx20-V9e8WsaSSOvGU05_KFrSomm9Jv8qaRoJOoJ4';

const COLS = {
  entries: ['id', 'type', 'date', 'amount', 'cat', 'note', 'at'],
  debts: ['id', 'kind', 'date', 'amount', 'desc', 'paid', 'at'],
};

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function checkKey_(key) {
  const real = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!real || key !== real) throw new Error('bad_key');
}

function sheet_(name) {
  if (!COLS[name]) throw new Error('bad_collection');
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, COLS[name].length).setValues([COLS[name]]);
  }
  // التاريخ والمعرّف نص حتى الشيت ما يحولهم
  sh.getRange('A:A').setNumberFormat('@');
  sh.getRange('C:C').setNumberFormat('@');
  return sh;
}

function readAll_(name) {
  const sh = sheet_(name), cols = COLS[name];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues()
    .filter(r => r[0] !== '')
    .map(r => {
      const o = {};
      cols.forEach((c, i) => { o[c] = r[i]; });
      o.id = String(o.id);
      o.amount = Number(o.amount) || 0;
      o.at = Number(o.at) || 0;
      if (o.date instanceof Date) o.date = Utilities.formatDate(o.date, 'Asia/Baghdad', 'yyyy-MM-dd');
      o.date = String(o.date || '');
      if ('paid' in o) o.paid = o.paid === true || String(o.paid).toUpperCase() === 'TRUE';
      return o;
    });
}

function findRow_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return -1;
}

function toRow_(name, id, data) {
  return COLS[name].map(c => {
    if (c === 'id') return id;
    const v = data[c];
    if (c === 'paid') return v ? 'TRUE' : 'FALSE';
    return v === undefined || v === null ? '' : v;
  });
}

function doGet(e) {
  try {
    checkKey_(e.parameter.key);
    return out_({ ok: true, entries: readAll_('entries'), debts: readAll_('debts') });
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const b = JSON.parse(e.postData.contents);
    checkKey_(b.key);
    lock.waitLock(20000);
    const name = b.col, sh = sheet_(name);
    let id = b.id ? String(b.id) : '';
    if (b.op === 'add') {
      id = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      sh.appendRow(toRow_(name, id, b.data));
    } else if (b.op === 'set' || b.op === 'update') {
      const row = findRow_(sh, id);
      let data = b.data;
      if (b.op === 'update') {
        const cur = readAll_(name).find(x => x.id === id);
        if (!cur) throw new Error('not_found');
        data = Object.assign(cur, b.data);
      }
      if (row < 0) sh.appendRow(toRow_(name, id, data));
      else sh.getRange(row, 1, 1, COLS[name].length).setValues([toRow_(name, id, data)]);
    } else if (b.op === 'delete') {
      const row = findRow_(sh, id);
      if (row > 0) sh.deleteRow(row);
    } else {
      throw new Error('bad_op');
    }
    return out_({ ok: true, id: id });
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
