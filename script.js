const terminal = document.getElementById("terminal");
const terminalScroll = document.getElementById("terminalScroll");
const ffBlock = document.getElementById("ffBlock");
const ffCmd = document.getElementById("ffCmd");
const ffCursor = document.getElementById("ffCursor");
const ffOutput = document.getElementById("ffOutput");

const lsSection = document.getElementById("lsSection");
const lsCmd = document.getElementById("lsCmd");
const lsCursor = document.getElementById("lsCursor");
const lsOutput = document.getElementById("lsOutput");

const catSection = document.getElementById("catSection");
const catCmd = document.getElementById("catCmd");
const catCursor = document.getElementById("catCursor");
const catContent = document.getElementById("catContent");

const termHistory = document.getElementById("termHistory");
const promptForm = document.getElementById("promptForm");
const cmdInput = document.getElementById("cmdInput");

const THEME_KEY = "fastfetch-portfolio-theme";
let themes = [];
let activeThemeIndex = 0;
let sfxEnabled = true;
let audioCtx = null;
let noiseBuffer = null;
let catRunId = 0;

let portfolio = {
  profile: { user: "pradnyesh", host: "spit.ac.in", email: "", github: "", linkedin: "", resume: "", specs: [], ascii: "" },
  commands: {},
  projects: {},
};

const cmdHistory = [];
let historyIndex = 0;

