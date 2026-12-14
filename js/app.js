/* Luyện đề Reading B1 — web tĩnh, không backend. Dữ liệu: data/questions.js (window.QUESTION_DATA) */
(function () {
  "use strict";

  const DATA = window.QUESTION_DATA;
  const app = document.getElementById("app");
  if (!DATA) {
    app.innerHTML = '<div class="container"><div class="card empty">Không tải được dữ liệu <code>data/questions.js</code>.</div></div>';
    return;
  }

  // ---------------------------------------------------------------- dữ liệu
  const Q = {};
  DATA.questions.forEach((q) => (Q[q.id] = q));
  const P = DATA.passages;
  const TESTS = {};            // key "p3-d4" -> test
  DATA.tests.forEach((t) => (TESTS[`p${t.part}-d${t.de}`] = t));

  const PART_INFO = {
    1: { name: "Biển báo & tin nhắn", desc: "Đọc biển báo/tin nhắn, chọn A/B/C" },
    2: { name: "Ghép người với địa điểm", desc: "5 người · chọn nơi phù hợp" },
    3: { name: "Đúng / Sai", desc: "10 câu True/False mỗi đề" },
    4: { name: "Đọc hiểu", desc: "5 câu A/B/C/D mỗi đề" },
    5: { name: "Điền từ", desc: "Chọn từ đúng cho chỗ trống" },
  };

  // Part 1 chia nhóm 5 câu
  const P1_GROUPS = [];
  for (let s = 1; s <= 89; s += 5) {
    const ids = [];
    for (let n = s; n <= Math.min(s + 4, 89); n++) ids.push(`p1-q${n}`);
    P1_GROUPS.push({ key: `p1-g${s}`, part: 1, from: s, to: Math.min(s + 4, 89), question_ids: ids });
  }

  function testsOfPart(part) {
    if (part === 1) {
      return P1_GROUPS.map((g) => ({
        key: g.key, part: 1, label: `Câu ${g.from}–${g.to}`, sub: `${g.question_ids.length} câu`, question_ids: g.question_ids,
      }));
    }
    return DATA.tests.filter((t) => t.part === part).map((t) => {
      const p = P[t.passage_id];
      let title = (p && p.title) || "";
      if (!title && t.part === 5 && p && p.text) title = p.text.replace(/\{\{[^}]+\}\}/g, "…").slice(0, 60) + "…";
      if (!title && p && p.paragraphs && p.paragraphs.length) title = p.paragraphs[0].slice(0, 60) + "…";
      if (!title && p && p.instructions) title = p.instructions.slice(0, 70) + "…";
      return {
        key: `p${t.part}-d${t.de}`, part: t.part, de: t.de, label: `Đề ${t.de}`,
        sub: title.replace(/ · /g, " — "), question_ids: t.question_ids,
        selfKey: t.question_ids.some((id) => Q[id].answer_note && /tự giải/.test(Q[id].answer_note)),
      };
    });
  }

  // Đề thi tổng hợp: Đề N = Part 1 nhóm N (câu 5N-4..5N) + Part 2/3/4/5 đề N, không trộn số đề
  const EXAMS = [];
  for (let k = 1; k <= P1_GROUPS.length; k++) {
    const parts = [2, 3, 4, 5].map((p) => TESTS[`p${p}-d${k}`]);
    if (parts.some((t) => !t) || parts[3].question_ids.length !== 10) continue;
    EXAMS.push({ k, key: `exam-${k}`, ids: [...P1_GROUPS[k - 1].question_ids, ...parts.flatMap((t) => t.question_ids)] });
  }

  // ---------------------------------------------------------------- lưu trữ
  const LS_SET = "b1reading.settings";
  const LS_PROG = "b1reading.progress";
  const LS_SESSION = "b1reading.session";
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const settings = Object.assign({ shuffleOptions: true, shuffleQuestions: false, timer: true, theme: null }, load(LS_SET, {}));
  let progress = load(LS_PROG, { best: {}, history: [] });
  if (!progress.best) progress.best = {};
  if (!progress.history) progress.history = [];
  const saveSettings = () => save(LS_SET, settings);
  const saveProgress = () => save(LS_PROG, progress);

  // ---------------------------------------------------------------- tiện ích
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const LETTERS = "ABCDEFGH";
  const score30 = (c, t) => (t ? Math.round((c / t) * 30 * 2) / 2 : 0);
  const fmt30 = (x) => String(x).replace(".", ",");
  const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(r).padStart(2, "0")}`; };
  const fmtDate = (ts) => new Date(ts).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const isWide = () => matchMedia("(min-width: 900px)").matches;

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  function setTheme(t) {
    settings.theme = t; saveSettings();
    document.documentElement.dataset.theme = t;
  }
  const curTheme = () => document.documentElement.dataset.theme || "light";
  const themeBtn = () => `<button class="icon-btn" data-act="theme" title="Chế độ sáng/tối" aria-label="Chế độ sáng/tối">${curTheme() === "dark" ? "☀️" : "🌙"}</button>`;

  // ---------------------------------------------------------------- phiên làm bài
  let S = null;          // phiên hiện tại
  let timerId = null;

  function optionOrder(q, part) {
    const letters = Object.keys(q.options);
    if (part === 3) return letters;                 // True/False giữ nguyên
    if (part === 2) return null;                    // Part 2 xáo theo bài (danh sách địa điểm)
    return settings.shuffleOptions ? shuffle(letters) : letters;
  }

  function newSession({ key, title, ids, mode, kind }) {
    // nhóm câu thành "trang": Part 1 mỗi câu một trang; Part 2–5 mỗi bài đọc một trang
    let ordered = ids.slice();
    const groups = [];
    const byPassage = {};
    ordered.forEach((id) => {
      const q = Q[id];
      if (q.passage_id) {
        if (!byPassage[q.passage_id]) { byPassage[q.passage_id] = { passage_id: q.passage_id, part: q.part, ids: [] }; groups.push(byPassage[q.passage_id]); }
        byPassage[q.passage_id].ids.push(id);
      } else {
        groups.push({ passage_id: null, part: q.part, ids: [id] });
      }
    });
    if (settings.shuffleQuestions) {
      // xáo câu: Part 1 xáo giữa các câu; Part 2–4 xáo trong bài; Part 5 giữ thứ tự (chỗ trống theo vị trí)
      const p1 = groups.filter((g) => g.part === 1);
      const p1s = shuffle(p1);
      let k = 0;
      for (let i = 0; i < groups.length; i++) if (groups[i].part === 1) groups[i] = p1s[k++];
      groups.forEach((g) => { if (g.part >= 2 && g.part <= 4) g.ids = shuffle(g.ids); });
    }
    const order = {}, placeOrder = {};
    groups.forEach((g) => {
      g.ids.forEach((id) => (order[id] = optionOrder(Q[id], g.part)));
      if (g.part === 2) {
        const letters = Object.keys(P[g.passage_id].options);
        placeOrder[g.passage_id] = settings.shuffleOptions ? shuffle(letters) : letters;
      }
    });
    const flat = [];
    groups.forEach((g, gi) => g.ids.forEach((id) => flat.push({ id, page: gi })));
    return {
      key, title, mode, kind: kind || "test", pages: groups, flat, order, placeOrder,
      answers: {}, page: 0, cur: flat[0].id, startedAt: Date.now(), elapsed: 0,
      timer: settings.timer, submitted: false, finishedAt: null, tab: "q",
    };
  }

  const persistSession = () => { if (S && !S.submitted) save(LS_SESSION, S); else localStorage.removeItem(LS_SESSION); };
  const displayNo = (id) => S.flat.findIndex((x) => x.id === id) + 1;

  function startTimer() {
    stopTimer();
    let last = Date.now();
    timerId = setInterval(() => {
      if (!S || S.submitted) return stopTimer();
      const now = Date.now(); S.elapsed += (now - last) / 1000; last = now;
      const el = document.getElementById("timer");
      if (el) el.textContent = "⏱ " + fmtTime(S.elapsed);
      if (Math.floor(S.elapsed) % 10 === 0) persistSession();
    }, 1000);
  }
  function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }

  // ---------------------------------------------------------------- điều hướng
  function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }
  window.addEventListener("hashchange", route);

  function route() {
    const h = location.hash || "#/";
    closeModal();
    if (h.startsWith("#/part/")) return renderPart(parseInt(h.split("/")[2], 10) || 1);
    if (h === "#/quiz") {
      if (!S) { const saved = load(LS_SESSION, null); if (saved) S = saved; }
      if (S && !S.submitted) return renderQuiz();
      return go("#/");
    }
    if (h === "#/result") { if (S && S.submitted) return renderResult(); return go("#/"); }
    renderHome();
  }

  // ---------------------------------------------------------------- trang chủ
  function partStats(part) {
    const tests = testsOfPart(part);
    let done = 0, sum = 0;
    tests.forEach((t) => { const b = progress.best[t.key]; if (b) { done++; sum += b.score; } });
    return { total: tests.length, done, avg: done ? Math.round((sum / done) * 2) / 2 : null };
  }

  function renderHome() {
    stopTimer();
    document.title = "Luyện đề Reading B1";
    const saved = load(LS_SESSION, null);
    const parts = [1, 2, 3, 4, 5].map((p) => {
      const st = partStats(p);
      const pct = Math.round((st.done / st.total) * 100);
      return `<button class="card part-card" data-act="part" data-part="${p}">
        <span class="ptitle"><span class="pnum">Part ${p}</span> ${esc(PART_INFO[p].name)}</span>
        <span class="muted small">${esc(PART_INFO[p].desc)} · ${st.total} ${p === 1 ? "nhóm" : "đề"}</span>
        <span class="progress" aria-hidden="true"><span style="width:${pct}%"></span></span>
        <span class="small">${st.done}/${st.total} đã làm${st.avg != null ? ` · TB điểm cao nhất ${fmt30(st.avg)}/30` : ""}</span>
      </button>`;
    }).join("");
    const exams = EXAMS.map((e) => {
      const b = progress.best[e.key];
      return `<button class="card test-card ${b ? "done" : ""}" data-act="exam" data-k="${e.k}" style="min-height:64px">
        <span class="t1"><span>Đề ${e.k}</span>${b ? `<span class="badge ok">${fmt30(b.score)}/30</span>` : '<span class="badge">Chưa làm</span>'}</span>
        <span class="t2">${e.ids.length} câu</span></button>`;
    }).join("");
    const hist = progress.history.slice(-6).reverse().map((h) => `
      <div class="card row small"><span>${esc(h.title)} <span class="badge">${h.mode === "exam" ? "Thi thử" : "Luyện tập"}</span></span>
      <span><b>${fmt30(h.score)}/30</b> <span class="muted">(${h.correct}/${h.total}) · ${fmtDate(h.at)}</span></span></div>`).join("");
    app.innerHTML = `
      <header class="topbar">
        <div class="brand"><div class="logo">B1</div></div>
        <h1>Luyện đề Reading B1</h1>
        ${themeBtn()}
      </header>
      <main class="container">
        ${saved && !saved.submitted ? `<div class="card" style="padding:14px 16px;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
          <span>Bạn đang làm dở: <b>${esc(saved.title)}</b> (${Object.keys(saved.answers).length}/${saved.flat.length} câu)</span>
          <span style="display:flex;gap:8px"><button class="btn ghost danger" data-act="discard">Bỏ</button><button class="btn primary" data-act="resume">Làm tiếp</button></span></div>` : ""}
        <div class="hero">
          <div class="card">
            <div class="mix-card"><div><h2>Đề thi tổng hợp</h2>
            <div class="muted">Mỗi đề 35 câu như bài thi thật, gồm đúng Part 1–5 của cùng một đề (Đề N = Part 1 câu 5N−4 đến 5N + Part 2, 3, 4, 5 đề N).</div></div>
            <button class="btn" data-act="mix">🎲 Chọn ngẫu nhiên</button></div>
            <div class="tests" style="margin-top:14px">${exams}</div>
          </div>
        </div>
        <h2 class="section-title">Chọn phần</h2>
        <div class="parts">${parts}</div>
        <h2 class="section-title">Tuỳ chọn</h2>
        <div class="card" style="padding:8px 16px">
          <div class="settings-row">
            <label class="switch"><input type="checkbox" data-set="shuffleOptions" ${settings.shuffleOptions ? "checked" : ""}> Đảo thứ tự đáp án</label>
            <label class="switch"><input type="checkbox" data-set="shuffleQuestions" ${settings.shuffleQuestions ? "checked" : ""}> Đảo thứ tự câu trong đề</label>
            <label class="switch"><input type="checkbox" data-set="timer" ${settings.timer ? "checked" : ""}> Đồng hồ khi thi thử</label>
          </div>
          <div class="muted small" style="padding-bottom:8px">Đảo đáp án giúp nhớ nội dung thay vì nhớ chữ cái (Part 2 sẽ đảo danh sách địa điểm). Part 5 luôn giữ thứ tự câu theo chỗ trống.</div>
        </div>
        ${hist ? `<h2 class="section-title">Lần làm gần đây</h2><div class="history">${hist}</div>` : ""}
        <p class="muted small" style="margin-top:24px">Tiến độ được lưu trong trình duyệt này.
          <button class="btn ghost small" data-act="reset">Xoá tiến độ</button></p>
      </main>`;
  }

  // ---------------------------------------------------------------- danh sách đề của một Part
  function renderPart(part) {
    stopTimer();
    document.title = `Part ${part} · Reading B1`;
    const tests = testsOfPart(part);
    const cards = tests.map((t) => {
      const b = progress.best[t.key];
      return `<button class="card test-card ${b ? "done" : ""}" data-act="test" data-key="${t.key}">
        <span class="t1"><span>${esc(t.label)}</span>${b ? `<span class="badge ok">${b.correct}/${b.total} · ${fmt30(b.score)}/30</span>` : '<span class="badge">Chưa làm</span>'}</span>
        <span class="t2">${esc(t.sub || "")}</span>
        ${t.selfKey ? '<span class="badge warn" style="align-self:flex-start">Đáp án tự giải</span>' : ""}
      </button>`;
    }).join("");
    const st = partStats(part);
    app.innerHTML = `
      <header class="topbar">
        <button class="icon-btn" data-act="home" aria-label="Về trang chủ">←</button>
        <h1>Part ${part} <span class="sub">· ${esc(PART_INFO[part].name)}</span></h1>
        ${themeBtn()}
      </header>
      <main class="container">
        <div class="toolbar" style="margin-top:4px">
          <span class="muted">${st.done}/${st.total} ${part === 1 ? "nhóm" : "đề"} đã làm. Bấm vào một ${part === 1 ? "nhóm" : "đề"} để bắt đầu.</span>
          <button class="btn" data-act="random-test" data-part="${part}">🎲 Chọn ngẫu nhiên</button>
        </div>
        <div class="tests">${cards}</div>
      </main>`;
  }

  // ---------------------------------------------------------------- hộp thoại
  function openModal(html, onClick) {
    closeModal();
    const back = document.createElement("div");
    back.className = "modal-back"; back.id = "modal";
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    back.addEventListener("click", (e) => {
      if (e.target === back) return closeModal();
      const a = e.target.closest("[data-m]");
      if (a && onClick) onClick(a.dataset.m, back, a);
    });
    document.body.appendChild(back);
    const f = back.querySelector("[autofocus], .btn.primary"); if (f) f.focus();
  }
  function closeModal() { const m = document.getElementById("modal"); if (m) m.remove(); }

  function chooseMode(opts) {
    openModal(`
      <h3>${esc(opts.title)}</h3>
      <div class="muted small">${opts.ids.length} câu</div>
      <div class="mode-choice">
        <label><input type="radio" name="mode" value="practice" checked><span><b>Luyện tập</b><span class="muted small">Chọn đáp án là biết đúng/sai ngay.</span></span></label>
        <label><input type="radio" name="mode" value="exam"><span><b>Thi thử</b><span class="muted small">Không hiện đúng/sai; được đổi đáp án; nộp bài mới chấm điểm (thang 30).</span></span></label>
      </div>
      <label class="switch"><input type="checkbox" id="m-shopt" ${settings.shuffleOptions ? "checked" : ""}> Đảo thứ tự đáp án</label><br>
      <label class="switch"><input type="checkbox" id="m-shq" ${settings.shuffleQuestions ? "checked" : ""}> Đảo thứ tự câu</label><br>
      <label class="switch"><input type="checkbox" id="m-timer" ${settings.timer ? "checked" : ""}> Đồng hồ đếm giờ (thi thử)</label>
      <div class="actions"><button class="btn ghost" data-m="cancel">Huỷ</button><button class="btn primary" data-m="start">Bắt đầu</button></div>`,
    (act, root) => {
      if (act === "cancel") return closeModal();
      if (act === "start") {
        settings.shuffleOptions = root.querySelector("#m-shopt").checked;
        settings.shuffleQuestions = root.querySelector("#m-shq").checked;
        settings.timer = root.querySelector("#m-timer").checked;
        saveSettings();
        const mode = root.querySelector("input[name=mode]:checked").value;
        S = newSession({ key: opts.key, title: opts.title, ids: opts.ids, mode, kind: opts.kind });
        S.timer = mode === "exam" && settings.timer;
        persistSession();
        closeModal();
        go("#/quiz");
      }
    });
  }

  function startTest(key) {
    const part = parseInt(key[1], 10);
    const t = testsOfPart(part).find((x) => x.key === key);
    chooseMode({ key, title: `Part ${part} · ${t.label}`, ids: t.question_ids });
  }

  function startExam(k) {
    const e = EXAMS.find((x) => x.k === k);
    chooseMode({ key: e.key, kind: "exam", title: `Đề thi ${k} (Part 1–5)`, ids: e.ids });
  }
  function startMix() { startExam(pick(EXAMS).k); }

  // ---------------------------------------------------------------- màn làm bài
  const isPractice = () => S.mode === "practice";
  const answered = (id) => S.answers[id] != null;
  const isCorrect = (id) => S.answers[id] === Q[id].answer;
  const showFeedback = (id) => isPractice() && answered(id);

  function displayLetterMap(id) {
    // chữ cái gốc -> chữ cái hiển thị
    const q = Q[id];
    if (q.part === 2) {
      const ord = S.placeOrder[q.passage_id];
      const m = {}; ord.forEach((L, i) => (m[L] = LETTERS[i])); return m;
    }
    const ord = S.order[id];
    const m = {}; ord.forEach((L, i) => (m[L] = q.part === 3 ? L : LETTERS[i])); return m;
  }
  function optText(id, L) {
    const q = Q[id];
    if (L == null) return "—";
    if (q.part === 2) return P[q.passage_id].options[L].name;
    return q.options[L];
  }
  const optLabel = (id, L) => (L == null ? "(bỏ trống)" : `${displayLetterMap(id)[L]}. ${optText(id, L)}`);

  function renderQuiz() {
    document.title = S.title + " · Reading B1";
    const g = S.pages[S.page];
    const total = S.flat.length;
    const nAns = Object.keys(S.answers).length;
    const lastPage = S.page === S.pages.length - 1;
    const hasPassage = !!g.passage_id;
    const head = `
      <header class="topbar">
        <button class="icon-btn" data-act="leave" aria-label="Thoát">←</button>
        <h1>${esc(S.title)} <span class="badge mode-tag">${isPractice() ? "Luyện tập" : "Thi thử"}</span></h1>
        ${S.timer ? `<span class="timer" id="timer">⏱ ${fmtTime(S.elapsed)}</span>` : ""}
        <button class="icon-btn" data-act="grid" title="Bảng số câu" aria-label="Bảng số câu">▦</button>
        ${themeBtn()}
      </header>`;
    let body;
    if (hasPassage) {
      const tabs = `<div class="tabs" role="tablist">
        <button class="${S.tab === "p" ? "on" : ""}" data-act="tab" data-tab="p">📖 Bài đọc</button>
        <button class="${S.tab !== "p" ? "on" : ""}" data-act="tab" data-tab="q">✍️ Câu hỏi (${g.ids.length})</button></div>`;
      body = `${tabs}<div class="split mobile">
        <section class="pane pane-passage ${S.tab === "p" ? "show" : ""}" id="pane-p">${renderPassage(g)}</section>
        <section class="pane pane-questions ${S.tab !== "p" ? "show" : ""}" id="pane-q">${g.ids.map(renderQuestion).join("")}</section>
      </div>`;
    } else {
      body = `<div class="single" id="pane-q"><div class="single-inner">${g.ids.map(renderQuestion).join("")}</div></div>`;
    }
    const curNo = displayNo(S.cur);
    const nextLabel = isPractice() && !hasPassage ? "Câu tiếp →" : "Tiếp →";
    const foot = `
      <footer class="quiz-foot">
        <button class="btn" data-act="prev" ${S.page === 0 ? "disabled" : ""}>← <span class="hide-xs">Trước</span></button>
        <div class="grow">${hasPassage ? `Câu ${displayNo(g.ids[0])}–${displayNo(g.ids[g.ids.length - 1])}` : `Câu ${curNo}`} / ${total} · đã làm ${nAns}</div>
        ${lastPage ? "" : `<button class="btn ${isPractice() && g.ids.every(answered) ? "primary" : ""}" data-act="next">${nextLabel}</button>`}
        ${lastPage || !isPractice() ? `<button class="btn ${lastPage ? "primary" : ""}" data-act="submit">${isPractice() ? "Kết thúc" : "Nộp bài"}</button>` : ""}
      </footer>`;
    const scrollQ = document.getElementById("pane-q");
    const keepScroll = scrollQ && app.dataset.page === String(S.page) ? scrollQ.scrollTop : null;
    const scrollP = document.getElementById("pane-p");
    const keepScrollP = scrollP && app.dataset.page === String(S.page) ? scrollP.scrollTop : null;
    app.innerHTML = `<div class="quiz">${head}<div class="quiz-body">${body}</div>${foot}</div>`;
    app.dataset.page = String(S.page);
    if (keepScroll != null) document.getElementById("pane-q").scrollTop = keepScroll;
    if (keepScrollP != null && document.getElementById("pane-p")) document.getElementById("pane-p").scrollTop = keepScrollP;
    if (S.timer) startTimer(); else stopTimer();
  }

  function paragraphHTML(t) {
    const isHead = t.length < 45 && !/[.!?,;:’'"”)…]$/.test(t) && /^[A-Z•]/.test(t);
    return isHead ? `<h4>${esc(t)}</h4>` : `<p>${esc(t)}</p>`;
  }

  function renderPassage(g) {
    const p = P[g.passage_id];
    let h = `<div class="passage">`;
    if (p.instructions) h += `<div class="instr">${esc(p.instructions)}</div>`;
    if (p.note) h += `<div class="note">${esc(p.note)}</div>`;
    if (p.title) h += `<h2>${esc(p.title.replace(/ · /g, " — "))}</h2>`;
    if (p.part === 2) {
      const ord = S.placeOrder[g.passage_id];
      const open = isWide();
      h += `<div class="places">` + ord.map((L, i) => {
        const o = p.options[L];
        const lower = /^[a-z]/.test(o.text);
        return `<details class="place" ${open ? "open" : ""}><summary><span class="lbl">${LETTERS[i]}</span>${esc(o.name)}</summary>
          <div class="pdesc">${lower ? `<b>${esc(o.name)}</b> ` : ""}${esc(o.text)}</div></details>`;
      }).join("") + `</div>`;
    } else if (p.part === 5) {
      const byNo = {}; g.ids.forEach((id) => (byNo[Q[id].number] = id));
      const html = esc(p.text).replace(/\{\{(\d+)(?::([^}]*))?\}\}/g, (m, n, ex) => {
        if (n === "0") return `<span class="blank example" title="Câu ví dụ"><span class="bn">(0)</span><span class="bw">${esc(ex || "")}</span></span>`;
        const id = byNo[+n];
        if (!id) return `(${n}) ……`;
        const a = S.answers[id];
        let cls = "blank";
        if (id === S.cur) cls += " active";
        if (showFeedback(id)) cls += isCorrect(id) ? " ok" : " bad";
        const word = a != null ? Q[id].options[a] : "";
        return `<button class="${cls}" data-act="jump" data-id="${id}" aria-label="Chỗ trống ${n}"><span class="bn">${n}</span><span class="bw">${esc(word) || "&nbsp;"}</span></button>`;
      });
      h += html.split(/\n\n+/).map((x) => `<p>${x.replace(/\n/g, "<br>")}</p>`).join("");
    } else {
      h += (p.paragraphs || []).map(paragraphHTML).join("");
    }
    return h + `</div>`;
  }

  function renderQuestion(id) {
    const q = Q[id];
    const no = q.part === 5 ? q.number : displayNo(id);
    const a = S.answers[id];
    const fb = showFeedback(id);
    const locked = fb;   // luyện tập: chọn rồi thì khoá
    const cur = id === S.cur ? " current" : "";
    let h = `<article class="q${cur}" id="q-${id}" data-id="${id}">`;
    h += `<div class="qhead"><span class="qnum">${no}</span>${q.part === 5 ? '<span class="muted small">Chọn từ cho chỗ trống</span>' : ""}</div>`;
    if (q.part === 1) {
      h += `<div class="p1"><div><div class="sign"><img src="${esc(q.image)}" alt="Biển báo / tin nhắn câu ${q.number}" data-zoom="${esc(q.image)}" loading="lazy"></div><div class="zoom-hint">Bấm vào ảnh để phóng to</div></div><div>`;
    }
    if (q.prompt) h += `<div class="qprompt" style="margin-bottom:10px">${esc(q.prompt)}</div>`;
    if (q.part === 2) {
      const ord = S.placeOrder[q.passage_id];
      const p = P[q.passage_id];
      let cls = "place-select" + (a != null ? " sel" : "");
      if (fb) cls += isCorrect(id) ? " ok" : " bad";
      h += `<label class="sr-only" for="sel-${id}">Chọn địa điểm</label><select id="sel-${id}" class="${cls}" data-act="select" data-id="${id}" ${locked ? "disabled" : ""}>
        <option value="">— Chọn địa điểm —</option>` +
        ord.map((L, i) => `<option value="${L}" ${a === L ? "selected" : ""}>${LETTERS[i]}. ${esc(p.options[L].name)}</option>`).join("") + `</select>`;
    } else {
      const ord = S.order[id];
      const map = displayLetterMap(id);
      h += `<div class="opts ${q.part === 3 ? "tf" : ""}">` + ord.map((L) => {
        let cls = "opt";
        if (fb) { if (L === q.answer) cls += " ok"; else if (L === a) cls += " bad"; }
        else if (a === L) cls += " sel";
        const txt = q.part === 3 ? (L === "T" ? "True (Đúng)" : "False (Sai)") : q.options[L];
        return `<button class="${cls}" data-act="answer" data-id="${id}" data-l="${L}" ${locked ? "disabled" : ""} aria-pressed="${a === L}">
          ${q.part === 3 ? "" : `<span class="lbl">${map[L]}</span>`}<span>${esc(txt)}</span></button>`;
      }).join("") + `</div>`;
    }
    if (fb) {
      h += isCorrect(id) ? `<div class="feedback ok">✓ Đúng</div>`
        : `<div class="feedback bad">✗ Sai — đáp án đúng: ${esc(optLabel(id, q.answer))}</div>`;
      if (q.answer_note) h += `<div class="anote">ℹ️ ${esc(q.answer_note)}</div>`;
    }
    if (q.part === 1) h += `</div></div>`;
    return h + `</article>`;
  }

  function setAnswer(id, L) {
    if (S.submitted) return;
    if (isPractice() && answered(id)) return;
    if (L === "" || L == null) delete S.answers[id]; else S.answers[id] = L;
    S.cur = id;
    persistSession();
    renderQuiz();
  }

  function gotoPage(i, focusId) {
    S.page = Math.max(0, Math.min(S.pages.length - 1, i));
    S.cur = focusId || S.pages[S.page].ids[0];
    if (focusId) S.tab = "q";
    persistSession();
    app.dataset.page = "";
    renderQuiz();
    const pq = document.getElementById("pane-q");
    if (pq && !focusId) pq.scrollTop = 0;
    const pp = document.getElementById("pane-p");
    if (pp && !focusId) pp.scrollTop = 0;
    if (focusId) {
      const el = document.getElementById("q-" + focusId);
      if (el) el.scrollIntoView({ block: "center" });
    }
  }

  function openGrid() {
    const secs = [];
    S.flat.forEach((x, i) => {
      const part = Q[x.id].part;
      let sec = secs[secs.length - 1];
      if (!sec || sec.part !== part) { sec = { part, items: [] }; secs.push(sec); }
      sec.items.push({ id: x.id, no: i + 1 });
    });
    const btn = (it) => {
      let cls = "";
      if (answered(it.id)) cls = showFeedback(it.id) ? (isCorrect(it.id) ? "ok" : "bad") : "answered";
      if (it.id === S.cur) cls += " cur";
      return `<button class="${cls}" data-m="jump" data-id="${it.id}">${it.no}</button>`;
    };
    openModal(`<h3>Bảng số câu</h3>
      <div class="muted small">Đã làm ${Object.keys(S.answers).length}/${S.flat.length}. Bấm số để chuyển tới câu đó.</div>
      ${secs.map((s) => `${secs.length > 1 ? `<div class="grid-sec">Part ${s.part}</div>` : ""}<div class="grid-nav" style="margin-top:8px">${s.items.map(btn).join("")}</div>`).join("")}
      <div class="legend"><span><i class="a"></i>Đã chọn</span><span><i></i>Chưa làm</span></div>
      <div class="actions"><button class="btn" data-m="close">Đóng</button>${!isPractice() ? '<button class="btn primary" data-m="submit">Nộp bài</button>' : ""}</div>`,
    (act, root, el) => {
      if (act === "close") return closeModal();
      if (act === "submit") { closeModal(); return trySubmit(); }
      if (act === "jump") { closeModal(); const id = el.dataset.id; gotoPage(S.flat.find((x) => x.id === id).page, id); }
    });
  }

  function trySubmit() {
    const left = S.flat.filter((x) => !answered(x.id)).length;
    const verb = isPractice() ? "kết thúc" : "nộp bài";
    if (left > 0) {
      openModal(`<h3>Còn ${left} câu bỏ trống</h3><p>Bạn có chắc muốn ${verb}? Các câu bỏ trống sẽ tính là sai.</p>
        <div class="actions"><button class="btn" data-m="back">Làm tiếp</button><button class="btn primary" data-m="ok">${isPractice() ? "Kết thúc" : "Nộp bài"}</button></div>`,
      (act) => { if (act === "back") closeModal(); if (act === "ok") { closeModal(); submit(); } });
    } else if (!isPractice()) {
      openModal(`<h3>Nộp bài?</h3><p>Sau khi nộp sẽ không đổi được đáp án.</p>
        <div class="actions"><button class="btn" data-m="back">Xem lại</button><button class="btn primary" data-m="ok">Nộp bài</button></div>`,
      (act) => { if (act === "back") closeModal(); if (act === "ok") { closeModal(); submit(); } });
    } else submit();
  }

  function computeResult() {
    const per = {};
    let correct = 0;
    S.flat.forEach((x) => {
      const q = Q[x.id];
      per[q.part] = per[q.part] || { c: 0, t: 0 };
      per[q.part].t++;
      if (isCorrect(x.id)) { per[q.part].c++; correct++; }
    });
    return { correct, total: S.flat.length, score: score30(correct, S.flat.length), per };
  }

  function submit() {
    stopTimer();
    S.submitted = true;
    S.finishedAt = Date.now();
    const r = computeResult();
    S.result = r;
    // lưu tiến độ: điểm cao nhất theo đề (đề tổng hợp lưu lịch sử riêng)
    {
      const b = progress.best[S.key];
      if (!b || r.score > b.score || (r.score === b.score && r.correct > b.correct)) {
        progress.best[S.key] = { score: r.score, correct: r.correct, total: r.total, at: Date.now(), mode: S.mode };
      }
    }
    progress.history.push({ key: S.key, title: S.title, mode: S.mode, score: r.score, correct: r.correct, total: r.total, at: Date.now(), time: Math.round(S.elapsed) });
    if (progress.history.length > 200) progress.history = progress.history.slice(-200);
    saveProgress();
    localStorage.removeItem(LS_SESSION);
    S.onlyWrong = false;
    go("#/result");
  }

  // ---------------------------------------------------------------- kết quả
  function renderResult() {
    stopTimer();
    const r = S.result || computeResult();
    document.title = `Kết quả · ${S.title}`;
    const parts = Object.keys(r.per).sort();
    const perHTML = parts.map((p) => {
      const x = r.per[p];
      return `<div class="card"><div class="muted small">Part ${p}</div><div><b>${x.c}/${x.t}</b> câu đúng</div></div>`;
    }).join("");
    const items = S.flat.map((x, i) => ({ id: x.id, no: i + 1 })).filter((it) => !S.onlyWrong || !isCorrect(it.id));
    const list = items.map((it) => {
      const q = Q[it.id];
      const a = S.answers[it.id];
      const ok = isCorrect(it.id);
      const p = q.passage_id ? P[q.passage_id] : null;
      let ctx = "";
      if (q.part === 1) ctx = `<img src="${esc(q.image)}" alt="Câu ${q.number}" data-zoom="${esc(q.image)}" loading="lazy">`;
      let prompt = q.prompt || "";
      if (q.part === 5) {
        const m = p.text.replace(/\n+/g, " ").match(new RegExp("([^.!?]*\\{\\{" + q.number + "\\}\\}[^.!?]*[.!?]?)"));
        prompt = m ? m[1].trim().replace(/\{\{(\d+)(?::[^}]*)?\}\}/g, (s, n) => (+n === q.number ? "_____" : "…")) : "";
      }
      const where = q.part === 1 ? `Part 1 · câu ${q.number}` : `Part ${q.part} · đề ${q.de} · câu ${q.number}`;
      return `<div class="card review-item">
        <div class="rh"><span class="qnum">${it.no}</span><span class="badge ${ok ? "ok" : "bad"}">${ok ? "Đúng" : a == null ? "Bỏ trống" : "Sai"}</span><span class="muted small">${where}</span></div>
        ${ctx}${prompt ? `<div class="qprompt">${esc(prompt)}</div>` : ""}
        <div class="line yours ${ok ? "ok" : "bad"}">Bạn chọn: <b>${esc(a == null ? "(bỏ trống)" : optLabel(it.id, a))}</b></div>
        ${ok ? "" : `<div class="line">Đáp án đúng: <b>${esc(optLabel(it.id, q.answer))}</b></div>`}
        ${q.answer_note ? `<div class="anote">ℹ️ ${esc(q.answer_note)}</div>` : ""}
      </div>`;
    }).join("") || `<div class="card empty">Không có câu sai. Tuyệt vời! 🎉</div>`;
    app.innerHTML = `
      <header class="topbar">
        <button class="icon-btn" data-act="home" aria-label="Về trang chủ">←</button>
        <h1>Kết quả <span class="sub">· ${esc(S.title)}</span></h1>
        ${themeBtn()}
      </header>
      <main class="container">
        <div class="card score-hero">
          <div class="muted">${S.mode === "exam" ? "Thi thử" : "Luyện tập"}${S.elapsed > 1 ? ` · thời gian ${fmtTime(S.elapsed)}` : ""}</div>
          <div class="score-big">${fmt30(r.score)}<small>/30</small></div>
          <div style="font-size:1.1rem"><b>${r.correct}/${r.total}</b> câu đúng</div>
          ${parts.length > 1 ? `<div class="part-scores">${perHTML}</div>` : ""}
        </div>
        <div class="toolbar">
          <label class="switch"><input type="checkbox" data-act="onlywrong" ${S.onlyWrong ? "checked" : ""}> Chỉ xem câu sai</label>
          <span style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn" data-act="retry">↻ Làm lại</button>
            <button class="btn primary" data-act="home">Về trang chủ</button>
          </span>
        </div>
        ${list}
      </main>`;
  }

  // ---------------------------------------------------------------- phóng to ảnh
  function openLightbox(src) {
    const lb = document.createElement("div");
    lb.className = "lightbox fit";
    lb.innerHTML = `<div class="lb-bar"><button data-lb="toggle">🔍 Phóng to</button><button data-lb="close" aria-label="Đóng">✕</button></div><img src="${esc(src)}" alt="Ảnh phóng to">`;
    lb.addEventListener("click", (e) => {
      const b = e.target.closest("[data-lb]");
      if (b && b.dataset.lb === "toggle") {
        lb.classList.toggle("fit");
        b.textContent = lb.classList.contains("fit") ? "🔍 Phóng to" : "↙ Vừa màn hình";
        return;
      }
      if ((b && b.dataset.lb === "close") || e.target === lb) lb.remove();
    });
    document.body.appendChild(lb);
  }

  // ---------------------------------------------------------------- sự kiện
  app.addEventListener("click", (e) => {
    const z = e.target.closest("[data-zoom]");
    if (z) return openLightbox(z.dataset.zoom);
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    switch (act) {
      case "theme": setTheme(curTheme() === "dark" ? "light" : "dark"); route(); break;
      case "home": go("#/"); break;
      case "part": go(`#/part/${el.dataset.part}`); break;
      case "test": startTest(el.dataset.key); break;
      case "random-test": { const ts = testsOfPart(+el.dataset.part); startTest(pick(ts).key); break; }
      case "mix": startMix(); break;
      case "exam": startExam(+el.dataset.k); break;
      case "resume": S = load(LS_SESSION, null); go("#/quiz"); break;
      case "discard": localStorage.removeItem(LS_SESSION); S = null; renderHome(); break;
      case "reset":
        openModal(`<h3>Xoá toàn bộ tiến độ?</h3><p>Điểm cao nhất và lịch sử làm bài trong trình duyệt này sẽ bị xoá, không khôi phục được.</p>
          <div class="actions"><button class="btn" data-m="no">Huỷ</button><button class="btn primary" data-m="yes">Xoá</button></div>`,
        (a) => { if (a === "no") closeModal(); if (a === "yes") { progress = { best: {}, history: [] }; saveProgress(); closeModal(); renderHome(); toast("Đã xoá tiến độ"); } });
        break;
      case "leave":
        persistSession();
        openModal(`<h3>Thoát bài làm?</h3><p>Bài đang làm được lưu lại, bạn có thể làm tiếp từ trang chủ.</p>
          <div class="actions"><button class="btn" data-m="stay">Ở lại</button><button class="btn primary" data-m="out">Thoát</button></div>`,
        (a) => { if (a === "stay") closeModal(); if (a === "out") { stopTimer(); persistSession(); closeModal(); go("#/"); } });
        break;
      case "tab": S.tab = el.dataset.tab; persistSession(); renderQuiz(); break;
      case "answer": setAnswer(el.dataset.id, el.dataset.l); break;
      case "jump": {
        const id = el.dataset.id; S.cur = id;
        if (!isWide()) S.tab = "q";
        renderQuiz();
        const q = document.getElementById("q-" + id); if (q) q.scrollIntoView({ block: "center", behavior: "smooth" });
        break;
      }
      case "prev": gotoPage(S.page - 1); break;
      case "next": gotoPage(S.page + 1); break;
      case "submit": trySubmit(); break;
      case "grid": openGrid(); break;
      case "onlywrong": S.onlyWrong = el.checked; renderResult(); break;
      case "retry": {
        const ids = S.flat.map((x) => x.id);
        const sortIds = ids.slice().sort((a, b) => S.flat.findIndex((x) => x.id === a) - S.flat.findIndex((x) => x.id === b));
        chooseMode({ key: S.key, kind: S.kind, title: S.title, ids: S.kind === "exam" ? EXAMS.find((e) => e.key === S.key).ids : (TESTS[S.key] ? TESTS[S.key].question_ids : (P1_GROUPS.find((g) => g.key === S.key) || {}).question_ids || sortIds) });
        break;
      }
    }
  });

  app.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.set) { settings[el.dataset.set] = el.checked; saveSettings(); return; }
    if (el.dataset.act === "select") setAnswer(el.dataset.id, el.value);
  });

  // phím tắt: 1–4 / A–D chọn đáp án câu hiện tại, ← → chuyển trang
  document.addEventListener("keydown", (e) => {
    if (!S || S.submitted || location.hash !== "#/quiz" || document.getElementById("modal")) return;
    if (e.target.matches("input, select, textarea")) return;
    if (e.key === "ArrowRight" && S.page < S.pages.length - 1) return gotoPage(S.page + 1);
    if (e.key === "ArrowLeft" && S.page > 0) return gotoPage(S.page - 1);
    const q = Q[S.cur];
    if (!q || q.part === 2) return;
    const k = e.key.toUpperCase();
    const idx = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : "ABCD".indexOf(k);
    if (q.part === 3) { if (k === "T" || k === "1") setAnswer(S.cur, "T"); if (k === "F" || k === "2") setAnswer(S.cur, "F"); return; }
    const ord = S.order[S.cur];
    if (idx >= 0 && idx < ord.length) setAnswer(S.cur, ord[idx]);
  });

  window.addEventListener("beforeunload", persistSession);
  window.addEventListener("resize", () => { /* bố cục dùng CSS; không cần render lại */ });

  route();
})();
