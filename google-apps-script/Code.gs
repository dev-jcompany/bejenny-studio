/**
 * ============================================================================
 *  BEJENNY Studio — 제작문의 게시판 백엔드 (Google Apps Script · 서버비 0원)
 * ============================================================================
 *  · 게시판 DB      : Google Sheets 1개 (시트 이름: inquiries, 자동 생성)
 *  · 새 문의 알림   : 운영자 Gmail로 즉시 메일 발송 (MailApp.sendEmail)
 *  · 비밀글          : 목록에는 제목·마스킹 작성자·상태만 반환.
 *                      비밀번호(SHA-256) 확인 후에만 본문·답변 반환.
 *  · 답변 등록       : 시트에서 status 칸을 "답변완료"로 바꾸고 answer 칸에 답변을 적으면
 *                      홈페이지 게시판에 자동 반영됩니다.
 *  · 본인 글 삭제    : 등록 응답으로만 받은 deleteToken이 일치할 때만 삭제.
 *
 *  [설치 순서 — 약 5분, 무료 · 신용카드 불필요]
 *   1. Google Sheets 새 스프레드시트를 만든다.
 *   2. 메뉴 [확장 프로그램] → [Apps Script] 를 연다.
 *   3. 기본 코드를 지우고 이 파일(Code.gs) 전체를 붙여 넣는다.
 *   4. 아래 OPERATOR_EMAIL 을 실제 알림 받을 Gmail 주소로 바꾼다.
 *   5. [배포] → [새 배포] → 유형: 웹앱
 *        · 실행 계정: 나
 *        · 접근 권한: 모든 사용자 (Anyone)   ← 익명 방문자 조회를 위해 필요
 *      → 배포 후 나오는 ".../exec" 주소를 복사한다.
 *   6. 홈페이지의 app.js 에서 CONFIG.apiUrl 에 그 주소를 붙여 넣는다.
 *      (예: apiUrl: "https://script.google.com/macros/s/AKfycb.../exec")
 *   7. 첫 요청이 들어오면 Google 로그인/권한 요청이 한 번 나옵니다.
 *      "고급" → "안전하지 않음(계속)" → "허용"을 누르면 끝.
 * ============================================================================
 */

/* ============================== 설정 ============================== */

// 알림 메일을 받을 운영자 Gmail 주소 (콤마로 여러 명 가능)
var OPERATOR_EMAIL = 'your-email@gmail.com';

// 새 문의 등록 시 메일 알림 보내기
var NOTIFY_ON_CREATE = true;

// 스프레드시트에 바인딩된 스크립트라면 비워 두세요.
// 별도 스크립트로 만들었다면 스프레드시트 ID를 입력하세요.
var SPREADSHEET_ID = '';

// 목록 응답 최대 개수
var MAX_ITEMS = 500;

// 비밀번호 해시 규칙 (app.js 의 SHA-256("bejenny:" + password) 와 반드시 동일해야 합니다)
var PASSWORD_SALT = 'bejenny:';

var SHEET_NAME = 'inquiries';
var HEADERS = [
  'id',            // A  문의 고유 ID (자동 생성)
  'no',            // B  게시글 번호 (1, 2, 3 ...)
  'type',          // C  유형: 스킨 구매·세팅 / 맞춤 제작 / 기능 문의 / 기타
  'title',         // D  제목
  'author',        // E  작성자 이름 (원문 — 목록에는 마스킹해서 노출)
  'contact',       // F  연락처 / 이메일 (절대 공개하지 않음)
  'skin',          // G  관심 스킨
  'budget',        // H  예상 예산
  'content',       // I  문의 내용
  'secret',        // J  비밀글 여부 (TRUE/FALSE)
  'passwordHash',  // K  비밀번호 SHA-256 해시 (원문 저장 금지)
  'status',        // L  접수대기 / 답변완료   ← 운영자가 이 칸을 바꾸면 반영
  'answer',        // M  관리자 답변          ← 운영자가 이 칸에 답변을 적으면 반영
  'createdAt',     // N  작성 시각 (ISO)
  'updatedAt',     // O  수정 시각 (ISO)
  'deleteToken'    // P  본인 글 삭제용 토큰 (등록 응답으로만 전달, 절대 공개 안 함)
];

