/* UBG ULTRA - client app */
(() => {
"use strict";

const BASE = window.UBG_BASE || "";
const res = (p) => (/^(https?:|data:|about:)/i.test(p) ? p : BASE + p);

const GATE_SALT = "ubgultra:";
/* SHA-256 of GATE_SALT + default key ("ultra-2026"). Only the hash ships, so the
   key itself is never present in source and can't be indexed by search engines. */
const DEFAULT_GATE_HASH = "831d48f0e010d253ce7044c84c0f1d40676bebd16901e645d89d69ab7f80abf3";
const LS = {
  gateHash: "ubg.gateHash",
  cloak: "ubg.cloak",
  abCloak: "ubg.abCloak",
  panicKey: "ubg.panicKey",
  panicSite: "ubg.panicSite",
  theme: "ubg.theme",
  particles: "ubg.particles",
  users: "ubg.users",
  session: "ubg.session",
  guest: "ubg.saves.guest",
  proxyBackend: "ubg.proxyBackend",
  loaderText: "ubg.loaderText",
  loaderTips: "ubg.loaderTips"
};
const CLOAKS = {
  none:        { title: "Home", icon: "assets/media/favicon/default.png" },
  gdocs:       { title: "Untitled document - Google Docs", icon: "assets/media/favicon/google-docs.ico" },
  gclassroom:  { title: "Classes", icon: "assets/media/favicon/classroom.png" },
  gdrive:      { title: "My Drive - Google Drive", icon: "assets/media/favicon/drive.png" },
  gmail:       { title: "Inbox - Gmail", icon: "assets/media/favicon/gmail.png" },
  wikipedia:   { title: "Wikipedia, the free encyclopedia", icon: "assets/media/favicon/wikipedia.png" }
};
const THEMES = [
  { name: "violet", accent: "#7c5cff", accent2: "#00d4ff" },
  { name: "ember",  accent: "#ff6b3d", accent2: "#ffd45e" },
  { name: "mint",   accent: "#22e3a0", accent2: "#7cf7ff" },
  { name: "rose",   accent: "#ff5c8a", accent2: "#c77cff" },
  { name: "steel",  accent: "#5c8dff", accent2: "#9ad0ff" }
];
const TIPS = [
  "Set a tab cloak in Settings so the tab looks like Google Docs.",
  "Pick a panic key — one press jumps you to a safe site.",
  "Sign in to keep favorites and game saves.",
  "Everything is loaded with no referrer so nothing leaks back.",
  "Press F to favorite while a game is open."
];

const $  = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const store = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} }
};

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function pbkdf2(password, saltHex) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const randomHex = (bytes) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes))).map((b) => b.toString(16).padStart(2, "0")).join("");

/* ---------------- state ---------------- */
let games = [];
let filterCat = "All";
let searchTerm = "";
let current = null;   // game open in the player
let saves = { favorites: [], recents: {} };

/* ---------------- loading screen ---------------- */
function runLoader() {
  const fill = $("#loaderFill"), tip = $("#loaderTip");
  const custom = store.get(LS.loaderText, "");
  if (custom) $(".loader-logo").textContent = custom;
  tip.textContent = store.get(LS.loaderTips, true) ? TIPS[Math.floor(Math.random() * TIPS.length)] : "";
  let pct = 0;
  const timer = setInterval(() => {
    pct = Math.min(96, pct + 3 + Math.random() * 9);
    fill.style.width = pct + "%";
  }, 90);
  return {
    finish: () => new Promise((res) => {
      clearInterval(timer);
      fill.style.width = "100%";
      setTimeout(() => {
        $("#loader").classList.add("done");
        setTimeout(() => { $("#loader").classList.add("hidden"); res(); }, 520);
      }, 260);
    })
  };
}

