/* ==========================================================================
   BEJENNY Studio — showroom filter + inquiry board
   --------------------------------------------------------------------------
   서버비 0원 운영 모드
   1) CONFIG.apiUrl 이 비어 있으면 → localStorage 데모 모드
      (미리보기·테스트용. 새로고침해도 작성한 문의가 유지됩니다.)
   2) google-apps-script/Code.gs 를 Google Sheets에 붙여 넣고 웹앱으로 배포한 뒤
      CONFIG.apiUrl 에 웹앱 URL(.../exec)을 넣으면 →
      실제 게시판 모드로 자동 전환됩니다.
      · 목록 조회 (비밀글은 제목·마스킹 작성자·상태만 반환)
      · 새 문의 등록 + 운영자 Gmail 알림
      · 비밀글 비밀번호 확인 후 본문·답변 표시
      · 본인 글 삭제 (등록 시 발급받은 deleteToken 사용)
   ========================================================================== */
(function () {
  "use strict";

  const CONFIG = {
    // ▼ Google Apps Script 웹앱 배포 후 URL을 여기에 붙여 넣으세요. (비워 두면 데모 모드)
    apiUrl: "",
    storageKey: "bejenny_board_v1",
    myIdsKey: "bejenny_board_my_ids_v1",
    tokensKey: "bejenny_board_tokens_v1",
    demoSecretHint: "1234"
  };

  /* ============================== UTILS ============================== */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function maskName(name) {
    const n = String(name || "").trim();
    if (!n) return "익명";
    if (n.indexOf("@") > -1) {
      const parts = n.split("@");
      const id = parts[0];
      const head = id.slice(0, Math.min(2, id.length));
      return head + "*".repeat(Math.max(1, id.length - head.length)) + "@" + parts[1];
    }
    const chars = Array.from(n);
    if (chars.length <= 2) return chars[0] + "*";
    return chars[0] + "*".repeat(chars.length - 2) + chars[chars.length - 1];
  }

  function formatDate(iso) {
    const d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return "-";
    try {
      return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  // Google Apps Script(Code.gs)의 해시와 동일한 규칙: SHA-256("bejenny:" + password)
  async function hashPw(password) {
    const text = "bejenny:" + String(password || "");
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    }
    // 데모 전용 폴백 (보안 컨텍스트가 아닐 때만)
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return "fb" + (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function typeClass(type) {
    if (type === "스킨 구매·세팅") return "buy";
    if (type === "맞춤 제작") return "custom";
    if (type === "기능 문의") return "feature";
    return "etc";
  }

  const LOCK_SVG = '<svg class="ic-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="비밀글"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 2600);
  }

  /* ============================== SEED POSTS (데모용 예시 5건) ============================== */
  async function buildSeed() {
    const pwHash = await hashPw(CONFIG.demoSecretHint);
    return [
      {
        id: "seed-5", no: 5, type: "기능 문의",
        title: "상품 상세 하단 고정 구매바가 모바일에서 안 보여요",
        author: "박지훈", contact: "010-0000-0000",
        skin: "BEJENNY Light 01", budget: "20만 원대",
        content: "BEJENNY Light 01을 라이브 데모로 보고 있습니다. 모바일에서 상품 상세를 열면 하단 고정 구매바(장바구니·바로구매)가 보이지 않습니다. 제 쇼핑몰에 적용할 때 따로 설정해야 하는 부분이 있을까요?",
        secret: false, passwordHash: "", status: "답변완료",
        answer: "문의해 주셔서 감사합니다. Light 01은 모바일 하단 고정 구매바(#orderFixArea)가 기본 포함되어 있습니다.\n\n① 카페24 스마트디자인 편집창에서 '모바일' 탭이 선택되어 있는지\n② 상품 상세 하단의 product_action 모듈이 삭제되지 않았는지\n먼저 확인해 주세요. 그래도 보이지 않으면 구매하신 스킨 버전과 쇼핑몰 주소를 댓글이 아닌 비밀글로 남겨 주시면 수정본으로 안내드리겠습니다.",
        createdAt: "2026-12-22T10:24:00+09:00", mine: false
      },
      {
        id: "seed-4", no: 4, type: "스킨 구매·세팅",
        title: "Light 01 기본 세팅 옵션 문의드립니다",
        author: "김서영", contact: "seo****@example.com",
        skin: "BEJENNY Light 01", budget: "20만 원대",
        content: "BEJENNY Light 01을 200,000원에 구매하려고 합니다. 라이트 라인도 기본 세팅(작업 2일) 옵션을 선택할 수 있나요? 새로 만든 쇼핑몰이라 업로드부터 부탁드리고 싶습니다.",
        secret: true, passwordHash: pwHash, status: "답변완료",
        answer: "문의 감사합니다. 라이트 라인은 즉시 사용형으로 단순 복사 200,000원이며, 기본 세팅 대행은 프리미엄 라인 옵션(260,000원 · 작업 2일)으로 안내하고 있습니다. 라이트 라인도 세팅이 꼭 필요하시면 쇼핑몰 주소와 희망 일정을 함께 남겨 주세요. 가능 일정과 비용을 확인해서 별도로 안내드리겠습니다.",
        createdAt: "2026-12-21T15:02:00+09:00", mine: false
      },
      {
        id: "seed-3", no: 3, type: "맞춤 제작",
        title: "선물세트 카테고리 추가 맞춤 제작 가능할까요?",
        author: "정민수", contact: "010-0000-0000",
        skin: "BEJENNY Light 02", budget: "30만 ~ 50만 원",
        content: "BEJENNY Light 02(푸드·디저트·카페)를 보고 있습니다. 선물세트 카테고리를 새로 만들고, 상품 상세에 구성 카드 3종과 테이스팅 노트를 추가하고 싶습니다. 맞춤 제작이 가능할까요? 예산은 30~50만 원 정도 생각하고 있습니다.",
        secret: false, passwordHash: "", status: "접수대기",
        answer: "",
        createdAt: "2026-12-20T11:40:00+09:00", mine: false
      },
      {
        id: "seed-2", no: 2, type: "스킨 구매·세팅",
        title: "BEJENNY Select — 2차 도메인 적용 문의",
        author: "이은지", contact: "eun****@example.com",
        skin: "BEJENNY Select", budget: "20만 ~ 30만 원",
        content: "BEJENNY Select를 구매하면 A몰과 B몰 두 개의 도메인에 각각 적용할 수 있나요? 같은 운영하는 업체이고 도메인만 다릅니다.",
        secret: true, passwordHash: pwHash, status: "답변완료",
        answer: "스킨 라이선스는 1도메인 1라이선스 기준입니다. 같은 운영사라도 도메인(쇼핑몰)이 다르면 각각 구매해 주셔야 합니다. 추가 도메인 구매 시에는 별도 할인 안내를 드리고 있으니, 연락처로 안내드린 내용을 확인해 주세요.",
        createdAt: "2026-12-19T09:15:00+09:00", mine: false
      },
      {
        id: "seed-1", no: 1, type: "기타",
        title: "세금계산서 발행 가능한가요?",
        author: "최강호", contact: "010-0000-0000",
        skin: "", budget: "미정",
        content: "스킨 구매 후 세금계산서 발행이 가능한가요? 법인 명의로 구매하며, 현금영수증도 가능한지 궁금합니다.",
        secret: false, passwordHash: "", status: "답변완료",
        answer: "가능합니다. 결제 후 사업자등록증과 발급 정보(상호 · 사업자등록번호 · 대표자 · 이메일)를 제작문의 게시판에 남겨 주시면 세금계산서를 발행해 드립니다. 현금영수증 발행도 지원합니다.",
        createdAt: "2026-12-18T14:03:00+09:00", mine: false
      }
    ];
  }

  /* ============================== STORE (demo + api adapter) ============================== */
  const Store = (function () {
    let demoState = null;
    let cbSeq = 0;

    function apiUrl() { return String(CONFIG.apiUrl || "").trim(); }
    function isApi() { return /^https?:\/\//i.test(apiUrl()); }

    function readJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    }
    function writeJson(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    }

    function myIds() { const v = readJson(CONFIG.myIdsKey, []); return Array.isArray(v) ? v : []; }
    function addMyId(id) { const list = myIds(); if (list.indexOf(id) < 0) { list.push(id); writeJson(CONFIG.myIdsKey, list); } }
    function removeMyId(id) { writeJson(CONFIG.myIdsKey, myIds().filter(function (x) { return x !== id; })); }
    function getToken(id) { const t = readJson(CONFIG.tokensKey, {}); return t && t[id] ? t[id] : ""; }
    function setToken(id, token) {
      const t = readJson(CONFIG.tokensKey, {}) || {};
      t[id] = token;
      writeJson(CONFIG.tokensKey, t);
    }

    async function loadDemo() {
      if (demoState) return demoState;
      const saved = readJson(CONFIG.storageKey, null);
      if (saved && Array.isArray(saved.items)) { demoState = saved; return demoState; }
      demoState = { v: 1, items: await buildSeed() };
      writeJson(CONFIG.storageKey, demoState);
      return demoState;
    }
    function saveDemo() { writeJson(CONFIG.storageKey, demoState); }

    // 목록 공개용: 비밀글은 내용·연락처·답변을 제거
    function toPublic(it) {
      const out = {
        id: it.id, no: it.no, type: it.type, title: it.title,
        author: maskName(it.author), createdAt: it.createdAt,
        status: it.status, secret: !!it.secret, mine: !!it.mine
      };
      if (!it.secret) {
        out.content = it.content || "";
        out.answer = it.answer || "";
        out.skin = it.skin || "";
        out.budget = it.budget || "";
      }
      return out;
    }
    function toDetail(it) {
      return {
        id: it.id, no: it.no, type: it.type, title: it.title,
        author: maskName(it.author), createdAt: it.createdAt,
        status: it.status, secret: !!it.secret, mine: !!it.mine,
        content: it.content || "", answer: it.answer || "",
        skin: it.skin || "", budget: it.budget || ""
      };
    }

    // ---- JSONP GET (Apps Script는 script 태그로 CORS 없이 호출) ----
    function apiGet(params) {
      return new Promise(function (resolve, reject) {
        const cb = "__bejennyCb" + Date.now().toString(36) + (++cbSeq);
        let url;
        try {
          url = new URL(apiUrl());
          Object.keys(params || {}).forEach(function (k) { url.searchParams.set(k, params[k]); });
          url.searchParams.set("callback", cb);
        } catch (e) { reject(new Error("CONFIG.apiUrl 주소가 올바르지 않습니다.")); return; }

        const script = document.createElement("script");
        let done = false;
        function cleanup() {
          try { delete window[cb]; } catch (e) { window[cb] = undefined; }
          if (script.parentNode) script.parentNode.removeChild(script);
        }
        const timer = setTimeout(function () {
          if (done) return; done = true; cleanup();
          reject(new Error("요청 시간이 초과되었습니다."));
        }, 15000);
        window[cb] = function (data) {
          if (done) return; done = true; clearTimeout(timer); cleanup(); resolve(data);
        };
        script.onerror = function () {
          if (done) return; done = true; clearTimeout(timer); cleanup();
          reject(new Error("게시판 서버에 연결하지 못했습니다."));
        };
        script.src = url.toString();
        document.head.appendChild(script);
      });
    }

    // ---- POST: text/plain으로 보내 CORS 프리플라이트를 피한다 ----
    async function apiPost(payload) {
      const res = await fetch(apiUrl(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        redirect: "follow"
      });
      if (!res.ok) throw new Error("서버 응답 오류 (HTTP " + res.status + ")");
      return await res.json();
    }

    async function list() {
      if (!isApi()) {
        const s = await loadDemo();
        return s.items.slice().sort(function (a, b) { return Number(b.no) - Number(a.no); }).map(toPublic);
      }
      const res = await apiGet({ action: "list" });
      if (!res || res.ok !== true) throw new Error((res && res.error) || "게시판 목록을 불러오지 못했습니다.");
      const mine = myIds();
      return ((res.data && res.data.items) || []).map(function (it) {
        return Object.assign({}, it, { mine: mine.indexOf(it.id) > -1 });
      });
    }

    async function create(payload) {
      if (!isApi()) {
        const s = await loadDemo();
        const nextNo = s.items.reduce(function (m, it) { return Math.max(m, Number(it.no) || 0); }, 0) + 1;
        const item = {
          id: "local-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
          no: nextNo,
          type: payload.type, title: payload.title, author: payload.author,
          contact: payload.contact, skin: payload.skin || "", budget: payload.budget || "",
          content: payload.content, secret: !!payload.secret,
          passwordHash: payload.secret ? await hashPw(payload.password || "") : "",
          status: "접수대기", answer: "",
          createdAt: new Date().toISOString(), mine: true
        };
        s.items.push(item);
        saveDemo();
        return toPublic(item);
      }
      const res = await apiPost({
        action: "create",
        type: payload.type, title: payload.title, author: payload.author,
        contact: payload.contact, skin: payload.skin || "", budget: payload.budget || "",
        content: payload.content, secret: !!payload.secret, password: payload.password || ""
      });
      if (!res || res.ok !== true) throw new Error((res && res.error) || "문의 등록에 실패했습니다.");
      const item = (res.data && res.data.item) || {};
      if (item.id) {
        addMyId(item.id);
        if (res.data.deleteToken) setToken(item.id, res.data.deleteToken);
      }
      return Object.assign({}, item, { mine: true });
    }

    async function verify(id, password) {
      if (!isApi()) {
        const s = await loadDemo();
        const it = s.items.find(function (x) { return x.id === id; });
        if (!it) return { ok: false, error: "문의를 찾을 수 없습니다." };
        if (it.secret) {
          const h = await hashPw(password || "");
          if (h !== it.passwordHash) return { ok: false, error: "비밀번호가 일치하지 않습니다." };
        }
        return { ok: true, item: toDetail(it) };
      }
      const res = await apiPost({ action: "verify", id: id, password: password || "" });
      if (res && res.ok === true && res.data && res.data.item) return { ok: true, item: res.data.item };
      return { ok: false, error: (res && res.error) || "비밀번호가 일치하지 않습니다." };
    }

    async function remove(id) {
      if (!isApi()) {
        const s = await loadDemo();
        const idx = s.items.findIndex(function (x) { return x.id === id; });
        if (idx < 0) return { ok: false, error: "이미 삭제된 문의입니다." };
        if (!s.items[idx].mine) return { ok: false, error: "이 브라우저에서 작성한 글만 삭제할 수 있습니다." };
        s.items.splice(idx, 1);
        saveDemo();
        return { ok: true };
      }
      const token = getToken(id);
      if (!token) return { ok: false, error: "이 브라우저에서 작성한 글만 삭제할 수 있습니다." };
      const res = await apiPost({ action: "delete", id: id, token: token });
      if (res && res.ok === true) { removeMyId(id); return { ok: true }; }
      return { ok: false, error: (res && res.error) || "삭제하지 못했습니다." };
    }

    return { isApi: isApi, list: list, create: create, verify: verify, remove: remove };
  })();

  /* ============================== SHOWROOM FILTER ============================== */
  function initShowroom() {
    const chips = $$("#showroomChips .chip");
    const cards = $$("#skinGrid .skin-card");
    const countEl = $("#showroomCount");
    if (!chips.length || !cards.length) return;

    function apply(filter, label) {
      let shown = 0;
      cards.forEach(function (card) {
        const tags = (card.dataset.tags || "").split(/\s+/);
        const visible = filter === "all" || tags.indexOf(filter) > -1;
        card.hidden = !visible;
        if (visible) shown++;
      });
      chips.forEach(function (chip) {
        const on = chip.dataset.filter === filter;
        chip.classList.toggle("is-active", on);
        chip.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (countEl) {
        countEl.textContent = filter === "all"
          ? "전체 " + shown + "개 스킨"
          : label + " " + shown + "개 스킨";
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        apply(chip.dataset.filter, chip.dataset.label || chip.textContent.trim());
      });
    });
    apply("all", "전체");
  }

  /* ============================== MODALS ============================== */
  let lastFocused = null;

  function visibleModals() {
    return $$(".modal-backdrop").filter(function (el) { return !el.hidden; });
  }
  function openModal(el, focusTarget) {
    lastFocused = document.activeElement;
    el.hidden = false;
    document.body.classList.add("modal-open");
    if (focusTarget && typeof focusTarget.focus === "function") {
      setTimeout(function () { try { focusTarget.focus(); } catch (e) {} }, 40);
    }
  }
  function closeModal(el) {
    if (!el || el.hidden) return;
    el.hidden = true;
    if (!visibleModals().length) document.body.classList.remove("modal-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      try { lastFocused.focus(); } catch (e) {}
    }
  }

  function initModalGlobals() {
    $$(".modal-backdrop").forEach(function (backdrop) {
      backdrop.addEventListener("mousedown", function (e) {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });
    document.addEventListener("click", function (e) {
      const closer = e.target.closest ? e.target.closest("[data-close-modal]") : null;
      if (closer) {
        const backdrop = closer.closest(".modal-backdrop");
        if (backdrop) closeModal(backdrop);
      }
    });
    document.addEventListener("keydown", function (e) {
      const stack = visibleModals();
      if (!stack.length) return;
      const top = stack[stack.length - 1];
      if (e.key === "Escape") { e.preventDefault(); closeModal(top); return; }
      if (e.key === "Tab") {
        const focusables = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', top)
          .filter(function (el) { return el.offsetParent !== null; });
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ============================== BOARD ============================== */
  const boardState = { items: [], type: "전체", query: "" };
  const els = {};

  function rowHtml(it) {
    const lock = it.secret ? LOCK_SVG : "";
    const mine = it.mine ? '<span class="mine-tag">내 글</span>' : "";
    const statusClass = it.status === "답변완료" ? "done" : "wait";
    return (
      '<button class="board-row board-row--item" type="button" data-id="' + esc(it.id) + '" aria-label="' + esc(it.title) + ' 상세 보기">' +
        '<span class="c-no">' + esc(String(it.no).padStart(2, "0")) + "</span>" +
        '<span class="c-type"><span class="type-tag type-tag--' + typeClass(it.type) + '">' + esc(it.type) + "</span></span>" +
        '<span class="c-title">' + lock + '<span class="title-text">' + esc(it.title) + "</span>" + mine + "</span>" +
        '<span class="c-author">' + esc(it.author) + "</span>" +
        '<span class="c-date">' + esc(formatDate(it.createdAt)) + "</span>" +
        '<span class="c-status"><span class="status status--' + statusClass + '">' + esc(it.status) + "</span></span>" +
      "</button>"
    );
  }

  function renderBoard() {
    const rowsEl = els.rows;
    if (!rowsEl) return;
    const q = boardState.query.trim().toLowerCase();
    const filtered = boardState.items.filter(function (it) {
      if (boardState.type !== "전체" && it.type !== boardState.type) return false;
      if (!q) return true;
      const hay = [it.title, it.type, it.author, it.content || ""].join(" ").toLowerCase();
      return hay.indexOf(q) > -1;
    });

    if (!filtered.length) {
      const message = boardState.query.trim()
        ? "검색어와 일치하는 문의가 없습니다."
        : "이 유형의 문의가 아직 없습니다.";
      rowsEl.innerHTML = '<div class="board-empty"><strong>표시할 문의가 없습니다.</strong>' + esc(message) + "</div>";
    } else {
      rowsEl.innerHTML = filtered.map(rowHtml).join("");
    }

    if (els.total) {
      els.total.textContent = "전체 " + boardState.items.length + "건 · 표시 " + filtered.length + "건";
    }
  }

  async function refreshBoard() {
    try {
      boardState.items = await Store.list();
      renderBoard();
    } catch (err) {
      if (els.rows) {
        els.rows.innerHTML = '<div class="board-empty"><strong>문의 목록을 불러오지 못했습니다.</strong>' + esc(err && err.message ? err.message : "잠시 후 다시 시도해 주세요.") + "</div>";
      }
    }
  }

  function initBoard() {
    els.rows = $("#boardRows");
    els.search = $("#boardSearch");
    els.typeChips = $$("#typeChips .chip");
    els.total = $("#boardTotal");
    els.list = $("#boardRows");

    // mode badge
    const badgeText = $("#modeBadgeText");
    const demoHint = $("#pwDemoHint");
    if (Store.isApi()) {
      if (badgeText) badgeText.textContent = "Google Sheets 연동 · 서버비 0원";
      if (demoHint) demoHint.hidden = true;
    } else {
      if (badgeText) badgeText.textContent = "프런트엔드 초안 · localStorage 데모";
      if (demoHint) demoHint.hidden = false;
    }

    if (els.search) {
      els.search.addEventListener("input", function () {
        boardState.query = els.search.value || "";
        renderBoard();
      });
    }
    els.typeChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        boardState.type = chip.dataset.type || "전체";
        els.typeChips.forEach(function (c) {
          const on = c === chip;
          c.classList.toggle("is-active", on);
          c.setAttribute("aria-pressed", on ? "true" : "false");
        });
        renderBoard();
      });
    });

    if (els.rows) {
      els.rows.addEventListener("click", function (e) {
        const btn = e.target.closest ? e.target.closest(".board-row--item") : null;
        if (!btn) return;
        const item = boardState.items.find(function (x) { return x.id === btn.dataset.id; });
        if (item) openPost(item);
      });
    }

    const writeBtn = $("#openWriteBtn");
    if (writeBtn) writeBtn.addEventListener("click", function () { openWriteModal(); });

    document.addEventListener("click", function (e) {
      const trigger = e.target.closest ? e.target.closest("[data-open-inquiry]") : null;
      if (!trigger) return;
      closeMobileNav();
      openWriteModal({
        type: trigger.dataset.openInquiry,
        skin: trigger.dataset.prefillSkin || "",
        budget: trigger.dataset.prefillBudget || ""
      });
    });

    refreshBoard();
  }

  /* ============================== DETAIL / DELETE ============================== */
  function openPost(item) {
    if (!item.secret) { showDetail(item); return; }
    openPwModal(item);
  }

  function showDetail(item) {
    const modal = $("#detailModal");
    const body = $("#detailBody");
    const noEl = $("#detailNo");
    if (!modal || !body) return;
    if (noEl) noEl.textContent = "NO. " + String(item.no).padStart(2, "0");

    const answer = String(item.answer || "").trim();
    const meta = [];
    if (item.skin) meta.push("관심 스킨 " + esc(item.skin));
    if (item.budget) meta.push("예상 예산 " + esc(item.budget));
    const statusClass = item.status === "답변완료" ? "done" : "wait";

    body.innerHTML =
      '<div class="detail-meta">' +
        '<span class="type-tag type-tag--' + typeClass(item.type) + '">' + esc(item.type) + "</span>" +
        '<span class="status status--' + statusClass + '">' + esc(item.status) + "</span>" +
        '<span class="dot-sep">·</span><span>작성자 ' + esc(item.author) + "</span>" +
        '<span class="dot-sep">·</span><span>' + esc(formatDate(item.createdAt)) + "</span>" +
      "</div>" +
      '<h3 class="detail-title" id="detailTitle">' + (item.secret ? LOCK_SVG : "") + "<span>" + esc(item.title) + "</span></h3>" +
      (meta.length ? '<p class="detail-sub">' + meta.join(" · ") + "</p>" : "") +
      '<div class="qa">' +
        '<div class="qa-block"><span class="qa-label" aria-hidden="true">Q</span><p>' + esc(item.content || "") + "</p></div>" +
        '<div class="qa-block qa-block--a"><span class="qa-label" aria-hidden="true">A</span>' +
          (answer ? "<p>" + esc(answer) + "</p>" : '<p class="qa-pending">답변을 준비하고 있습니다. 접수 순서대로 확인 후 답변드리겠습니다.</p>') +
        "</div>" +
      "</div>" +
      (item.mine ?
        '<div class="delete-zone">' +
          '<button class="btn btn--danger-ghost btn--sm" type="button" id="deleteToggle">내 글 삭제</button>' +
          '<div class="delete-confirm" id="deleteConfirm" hidden>' +
            "<span>정말 삭제할까요?</span>" +
            '<button class="btn btn--danger btn--sm" type="button" id="deleteYes">삭제</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" id="deleteNo">취소</button>' +
          "</div>" +
        "</div>"
      : "");

    openModal(modal, $(".modal-close", modal));
    if (item.mine) bindDelete(item);
  }

  function bindDelete(item) {
    const modal = $("#detailModal");
    const toggle = $("#deleteToggle");
    const confirmBox = $("#deleteConfirm");
    const yes = $("#deleteYes");
    const no = $("#deleteNo");
    if (!toggle || !confirmBox || !yes || !no) return;

    toggle.addEventListener("click", function () { toggle.hidden = true; confirmBox.hidden = false; yes.focus(); });
    no.addEventListener("click", function () { confirmBox.hidden = true; toggle.hidden = false; toggle.focus(); });
    yes.addEventListener("click", async function () {
      yes.disabled = true;
      yes.textContent = "삭제 중…";
      try {
        const res = await Store.remove(item.id);
        if (!res.ok) {
          showToast(res.error || "삭제하지 못했습니다.");
          yes.disabled = false;
          yes.textContent = "삭제";
          return;
        }
        closeModal(modal);
        showToast("문의를 삭제했습니다.");
        await refreshBoard();
      } catch (err) {
        showToast((err && err.message) || "삭제하지 못했습니다.");
        yes.disabled = false;
        yes.textContent = "삭제";
      }
    });
  }

  /* ============================== PASSWORD MODAL ============================== */
  let pendingPwItem = null;

  function openPwModal(item) {
    const modal = $("#pwModal");
    const input = $("#pwInput");
    const err = $("#pwError");
    pendingPwItem = item;
    if (!modal) return;
    if (input) input.value = "";
    if (err) { err.hidden = true; err.textContent = ""; }
    openModal(modal, input);
  }

  function initPwModal() {
    const form = $("#pwForm");
    if (!form) return;
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!pendingPwItem) return;
      const input = $("#pwInput");
      const err = $("#pwError");
      const submit = $("#pwSubmit");
      const pw = input ? input.value : "";
      if (!pw) {
        if (err) { err.textContent = "비밀번호를 입력해 주세요."; err.hidden = false; }
        if (input) input.focus();
        return;
      }
      if (err) err.hidden = true;
      if (submit) { submit.disabled = true; submit.textContent = "확인 중…"; }
      try {
        const res = await Store.verify(pendingPwItem.id, pw);
        if (!res.ok) {
          if (err) { err.textContent = res.error || "비밀번호가 일치하지 않습니다."; err.hidden = false; }
          if (input) { input.select(); input.focus(); }
          return;
        }
        const item = Object.assign({}, res.item, { mine: !!pendingPwItem.mine });
        const modal = $("#pwModal");
        pendingPwItem = null;
        closeModal(modal);
        showDetail(item);
      } catch (ex) {
        if (err) { err.textContent = (ex && ex.message) || "확인하지 못했습니다. 잠시 후 다시 시도해 주세요."; err.hidden = false; }
      } finally {
        if (submit) { submit.disabled = false; submit.textContent = "확인"; }
      }
    });
  }

  /* ============================== WRITE MODAL ============================== */
  function resetWriteForm() {
    const form = $("#writeForm");
    if (form) form.reset();
    const pwField = $("#pwField");
    const pw = $("#fPw");
    const err = $("#writeError");
    if (pwField) pwField.hidden = true;
    if (pw) { pw.required = false; pw.value = ""; }
    if (err) { err.hidden = true; err.textContent = ""; }
    const submit = $("#writeSubmit");
    if (submit) { submit.disabled = false; submit.textContent = "문의 등록하기"; }
  }

  function setSelectValue(select, value) {
    if (!select || !value) return;
    const exists = Array.prototype.some.call(select.options, function (o) { return o.value === value; });
    if (exists) select.value = value;
  }

  function openWriteModal(prefill) {
    const modal = $("#writeModal");
    if (!modal) return;
    resetWriteForm();
    if (prefill) {
      setSelectValue($("#fType"), prefill.type);
      setSelectValue($("#fSkin"), prefill.skin);
      setSelectValue($("#fBudget"), prefill.budget);
    }
    openModal(modal, $("#fAuthor"));
  }

  function initWriteModal() {
    const form = $("#writeForm");
    if (!form) return;
    const secretBox = $("#fSecret");
    const pwField = $("#pwField");
    const pw = $("#fPw");

    if (secretBox) {
      secretBox.addEventListener("change", function () {
        const on = secretBox.checked;
        if (pwField) pwField.hidden = !on;
        if (pw) pw.required = on;
        if (on && pw) setTimeout(function () { pw.focus(); }, 30);
      });
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const errEl = $("#writeError");
      const submit = $("#writeSubmit");
      const fail = function (msg, field) {
        if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
        if (field) field.focus();
      };
      if (errEl) errEl.hidden = true;

      const type = $("#fType").value;
      const author = $("#fAuthor").value.trim();
      const contact = $("#fContact").value.trim();
      const skin = $("#fSkin").value;
      const budget = $("#fBudget").value;
      const title = $("#fTitle").value.trim();
      const content = $("#fContent").value.trim();
      const secret = !!$("#fSecret").checked;
      const password = $("#fPw").value;

      if (!type) return fail("문의 유형을 선택해 주세요.", $("#fType"));
      if (!author) return fail("작성자 이름을 입력해 주세요.", $("#fAuthor"));
      if (contact.length < 3) return fail("연락처 또는 이메일을 입력해 주세요.", $("#fContact"));
      if (!title) return fail("제목을 입력해 주세요.", $("#fTitle"));
      if (content.length < 5) return fail("문의 내용을 5자 이상 입력해 주세요.", $("#fContent"));
      if (secret && password.length < 4) return fail("비밀글 비밀번호는 4자리 이상 입력해 주세요.", $("#fPw"));

      if (submit) { submit.disabled = true; submit.textContent = "등록 중…"; }
      try {
        await Store.create({
          type: type, author: author, contact: contact, skin: skin, budget: budget,
          title: title, content: content, secret: secret, password: secret ? password : ""
        });
        closeModal($("#writeModal"));
        showToast("문의가 등록되었습니다. 확인 후 답변드리겠습니다.");
        await refreshBoard();
        resetWriteForm();
      } catch (ex) {
        if (submit) { submit.disabled = false; submit.textContent = "문의 등록하기"; }
        fail((ex && ex.message) || "문의 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  /* ============================== NAV / HEADER ============================== */
  const navToggle = () => $("#navToggle");
  const primaryNav = () => $("#primaryNav");

  function closeMobileNav() {
    const nav = primaryNav();
    const btn = navToggle();
    if (!nav || !btn) return;
    nav.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "메뉴 열기");
  }

  function initHeader() {
    const btn = navToggle();
    const nav = primaryNav();
    if (btn && nav) {
      btn.addEventListener("click", function () {
        const open = !nav.classList.contains("is-open");
        nav.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
      });
      $$("a", nav).forEach(function (a) { a.addEventListener("click", closeMobileNav); });
      document.addEventListener("click", function (e) {
        if (!nav.classList.contains("is-open")) return;
        if (nav.contains(e.target) || btn.contains(e.target)) return;
        closeMobileNav();
      });
    }
    const header = $("#siteHeader");
    const onScroll = function () {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ============================== INIT ============================== */
  function init() {
    initShowroom();
    initModalGlobals();
    initHeader();
    initBoard();
    initPwModal();
    initWriteModal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