var ALLOWED_TYPES = ['스킨 구매·세팅', '맞춤 제작', '기능 문의', '기타'];

/* ============================== 설정 확인용 메뉴 ============================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BEJENNY 게시판')
    .addItem('시트 초기화 (헤더 만들기)', 'setupSheet')
    .addToUi();
}

/**
 * 시트 이름이 inquiries 인 시트를 만들고 헤더를 세팅합니다.
 * (직접 실행하지 않아도 첫 요청 시 자동으로 만들어집니다.)
 */
function setupSheet() {
  var sheet = getSheet_();
  return '시트 준비 완료: ' + sheet.getName();
}

/* ============================== GET: 공개 목록 ============================== */

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || 'list';
  var res;
  try {
    if (action === 'list') {
      res = listPublic_();
    } else if (action === 'ping') {
      res = { ok: true, data: { pong: true, time: new Date().toISOString() } };
    } else {
      res = { ok: false, error: '알 수 없는 요청입니다.' };
    }
  } catch (err) {
    res = { ok: false, error: String((err && err.message) || err) };
  }
  return respond_(res, params.callback);
}

/* ============================== POST: 등록 / 비밀글 확인 / 삭제 ============================== */

function doPost(e) {
  var res;
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
    var action = body.action;
    if (action === 'create') {
      res = createInquiry_(body);
    } else if (action === 'verify') {
      res = verifyPassword_(body.id, body.password);
    } else if (action === 'delete') {
      res = deleteInquiry_(body.id, body.token);
    } else {
      res = { ok: false, error: '알 수 없는 요청입니다.' };
    }
  } catch (err) {
    res = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(res))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 공개 목록.
 * 비밀글은 id · no · type · 제목 · 마스킹 작성자 · 상태 · 작성일만 반환합니다.
 * (연락처 · 내용 · 답변 · 비밀번호 해시 · deleteToken 은 절대 포함하지 않습니다.)
 */
function listPublic_() {
  var items = readAll_()
    .sort(function (a, b) { return b.no - a.no; })
    .slice(0, MAX_ITEMS)
    .map(function (it) {
      var base = {
        id: String(it.id),
        no: it.no,
        type: String(it.type || ''),
        title: String(it.title || ''),
        author: maskName_(it.author),
        createdAt: it.createdAt,
        status: String(it.status || '접수대기'),
        secret: !!it.secret
      };
      if (!it.secret) {
        base.content = String(it.content || '');
        base.answer = String(it.answer || '');
        base.skin = String(it.skin || '');
        base.budget = String(it.budget || '');
      }
      return base;
    });
  return { ok: true, data: { items: items, count: items.length } };
}

/**
 * 새 문의 저장 + 운영자 메일 알림.
 */