/* ---------------- gate ---------------- */
function showGate() {
  $("#gate").classList.remove("hidden");
  $("#gateInput").focus();
}
const GATE_MAX_TRIES = 5, GATE_LOCK_MS = 30000;
function gateLockedUntil() { return Number(sessionStorage.getItem("ubg.gateLock") || 0); }
async function tryUnlock() {
  const input = $("#gateInput");
  const now = Date.now();
  if (now < gateLockedUntil()) {
    input.value = "";
    $("#gateErr").textContent = `Too many tries — wait ${Math.ceil((gateLockedUntil() - now) / 1000)}s.`;
    return;
  }
  const hash = await sha256(GATE_SALT + input.value);
  input.value = "";                                        // never persisted or autofilled
  if (hash === store.get(LS.gateHash, DEFAULT_GATE_HASH)) {
    sessionStorage.removeItem("ubg.gateTries");
    sessionStorage.setItem("ubg.unlocked", "1");
    $("#gate").classList.add("hidden");
    startApp();
  } else {
    const tries = Number(sessionStorage.getItem("ubg.gateTries") || 0) + 1;
    sessionStorage.setItem("ubg.gateTries", String(tries));
    if (tries >= GATE_MAX_TRIES) {
      sessionStorage.setItem("ubg.gateLock", String(now + GATE_LOCK_MS));
      sessionStorage.removeItem("ubg.gateTries");
      $("#gateErr").textContent = "Too many tries — locked for 30s.";
    } else {
      $("#gateErr").textContent = "Wrong key.";
    }
    setTimeout(() => ($("#gateErr").textContent = ""), 2600);
  }
}

/* ---------------- cloaking / security ---------------- */
function applyCloak() {
  const c = CLOAKS[store.get(LS.cloak, "none")] || CLOAKS.none;
  document.title = c.title;
  $("#favicon").href = res(c.icon);
}
function openBlank(url) {
  const win = window.open("about:blank", "_blank");
  if (!win) { alert("Allow pop-ups for this site to use cloaked windows."); return; }
  const doc = win.document;
  doc.write(
    '<!DOCTYPE html><html><head><title>' + document.title + '</title>' +
    '<meta name="referrer" content="no-referrer">' +
    '<link rel="icon" href="' + $("#favicon").href + '">' +
    '<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%}</style>' +
    "</head><body><iframe src=\"" + url + '" allowfullscreen referrerpolicy="no-referrer"></iframe></body></html>'
  );
  doc.close();
}
function panic() {
  const site = store.get(LS.panicSite, "https://classroom.google.com") || "https://classroom.google.com";
  sessionStorage.removeItem("ubg.unlocked");
  try { $("#playerFrame").src = "about:blank"; } catch {}
  location.replace(site);
}
function proxiedUrl(url) {
  const backend = (store.get(LS.proxyBackend, "") || "").trim();
  if (!backend) return url;
  return backend.replace(/\/+$/, "") + "/?url=" + encodeURIComponent(url);
}
function normalizeUrl(v) {
  const s = v.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(s)) return "https://" + s;
  return "https://www.google.com/search?q=" + encodeURIComponent(s);
}

/* ---------------- themes / particles ---------------- */
function applyTheme() {
  const t = THEMES.find((x) => x.name === store.get(LS.theme, "violet")) || THEMES[0];
  document.documentElement.style.setProperty("--accent", t.accent);
  document.documentElement.style.setProperty("--accent-2", t.accent2);
  $$("#themeSwatches .swatch").forEach((s) => s.classList.toggle("active", s.dataset.theme === t.name));
}
function buildSwatches() {
  $("#themeSwatches").innerHTML = THEMES.map(
    (t) => `<div class="swatch" data-theme="${t.name}" title="${t.name}" style="background:linear-gradient(135deg,${t.accent},${t.accent2})"></div>`
  ).join("");
  $$("#themeSwatches .swatch").forEach((s) =>
    s.addEventListener("click", () => { store.set(LS.theme, s.dataset.theme); applyTheme(); })
  );
}
function startParticles() {
  const cv = $("#particles"), ctx = cv.getContext("2d");
  let dots = [], raf = null;
  const resize = () => {
    cv.width = innerWidth; cv.height = innerHeight;
    dots = Array.from({ length: Math.min(90, Math.round(innerWidth / 16)) }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height,
      vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
      r: Math.random() * 1.8 + .5
    }));
  };
  const draw = () => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = accent;
    dots.forEach((d) => {
      d.x += d.vx; d.y += d.vy;
      if (d.x < 0 || d.x > cv.width) d.vx *= -1;
      if (d.y < 0 || d.y > cv.height) d.vy *= -1;
      ctx.globalAlpha = .55;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = .12; ctx.strokeStyle = accent;
    for (let i = 0; i < dots.length; i++)
      for (let j = i + 1; j < dots.length; j++) {
        const dx = dots[i].x - dots[j].x, dy = dots[i].y - dots[j].y, d2 = dx * dx + dy * dy;
        if (d2 < 14000) { ctx.beginPath(); ctx.moveTo(dots[i].x, dots[i].y); ctx.lineTo(dots[j].x, dots[j].y); ctx.stroke(); }
      }
    raf = requestAnimationFrame(draw);
  };
  addEventListener("resize", resize);
  return {
    on() { if (raf) return; cv.classList.remove("hidden"); resize(); draw(); },
    off() { if (raf) cancelAnimationFrame(raf); raf = null; ctx.clearRect(0, 0, cv.width, cv.height); cv.classList.add("hidden"); }
  };
}
let particles = null;

