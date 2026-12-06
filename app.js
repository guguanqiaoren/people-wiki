"use strict";

/* =====================================================
   人物wiki  (素のHTML/CSS/JS・データは localStorage に保存)
   ===================================================== */

const KEY = "peoplewiki.v1";
const PIN_LEN = 4;
const LOCK_AFTER_MS = 60 * 1000; // 60秒以上バックグラウンドにしたら再ロック
const PALETTE = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#65a30d", "#475569", "#b45309"];
const ALL_COLOR = "#1e293b";
const NONE_COLOR = "#64748b";

const SEARCH_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const GEAR_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

/* ===== ユーティリティ ===== */
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
const norm = (s) => (s || "").toString().trim().toLowerCase();
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
function pad2(n) { return String(n).padStart(2, "0"); }
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function fmtDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
function fmtYmd(s) {
  const b = parseYmd(s);
  if (b && !b.y) return `${b.m}月${b.d}日`;
  if (b && b.y && !b.m) return `${b.y}年`; // 年だけ
  return (s || "").replace(/-/g, "/");
}
// 誕生日の選択欄(年・月・日)用
function optionsHtml(items, selected, suffix, placeholder) {
  return `<option value="">${placeholder}</option>` + items.map((v) =>
    `<option value="${v}"${String(v) === String(selected) ? " selected" : ""}>${v}${suffix}</option>`).join("");
}
function range(from, to) {
  const out = [];
  if (from <= to) for (let i = from; i <= to; i++) out.push(i);
  else for (let i = from; i >= to; i--) out.push(i);
  return out;
}
// 存在する日付か確認する。年なし("--MM-DD")は、うるう年として2/29も許可
function validBirthday(s) {
  const b = parseYmd(s);
  if (!b) return false;
  if (b.y && !b.m && !b.d) return true; // 年だけ("1990-00-00")
  const dt = new Date(b.y || 2000, b.m - 1, b.d);
  return dt.getMonth() === b.m - 1 && dt.getDate() === b.d;
}
// 名前まわり(姓・名)
function joinName(a, b) { return [a, b].filter(Boolean).join(" "); }
function nameKey(s) { return (s || "").toString().replace(/\s+/g, "").toLowerCase(); }
function linkedNames(body) {
  return [...(body || "").matchAll(/\[\[([^\[\]]+?)\]\]/g)].map((m) => m[1]);
}
function parseYmd(s) {
  const m = /^(\d{4}|-)-(\d{2})-(\d{2})$/.exec(s || "");
  return m ? { y: m[1] === "-" ? 0 : +m[1], m: +m[2], d: +m[3] } : null;
}
function calcAge(birthday) {
  const b = parseYmd(birthday);
  if (!b || !b.y || !b.m) return null;
  const now = new Date();
  let age = now.getFullYear() - b.y;
  if (now.getMonth() + 1 < b.m || (now.getMonth() + 1 === b.m && now.getDate() < b.d)) age--;
  return age >= 0 && age < 150 ? age : null;
}
// 年齢の表示。年だけのときは、誕生日が分からないので「約」を付ける
function ageLabel(birthday) {
  const b = parseYmd(birthday);
  if (b && b.y && !b.m) {
    const a = new Date().getFullYear() - b.y;
    return a >= 0 && a < 150 ? `(約${a}歳)` : "";
  }
  const a = calcAge(birthday);
  return a != null ? `(${a}歳)` : "";
}
function daysSince(ymd) {
  const b = parseYmd(ymd);
  if (!b) return null;
  const now = new Date();
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const t = new Date(b.y, b.m - 1, b.d);
  return Math.round((a - t) / 86400000);
}

/* ===== データ ===== */
function normPerson(raw) {
  if (!raw || typeof raw !== "object") return null;
  const str = (v) => (typeof v === "string" ? v : "");
  let lastName = str(raw.lastName).trim(), firstName = str(raw.firstName).trim();
  let lastKana = str(raw.lastKana).trim(), firstKana = str(raw.firstKana).trim();
  if (!lastName && !firstName) { // 旧形式(名前が1つ)のデータは、全部を姓に入れる
    lastName = str(raw.name).trim();
    lastKana = str(raw.kana).trim();
  }
  if (!lastName && !firstName) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
    lastName, firstName, lastKana, firstKana,
    name: joinName(lastName, firstName),
    kana: joinName(lastKana, firstKana),
    photo: str(raw.photo),
    birthday: str(raw.birthday),
    affiliation: str(raw.affiliation).trim(),
    tags: Array.isArray(raw.tags) ? [...new Set(raw.tags.map((t) => String(t).trim()).filter(Boolean))] : [],
    fields: Array.isArray(raw.fields)
      ? raw.fields.map((f) => ({ k: String((f && f.k) || ""), v: String((f && f.v) || "") })) : [],
    body: str(raw.body),
    logs: Array.isArray(raw.logs)
      ? raw.logs.filter((l) => l && typeof l.text === "string")
        .map((l) => ({ id: typeof l.id === "string" && l.id ? l.id : uid(), date: str(l.date), text: l.text })) : [],
    created: Number(raw.created) || Date.now(),
    updated: Number(raw.updated) || Date.now(),
  };
}