/* ── Markdown Parser for info.md ─────────────────────── */
function parseInfoMarkdown(md) {
  const data = {
    profile: { user: "", host: "", email: "", github: "", linkedin: "", resume: "", specs: [], ascii: "" },
    commands: {},
    projects: {},
  };

  let section = "";
  let sub = "";
  let inCode = false;
  let codeLines = [];

  for (const rawLine of md.split(/\r?\n/)) {
    const line = rawLine.trimEnd();

    if (line.startsWith("```")) {
      if (inCode) {
        if (section === "profile" && sub === "ascii") {
          data.profile.ascii = codeLines.join("\n");
        }
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    if (line.startsWith("# ")) {
      section = line.slice(2).trim().toLowerCase();
      sub = "";
      continue;
    }

    if (line.startsWith("## ")) {
      sub = line.slice(3).trim();
      if (section === "projects") {
        const key = sub.replace(/\.md$/i, "").toLowerCase();
        data.projects[key] = { key, file: sub, icon: "󰈙", tag: "", title: sub, stack: "", github: "", bullets: [] };
      } else if (section === "commands") {
        data.commands[sub.toLowerCase()] = [];
      }
      continue;
    }

    if (!line.trim()) continue;

    if (section === "profile") {
      if (sub === "specs" && line.startsWith("- ")) {
        const parts = line.slice(2).split("|");
        if (parts.length >= 2) {
          data.profile.specs.push({ label: parts[0].trim(), value: parts.slice(1).join("|").trim() });
        }
      } else if (!sub && line.includes(":")) {
        const idx = line.indexOf(":");
        const k = line.slice(0, idx).trim().toLowerCase();
        const v = line.slice(idx + 1).trim();
        if (k in data.profile) data.profile[k] = v;
      }
    } else if (section === "commands" && sub) {
      data.commands[sub.toLowerCase()].push(line);
    } else if (section === "projects" && sub) {
      const key = sub.replace(/\.md$/i, "").toLowerCase();
      const proj = data.projects[key];
      if (!proj) continue;
      if (line.startsWith("- ")) {
        proj.bullets.push(line.slice(2).trim());
      } else if (line.includes(":")) {
        const idx = line.indexOf(":");
        const k = line.slice(0, idx).trim().toLowerCase();
        const v = line.slice(idx + 1).trim();
        if (k in proj) proj[k] = v;
      }
    }
  }

  return data;
}

async function loadPortfolio() {
  try {
    const res = await fetch("./info.md");
    if (!res.ok) return;
    portfolio = parseInfoMarkdown(await res.text());
  } catch {
    // Keep empty defaults if fetch fails
  }
}

/* ── Mechanical Keyboard Audio (Web Audio API) ───────── */
function ensureAudio() {
  if (!sfxEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    const len = Math.floor(audioCtx.sampleRate * 0.03);
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playKeyClick(isEnter = false) {
  if (!sfxEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = isEnter ? 1700 : 2300 + Math.random() * 500;
  filter.Q.value = 1.6;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(isEnter ? 0.16 : 0.11, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
  noise.connect(filter).connect(nGain).connect(ctx.destination);
  noise.start(now);

  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(isEnter ? 130 : 185 + Math.random() * 25, now);
  osc.frequency.exponentialRampToValueAtTime(65, now + 0.03);
  const oGain = ctx.createGain();
  oGain.gain.setValueAtTime(isEnter ? 0.14 : 0.08, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
  osc.connect(oGain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

["pointerdown", "keydown"].forEach((evt) => {
  window.addEventListener(evt, () => ensureAudio(), { once: true, passive: true });
});

/* ── UI Builders ─────────────────────────────────────── */
function wireAsciiToggle(el) {
  el?.addEventListener("click", () => {
    playKeyClick(true);
    cycleTheme();
  });
  el?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      playKeyClick(true);
      cycleTheme();
    }
  });
}

function wireCopyBtn(btn, email) {
  btn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email);
      btn.textContent = "[copied!]";
      setTimeout(() => (btn.textContent = "[copy]"), 1500);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });
}

function buildFastfetchNode() {
  const { profile } = portfolio;
  const wrap = document.createElement("div");
  wrap.className = "fastfetch-grid";

  const left = document.createElement("div");
  left.className = "ff-left";

  const pre = document.createElement("pre");
  pre.className = "ff-ascii";
  pre.setAttribute("role", "button");
  pre.tabIndex = 0;
  pre.title = "Click to cycle colorscheme";
  pre.textContent = profile.ascii;
  wireAsciiToggle(pre);

  const swatches = document.createElement("div");
  swatches.className = "ff-swatches";
  for (let i = 0; i < 8; i++) {
    const s = document.createElement("span");
    s.className = `swatch sw-${i}`;
    swatches.appendChild(s);
  }
  left.append(pre, swatches);

  const right = document.createElement("div");
  right.className = "ff-right";

  const title = document.createElement("div");
  title.className = "ff-title";
  title.innerHTML = `<span class="ff-user"></span><span class="dim">@</span><span class="ff-host"></span>`;
  title.querySelector(".ff-user").textContent = profile.user;
  title.querySelector(".ff-host").textContent = profile.host;

  const sep = document.createElement("div");
  sep.className = "ff-sep";
  sep.textContent = "----------------------------------------------";

  const dl = document.createElement("dl");
  dl.className = "ff-specs";

  profile.specs.forEach(({ label, value }) => {
    const row = document.createElement("div");
    row.className = "ff-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    if (value.includes("open_to_work")) {
      const [status, rest] = value.split("·");
      const span = document.createElement("span");
      span.className = "c-green";
      span.textContent = status.trim();
      dd.append(span, rest ? ` · ${rest.trim()}` : "");
    } else {
      dd.textContent = value;
    }
    row.append(dt, dd);
    dl.appendChild(row);
  });

  if (profile.email) {
    const row = document.createElement("div");
    row.className = "ff-row";
    const dt = document.createElement("dt");
    dt.textContent = " Contact";
    const dd = document.createElement("dd");
    dd.className = "ff-inline";
    const a = document.createElement("a");
    a.href = `mailto:${profile.email}`;
    a.textContent = profile.email;
    const btn = document.createElement("button");
    btn.className = "inline-btn";
    btn.type = "button";
    btn.textContent = "[copy]";
    wireCopyBtn(btn, profile.email);
    dd.append(a, btn);
    row.append(dt, dd);
    dl.appendChild(row);
  }

  const linksRow = document.createElement("div");
  linksRow.className = "ff-row";
  const ldt = document.createElement("dt");
  ldt.textContent = " Links";
  const ldd = document.createElement("dd");
  ldd.className = "ff-inline";

  const linkItems = [
    profile.github && { label: " GitHub", href: profile.github, ext: true },
    profile.linkedin && { label: " LinkedIn", href: profile.linkedin, ext: true },
    profile.resume && { label: "󰈦 Résumé", href: profile.resume, download: true },
  ].filter(Boolean);

  linkItems.forEach((item, idx) => {
    if (idx > 0) {
      const dot = document.createElement("span");
      dot.className = "dim";
      dot.textContent = "·";
      ldd.appendChild(dot);
    }
    const a = document.createElement("a");
    a.href = item.href;
    a.textContent = item.label;
    if (item.ext) {
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    if (item.download) a.download = "";
    ldd.appendChild(a);
  });
  linksRow.append(ldt, ldd);
  dl.appendChild(linksRow);

  right.append(title, sep, dl);
  wrap.append(left, right);
  return wrap;
}

function buildLsNode(onSelect, activeKey = null) {
  const entries = Object.values(portfolio.projects);
  const wrap = document.createElement("div");
  wrap.className = "ls-output";

  const total = document.createElement("div");
  total.className = "ls-total dim";
  total.textContent = `total ${entries.length} (click a file or type \`cat <file>\`)`;

  const ul = document.createElement("ul");
  ul.className = "ls-list";

  entries.forEach((p) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.proj = p.key;
    btn.className = `ls-item${p.key === activeKey ? " is-active" : ""}`;
    btn.innerHTML = `<span class="ls-perms">-rw-r--r--</span><span class="ls-tag"></span><span class="ls-file"></span>`;
    btn.querySelector(".ls-tag").textContent = p.tag;
    if (p.tag.toLowerCase() === "live") btn.querySelector(".ls-tag").classList.add("c-green");
    btn.querySelector(".ls-file").textContent = `${p.icon} ${p.file}`;
    btn.addEventListener("click", () => onSelect(p));
    li.appendChild(btn);
    ul.appendChild(li);
  });

  wrap.append(total, ul);
  return wrap;
}

function buildProjectNode(proj) {
  const wrap = document.createElement("div");
  wrap.className = "cat-content";

  const title = document.createElement("h2");
  title.className = "cat-title";
  title.textContent = proj.title;

  const stack = document.createElement("p");
  stack.className = "cat-stack";
  stack.textContent = `Stack: ${proj.stack}`;

  const ul = document.createElement("ul");
  ul.className = "cat-bullets";
  proj.bullets.forEach((b) => {
    const li = document.createElement("li");
    li.textContent = b;
    ul.appendChild(li);
  });

  wrap.append(title, stack, ul);

  if (proj.github) {
    const links = document.createElement("div");
    links.className = "cat-links";
    const gh = document.createElement("a");
    gh.className = "cat-link";
    gh.href = proj.github;
    gh.target = "_blank";
    gh.rel = "noreferrer";
    gh.textContent = " View on GitHub ↗";
    links.appendChild(gh);
    wrap.appendChild(links);
  }

  return wrap;
}

/* ── Typing & Boot Sequence ──────────────────────────── */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function typeText(el, text, speed = 32, shouldCancel = () => false) {
  if (!el) return;
  el.textContent = "";
  for (let i = 0; i < text.length; i++) {
    if (shouldCancel()) return;
    el.textContent += text[i];
    playKeyClick(false);
    await sleep(speed + Math.random() * 18);
  }
  if (!shouldCancel()) playKeyClick(true);
}

async function runCat(key) {
  const proj = portfolio.projects[key];
  if (!proj) return;
  const myId = ++catRunId;
  const cancelled = () => myId !== catRunId;

  lsOutput?.querySelectorAll(".ls-item").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.proj === key);
  });
  catSection?.classList.remove("is-hidden");

  if (catContent) catContent.replaceChildren();
  catCursor?.classList.remove("is-hidden");
  await typeText(catCmd, `cat ~/projects/${proj.file}`, 28, cancelled);
  if (cancelled()) return;
  catCursor?.classList.add("is-hidden");

  if (catContent) {
    const node = buildProjectNode(proj);
    catContent.replaceChildren(...node.childNodes);
  }
}