/* ---------------- accounts & saves ---------------- */
const users = () => store.get(LS.users, {});
const sessionUser = () => store.get(LS.session, null);
const savesKey = (u) => (u ? "ubg.saves." + u : LS.guest);

function loadSaves() {
  saves = store.get(savesKey(sessionUser()), { favorites: [], recents: {} });
  saves.favorites = saves.favorites || [];
  saves.recents = saves.recents || {};
}
function persistSaves() { store.set(savesKey(sessionUser()), saves); }

async function register() {
  const u = $("#accUser").value.trim(), p = $("#accPass").value;
  if (u.length < 3 || p.length < 6) return accErr("Username needs 3+ chars, password 6+.");
  const all = users();
  if (all[u]) return accErr("That username is taken.");
  const salt = randomHex(16);
  all[u] = { salt, hash: await pbkdf2(p, salt), created: Date.now() };
  store.set(LS.users, all);
  await login();
}
async function login() {
  const u = $("#accUser").value.trim(), p = $("#accPass").value;
  const rec = users()[u];
  $("#accPass").value = "";
  if (!rec || (await pbkdf2(p, rec.salt)) !== rec.hash) return accErr("Wrong username or password.");
  store.set(LS.session, u);
  loadSaves();
  renderAccount();
  renderGrids();
  accErr("");
}
function logout() {
  store.del(LS.session);
  loadSaves();
  renderAccount();
  renderGrids();
}
function accErr(msg) { $("#accErr").textContent = msg; }

function renderAccount() {
  const u = sessionUser();
  $("#userChip").textContent = u || "Guest";
  $("#authBox").classList.toggle("hidden", !!u);
  $("#profileBox").classList.toggle("hidden", !u);
  if (!u) return;
  $("#profileName").textContent = u;
  $("#favCount").textContent = saves.favorites.length;
  $("#recentCount").textContent = Object.keys(saves.recents).length;
  const favs = games.filter((g) => saves.favorites.includes(g.name));
  $("#favGrid").innerHTML = favs.length ? "" : '<p class="empty">No favorites yet — tap ☆ on any game.</p>';
  favs.forEach((g) => $("#favGrid").appendChild(tile(g)));
}