function normalizeDb(d) {
  const out = {
    version: 2, people: [], tags: {}, tagOrder: [],
    settings: { view: "shelf", pinHash: "", pinSalt: "" },
  };
  if (d && typeof d === "object") {
    if (Array.isArray(d.people)) out.people = d.people.map(normPerson).filter(Boolean);
    if (d.tags && typeof d.tags === "object") {
      for (const [k, v] of Object.entries(d.tags)) {
        out.tags[k] = {
          color: v && typeof v.color === "string" ? v.color : "",
          cover: v && typeof v.cover === "string" ? v.cover : "",
        };
      }
    }
    if (Array.isArray(d.tagOrder)) out.tagOrder = [...new Set(d.tagOrder.map(String))];
    if (d.settings && typeof d.settings === "object") {
      if (d.settings.view === "cards") out.settings.view = "cards";
      if (typeof d.settings.pinHash === "string") out.settings.pinHash = d.settings.pinHash;
      if (typeof d.settings.pinSalt === "string") out.settings.pinSalt = d.settings.pinSalt;
    }
  }
  syncTags(out);
  return out;
}

// 人物が使っているタグ・並び順・メタ情報の整合を取る
function syncTags(data) {
  data.people.forEach((p) => p.tags.forEach((t) => {
    if (!data.tags[t]) data.tags[t] = { color: "", cover: "" };
  }));
  data.tagOrder.forEach((t) => { if (!data.tags[t]) data.tags[t] = { color: "", cover: "" }; });
  Object.keys(data.tags).forEach((t) => { if (!data.tagOrder.includes(t)) data.tagOrder.push(t); });
}

function load() {
  try {
    return normalizeDb(JSON.parse(localStorage.getItem(KEY)));
  } catch (e) {
    return normalizeDb(null);
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    toast("保存に失敗しました(容量不足の可能性)");
    return false;
  }
}
let db = load();

const byId = (id) => db.people.find((p) => p.id === id);
function findByName(name) {
  const n = nameKey(name);
  if (!n) return undefined;
  return db.people.find((p) => nameKey(p.name) === n || (p.kana && nameKey(p.kana) === n));
}
function tagColor(name) {
  const t = db.tags[name];
  return (t && t.color) || PALETTE[hashStr(name) % PALETTE.length];
}
function peopleOf(kind, tag) {
  if (kind === "all") return db.people.slice();
  if (kind === "none") return db.people.filter((p) => !p.tags.length);
  return db.people.filter((p) => p.tags.includes(tag));
}

/* ===== 50音の行分け ===== */
const ROWS = [
  ["あ行", "あいうえおぁぃぅぇぉ"],
  ["か行", "かきくけこ"],
  ["さ行", "さしすせそ"],
  ["た行", "たちつてとっ"],
  ["な行", "なにぬねの"],
  ["は行", "はひふへほ"],
  ["ま行", "まみむめも"],
  ["や行", "やゆよゃゅょ"],
  ["ら行", "らりるれろ"],
  ["わ行", "わをんゐゑ"],
];
const GROUP_ORDER = ROWS.map((r) => r[0]).concat(["英数", "その他", "読み未設定"]);

function rowOf(p) {
  const base = (p.kana || p.name || "").trim();
  let c = base.charAt(0);
  if (!c) return "その他";
  c = c.normalize("NFD").charAt(0); // 濁点・半濁点を外す
  const code = c.charCodeAt(0);
  if (code >= 0x30a1 && code <= 0x30f6) c = String.fromCharCode(code - 0x60); // カナ→ひら
  for (const [label, chars] of ROWS) if (chars.includes(c)) return label;
  if (/[a-zA-Z0-9]/.test(c)) return "英数";
  if (/[一-鿿]/.test(c)) return "読み未設定";
  return "その他";
}
function sortKey(p) { return p.kana || p.name; }
function sortPeople(list) {
  return list.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b), "ja"));
}

/* ===== 画像 ===== */
function resizeImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
    img.src = url;
  });
}

/* ===== wiki記法 → HTML =====
   ## 見出し / ### 小見出し / - 箇条書き / [[人物名]] で他の人物ページへリンク */