async function runBootSequence() {
  const firstKey = Object.keys(portfolio.projects)[0];
  cmdHistory.push("fastfetch --portfolio", "ls -la ~/projects");
  if (firstKey) cmdHistory.push(`cat ~/projects/${portfolio.projects[firstKey].file}`);
  historyIndex = cmdHistory.length;

  await typeText(ffCmd, "fastfetch --portfolio", 34);
  ffCursor?.classList.add("is-hidden");
  if (ffOutput) {
    const node = buildFastfetchNode();
    ffOutput.replaceChildren(...node.childNodes);
    ffOutput.classList.remove("is-hidden");
  }

  await sleep(140);
  lsSection?.classList.remove("is-hidden");
  lsCursor?.classList.remove("is-hidden");
  await typeText(lsCmd, "ls -la ~/projects", 32);
  lsCursor?.classList.add("is-hidden");
  if (lsOutput) {
    const node = buildLsNode((p) => runCat(p.key), firstKey);
    lsOutput.replaceChildren(...node.childNodes);
    lsOutput.classList.remove("is-hidden");
  }

  if (firstKey) await runCat(firstKey);
  promptForm?.classList.remove("is-hidden");
  cmdInput?.focus();
}

/* ── Interactive Shell Commands ──────────────────────── */
function resolveProjectKey(arg) {
  if (!arg) return null;
  const clean = arg.replace(/^~\/projects\//, "").replace(/\.md$/i, "").toLowerCase();
  return Object.keys(portfolio.projects).find((k) => k === clean) || null;
}

function appendBlock(commandText, outputNode) {
  const block = document.createElement("div");
  block.className = "term-block";

  const line = document.createElement("div");
  line.className = "cmd-line";
  line.innerHTML = `<span class="prompt-user">visitor@portfolio</span><span class="dim">:</span><span class="prompt-path">~</span><span class="dim">$</span><span class="cmd-text"></span>`;
  line.querySelector(".cmd-text").textContent = commandText;
  block.appendChild(line);

  if (outputNode) block.appendChild(outputNode);
  termHistory?.appendChild(block);
  if (terminalScroll) terminalScroll.scrollTop = terminalScroll.scrollHeight;
}

function makeTextOut(text, cls = "") {
  const div = document.createElement("div");
  div.className = `cmd-out ${cls}`.trim();
  div.textContent = text;
  return div;
}

function executeCommand(raw) {
  const input = raw.trim();
  if (!input) {
    appendBlock("", null);
    return;
  }

  cmdHistory.push(input);
  historyIndex = cmdHistory.length;

  const [cmd, ...args] = input.split(/\s+/);
  const lower = cmd.toLowerCase();
  const argStr = args.join(" ");

  if (lower === "clear" || lower === "cls") {
    ffBlock?.classList.add("is-hidden");
    lsSection?.classList.add("is-hidden");
    catSection?.classList.add("is-hidden");
    termHistory?.replaceChildren();
    return;
  }

  if (lower === "help") {
    const out = document.createElement("div");
    out.className = "cmd-out help-grid";
    const entries = [
      ["fastfetch", "show system & profile overview"],
      ["ls", "list projects in ~/projects"],
      ["cat <file>", "inspect a project (e.g. cat modelgate.md)"],
      ...Object.keys(portfolio.commands).map((c) => [c, "custom command from info.md"]),
      ["contact", "email, GitHub & LinkedIn"],
      ["resume", "download Resume.pdf"],
      ["theme", "cycle terminal colorscheme (or click ASCII art)"],
      ["sfx", "toggle mechanical keyboard sound"],
      ["clear", "clear terminal output"],
    ];
    entries.forEach(([k, v]) => {
      const kEl = document.createElement("span");
      kEl.className = "c-cyan";
      kEl.textContent = k;
      const vEl = document.createElement("span");
      vEl.textContent = v;
      out.append(kEl, vEl);
    });
    appendBlock(input, out);
    return;
  }

  if (lower === "fastfetch" || lower === "neofetch") {
    appendBlock(input, buildFastfetchNode());
    return;
  }

  if (lower === "ls") {
    appendBlock(input, buildLsNode((p) => executeCommand(`cat ${p.file}`)));
    return;
  }

  if (lower === "cat") {
    const key = resolveProjectKey(args[0]);
    if (!key) {
      const files = Object.values(portfolio.projects).map((p) => p.file).join(", ");
      appendBlock(
        input,
        makeTextOut(`cat: ${argStr || "(missing file)"}: No such file. Try: ${files}`, "c-red"),
      );
      return;
    }
    appendBlock(input, buildProjectNode(portfolio.projects[key]));
    return;
  }

  if (lower === "contact") {
    const { email, github, linkedin } = portfolio.profile;
    const out = document.createElement("div");
    out.className = "cmd-out";
    out.innerHTML = `Email: <a class="cat-link" href="mailto:${email}">${email}</a> · <a class="cat-link" href="${github}" target="_blank" rel="noreferrer">GitHub</a> · <a class="cat-link" href="${linkedin}" target="_blank" rel="noreferrer">LinkedIn</a>`;
    appendBlock(input, out);
    return;
  }

  if (lower === "resume") {
    const a = document.createElement("a");
    a.href = portfolio.profile.resume || "./assets/Resume.pdf";
    a.download = "Resume.pdf";
    a.click();
    appendBlock(input, makeTextOut("Downloading Resume.pdf...", "c-green"));
    return;
  }

  if (lower === "theme") {
    const name = cycleTheme();
    appendBlock(input, makeTextOut(`Colorscheme switched to ${name}`, "c-cyan"));
    return;
  }

  if (lower === "sfx") {
    sfxEnabled = !sfxEnabled;
    appendBlock(input, makeTextOut(`Mechanical keyboard SFX: ${sfxEnabled ? "on" : "off"}`, "c-cyan"));
    return;
  }

  if (portfolio.commands[lower]) {
    const out = document.createElement("div");
    out.className = "cmd-out";
    portfolio.commands[lower].forEach((line) => {
      const p = document.createElement("div");
      p.textContent = line;
      out.appendChild(p);
    });
    appendBlock(input, out);
    return;
  }

  appendBlock(input, makeTextOut(`bash: ${cmd}: command not found (try 'help')`, "c-red"));
}

promptForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  playKeyClick(true);
  const val = cmdInput.value;
  cmdInput.value = "";
  executeCommand(val);
});