function createInquiry_(body) {
  var type = clean_(body.type);
  var title = clean_(body.title);
  var author = clean_(body.author);
  var contact = clean_(body.contact);
  var skin = clean_(body.skin);
  var budget = clean_(body.budget);
  var content = clean_(body.content);
  var secret = body.secret === true || body.secret === 'true';
  var password = String(body.password || '');

  if (ALLOWED_TYPES.indexOf(type) < 0) return { ok: false, error: '문의 유형을 선택해 주세요.' };
  if (!author) return { ok: false, error: '작성자 이름을 입력해 주세요.' };
  if (author.length > 40) return { ok: false, error: '작성자 이름이 너무 깁니다.' };
  if (contact.length < 3 || contact.length > 120) return { ok: false, error: '연락처 또는 이메일을 확인해 주세요.' };
  if (!title || title.length > 120) return { ok: false, error: '제목은 1~120자로 입력해 주세요.' };
  if (content.length < 5 || content.length > 3000) return { ok: false, error: '문의 내용은 5~3000자로 입력해 주세요.' };
  if (secret && password.length < 4) return { ok: false, error: '비밀글 비밀번호는 4자리 이상 입력해 주세요.' };
  if (skin.length > 80) skin = skin.slice(0, 80);
  if (budget.length > 40) budget = budget.slice(0, 40);
  if (budget.length === 0) budget = '미정';

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet_();
    var rows = readAll_();
    var maxNo = 0;
    rows.forEach(function (r) { if (r.no > maxNo) maxNo = r.no; });
    var no = maxNo + 1;

    var now = new Date();
    var id = Utilities.getUuid();
    var deleteToken = Utilities.getUuid() + '-' + Utilities.getUuid();
    var passwordHash = secret ? sha256Hex_(PASSWORD_SALT + password) : '';

    var values = {
      id: id,
      no: no,
      type: type,
      title: title,
      author: author,
      contact: contact,
      skin: skin,
      budget: budget,
      content: content,
      secret: secret,
      passwordHash: passwordHash,
      status: '접수대기',
      answer: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deleteToken: deleteToken
    };
    var row = HEADERS.map(function (h) { return values[h]; });
    sheet.appendRow(row);

    try {
      notifyOperator_(values);
    } catch (mailErr) {
      // 메일 발송이 실패해도 문의 저장은 유지합니다.
      console.error('알림 메일 실패: ' + mailErr);
    }

    return {
      ok: true,
      data: {
        item: {
          id: id,
          no: no,
          type: type,
          title: title,
          author: maskName_(author),
          createdAt: values.createdAt,
          status: values.status,
          secret: secret
        },
        deleteToken: deleteToken
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 비밀글 비밀번호 확인.
 * 일치할 때만 본문 · 답변 · 관심 스킨 · 예산을 돌려줍니다. (연락처 · 해시 · 토큰 제외)
 * 공개글은 비밀번호 없이도 같은 형식으로 돌려줍니다.
 */
function verifyPassword_(id, password) {
  if (!id) return { ok: false, error: '문의 번호가 없습니다.' };
  var item = findById_(id);
  if (!item) return { ok: false, error: '문의를 찾을 수 없습니다.' };

  if (item.secret) {
    var hash = sha256Hex_(PASSWORD_SALT + String(password || ''));
    if (!item.passwordHash || hash !== String(item.passwordHash)) {
      return { ok: false, error: '비밀번호가 일치하지 않습니다.' };
    }
  }

  return {
    ok: true,
    data: {
      item: {
        id: String(item.id),
        no: item.no,
        type: String(item.type || ''),
        title: String(item.title || ''),
        author: maskName_(item.author),
        createdAt: item.createdAt,
        status: String(item.status || '접수대기'),
        secret: !!item.secret,
        content: String(item.content || ''),
        answer: String(item.answer || ''),
        skin: String(item.skin || ''),
        budget: String(item.budget || '')
      }
    }
  };
}

/**
 * 본인 글 삭제. 등록 응답으로만 받은 deleteToken이 일치할 때만 삭제합니다.
 */
function deleteInquiry_(id, token) {
  if (!id || !token) return { ok: false, error: '삭제 권한이 없습니다.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet_();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { ok: false, error: '문의를 찾을 수 없습니다.' };
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var tokens = sheet.getRange(2, 16, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        var stored = String(tokens[i][0] || '');
        if (!stored || stored !== String(token)) {
          return { ok: false, error: '삭제 권한이 없습니다.' };
        }
        sheet.deleteRow(i + 2);
        return { ok: true, data: { deleted: String(id) } };
      }
    }
    return { ok: false, error: '이미 삭제된 문의입니다.' };
  } finally {
    lock.releaseLock();
  }
}

/* ============================== 내부 도우미 ============================== */

function getSpreadsheet_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('스프레드시트에 바인딩된 스크립트가 아닙니다. SPREADSHEET_ID를 입력해 주세요.');
  }
  return ss;
}

function getSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#F2EFE9');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 280);
    sheet.setColumnWidth(4, 280);
    sheet.setColumnWidth(9, 420);
    sheet.setColumnWidth(13, 420);
  }
  return sheet;
}

function readAll_() {
  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    var obj = {};
    for (var c = 0; c < HEADERS.length; c++) obj[HEADERS[c]] = r[c];
    obj.id = String(obj.id);
    obj.no = Number(obj.no) || 0;
    obj.secret = obj.secret === true || String(obj.secret).toUpperCase() === 'TRUE';
    obj.createdAt = toIso_(obj.createdAt);
    obj.updatedAt = toIso_(obj.updatedAt);
    list.push(obj);
  }
  return list;
}

function findById_(id) {
  var rows = readAll_();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) return rows[i];
  }
  return null;
}