/* ---------------- games ---------------- */
function categories() {
  const set = new Set();
  games.forEach((g) => (g.categories || []).forEach((c) => set.add(c)));
  return ["All", "Favorites", ...Array.from(set).sort()];
}
function renderChips() {
  $("#catChips").innerHTML = categories()
    .map((c) => `<button class="chip${c === filterCat ? " active" : ""}" data-cat="${c}">${c}</button>`).join("");
  $$("#catChips .chip").forEach((ch) =>
    ch.addEventListener("click", () => { filterCat = ch.dataset.cat; renderChips(); renderGrids(); })
  );
}
function isFav(g) { return saves.favorites.includes(g.name); }
function toggleFav(g) {
  const i = saves.favorites.indexOf(g.name);
  if (i === -1) saves.favorites.push(g.name); else saves.favorites.splice(i, 1);
  persistSaves();
  renderGrids();
  renderAccount();
  if (current && current.name === g.name) updatePlayerFav();
}
function tile(g) {
  const el = document.createElement("div");
  el.className = "tile";
  const img = document.createElement("img");
  img.loading = "lazy";
  img.src = g.image || letterTile(g.name);
  img.alt = g.name;
  img.addEventListener("error", () => { img.src = letterTile(g.name); });
  const name = document.createElement("div");
  name.className = "name";
  name.textContent = g.name;
  const star = document.createElement("button");
  star.className = "star" + (isFav(g) ? " on" : "");
  star.textContent = isFav(g) ? "★" : "☆";
  star.addEventListener("click", (e) => { e.stopPropagation(); toggleFav(g); });
  el.append(img, name, star);
  el.addEventListener("click", () => play(g));
  return el;
}
const TILE_HUES = [258, 16, 160, 336, 208, 44, 120, 288];
function letterTile(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = TILE_HUES[h % TILE_HUES.length];
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue},70%,42%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360},72%,30%)"/>` +
    `</linearGradient></defs><rect width="160" height="120" fill="url(#g)"/>` +
    `<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" ` +
    `font-family="system-ui,sans-serif" font-weight="800" font-size="44" fill="rgba(255,255,255,.92)">${initials}</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
function visibleGames() {
  const term = searchTerm.toLowerCase();
  return games.filter((g) => {
    if (term && !g.name.toLowerCase().includes(term)) return false;
    if (filterCat === "Favorites") return isFav(g);
    if (filterCat !== "All" && !(g.categories || []).includes(filterCat)) return false;
    return true;
  });
}
function renderGrids() {
  const grid = $("#gameGrid"), list = visibleGames();
  grid.innerHTML = "";
  if (!list.length) grid.innerHTML = '<p class="empty">No games match that search.</p>';
  list.forEach((g) => grid.appendChild(tile(g)));
  $("#gameCount").textContent = `(${list.length})`;

  const og = $("#onlineGrid"), online = games.filter((g) => (g.categories || []).some((c) => c === "Online" || c === "2 Player"));
  og.innerHTML = "";
  online.forEach((g) => og.appendChild(tile(g)));
}

/* ---------------- player ---------------- */
function play(g) {
  saves.recents[g.name] = Date.now();
  persistSaves();
  if (store.get(LS.abCloak, false)) { openBlank(res(g.link)); return; }
  current = g;
  $("#playerTitle").textContent = g.name;
  $("#playerFrame").src = res(g.link);
  updatePlayerFav();
  $("#player").classList.remove("hidden");
}
function closePlayer() {
  $("#playerFrame").src = "about:blank";
  $("#player").classList.add("hidden");
  current = null;
}
function updatePlayerFav() {
  $("#playerFav").textContent = current && isFav(current) ? "★ Favorited" : "☆ Favorite";
}

/* ---------------- navigation ---------------- */
function nav(page) {
  $$(".page").forEach((p) => p.classList.toggle("active", p.id === "page-" + page));
  $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.nav === page));
}

/* ---------------- settings wiring ---------------- */
function initSettings() {
  const cloak = $("#cloakSelect");
  cloak.value = store.get(LS.cloak, "none");
  cloak.addEventListener("change", () => { store.set(LS.cloak, cloak.value); applyCloak(); });

  const ab = $("#abCloak");
  ab.checked = store.get(LS.abCloak, false);
  ab.addEventListener("change", () => store.set(LS.abCloak, ab.checked));

  const pk = $("#panicKey"), ps = $("#panicSite");
  pk.value = store.get(LS.panicKey, "`");
  ps.value = store.get(LS.panicSite, "https://classroom.google.com");
  pk.addEventListener("input", () => store.set(LS.panicKey, pk.value));
  ps.addEventListener("change", () => store.set(LS.panicSite, ps.value));

  const pt = $("#particlesToggle");
  pt.checked = store.get(LS.particles, true);
  pt.addEventListener("change", () => {
    store.set(LS.particles, pt.checked);
    pt.checked ? particles.on() : particles.off();
  });

  const lt = $("#loaderText");
  lt.value = store.get(LS.loaderText, "");
  lt.addEventListener("change", () => store.set(LS.loaderText, lt.value.trim()));
  const ltips = $("#loaderTips");
  ltips.checked = store.get(LS.loaderTips, true);
  ltips.addEventListener("change", () => store.set(LS.loaderTips, ltips.checked));

  $("#saveKey").addEventListener("click", async () => {
    const v = $("#newKey").value;
    if (v.length < 4) { $("#keyMsg").textContent = "Use at least 4 characters."; return; }
    store.set(LS.gateHash, await sha256(GATE_SALT + v));
    $("#newKey").value = "";
    $("#keyMsg").textContent = "Access key updated (only its hash is stored).";
  });
}