cmdInput?.addEventListener("keydown", (e) => {
  if (e.key === "ArrowUp") {
    e.preventDefault();
    if (historyIndex > 0) {
      historyIndex--;
      cmdInput.value = cmdHistory[historyIndex] || "";
    }
    return;
  }
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (historyIndex < cmdHistory.length - 1) {
      historyIndex++;
      cmdInput.value = cmdHistory[historyIndex] || "";
    } else {
      historyIndex = cmdHistory.length;
      cmdInput.value = "";
    }
    return;
  }
  if (e.key === "Tab") {
    e.preventDefault();
    const val = cmdInput.value.trim();
    const parts = val.split(/\s+/);
    if (parts[0] === "cat" && parts.length <= 2) {
      const prefix = (parts[1] || "").toLowerCase();
      const match = Object.values(portfolio.projects).find((p) => p.file.startsWith(prefix));
      if (match) cmdInput.value = `cat ${match.file}`;
    } else if (parts.length === 1) {
      const cmds = [
        "help", "fastfetch", "ls", "cat", "contact", "resume", "theme", "sfx", "clear",
        ...Object.keys(portfolio.commands),
      ];
      const match = cmds.find((c) => c.startsWith(parts[0].toLowerCase()));
      if (match) cmdInput.value = match;
    }
    return;
  }
  if (e.key.length === 1 || e.key === "Backspace") {
    playKeyClick(false);
  }
});