function toIso_(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]') return value.toISOString();
  return String(value);
}

function clean_(value) {
  return String(value == null ? '' : value).replace(/\r\n/g, '\n').trim();
}

function maskName_(name) {
  var n = String(name == null ? '' : name).trim();
  if (!n) return '익명';
  if (n.indexOf('@') > -1) {
    var parts = n.split('@');
    var head = parts[0].slice(0, 2);
    return head + new Array(Math.max(2, parts[0].length - head.length + 1)).join('*') + '@' + parts[1];
  }
  if (n.length <= 2) return n.charAt(0) + '*';
  var mid = '';
  for (var i = 0; i < n.length - 2; i++) mid += '*';
  return n.charAt(0) + mid + n.charAt(n.length - 1);
}

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  var out = '';
  for (var i = 0; i < bytes.length; i++) {
    var v = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += ('0' + v.toString(16)).slice(-2);
  }
  return out;
}

function escHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * 운영자 Gmail 알림.
 * 메일에 적힌 번호(no)로 시트에서 행을 찾아 status = "답변완료", answer = 답변 을 채우면
 * 홈페이지 목록과 상세에 자동으로 반영됩니다.
 */
function notifyOperator_(v) {
  if (!NOTIFY_ON_CREATE) return;
  var to = String(OPERATOR_EMAIL || '').trim();
  if (!to || to.indexOf('@') < 0) return;

  var subject = '[BEJENNY 제작문의] #' + v.no + ' ' + v.title + (v.secret ? ' (비밀글)' : '');
  var html =
    '<div style="font-family:Arial,\'Noto Sans KR\',sans-serif;max-width:640px;margin:0 auto;color:#111;">' +
      '<div style="background:#111;color:#fff;padding:18px 22px;border-radius:16px 16px 0 0;">' +
        '<div style="font-size:12px;letter-spacing:2px;color:#CDB08A;">BEJENNY STUDIO · INQUIRY</div>' +
        '<div style="font-size:21px;font-weight:800;margin-top:6px;">#' + v.no + ' ' + escHtml_(v.title) + '</div>' +
      '</div>' +
      '<div style="border:1px solid #E4DFD6;border-top:0;border-radius:0 0 16px 16px;padding:22px;background:#FAF9F6;">' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.7;">' +
          '<tr><td style="width:96px;color:#6E6A63;padding:3px 0;">유형</td><td><b>' + escHtml_(v.type) + '</b>' + (v.secret ? ' · <span style="color:#8A5A1F;">비밀글</span>' : '') + '</td></tr>' +
          '<tr><td style="color:#6E6A63;padding:3px 0;">작성자</td><td>' + escHtml_(v.author) + '</td></tr>' +
          '<tr><td style="color:#6E6A63;padding:3px 0;">연락처</td><td>' + escHtml_(v.contact) + '</td></tr>' +
          '<tr><td style="color:#6E6A63;padding:3px 0;">관심 스킨</td><td>' + escHtml_(v.skin || '-') + '</td></tr>' +
          '<tr><td style="color:#6E6A63;padding:3px 0;">예상 예산</td><td>' + escHtml_(v.budget || '-') + '</td></tr>' +
        '</table>' +
        '<div style="margin-top:16px;padding:16px;background:#fff;border:1px solid #E4DFD6;border-radius:12px;white-space:pre-wrap;font-size:14px;line-height:1.8;">' +
          escHtml_(v.content) +
        '</div>' +
        '<div style="margin-top:18px;padding:12px 14px;background:#F2EFE9;border-radius:10px;font-size:12.5px;color:#6E6A63;line-height:1.7;">' +
          '답변 방법: 시트 <b>inquiries</b>의 <b>' + v.no + '번 행</b>에서 <b>status</b>를 <b>답변완료</b>로 바꾸고 <b>answer</b> 칸에 답변을 적으면 홈페이지에 바로 반영됩니다.' +
        '</div>' +
      '</div>' +
    '</div>';

  MailApp.sendEmail({
    to: to,
    subject: subject,
    htmlBody: html
  });
}

function respond_(res, callback) {
  var json = JSON.stringify(res);
  // JSONP (script 태그 요청) 지원
  if (callback && /^[A-Za-z0-9_]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}