function unesc(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}
function inline(text) {
  return esc(text).replace(/\[\[([^\[\]]+?)\]\]/g, (_, name) => {
    const raw = unesc(name);
    const target = findByName(raw);
    return target
      ? `<a href="#/p/${target.id}">${name}</a>`
      : `<a class="missing" href="#/new/${encodeURIComponent(raw)}">${name}</a>`;
  });
}
function renderBody(src) {
  const lines = (src || "").replace(/\r\n?/g, "\n").split("\n");
  let html = "";
  let inList = false;
  const closeList = () => { if (inList) { html += "</ul>"; inList = false; } };
  for (const line of lines) {
    let m;
    if ((m = /^###\s+(.*)$/.exec(line))) { closeList(); html += `<h4>${inline(m[1])}</h4>`; }
    else if ((m = /^##\s+(.*)$/.exec(line))) { closeList(); html += `<h3>${inline(m[1])}</h3>`; }
    else if ((m = /^[-*・]\s+(.*)$/.exec(line))) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>${inline(m[1])}</li>`;
    }
    else if (line.trim() === "") { closeList(); }
    else { closeList(); html += `<p>${inline(line)}</p>`; }
  }
  closeList();
  return html;
}

/* ===== 共通UI ===== */
const $app = document.getElementById("app");
const $title = document.getElementById("title");
const $back = document.getElementById("backBtn");
const $topActions = document.getElementById("topActions");

function setHeader({ title, back = false, actions = "" }) {
  $title.textContent = title;
  $back.hidden = !back;
  $topActions.innerHTML = actions;
  $app.classList.remove("has-fab");
}
$back.addEventListener("click", () => {
  if (history.length > 1) history.back(); else location.hash = "#/";
});

function avatar(p) {
  return p.photo
    ? `<img class="avatar" src="${esc(p.photo)}" alt="">`
    : `<div class="avatar">${esc((p.name || "?").trim().charAt(0) || "?")}</div>`;
}
function personRow(p) {
  const sub = [p.kana, p.tags.join(" / ")].filter(Boolean).join("  ");
  return `<li><a href="#/p/${p.id}">${avatar(p)}<div><div class="name">${esc(p.name)}</div><div class="sub">${esc(sub)}</div></div></a></li>`;
}
function groupedList(people) {
  const groups = new Map();
  sortPeople(people).forEach((p) => {
    const g = rowOf(p);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  });
  return GROUP_ORDER.filter((g) => groups.has(g)).map((g) =>
    `<section class="group"><h3 class="group-head">${g}</h3><ul class="list">${groups.get(g).map(personRow).join("")}</ul></section>`
  ).join("");
}
function applyCovers(root) {
  root.querySelectorAll("[data-cover-tag]").forEach((el) => {
    const t = db.tags[el.dataset.coverTag];
    if (t && t.cover) {
      el.style.backgroundImage = `linear-gradient(rgba(0,0,0,.3),rgba(0,0,0,.3)), url("${t.cover}")`;
      el.style.backgroundSize = "cover";
      el.style.backgroundPosition = "center";
    }
  });
}

/* ===== PINロック ===== */
let locked = false;
let hiddenAt = 0;

async function hashPin(pin, salt) {
  const s = salt + ":" + pin;
  if (window.crypto && crypto.subtle && window.TextEncoder) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return "f" + (h >>> 0).toString(16);
}
async function verifyPin(pin) {
  return (await hashPin(pin, db.settings.pinSalt)) === db.settings.pinHash;
}
const hasPin = () => !!db.settings.pinHash;

// check(val) が null を返せば成功。文字列ならエラー表示して入力をやり直す。キャンセル時は null を返す。
function pinDialog({ title, sub = "", cancelable = true, check = null }) {
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.className = "pin-overlay";
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
    ov.innerHTML = `<div class="pin-box">
      <h2>${esc(title)}</h2>
      <p class="pin-sub">${esc(sub)}</p>
      <div class="dots">${"<i></i>".repeat(PIN_LEN)}</div>
      <div class="pad">${keys.map((k) => k === ""
        ? '<button class="ghost" disabled></button>'
        : `<button type="button" data-k="${k}">${k}</button>`).join("")}</div>
      ${cancelable ? '<button type="button" class="pin-cancel">キャンセル</button>' : ""}
    </div>`;
    document.body.appendChild(ov);
    const box = ov.querySelector(".pin-box");
    const subEl = ov.querySelector(".pin-sub");
    const dots = ov.querySelectorAll(".dots i");
    let val = "";
    let busy = false;
    const draw = () => dots.forEach((d, i) => d.classList.toggle("on", i < val.length));

    ov.addEventListener("click", async (e) => {
      const cancel = e.target.closest(".pin-cancel");
      if (cancel) { ov.remove(); resolve(null); return; }
      const b = e.target.closest("button[data-k]");
      if (!b || busy) return;
      const k = b.dataset.k;
      if (k === "⌫") { val = val.slice(0, -1); draw(); return; }
      if (val.length >= PIN_LEN) return;
      val += k;
      draw();
      if (val.length === PIN_LEN) {
        busy = true;
        const err = check ? await check(val) : null;
        if (err) {
          subEl.textContent = err;
          subEl.classList.add("err");
          box.classList.remove("shake");
          void box.offsetWidth;
          box.classList.add("shake");
          val = "";
          draw();
          busy = false;
        } else {
          ov.remove();
          resolve(val);
        }
      }
    });
  });
}

async function lockNow() {
  if (!hasPin() || locked) return;
  locked = true;
  await pinDialog({
    title: "PINを入力", cancelable: false,
    check: async (v) => ((await verifyPin(v)) ? null : "PINが違います"),
  });
  locked = false;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hasPin() && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) lockNow();
});

/* ===== 画面: ホーム(本棚) ===== */
function getBooks() {
  const books = [{ key: "all", title: "全員", count: db.people.length, color: ALL_COLOR, tag: "", href: "#/book/all" }];
  db.tagOrder.forEach((t) => books.push({
    key: "t:" + t, title: t, count: peopleOf("tag", t).length,
    color: tagColor(t), tag: t, href: "#/book/tag/" + encodeURIComponent(t),
  }));
  const none = peopleOf("none").length;
  if (none > 0) books.push({ key: "none", title: "未分類", count: none, color: NONE_COLOR, tag: "", href: "#/book/none" });
  return books;
}

function birthdayHtml() {
  const now = new Date();
  const mo = now.getMonth() + 1;
  const items = db.people.map((p) => ({ p, b: parseYmd(p.birthday) }))
    .filter((x) => x.b && x.b.m === mo)
    .sort((a, b) => a.b.d - b.b.d);
  if (!items.length) return "";
  return `<div class="section-title">今月の誕生日</div><div class="bday">${items.map(({ p, b }) => {
    const age = b.y ? `(${now.getFullYear() - b.y}歳)` : "";
    const today = b.d === now.getDate();
    return `<a href="#/p/${p.id}" class="${today ? "today" : ""}">${mo}/${b.d} ${esc(p.name)}${age}</a>`;
  }).join("")}</div>`;
}

function renderShelf(books) {
  const inner = Math.max(240, $app.clientWidth - 24 - 24); // main余白 + 棚の余白
  const perRow = Math.max(3, Math.floor((inner + 6) / 52));
  let html = "";
  for (let i = 0; i < books.length; i += perRow) {
    html += '<div class="shelf-row">' + books.slice(i, i + perRow).map((b) => {
      const h = 150 + (hashStr(b.title) % 5) * 10;
      return `<a class="spine" href="${b.href}" style="--c:${b.color};height:${h}px" ${b.tag ? `data-cover-tag="${esc(b.tag)}"` : ""}>
        <span class="spine-title">${esc(b.title)}</span><span class="spine-count">${b.count}</span></a>`;
    }).join("") + "</div>";
  }
  return html;
}
function renderCards(books) {
  return '<div class="cards">' + books.map((b) =>
    `<a class="book-card" href="${b.href}" style="--c:${b.color}" ${b.tag ? `data-cover-tag="${esc(b.tag)}"` : ""}>
      <div class="bc-body"><div class="bc-title">${esc(b.title)}</div><div class="bc-count">${b.count}人</div></div></a>`
  ).join("") + "</div>";
}

let currentView = "";
function viewHome() {
  currentView = "home";
  setHeader({
    title: "本棚",
    actions: `<a class="round-btn" href="#/search" aria-label="検索">${SEARCH_SVG}</a><a class="round-btn plain" href="#/settings" aria-label="設定">${GEAR_SVG}</a>`,
  });
  $app.classList.add("has-fab");
  const view = db.settings.view;
  $app.innerHTML = `
    ${birthdayHtml()}
    <div class="home-tools">
      <div class="seg">
        <button data-view="shelf" class="${view === "shelf" ? "on" : ""}">本棚</button>
        <button data-view="cards" class="${view === "cards" ? "on" : ""}">表紙</button>
      </div>
      <a class="link-sm" href="#/tags">タグ管理</a>
    </div>
    <div id="books">${view === "cards" ? renderCards(getBooks()) : renderShelf(getBooks())}</div>
    ${db.people.length ? "" : '<p class="empty">右下の ＋ から、最初の人物を登録しましょう。</p>'}
    <a class="fab" href="#/new" aria-label="人物を追加">&#65291;</a>`;
  applyCovers($app);
  $app.querySelectorAll(".seg button").forEach((b) => {
    b.onclick = () => { db.settings.view = b.dataset.view; save(); viewHome(); };
  });
}
let resizeTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (currentView === "home" && db.settings.view === "shelf") viewHome();
  }, 200);
});

/* ===== 画面: 本(タグ)の人物一覧 ===== */
function viewBook(kind, tag) {
  currentView = "book";
  if (kind === "tag" && !db.tags[tag]) { location.replace("#/"); return; }
  const title = kind === "all" ? "全員" : kind === "none" ? "未分類" : tag;
  setHeader({ title, back: true });
  const people = peopleOf(kind, tag);
  $app.innerHTML = `<div class="count">${people.length}人</div>` +
    (people.length ? `<ul class="list">${sortPeople(people).map(personRow).join("")}</ul>` : '<p class="empty">この本にはまだ誰もいません。</p>');
}

/* ===== 画面: 検索(50音順) ===== */
let searchQuery = "";
function viewSearch() {
  currentView = "search";
  setHeader({ title: "検索", back: true });
  $app.innerHTML = `
    <input id="q" class="search" type="search" placeholder="名前・タグ・本文で検索" value="${esc(searchQuery)}">
    <div id="count" class="count"></div>
    <div id="groups"></div>`;
  const $q = document.getElementById("q");
  $q.addEventListener("input", () => { searchQuery = $q.value; renderSearch(); });
  renderSearch();
  $q.focus();
}
function renderSearch() {
  const q = norm(searchQuery);
  const people = db.people.filter((p) => {
    if (!q) return true;
    const hay = [p.name, p.lastName + p.firstName, p.kana, p.lastKana + p.firstKana, p.affiliation, p.body, p.tags.join(" "),
      p.fields.map((f) => f.k + " " + f.v).join(" "),
      p.logs.map((l) => l.text).join(" ")].map(norm).join(" ");
    return hay.includes(q);
  });
  document.getElementById("count").textContent = `${people.length}人`;
  document.getElementById("groups").innerHTML = people.length
    ? groupedList(people)
    : `<p class="empty">${db.people.length ? "見つかりませんでした" : "まだ誰も登録されていません。"}</p>`;
}

/* ===== 画面: 人物ページ ===== */
function lastMet(p) {
  const dates = p.logs.map((l) => l.date).filter((d) => parseYmd(d)).sort();
  return dates.length ? dates[dates.length - 1] : "";
}
function viewPerson(id) {
  currentView = "person";
  const p = byId(id);
  if (!p) { location.replace("#/"); return; }
  setHeader({ title: p.name, back: true });

  const rows = [];
  if (p.birthday) rows.push(["誕生日", fmtYmd(p.birthday) + ageLabel(p.birthday)]);
  if (p.affiliation) rows.push(["所属", p.affiliation]);
  const lm = lastMet(p);
  if (lm) {
    const ds = daysSince(lm);
    rows.push(["最後に会った日", fmtYmd(lm) + (ds != null && ds >= 0 ? `(${ds === 0 ? "今日" : ds + "日前"})` : "")]);
  }
  p.fields.forEach((f) => { if (f.k || f.v) rows.push([f.k, f.v]); });

  const backlinks = db.people.filter((o) => o.id !== p.id && linkedNames(o.body).some((n) => findByName(n) === p));
  const logs = p.logs.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  $app.innerHTML = `
    <article class="article">
      <h2 class="page-title">${esc(p.name)}</h2>
      ${p.kana ? `<div class="kana">${esc(p.kana)}</div>` : ""}
      ${p.tags.length ? `<div class="chips">${p.tags.map((t) =>
        `<a class="chip" href="#/book/tag/${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>` : ""}
      <div class="infobox">
        ${p.photo ? `<img class="photo" src="${esc(p.photo)}" alt="">` : ""}
        ${rows.length ? `<table>${rows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join("")}</table>` : ""}
      </div>
      <div class="body">${renderBody(p.body) || '<p class="hint">本文はまだありません。</p>'}</div>
      <section class="logs">
        <h3>やりとりの記録</h3>
        <form id="logForm" class="log-form" autocomplete="off">
          <input id="logDate" type="date" value="${todayStr()}">
          <input id="logText" type="text" placeholder="一言メモ" required>
          <button class="btn" type="submit">追加</button>
        </form>
        ${logs.length ? `<ul class="loglist">${logs.map((l) => `
          <li><span class="d">${esc(fmtYmd(l.date) || "日付なし")}</span><span class="t">${esc(l.text)}</span>
          <button type="button" data-del="${l.id}" aria-label="削除">&times;</button></li>`).join("")}</ul>`
          : '<p class="hint">まだ記録がありません。</p>'}
      </section>
      ${backlinks.length ? `<div class="backlinks"><h3>このページへのリンク</h3>${backlinks.map((o) =>
        `<a href="#/p/${o.id}" class="chip">${esc(o.name)}</a>`).join(" ")}</div>` : ""}
      <div class="meta">作成 ${fmtDate(p.created)} / 更新 ${fmtDate(p.updated)}</div>
    </article>
    <div class="actions">
      <a class="btn" href="#/edit/${p.id}">編集</a>
      <button class="btn danger" id="delBtn">削除</button>
    </div>`;

  document.getElementById("logForm").onsubmit = (e) => {
    e.preventDefault();
    const text = document.getElementById("logText").value.trim();
    if (!text) return;
    p.logs.push({ id: uid(), date: document.getElementById("logDate").value, text });
    p.updated = Date.now();
    save();
    viewPerson(p.id);
  };
  $app.querySelectorAll(".loglist button[data-del]").forEach((b) => {
    b.onclick = () => {
      if (!confirm("この記録を削除しますか?")) return;
      p.logs = p.logs.filter((l) => l.id !== b.dataset.del);
      p.updated = Date.now();
      save();
      viewPerson(p.id);
    };
  });
  document.getElementById("delBtn").onclick = () => {
    if (confirm(`「${p.name}」を削除しますか?元に戻せません。`)) {
      db.people = db.people.filter((x) => x.id !== p.id);
      save();
      toast("削除しました");
      location.replace("#/");
    }
  };
}

/* ===== 画面: 追加・編集 ===== */
function viewForm(id, presetName) {
  currentView = "form";
  const editing = id ? byId(id) : null;
  if (id && !editing) { location.replace("#/"); return; }
  const thisYear = new Date().getFullYear();
  const pre = (presetName || "").trim().split(/\s+/);
  const p = editing || { lastName: pre[0] || "", firstName: pre.slice(1).join(" "), lastKana: "", firstKana: "", photo: "", birthday: "", affiliation: "", tags: [], fields: [], body: "" };
  setHeader({ title: editing ? "編集" : "人物を追加", back: true });
  const bp = parseYmd(p.birthday) || { y: 0, m: 0, d: 0 };

  let photo = p.photo || "";
  const fields = (p.fields || []).map((f) => ({ ...f }));
  const selTags = new Set(p.tags || []);

  $app.innerHTML = `
    <form id="form" autocomplete="off">
      <div class="photo-row">
        <div id="avatarBox"></div>
        <div class="btns">
          <input id="photoInput" type="file" accept="image/*" hidden>
          <button type="button" class="btn sub small" id="photoBtn">写真を選ぶ</button>
          <button type="button" class="btn sub small" id="photoDel" hidden>外す</button>
        </div>
      </div>
      <div class="field">名前 *</div>
      <div class="two">
        <input id="f_last" type="text" aria-label="姓" placeholder="姓" value="${esc(p.lastName)}">
        <input id="f_first" type="text" aria-label="名" placeholder="名" value="${esc(p.firstName)}">
      </div>
      <div class="field">読み <span class="hint">ひらがなで入れると50音順に正しく並びます</span></div>
      <div class="two">
        <input id="f_lastKana" type="text" aria-label="姓のよみ" placeholder="姓のよみ" value="${esc(p.lastKana)}">
        <input id="f_firstKana" type="text" aria-label="名のよみ" placeholder="名のよみ" value="${esc(p.firstKana)}">
      </div>
      <div class="field">誕生日</div>
      <div class="three">
        <select id="f_by" aria-label="年">${optionsHtml(range(Math.max(thisYear, bp.y || 0), Math.min(1900, bp.y || 1900)), bp.y || "", "年", "年")}</select>
        <select id="f_bm" aria-label="月">${optionsHtml(range(1, 12), bp.m || "", "月", "月")}</select>
        <select id="f_bd" aria-label="日">${optionsHtml(range(1, 31), bp.d || "", "日", "日")}</select>
      </div>
      <label class="field">所属
        <input id="f_aff" type="text" placeholder="会社・学校など" value="${esc(p.affiliation || "")}"></label>
      <div class="field">タグ <span class="hint">タップで付け外し。新しいタグは下から追加</span></div>
      <div id="tagBox" class="chips"></div>
      <div class="tag-add">
        <input id="tagInput" type="text" placeholder="新しいタグ(カンマ・スペース区切り可)">
        <button type="button" class="btn sub small" id="tagAddBtn">追加</button>
      </div>
      <div class="field">情報ボックスの項目 <span class="hint">電話・勤務先・出身など自由に追加</span></div>
      <div id="kvList" style="display:grid;gap:6px"></div>
      <button type="button" class="btn sub" id="addKv">＋ 項目を追加</button>
      <label class="field">本文
        <span class="hint">## 見出し / - 箇条書き / [[名前]] で他の人物にリンク</span>
        <textarea id="f_body">${esc(p.body)}</textarea></label>
      <div class="actions">
        <button class="btn" type="submit">保存</button>
        <a class="btn sub" href="${editing ? "#/p/" + editing.id : "#/"}">キャンセル</a>
      </div>
    </form>`;

  // 写真
  const $avatarBox = document.getElementById("avatarBox");
  const drawAvatar = () => {
    const nm = document.getElementById("f_last").value || document.getElementById("f_first").value;
    $avatarBox.innerHTML = avatar({ photo, name: nm });
    document.getElementById("photoDel").hidden = !photo;
  };
  drawAvatar();
  document.getElementById("f_last").addEventListener("input", drawAvatar);
  document.getElementById("f_first").addEventListener("input", drawAvatar);
  document.getElementById("photoBtn").onclick = () => document.getElementById("photoInput").click();
  document.getElementById("photoInput").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { photo = await resizeImage(file, 480); drawAvatar(); }
    catch (err) { toast("画像を読み込めませんでした"); }
  };
  document.getElementById("photoDel").onclick = () => { photo = ""; drawAvatar(); };

  // タグ
  const $tagBox = document.getElementById("tagBox");
  const drawTags = () => {
    const names = [...new Set([...db.tagOrder, ...selTags])];
    $tagBox.innerHTML = names.length
      ? names.map((t) => `<button type="button" class="chip ${selTags.has(t) ? "on" : ""}" data-t="${esc(t)}">${esc(t)}</button>`).join("")
      : '<span class="hint">タグはまだありません。下から追加できます。</span>';
    $tagBox.querySelectorAll(".chip").forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.t;
        if (selTags.has(t)) selTags.delete(t); else selTags.add(t);
        drawTags();
      };
    });
  };
  drawTags();
  const addTagsFromInput = () => {
    const $in = document.getElementById("tagInput");
    $in.value.split(/[,、\s]+/).map((t) => t.trim()).filter(Boolean).forEach((t) => selTags.add(t));
    $in.value = "";
    drawTags();
  };
  document.getElementById("tagAddBtn").onclick = addTagsFromInput;
  document.getElementById("tagInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addTagsFromInput(); }
  });

  // 情報ボックスの項目
  const $kv = document.getElementById("kvList");
  // 内容の欄は、改行すると高さが伸びる
  const growTextarea = (ta) => {
    ta.style.height = "auto";
    ta.style.height = (ta.scrollHeight + 2) + "px";
  };
  const drawKv = () => {
    $kv.innerHTML = fields.map((f, i) => `
      <div class="kv-row">
        <input type="text" placeholder="項目" data-i="${i}" data-k="k" value="${esc(f.k)}">
        <textarea rows="1" placeholder="内容" data-i="${i}" data-k="v">${esc(f.v)}</textarea>
        <div class="kv-ctl">
          <button type="button" data-up="${i}" aria-label="上へ" ${i === 0 ? "disabled" : ""}>&uarr;</button>
          <button type="button" data-down="${i}" aria-label="下へ" ${i === fields.length - 1 ? "disabled" : ""}>&darr;</button>
          <button type="button" class="del" data-del="${i}" aria-label="削除">&times;</button>
        </div>
      </div>`).join("");
    $kv.querySelectorAll("input, textarea").forEach((inp) => {
      inp.oninput = () => {
        fields[+inp.dataset.i][inp.dataset.k] = inp.value;
        if (inp.tagName === "TEXTAREA") growTextarea(inp);
      };
    });
    $kv.querySelectorAll("textarea").forEach(growTextarea);
    $kv.querySelectorAll("button[data-up]").forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.up;
        if (i > 0) { [fields[i - 1], fields[i]] = [fields[i], fields[i - 1]]; drawKv(); }
      };
    });
    $kv.querySelectorAll("button[data-down]").forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.down;
        if (i < fields.length - 1) { [fields[i + 1], fields[i]] = [fields[i], fields[i + 1]]; drawKv(); }
      };
    });
    $kv.querySelectorAll("button[data-del]").forEach((b) => {
      b.onclick = () => { fields.splice(+b.dataset.del, 1); drawKv(); };
    });
  };
  drawKv();
  document.getElementById("addKv").onclick = () => { fields.push({ k: "", v: "" }); drawKv(); };

  // 保存
  document.getElementById("form").onsubmit = (e) => {
    e.preventDefault();
    const lastName = document.getElementById("f_last").value.trim();
    const firstName = document.getElementById("f_first").value.trim();
    const lastKana = document.getElementById("f_lastKana").value.trim();
    const firstKana = document.getElementById("f_firstKana").value.trim();
    const name = joinName(lastName, firstName);
    if (!name) { toast("姓か名を入力してください"); return; }
    const by = document.getElementById("f_by").value;
    const bm = document.getElementById("f_bm").value;
    const bdy = document.getElementById("f_bd").value;
    let bd = "";
    if (by || bm || bdy) {
      if (!bm && !bdy) {
        bd = `${by}-00-00`; // 年だけ
      } else {
        if (!bm || !bdy) { toast("月と日は、両方選んでください"); return; }
        bd = `${by || "-"}-${pad2(bm)}-${pad2(bdy)}`;
        if (!validBirthday(bd)) { toast("存在しない日付です"); return; }
      }
    }
    const dup = findByName(name);
    if (dup && (!editing || dup.id !== editing.id)) {
      if (!confirm(`「${name}」は既に登録されています。同名で登録しますか?`)) return;
    }
    // 入力欄に書きかけのタグも拾う
    document.getElementById("tagInput").value.split(/[,、\s]+/).map((t) => t.trim()).filter(Boolean).forEach((t) => selTags.add(t));
    const data = {
      lastName, firstName, lastKana, firstKana,
      name,
      kana: joinName(lastKana, firstKana),
      photo,
      birthday: bd,
      affiliation: document.getElementById("f_aff").value.trim(),
      tags: [...selTags],
      fields: fields.filter((f) => f.k.trim() || f.v.trim()),
      body: document.getElementById("f_body").value,
      updated: Date.now(),
    };
    let target;
    if (editing) {
      Object.assign(editing, data);
      target = editing;
    } else {
      target = { id: uid(), created: Date.now(), logs: [], ...data };
      db.people.push(target);
    }
    syncTags(db);
    if (save()) toast("保存しました");
    location.replace("#/p/" + target.id);
  };
}

/* ===== 画面: タグ管理 ===== */
let coverTarget = "";
function viewTags() {
  currentView = "tags";
  setHeader({ title: "タグ管理", back: true });
  const countOf = (t) => db.people.filter((p) => p.tags.includes(t)).length;

  $app.innerHTML = `
    <div class="settings-card">
      <h2>タグを追加</h2>
      <p>本の名前になります。人物への付け外しは、人物の編集画面で行います。</p>
      <div class="tag-add">
        <input id="newTag" type="text" placeholder="タグ名">
        <button type="button" class="btn small" id="newTagBtn">追加</button>
      </div>
    </div>
    <input id="coverInput" type="file" accept="image/*" hidden>
    <div id="tagList">${db.tagOrder.map((t, i) => {
      const cur = tagColor(t);
      const hasCover = !!db.tags[t].cover;
      return `<div class="tag-card" data-t="${esc(t)}">
        <div class="tc-head">
          <div class="tc-cover" style="--c:${cur}" data-cover-tag="${esc(t)}"></div>
          <div><div class="name">${esc(t)}</div><div class="sub">${countOf(t)}人</div></div>
        </div>
        <div class="swatches">${PALETTE.map((c) =>
          `<button type="button" class="sw ${cur === c ? "on" : ""}" data-color="${c}" style="background:${c}" aria-label="色"></button>`).join("")}</div>
        <div class="tc-actions">
          <button type="button" class="btn sub small" data-act="cover">表紙の写真</button>
          ${hasCover ? '<button type="button" class="btn sub small" data-act="uncover">写真を外す</button>' : ""}
          <button type="button" class="btn sub small" data-act="rename">名前変更</button>
          <button type="button" class="btn sub small" data-act="up" ${i === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn sub small" data-act="down" ${i === db.tagOrder.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn danger small" data-act="del">削除</button>
        </div>
      </div>`;
    }).join("") || '<p class="empty">タグはまだありません。</p>'}</div>`;
  applyCovers($app);

  const addTag = () => {
    const $in = document.getElementById("newTag");
    const name = $in.value.trim();
    if (!name) return;
    if (db.tags[name]) { toast("同じ名前のタグがあります"); return; }
    db.tags[name] = { color: "", cover: "" };
    db.tagOrder.push(name);
    save();
    viewTags();
  };
  document.getElementById("newTagBtn").onclick = addTag;
  document.getElementById("newTag").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addTag(); }
  });

  const $cover = document.getElementById("coverInput");
  $cover.onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || !db.tags[coverTarget]) return;
    try {
      db.tags[coverTarget].cover = await resizeImage(file, 360);
      save();
      viewTags();
    } catch (err) { toast("画像を読み込めませんでした"); }
  };

  document.getElementById("tagList").addEventListener("click", (e) => {
    const card = e.target.closest(".tag-card");
    if (!card) return;
    const t = card.dataset.t;
    const sw = e.target.closest(".sw");
    if (sw) { db.tags[t].color = sw.dataset.color; save(); viewTags(); return; }
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    const i = db.tagOrder.indexOf(t);
    if (act === "cover") { coverTarget = t; $cover.click(); }
    else if (act === "uncover") { db.tags[t].cover = ""; save(); viewTags(); }
    else if (act === "up" && i > 0) {
      [db.tagOrder[i - 1], db.tagOrder[i]] = [db.tagOrder[i], db.tagOrder[i - 1]];
      save(); viewTags();
    }
    else if (act === "down" && i < db.tagOrder.length - 1) {
      [db.tagOrder[i + 1], db.tagOrder[i]] = [db.tagOrder[i], db.tagOrder[i + 1]];
      save(); viewTags();
    }
    else if (act === "rename") {
      const nn = (prompt("新しいタグ名", t) || "").trim();
      if (!nn || nn === t) return;
      const exists = !!db.tags[nn];
      if (exists && !confirm(`「${nn}」は既にあります。まとめますか?`)) return;
      db.people.forEach((p) => {
        if (p.tags.includes(t)) p.tags = [...new Set(p.tags.map((x) => (x === t ? nn : x)))];
      });
      if (exists) {
        db.tagOrder = db.tagOrder.filter((x) => x !== t);
      } else {
        db.tags[nn] = db.tags[t];
        db.tagOrder[db.tagOrder.indexOf(t)] = nn;
      }
      delete db.tags[t];
      save(); viewTags();
    }
    else if (act === "del") {
      const n = countOf(t);
      if (!confirm(`タグ「${t}」を削除しますか?(${n}人からタグが外れます。人物は消えません)`)) return;
      db.people.forEach((p) => { p.tags = p.tags.filter((x) => x !== t); });
      delete db.tags[t];
      db.tagOrder = db.tagOrder.filter((x) => x !== t);
      save(); viewTags();
    }
  });
}

/* ===== 画面: 設定 ===== */
function viewSettings() {
  currentView = "settings";
  setHeader({ title: "設定", back: true });
  const view = db.settings.view;
  $app.innerHTML = `
    <div class="settings-card">
      <h2>ホームの表示</h2>
      <p>タグの本を、本棚(背表紙)か表紙カードのどちらで並べるかを選びます。</p>
      <div class="seg">
        <button data-view="shelf" class="${view === "shelf" ? "on" : ""}">本棚</button>
        <button data-view="cards" class="${view === "cards" ? "on" : ""}">表紙</button>
      </div>
    </div>
    <div class="settings-card">
      <h2>タグ管理</h2>
      <p>タグの名前変更・本の色・表紙の写真・並び順を変えます。</p>
      <a class="btn sub" href="#/tags">タグ管理を開く</a>
    </div>
    <div class="settings-card">
      <h2>PINロック</h2>
      <p>${hasPin() ? "設定中です。アプリを開くとき、60秒以上離れて戻ったときにPINを求めます。" : "未設定です。4桁の数字でアプリを開くときに鍵をかけます。"}
        端末をのぞき見されたときの目隠し程度の保護で、データ自体は暗号化されません。</p>
      <div class="row">
        <button class="btn ${hasPin() ? "sub" : ""}" id="pinSet">${hasPin() ? "PINを変更" : "PINを設定"}</button>
        ${hasPin() ? '<button class="btn danger" id="pinOff">PINを解除</button>' : ""}
      </div>
    </div>
    <div class="settings-card">
      <h2>バックアップ(書き出し)</h2>
      <p>データはこの端末のブラウザ内にだけ保存されています。ブラウザのデータを消すと失われるので、定期的に書き出してください。</p>
      <button class="btn" id="exportBtn">JSONファイルを書き出す</button>
    </div>
    <div class="settings-card">
      <h2>読み込み(復元)</h2>
      <p>書き出したJSONから復元します。同じIDの人物は上書き、新しい人物は追加されます。</p>
      <input id="importInput" type="file" accept="application/json,.json" hidden>
      <button class="btn sub" id="importBtn">JSONファイルを読み込む</button>
    </div>
    <div class="settings-card">
      <h2>登録状況</h2>
      <p>${db.people.length}人 / タグ${db.tagOrder.length}件</p>
    </div>`;

  $app.querySelectorAll(".seg button").forEach((b) => {
    b.onclick = () => { db.settings.view = b.dataset.view; save(); viewSettings(); };
  });

  // PIN
  const currentOk = async () => {
    if (!hasPin()) return true;
    const v = await pinDialog({
      title: "現在のPIN",
      check: async (x) => ((await verifyPin(x)) ? null : "PINが違います"),
    });
    return v !== null;
  };
  document.getElementById("pinSet").onclick = async () => {
    if (!(await currentOk())) return;
    const first = await pinDialog({ title: "新しいPIN", sub: `${PIN_LEN}桁の数字` });
    if (first === null) return;
    const second = await pinDialog({
      title: "もう一度入力",
      check: async (x) => (x === first ? null : "一致しません"),
    });
    if (second === null) return;
    const salt = uid();
    db.settings.pinSalt = salt;
    db.settings.pinHash = await hashPin(first, salt);
    save();
    toast("PINを設定しました");
    viewSettings();
  };
  const off = document.getElementById("pinOff");
  if (off) off.onclick = async () => {
    if (!(await currentOk())) return;
    db.settings.pinHash = "";
    db.settings.pinSalt = "";
    save();
    toast("PINを解除しました");
    viewSettings();
  };

  // バックアップ
  document.getElementById("exportBtn").onclick = () => {
    const out = { version: 2, people: db.people, tags: db.tags, tagOrder: db.tagOrder };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `people-wiki-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const $imp = document.getElementById("importInput");
  document.getElementById("importBtn").onclick = () => $imp.click();
  $imp.onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (!raw || !Array.isArray(raw.people)) throw new Error("format");
      const inc = normalizeDb(raw);
      let added = 0, updated = 0;
      inc.people.forEach((rec) => {
        const i = db.people.findIndex((x) => x.id === rec.id);
        if (i >= 0) { db.people[i] = rec; updated++; } else { db.people.push(rec); added++; }
      });
      Object.entries(inc.tags).forEach(([k, v]) => {
        if (!db.tags[k]) db.tags[k] = { color: "", cover: "" };
        if (v.color) db.tags[k].color = v.color;
        if (v.cover) db.tags[k].cover = v.cover;
      });
      inc.tagOrder.forEach((t) => { if (!db.tagOrder.includes(t)) db.tagOrder.push(t); });
      syncTags(db);
      save();
      toast(`読み込み完了(追加${added}・更新${updated})`);
      viewSettings();
    } catch (err) {
      toast("読み込めませんでした。ファイルを確認してください");
    }
  };
}

/* ===== ルーティング ===== */
function route() {
  const h = location.hash || "#/";
  let m;
  try {
    if ((m = /^#\/p\/([^/]+)$/.exec(h))) viewPerson(m[1]);
    else if (h === "#/new") viewForm(null, "");
    else if ((m = /^#\/new\/(.+)$/.exec(h))) viewForm(null, decodeURIComponent(m[1]));
    else if ((m = /^#\/edit\/([^/]+)$/.exec(h))) viewForm(m[1]);
    else if (h === "#/search") viewSearch();
    else if (h === "#/settings") viewSettings();
    else if (h === "#/tags") viewTags();
    else if ((m = /^#\/book\/(all|none)$/.exec(h))) viewBook(m[1], "");
    else if ((m = /^#\/book\/tag\/(.+)$/.exec(h))) viewBook("tag", decodeURIComponent(m[1]));
    else viewHome();
  } catch (err) {
    console.error(err);
    viewHome();
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

(async function start() {
  if (hasPin()) await lockNow();
  route();
})();

/* ===== PWA ===== */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