terminal?.addEventListener("click", (e) => {
  if (window.getSelection()?.toString()) return;
  if (e.target.closest("a, button, pre.ff-ascii, input")) return;
  cmdInput?.focus();
});

/* ── Themes (click ASCII art to cycle) ───────────────── */
function applyTheme(theme) {
  const root = document.documentElement;
  const vars = {
    "--bg": theme.bg,
    "--bg-dark": theme.bgDark,
    "--bg-highlight": theme.bgHighlight,
    "--bg-popup": theme.bgPopup,
    "--text": theme.text,
    "--text-soft": theme.textSoft,
    "--text-dim": theme.textDim,
    "--border": theme.border,
    "--accent": theme.accent,
    "--cyan": theme.cyan,
    "--green": theme.green,
    "--magenta": theme.magenta,
    "--orange": theme.orange,
    "--red": theme.red,
    "--yellow": theme.yellow,
    "--muted": theme.muted,
  };
  Object.entries(vars).forEach(([k, v]) => {
    if (v) root.style.setProperty(k, v);
  });
  document.body.dataset.theme = theme.id;
  localStorage.setItem(THEME_KEY, theme.id);
}

async function initThemes() {
  try {
    const res = await fetch("./themes.json");
    if (!res.ok) return;
    themes = await res.json();
    const saved = localStorage.getItem(THEME_KEY) || "tokyonight";
    const idx = themes.findIndex((t) => t.id === saved);
    activeThemeIndex = idx >= 0 ? idx : 0;
    if (themes[activeThemeIndex]) applyTheme(themes[activeThemeIndex]);
  } catch {
    // Fallback CSS variables keep TokyoNight active
  }
}