/* ---------------- boot ---------------- */
function wire() {
  $("#gateBtn").addEventListener("click", tryUnlock);
  $("#gateInput").addEventListener("keydown", (e) => { if (e.key === "Enter") tryUnlock(); });

  $$("[data-nav]").forEach((b) => b.addEventListener("click", () => nav(b.dataset.nav)));
  $("#panicBtn").addEventListener("click", panic);

  $("#searchBox").addEventListener("input", (e) => { searchTerm = e.target.value; renderGrids(); });

  $("#playerBack").addEventListener("click", closePlayer);
  $("#playerFav").addEventListener("click", () => current && toggleFav(current));
  $("#playerAB").addEventListener("click", () => current && openBlank(res(current.link)));
  $("#playerFull").addEventListener("click", () => $("#playerFrame").requestFullscreen?.());

  $("#proxyGo").addEventListener("click", () => {
    const url = normalizeUrl($("#proxyUrl").value);
    if (url) openBlank(proxiedUrl(url));
  });
  $("#proxyUrl").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#proxyGo").click(); });
  $$("[data-q]").forEach((b) => b.addEventListener("click", () => openBlank(proxiedUrl(b.dataset.q))));

  $("#proxyBackend").value = store.get(LS.proxyBackend, "");
  $("#proxyBackendSave").addEventListener("click", () => {
    const v = $("#proxyBackend").value.trim();
    if (v && !/^https?:\/\//i.test(v)) { $("#proxyBackendMsg").textContent = "Backend must start with http:// or https://"; return; }
    store.set(LS.proxyBackend, v);
    $("#proxyBackendMsg").textContent = v ? "Saved — launches now go through your proxy." : "Cleared — launches open sites directly.";
  });

  $("#registerBtn").addEventListener("click", register);
  $("#loginBtn").addEventListener("click", login);
  $("#logoutBtn").addEventListener("click", logout);
  $("#accPass").addEventListener("keydown", (e) => { if (e.key === "Enter") login(); });

  $("#exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(saves, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (sessionUser() || "guest") + "-ubg-saves.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("#importBtn").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      saves.favorites = Array.from(new Set([...saves.favorites, ...(data.favorites || [])]));
      saves.recents = Object.assign({}, saves.recents, data.recents || {});
      persistSaves();
      renderGrids();
      renderAccount();
    } catch { alert("That file isn't a valid save export."); }
    e.target.value = "";
  });

  document.addEventListener("keydown", (e) => {
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "");
    const key = store.get(LS.panicKey, "`");
    if (!typing && key && e.key === key) { panic(); return; }
    if (typing) return;
    if (e.key === "Escape" && !$("#player").classList.contains("hidden")) closePlayer();
    if (e.key.toLowerCase() === "f" && current) toggleFav(current);
  });
}

async function startApp() {
  $("#app").classList.remove("hidden");
  applyCloak();
  applyTheme();
  buildSwatches();
  applyTheme();
  initSettings();
  particles = startParticles();
  if (store.get(LS.particles, true)) particles.on();
  loadSaves();
  renderChips();
  renderGrids();
  renderAccount();
}

async function boot() {
  wire();
  applyCloak();
  applyTheme();
  const loader = runLoader();
  if (Array.isArray(window.UBG_GAMES)) {
    games = window.UBG_GAMES;
  } else {
    try {
      games = await (await fetch("assets/js/games.json", { cache: "no-store" })).json();
    } catch {
      games = [];
    }
  }
  await loader.finish();
  if (sessionStorage.getItem("ubg.unlocked") === "1") startApp();
  else showGate();
}

boot();
})();