function cycleTheme() {
  if (!themes.length) return "TokyoNight";
  activeThemeIndex = (activeThemeIndex + 1) % themes.length;
  applyTheme(themes[activeThemeIndex]);
  return themes[activeThemeIndex].name;
}

/* ── Real CRT Barrel Distortion + Static Noise ───────── */
function initCrtBarrel() {
  const feImg = document.getElementById("crtMap");
  if (!feImg) return;
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const dx = nx * r2 * 0.44;
      const dy = ny * r2 * 0.44;
      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(127.5 + dx * 127.5)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(127.5 + dy * 127.5)));
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  feImg.setAttribute("href", c.toDataURL());
}

function initCrtNoise() {
  const canvas = document.getElementById("crtNoise");
  if (!canvas) return;
  const w = 320;
  const h = 180;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);

  const draw = () => {
    for (let i = 0; i < buf.length; i++) {
      const v = (Math.random() * 255) | 0;
      buf[i] = (255 << 24) | (v << 16) | (v << 8) | v;
    }
    ctx.putImageData(img, 0, 0);
  };
  draw();
  setInterval(draw, 65);
}

function initRetroCursor() {
  const cursor = document.getElementById("retroCursor");
  if (!cursor || !terminal) return;

  const updateState = (target) => {
    if (!target || !target.closest) {
      cursor.dataset.state = "default";
      return;
    }
    if (target.closest("a, button, .ls-item, .inline-btn, .ff-ascii")) {
      cursor.dataset.state = "pointer";
    } else if (target.closest("input, textarea, dd, p, li, h2")) {
      cursor.dataset.state = "text";
    } else {
      cursor.dataset.state = "default";
    }
  };

  document.addEventListener("mousemove", (e) => {
    const rect = terminal.getBoundingClientRect();
    cursor.style.left = `${e.clientX - rect.left}px`;
    cursor.style.top = `${e.clientY - rect.top}px`;
    cursor.classList.remove("is-hidden");
    updateState(e.target);
  });

  document.addEventListener("mousedown", () => cursor.classList.add("is-pressed"));
  document.addEventListener("mouseup", () => cursor.classList.remove("is-pressed"));
  document.addEventListener("mouseleave", () => cursor.classList.add("is-hidden"));
}

/* ── Boot ────────────────────────────────────────────── */
initCrtBarrel();
initCrtNoise();
initRetroCursor();
initThemes();
loadPortfolio().then(runBootSequence);
