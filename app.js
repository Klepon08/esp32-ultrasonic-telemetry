/* Hida AIoT: Telemetry Controller, Retina Canvas Chart & Safe AI Assistant
   Zero hardcoded secrets; XSS-safe DOM rendering; Demo & Firebase Live modes */

(() => {
"use strict";

const MAX_HISTORY = 30;
const RANGE_MAX_CM = 400;
const DANGER_THRESHOLD_CM = 10;
const CAUTION_THRESHOLD_CM = 100;
const CHART_PAD = { top: 14, right: 14, bottom: 24, left: 40 };

const DEFAULT_FIREBASE_URL = "https://hida-s-ai-iot-hcsr04-default-rtdb.asia-southeast1.firebasedatabase.app";

function readStorage(store, key, fallback = "") {
  try {
    return store.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(store, key, value) {
  try {
    store.setItem(key, value);
  } catch {
    // Ignore storage denial (for example strict file:// privacy modes)
  }
}

const state = {
  mode: "demo", // "demo" | "live"
  simAuto: true,
  simPhase: 0.4,
  currentDistance: 142.0,
  history: [],
  liveUnsubscribe: null,
  demoTimer: null,
  ttsEnabled: false,
  aiMode: readStorage(sessionStorage, "hida_ai_mode", "local"), // "local" | "proxy" | "byok"
  proxyUrl: readStorage(sessionStorage, "hida_proxy_url", "/api/chat"),
  byokKey: readStorage(sessionStorage, "hida_gemini_key", ""),
  firebaseUrl: readStorage(sessionStorage, "hida_firebase_url", DEFAULT_FIREBASE_URL),
  hoverIndex: -1,
  lastModalTrigger: null,
  activeRecognition: null,
};

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const motion = {
  displayDistance: 142.0,
  targetDistance: 142.0,
  velocity: 0,
  stiffness: 150,
  damping: 19,
  rafId: 0,
  lastTime: 0,
  haloPhase: 0,
};

// DOM References
const els = {
  root: document.documentElement,
  modeSwitch: document.getElementById("mode-switch"),
  modeDemoBtn: document.getElementById("mode-demo-btn"),
  modeLiveBtn: document.getElementById("mode-live-btn"),
  themeBtn: document.getElementById("theme-btn"),
  themeSun: document.getElementById("theme-icon-sun"),
  themeMoon: document.getElementById("theme-icon-moon"),
  archBtn: document.getElementById("arch-btn"),
  settingsBtn: document.getElementById("settings-btn"),
  archModal: document.getElementById("arch-modal"),
  settingsModal: document.getElementById("settings-modal"),
  connPill: document.getElementById("conn-pill"),
  connText: document.getElementById("conn-text"),
  lastUpdated: document.getElementById("last-updated"),
  heroWell: document.getElementById("hero-well"),
  zonePill: document.getElementById("zone-pill"),
  distanceValue: document.getElementById("distance-value"),
  rangeFill: document.getElementById("range-fill"),
  statMin: document.getElementById("stat-min"),
  statAvg: document.getElementById("stat-avg"),
  statMax: document.getElementById("stat-max"),
  chartCanvas: document.getElementById("history-chart"),
  chartHoverReadout: document.getElementById("chart-hover-readout"),
  chartOverlay: document.getElementById("chart-state-overlay"),
  chartStateText: document.getElementById("chart-state-text"),
  demoControls: document.getElementById("demo-controls"),
  simAutoBtn: document.getElementById("sim-auto-btn"),
  simManualBtn: document.getElementById("sim-manual-btn"),
  simSlider: document.getElementById("sim-slider"),
  simSliderVal: document.getElementById("sim-slider-val"),
  presetBtns: document.querySelectorAll(".preset-btn"),
  aiEnginePill: document.getElementById("ai-engine-pill"),
  ttsToggleBtn: document.getElementById("tts-toggle-btn"),
  ttsIconOff: document.getElementById("tts-icon-off"),
  ttsIconOn: document.getElementById("tts-icon-on"),
  clearChatBtn: document.getElementById("clear-chat-btn"),
  promptChips: document.querySelectorAll(".prompt-chip"),
  chatHistory: document.getElementById("chat-history"),
  chatForm: document.getElementById("chat-form"),
  userInput: document.getElementById("user-input"),
  micBtn: document.getElementById("mic-btn"),
  settingsForm: document.getElementById("settings-form"),
  aiModeChips: document.querySelectorAll(".ai-mode-chip"),
  proxyUrlGroup: document.getElementById("proxy-url-group"),
  proxyUrlInput: document.getElementById("proxy-url-input"),
  byokGroup: document.getElementById("byok-group"),
  geminiKeyInput: document.getElementById("gemini-key-input"),
  firebaseUrlInput: document.getElementById("firebase-url-input"),
  settingsError: document.getElementById("settings-error"),
};

/* Theme Management */

let chartPalette = null;

function refreshChartPalette() {
  const styles = getComputedStyle(els.root);
  chartPalette = {
    gridColor: styles.getPropertyValue("--chart-grid").trim(),
    axisColor: styles.getPropertyValue("--chart-axis").trim(),
    lineColor: styles.getPropertyValue("--chart-line").trim(),
    fillTop: styles.getPropertyValue("--chart-fill-top").trim(),
    fillBottom: styles.getPropertyValue("--chart-fill-bottom").trim(),
    dangerColor: styles.getPropertyValue("--danger").trim(),
    warnColor: styles.getPropertyValue("--warn").trim(),
    monoFont: styles.getPropertyValue("--font-mono").trim(),
  };
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  els.root.dataset.theme = isDark ? "dark" : "light";
  els.themeBtn.setAttribute("aria-pressed", String(isDark));
  els.themeSun.classList.toggle("hidden", !isDark);
  els.themeMoon.classList.toggle("hidden", isDark);
  writeStorage(localStorage, "hida_theme", isDark ? "dark" : "light");
  refreshChartPalette();
  drawChart();
}

function initTheme() {
  const saved = readStorage(localStorage, "hida_theme", "");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));
}

/* Telemetry Zone & Statistics */

function classifyZone(cm) {
  if (cm < DANGER_THRESHOLD_CM) {
    return { key: "danger", label: "Collision Risk", pillClass: "tone-danger" };
  }
  if (cm <= CAUTION_THRESHOLD_CM) {
    return { key: "warn", label: "Caution Zone", pillClass: "tone-warn" };
  }
  return { key: "clear", label: "Clear Range", pillClass: "tone-safe" };
}

function formatClock(date) {
  return date.toLocaleTimeString("en-GB", { hour12: false });
}

function pushSample(distanceCm, timestamp = new Date(), snappy = false) {
  const clamped = Math.max(2, Math.min(RANGE_MAX_CM, Number(distanceCm)));
  if (Number.isNaN(clamped)) return;

  state.currentDistance = clamped;
  state.history.push({ value: clamped, time: timestamp });
  if (state.history.length > MAX_HISTORY) {
    state.history.shift();
  }

  renderTelemetry(snappy);
  if (reducedMotionQuery.matches) drawChart();
}

function applyVisualDistance(cm) {
  els.distanceValue.textContent = cm.toFixed(1);
  const scale = Math.min(1, Math.max(0.02, cm / RANGE_MAX_CM));
  els.rangeFill.style.transform = `scaleX(${scale.toFixed(4)})`;
}

function stepTelemetrySpring(now) {
  if (!motion.lastTime) motion.lastTime = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - motion.lastTime) / 1000));
  motion.lastTime = now;

  const force = (motion.targetDistance - motion.displayDistance) * motion.stiffness;
  motion.velocity = (motion.velocity + force * dt) * Math.exp(-motion.damping * dt);
  motion.displayDistance += motion.velocity * dt;
  motion.haloPhase = (motion.haloPhase + dt * 3.2) % (Math.PI * 2);

  const settled = Math.abs(motion.targetDistance - motion.displayDistance) < 0.04 && Math.abs(motion.velocity) < 0.04;
  if (settled) {
    motion.displayDistance = motion.targetDistance;
    motion.velocity = 0;
  }

  applyVisualDistance(motion.displayDistance);
  drawChart();

  if (!settled) {
    motion.rafId = requestAnimationFrame(stepTelemetrySpring);
  } else {
    motion.rafId = 0;
    motion.lastTime = 0;
  }
}

function animateDistanceTo(targetCm, snappy = false) {
  motion.targetDistance = targetCm;
  motion.stiffness = snappy ? 380 : 150;
  motion.damping = snappy ? 30 : 19;

  if (reducedMotionQuery.matches) {
    if (motion.rafId) {
      cancelAnimationFrame(motion.rafId);
      motion.rafId = 0;
    }
    motion.displayDistance = targetCm;
    motion.velocity = 0;
    applyVisualDistance(targetCm);
    drawChart();
    return;
  }

  if (!motion.rafId) {
    motion.lastTime = 0;
    motion.rafId = requestAnimationFrame(stepTelemetrySpring);
  }
}

function renderTelemetry(snappy = false) {
  if (state.mode === "live" && state.history.length === 0) {
    if (motion.rafId) {
      cancelAnimationFrame(motion.rafId);
      motion.rafId = 0;
    }
    els.distanceValue.textContent = "--";
    if (els.heroWell.dataset.zone !== "neutral") {
      els.heroWell.dataset.zone = "neutral";
      els.zonePill.textContent = "Awaiting Data";
      els.zonePill.className = "status-pill tone-neutral";
    }
    els.rangeFill.style.transform = "scaleX(0)";
    els.lastUpdated.textContent = "Updated --:--:--";
    els.statMin.textContent = "--";
    els.statAvg.textContent = "--";
    els.statMax.textContent = "--";
    return;
  }

  const value = state.currentDistance;
  const zone = classifyZone(value);

  if (els.heroWell.dataset.zone !== zone.key) {
    els.heroWell.dataset.zone = zone.key;
    els.zonePill.textContent = zone.label;
    els.zonePill.className = `status-pill ${zone.pillClass} is-zone-pop`;
  }

  animateDistanceTo(value, snappy);

  if (state.history.length > 0) {
    const latest = state.history[state.history.length - 1];
    els.lastUpdated.textContent = `Updated ${formatClock(latest.time)}`;

    const values = state.history.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((acc, v) => acc + v, 0) / values.length;

    els.statMin.textContent = `${min.toFixed(1)} cm`;
    els.statAvg.textContent = `${avg.toFixed(1)} cm`;
    els.statMax.textContent = `${max.toFixed(1)} cm`;
    setChartOverlay(null);
  } else {
    els.statMin.textContent = "--";
    els.statAvg.textContent = "--";
    els.statMax.textContent = "--";
  }

  if (state.mode === "demo") {
    els.simSlider.value = value.toFixed(1);
    els.simSliderVal.textContent = `${value.toFixed(1)} cm`;
  }
}

function setConnectionBadge(label, tone) {
  els.connText.textContent = label;
  els.connPill.className = `status-pill ${tone}`;
}

function setChartOverlay(message) {
  if (!message) {
    els.chartOverlay.classList.add("hidden");
  } else {
    els.chartStateText.textContent = message;
    els.chartOverlay.classList.remove("hidden");
  }
}

/* Retina Canvas Line Chart */

function drawChart() {
  const canvas = els.chartCanvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = rect.width;
  const h = rect.height;
  const plotW = w - CHART_PAD.left - CHART_PAD.right;
  const plotH = h - CHART_PAD.top - CHART_PAD.bottom;

  if (!chartPalette) refreshChartPalette();
  const { gridColor, axisColor, lineColor, fillTop, fillBottom, dangerColor, warnColor, monoFont } = chartPalette;

  ctx.clearRect(0, 0, w, h);

  // Grid & Y-Axis ticks
  const yTicks = [0, 100, 200, 300, 400];
  ctx.font = `11px ${monoFont}`;
  ctx.fillStyle = axisColor;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  yTicks.forEach((tick) => {
    const y = CHART_PAD.top + plotH - (tick / RANGE_MAX_CM) * plotH;
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CHART_PAD.left, y);
    ctx.lineTo(w - CHART_PAD.right, y);
    ctx.stroke();
    ctx.fillText(String(tick), CHART_PAD.left - 8, y);
  });

  // Threshold guide lines (labeled in chart header to avoid crossing the data curve)
  const drawGuide = (cm, color) => {
    const y = CHART_PAD.top + plotH - (cm / RANGE_MAX_CM) * plotH;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.52;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CHART_PAD.left, y);
    ctx.lineTo(w - CHART_PAD.right, y);
    ctx.stroke();
    ctx.restore();
  };
  drawGuide(DANGER_THRESHOLD_CM, dangerColor);
  drawGuide(CAUTION_THRESHOLD_CM, warnColor);

  const data = state.history;
  if (data.length === 0) {
    els.chartHoverReadout.textContent = "--";
    return;
  }

  const points = data.map((item, idx) => {
    const ratio = data.length === 1 ? 0.5 : idx / (MAX_HISTORY - 1);
    const isLatest = idx === data.length - 1;
    const displayVal = isLatest ? motion.displayDistance : item.value;
    const x = CHART_PAD.left + ratio * plotW;
    const y = CHART_PAD.top + plotH - (displayVal / RANGE_MAX_CM) * plotH;
    return { x, y, item };
  });

  if (points.length >= 2) {
    const gradient = ctx.createLinearGradient(0, CHART_PAD.top, 0, CHART_PAD.top + plotH);
    gradient.addColorStop(0, fillTop);
    gradient.addColorStop(1, fillBottom);

    ctx.beginPath();
    ctx.moveTo(points[0].x, CHART_PAD.top + plotH);
    points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(points[points.length - 1].x, CHART_PAD.top + plotH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }

  // Latest or hovered point highlight
  const activeIdx = state.hoverIndex >= 0 && state.hoverIndex < points.length
    ? state.hoverIndex
    : points.length - 1;
  const activePt = points[activeIdx];

  // Soft radar halo around active/hovered point
  const haloRadius = 8 + Math.sin(motion.haloPhase) * 2.5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(activePt.x, activePt.y, haloRadius, 0, Math.PI * 2);
  ctx.fillStyle = lineColor;
  ctx.globalAlpha = 0.2;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(activePt.x, activePt.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = lineColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  els.chartHoverReadout.textContent = `${activePt.item.value.toFixed(1)} cm @ ${formatClock(activePt.item.time)}`;
}

/* Demo Mode & Firebase Live Mode */

function isAllowedRemoteUrl(raw, allowRelative = false) {
  if (allowRelative && raw.startsWith("/") && !raw.startsWith("//")) return true;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

function makeTimeoutSignal(ms) {
  return typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
    ? AbortSignal.timeout(ms)
    : undefined;
}

function clearPresetSelection() {
  els.presetBtns.forEach((b) => {
    b.classList.remove("is-selected");
    b.setAttribute("aria-pressed", "false");
  });
}

function seedDemoHistory() {
  state.history = [];
  const now = Date.now();
  for (let i = MAX_HISTORY; i >= 1; i -= 1) {
    const t = new Date(now - i * 2000);
    const wave = 135 + Math.sin(i * 0.42) * 68 + Math.cos(i * 0.21) * 24;
    state.history.push({ value: Math.max(8, Math.min(380, wave)), time: t });
  }
  state.currentDistance = state.history[state.history.length - 1].value;
  renderTelemetry();
  drawChart();
}

function startDemoMode() {
  stopLiveMode();
  state.mode = "demo";
  els.modeSwitch.classList.remove("is-live");
  els.modeDemoBtn.classList.add("is-selected");
  els.modeDemoBtn.setAttribute("aria-pressed", "true");
  els.modeLiveBtn.classList.remove("is-selected");
  els.modeLiveBtn.setAttribute("aria-pressed", "false");
  els.demoControls.classList.remove("hidden");

  setConnectionBadge("Demo Simulation", "tone-accent");
  if (state.history.length === 0) {
    seedDemoHistory();
  }

  clearInterval(state.demoTimer);
  state.demoTimer = setInterval(() => {
    if (!state.simAuto) return;
    state.simPhase += 0.35;
    const base = 130 + Math.sin(state.simPhase) * 95 + Math.cos(state.simPhase * 0.45) * 38;
    const jitter = (Math.random() - 0.5) * 3.5;
    pushSample(Math.max(4, Math.min(360, base + jitter)));
  }, 2000);
}

function stopLiveMode() {
  if (typeof state.liveUnsubscribe === "function") {
    state.liveUnsubscribe();
    state.liveUnsubscribe = null;
  }
}

async function startLiveMode() {
  stopLiveMode();
  clearInterval(state.demoTimer);
  state.mode = "live";
  els.modeSwitch.classList.add("is-live");
  els.modeLiveBtn.classList.add("is-selected");
  els.modeLiveBtn.setAttribute("aria-pressed", "true");
  els.modeDemoBtn.classList.remove("is-selected");
  els.modeDemoBtn.setAttribute("aria-pressed", "false");
  els.demoControls.classList.add("hidden");

  state.history = [];
  state.hoverIndex = -1;
  renderTelemetry();
  drawChart();
  setConnectionBadge("Connecting RTDB...", "tone-warn");
  setChartOverlay("Connecting to Firebase Realtime Database...");

  if (!isAllowedRemoteUrl(state.firebaseUrl)) {
    setConnectionBadge("Invalid URL", "tone-danger");
    setChartOverlay("Firebase RTDB URL must use https:// (or localhost). Update it in Settings.");
    return;
  }

  // Firebase REST polling avoids embedding client SDK credentials for public read rules
  const baseUrl = state.firebaseUrl.replace(/\/+$/, "");
  let cancelled = false;
  let intervalId = null;

  // Register teardown before first await so rapid Demo <-> Live switches cancel cleanly
  state.liveUnsubscribe = () => {
    cancelled = true;
    if (intervalId !== null) clearInterval(intervalId);
  };

  const pollOnce = async () => {
    if (cancelled || state.mode !== "live") return;
    try {
      const signal = makeTimeoutSignal(5000);
      const [latestRes, histRes] = await Promise.all([
        fetch(`${baseUrl}/sensor/jarak.json`, { signal }),
        fetch(`${baseUrl}/sensor/riwayat.json?orderBy=%22$key%22&limitToLast=${MAX_HISTORY}`, { signal }),
      ]);
      if (cancelled || state.mode !== "live") return;

      if (!latestRes.ok) {
        throw new Error(`HTTP ${latestRes.status}`);
      }

      const latestVal = await latestRes.json();
      const histObj = histRes.ok ? await histRes.json() : null;
      if (cancelled || state.mode !== "live") return;

      if (histObj && typeof histObj === "object") {
        const values = Object.values(histObj)
          .map((v) => Number(v))
          .filter((v) => !Number.isNaN(v) && v > 0 && v < RANGE_MAX_CM);

        if (values.length > 0) {
          const now = Date.now();
          state.history = values.slice(-MAX_HISTORY).map((val, idx, arr) => ({
            value: val,
            time: new Date(now - (arr.length - 1 - idx) * 2000),
          }));
        }
      }

      if (latestVal !== null && latestVal !== "" && !Number.isNaN(Number(latestVal))) {
        state.currentDistance = Number(latestVal);
        if (state.history.length === 0) {
          state.history.push({ value: state.currentDistance, time: new Date() });
        }
        setConnectionBadge("Live Hardware", "tone-safe");
        renderTelemetry();
        drawChart();
      } else {
        setConnectionBadge("No Sensor Data", "tone-warn");
        setChartOverlay("Firebase connected, waiting for ESP32 readings on sensor/jarak.");
      }
    } catch {
      if (cancelled || state.mode !== "live") return;
      setConnectionBadge("Offline / Blocked", "tone-danger");
      setChartOverlay("Cannot reach Firebase RTDB. Check network, RTDB rules, or switch back to Demo Mode.");
    }
  };

  await pollOnce();
  if (!cancelled && state.mode === "live") {
    intervalId = setInterval(pollOnce, 2500);
  }
}

/* Safe AI Diagnostic Assistant (XSS-Safe DOM + Zero Hardcoded Secrets) */

function updateAiEngineBadge() {
  const labels = {
    local: "Local Engine",
    proxy: "Serverless Proxy",
    byok: state.byokKey ? "Gemini BYOK" : "BYOK (No Key)",
  };
  els.aiEnginePill.textContent = labels[state.aiMode] || "Local Engine";
}

function appendMessage(role, text, metaText = "", isError = false) {
  const bubble = document.createElement("div");
  bubble.className = `msg ${role === "user" ? "msg-user" : "msg-ai"}${isError ? " msg-error" : ""}`;
  bubble.textContent = text;

  if (metaText) {
    const meta = document.createElement("span");
    meta.className = "msg-meta";
    meta.textContent = metaText;
    bubble.appendChild(meta);
  }

  els.chatHistory.appendChild(bubble);
  els.chatHistory.scrollTop = els.chatHistory.scrollHeight;
  return bubble;
}

function buildLocalDiagnosticReply(question) {
  const q = question.toLowerCase();
  const d = state.currentDistance;
  const zone = classifyZone(d);
  const values = state.history.map((h) => h.value);
  const min = values.length ? Math.min(...values) : d;
  const max = values.length ? Math.max(...values) : d;
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : d;

  if (q.includes("prinsip") || q.includes("hc-sr04") || q.includes("cara kerja") || q.includes("pin")) {
    return `HC-SR04 memancarkan pulsa ultrasonik 40 kHz melalui Trig (GPIO 5) selama 10 us, lalu ESP32 mengukur durasi pantulan pada Echo (GPIO 18) dengan pulseIn(). Jarak dihitung memakai rumus d = (durasi x 0.034) / 2 cm, saat ini terbaca ${d.toFixed(1)} cm.`;
  }

  if (q.includes("tren") || q.includes("riwayat") || q.includes("rata") || q.includes("statistik")) {
    const first = values[0] ?? d;
    const delta = d - first;
    const trend = Math.abs(delta) < 3 ? "stabil" : delta > 0 ? "menjauh" : "mendekat";
    return `Dari ${values.length} sampel terakhir di sensor/riwayat, jarak bergerak ${trend} (min ${min.toFixed(1)} cm, rata-rata ${avg.toFixed(1)} cm, max ${max.toFixed(1)} cm). Posisi terbaru ${d.toFixed(1)} cm berada pada status ${zone.label}.`;
  }

  if (d < DANGER_THRESHOLD_CM) {
    return `Peringatan: jarak terdeteksi ${d.toFixed(1)} cm (di bawah ambang batas 10 cm). Objek sangat dekat dengan transduser HC-SR04; segera hentikan pergerakan atau beri ruang aman minimal 15 cm agar pantulan ultrasonik tidak jenuh.`;
  }

  if (d <= CAUTION_THRESHOLD_CM) {
    return `Status saat ini Caution Zone pada ${d.toFixed(1)} cm. Objek berada dalam rentang pantau menengah (10 sampai 100 cm) dengan rata-rata sesi ${avg.toFixed(1)} cm; tetap pantau laju pendekatan jika sistem terpasang pada aktuator.`;
  }

  return `Kondisi aman (${zone.label}) pada jarak ${d.toFixed(1)} cm dari rentang efektif HC-SR04 hingga 400 cm. Pembacaan terakhir tervalidasi normal dengan rentang riwayat ${min.toFixed(1)} sampai ${max.toFixed(1)} cm.`;
}

async function queryAssistant(question) {
  const payload = {
    question,
    distanceCm: Number(state.currentDistance.toFixed(1)),
    zone: classifyZone(state.currentDistance).label,
    historyCount: state.history.length,
    mode: state.mode,
  };

  if (state.aiMode === "local") {
    await new Promise((r) => setTimeout(r, 220));
    return { text: buildLocalDiagnosticReply(question), source: "Local Telemetry Engine" };
  }

  if (state.aiMode === "proxy") {
    if (!isAllowedRemoteUrl(state.proxyUrl, true)) {
      throw new Error("Proxy endpoint harus berupa path /api/... atau URL https:// yang valid.");
    }
    const res = await fetch(state.proxyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: makeTimeoutSignal(10000),
    });
    if (!res.ok) {
      throw new Error(`Proxy error (${res.status}). Deploy /api/chat or switch to Local Engine in Settings.`);
    }
    const data = await res.json();
    return { text: data.reply || "No response returned by proxy.", source: "Gemini Serverless Proxy" };
  }

  if (state.aiMode === "byok") {
    if (!state.byokKey) {
      throw new Error("Gemini API key belum diisi. Buka Settings untuk memasukkan key sesi atau gunakan Local Engine.");
    }
    const prompt = `Current ESP32 HC-SR04 telemetry: distance=${payload.distanceCm} cm, zone=${payload.zone}, samples=${payload.historyCount}. Answer concisely in clear Indonesian (2-3 sentences) with accurate electronics insight. User question: ${question}`;
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": state.byokKey,
      },
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        input: prompt,
      }),
      signal: makeTimeoutSignal(10000),
    });
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}). Check API key, restrictions, or switch to Local Engine.`);
    }
    const data = await res.json();
    const reply = extractInteractionText(data);
    return { text: reply || "Model tidak mengembalikan teks.", source: "Gemini 3.5 Flash-Lite (BYOK)" };
  }

  return { text: buildLocalDiagnosticReply(question), source: "Local Telemetry Engine" };
}

function extractInteractionText(data) {
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  return steps
    .filter((step) => step?.type === "model_output" && Array.isArray(step.content))
    .flatMap((step) => step.content)
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text.trim())
    .filter(Boolean)
    .join("\n\n");
}

function speakText(text) {
  if (!state.ttsEnabled || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "id-ID";
  const voices = window.speechSynthesis.getVoices();
  const idVoice = voices.find((v) => v.lang.startsWith("id"));
  if (idVoice) utterance.voice = idVoice;
  window.speechSynthesis.speak(utterance);
}

async function handleUserMessage(rawText) {
  const text = rawText.trim();
  if (!text) return;

  appendMessage("user", text, formatClock(new Date()));
  els.userInput.value = "";

  const pendingBubble = appendMessage("ai", "Analyzing telemetry...", "Processing");

  try {
    const result = await queryAssistant(text);
    pendingBubble.textContent = result.text;
    const meta = document.createElement("span");
    meta.className = "msg-meta";
    meta.textContent = `${result.source} · ${formatClock(new Date())}`;
    pendingBubble.appendChild(meta);
    speakText(result.text);
  } catch (err) {
    pendingBubble.classList.add("msg-error");
    pendingBubble.textContent = err.message || "Gagal menghubungi layanan AI.";
  }

  els.chatHistory.scrollTop = els.chatHistory.scrollHeight;
}

function resetChat() {
  els.chatHistory.replaceChildren();
  appendMessage(
    "ai",
    "Sistem telemetri HC-SR04 siap dipantau. Anda bisa menggeser slider simulasi di panel kiri atau beralih ke Live Mode, lalu tanyakan status keamanan maupun tren jarak di sini.",
    "System Ready"
  );
}

/* Voice Recognition (Web Speech API) */

function startVoiceInput() {
  if (state.activeRecognition) {
    state.activeRecognition.stop();
    return;
  }

  if (location.protocol === "file:" || !window.isSecureContext) {
    appendMessage(
      "ai",
      "Input suara memerlukan http://localhost atau https://. Jalankan server lokal (contoh: python -m http.server 8080) lalu buka http://localhost:8080.",
      "Voice Requires Server",
      true
    );
    return;
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    appendMessage("ai", "Browser ini belum mendukung Speech Recognition. Gunakan Chrome atau Edge untuk input suara.", "Voice Unsupported", true);
    return;
  }

  const recognition = new SpeechRec();
  recognition.lang = "id-ID";
  recognition.continuous = false;
  recognition.interimResults = false;
  state.activeRecognition = recognition;

  recognition.onstart = () => {
    els.micBtn.classList.add("is-active-voice");
    els.micBtn.setAttribute("aria-pressed", "true");
  };

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    if (transcript) {
      handleUserMessage(transcript);
    }
  };

  recognition.onerror = (event) => {
    const hints = {
      "not-allowed": "Izin mikrofon diblokir. Klik ikon izin di address bar browser (Microphone -> Allow), lalu cek Windows Settings -> Privacy & security -> Microphone.",
      "service-not-allowed": "Layanan Speech Recognition diblokir oleh browser atau kebijakan perangkat.",
      "audio-capture": "Mikrofon tidak terdeteksi. Pastikan perangkat mic terpasang dan aktif.",
      "no-speech": "Tidak ada suara yang terdeteksi. Coba bicara lebih dekat ke mikrofon.",
    };
    const detail = hints[event.error] || `Input suara gagal (${event.error}). Periksa izin mikrofon browser.`;
    appendMessage("ai", detail, `Voice Error: ${event.error}`, true);
  };

  recognition.onend = () => {
    state.activeRecognition = null;
    els.micBtn.classList.remove("is-active-voice");
    els.micBtn.setAttribute("aria-pressed", "false");
  };

  try {
    recognition.start();
  } catch (err) {
    state.activeRecognition = null;
    els.micBtn.classList.remove("is-active-voice");
    els.micBtn.setAttribute("aria-pressed", "false");
    appendMessage("ai", `Tidak dapat memulai input suara (${err.message}).`, "Voice Error", true);
  }
}

function getActiveModal() {
  if (els.archModal.classList.contains("is-open")) return els.archModal;
  if (els.settingsModal.classList.contains("is-open")) return els.settingsModal;
  return null;
}

function getModalFocusables(modalEl) {
  return [...modalEl.querySelectorAll("button, input, [href], [tabindex]")]
    .filter((el) => !el.disabled && el.offsetParent !== null && el.getAttribute("tabindex") !== "-1");
}

function openModal(modalEl, triggerEl = null) {
  state.lastModalTrigger = triggerEl instanceof HTMLElement
    ? triggerEl
    : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  modalEl.classList.add("is-open");
  modalEl.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  // Focus dialog sheet itself so opening via mouse does not flash a ring on the close button
  const sheet = modalEl.querySelector(".modal-sheet");
  if (sheet) sheet.focus();
}

function closeModal(modalEl) {
  if (!modalEl.classList.contains("is-open")) return;
  modalEl.classList.remove("is-open");
  modalEl.setAttribute("aria-hidden", "true");
  if (!getActiveModal()) {
    document.body.style.overflow = "";
    if (state.lastModalTrigger) {
      state.lastModalTrigger.focus();
      state.lastModalTrigger = null;
    }
  }
}

function showSettingsError(message) {
  if (!message) {
    els.settingsError.textContent = "";
    els.settingsError.classList.add("hidden");
  } else {
    els.settingsError.textContent = message;
    els.settingsError.classList.remove("hidden");
  }
}

function syncSettingsUi() {
  els.aiModeChips.forEach((chip) => {
    const active = chip.dataset.aiMode === state.aiMode;
    chip.classList.toggle("is-selected", active);
    chip.setAttribute("aria-pressed", String(active));
  });
  els.proxyUrlGroup.classList.toggle("hidden", state.aiMode !== "proxy");
  els.byokGroup.classList.toggle("hidden", state.aiMode !== "byok");
  els.proxyUrlInput.value = state.proxyUrl;
  els.geminiKeyInput.value = state.byokKey;
  els.firebaseUrlInput.value = state.firebaseUrl;
  showSettingsError("");
  updateAiEngineBadge();
}

/* Event Wiring (Zero Mouse Focus Ring Flash, Full Keyboard Support) */

function bindEvents() {
  // Prevent mouse-click focus ring flash while preserving keyboard :focus-visible
  document.addEventListener("mousedown", (e) => {
    if (e.button === 0 && e.target.closest("button")) {
      e.preventDefault();
    }
  });

  els.themeBtn.addEventListener("click", () => {
    const next = els.root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  els.modeDemoBtn.addEventListener("click", () => {
    if (state.mode !== "demo") startDemoMode();
  });

  els.modeLiveBtn.addEventListener("click", () => {
    if (state.mode !== "live") startLiveMode();
  });

  els.simAutoBtn.addEventListener("click", () => {
    state.simAuto = true;
    clearPresetSelection();
    els.simAutoBtn.classList.add("is-selected");
    els.simAutoBtn.setAttribute("aria-pressed", "true");
    els.simManualBtn.classList.remove("is-selected");
    els.simManualBtn.setAttribute("aria-pressed", "false");
  });

  els.simManualBtn.addEventListener("click", () => {
    state.simAuto = false;
    clearPresetSelection();
    els.simManualBtn.classList.add("is-selected");
    els.simManualBtn.setAttribute("aria-pressed", "true");
    els.simAutoBtn.classList.remove("is-selected");
    els.simAutoBtn.setAttribute("aria-pressed", "false");
  });

  els.simSlider.addEventListener("input", (e) => {
    state.simAuto = false;
    clearPresetSelection();
    els.simManualBtn.classList.add("is-selected");
    els.simManualBtn.setAttribute("aria-pressed", "true");
    els.simAutoBtn.classList.remove("is-selected");
    els.simAutoBtn.setAttribute("aria-pressed", "false");
    pushSample(Number(e.target.value), new Date(), true);
  });

  els.presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.simAuto = false;
      els.simManualBtn.classList.add("is-selected");
      els.simManualBtn.setAttribute("aria-pressed", "true");
      els.simAutoBtn.classList.remove("is-selected");
      els.simAutoBtn.setAttribute("aria-pressed", "false");
      clearPresetSelection();
      btn.classList.add("is-selected");
      btn.setAttribute("aria-pressed", "true");
      pushSample(Number(btn.dataset.distance));
    });
  });

  const handleChartPointer = (e) => {
    if (state.history.length === 0) return;
    const rect = els.chartCanvas.getBoundingClientRect();
    const usableW = rect.width - CHART_PAD.left - CHART_PAD.right;
    if (usableW <= 0) return;
    const relX = (e.clientX - rect.left - CHART_PAD.left) / usableW;
    const idx = Math.round(relX * (MAX_HISTORY - 1));
    state.hoverIndex = Math.max(0, Math.min(state.history.length - 1, idx));
    drawChart();
  };

  els.chartCanvas.addEventListener("pointermove", handleChartPointer);
  els.chartCanvas.addEventListener("pointerdown", handleChartPointer);
  els.chartCanvas.addEventListener("pointerleave", () => {
    state.hoverIndex = -1;
    drawChart();
  });

  els.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleUserMessage(els.userInput.value);
  });

  els.promptChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      handleUserMessage(chip.dataset.prompt || "");
    });
  });

  els.micBtn.addEventListener("click", startVoiceInput);

  els.ttsToggleBtn.addEventListener("click", () => {
    state.ttsEnabled = !state.ttsEnabled;
    els.ttsToggleBtn.setAttribute("aria-pressed", String(state.ttsEnabled));
    els.ttsToggleBtn.classList.toggle("is-active-tts", state.ttsEnabled);
    els.ttsIconOn.classList.toggle("hidden", !state.ttsEnabled);
    els.ttsIconOff.classList.toggle("hidden", state.ttsEnabled);
    els.ttsToggleBtn.title = state.ttsEnabled ? "Voice readout on" : "Voice readout off";
    if (!state.ttsEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  });

  els.clearChatBtn.addEventListener("click", resetChat);

  // Modals
  els.archBtn.addEventListener("click", () => openModal(els.archModal, els.archBtn));
  els.settingsBtn.addEventListener("click", () => {
    syncSettingsUi();
    openModal(els.settingsModal, els.settingsBtn);
  });

  document.querySelectorAll(".modal-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  [els.archModal, els.settingsModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", (e) => {
    const activeModal = getActiveModal();
    if (!activeModal) return;

    if (e.key === "Escape") {
      closeModal(activeModal);
      return;
    }

    if (e.key === "Tab") {
      const focusables = getModalFocusables(activeModal);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !activeModal.contains(active) || active === activeModal.querySelector(".modal-sheet")) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !activeModal.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  els.aiModeChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      state.aiMode = chip.dataset.aiMode;
      syncSettingsUi();
    });
  });

  els.settingsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nextProxy = els.proxyUrlInput.value.trim() || "/api/chat";
    const nextKey = els.geminiKeyInput.value.trim();
    const nextFirebase = els.firebaseUrlInput.value.trim() || DEFAULT_FIREBASE_URL;

    if (state.aiMode === "proxy" && !isAllowedRemoteUrl(nextProxy, true)) {
      showSettingsError("Proxy endpoint must start with /api/ or https://.");
      els.proxyUrlInput.focus();
      return;
    }
    if (!isAllowedRemoteUrl(nextFirebase)) {
      showSettingsError("Firebase RTDB URL must start with https:// (or http://localhost).");
      els.firebaseUrlInput.focus();
      return;
    }

    showSettingsError("");
    state.proxyUrl = nextProxy;
    state.byokKey = nextKey;
    state.firebaseUrl = nextFirebase;

    writeStorage(sessionStorage, "hida_ai_mode", state.aiMode);
    writeStorage(sessionStorage, "hida_proxy_url", state.proxyUrl);
    writeStorage(sessionStorage, "hida_gemini_key", state.byokKey);
    writeStorage(sessionStorage, "hida_firebase_url", state.firebaseUrl);

    updateAiEngineBadge();
    closeModal(els.settingsModal);
    if (state.mode === "live") {
      startLiveMode();
    }
  });

  els.zonePill.addEventListener("animationend", () => {
    els.zonePill.classList.remove("is-zone-pop");
  });

  // Subtle pointer-tracking specular sheen on glass wells (fine pointer only)
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".hero-well, .kpi-well").forEach((card) => {
      let sheenRaf = 0;
      card.addEventListener("pointermove", (e) => {
        if (reducedMotionQuery.matches || sheenRaf) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        sheenRaf = requestAnimationFrame(() => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty("--mx", `${clientX - rect.left}px`);
          card.style.setProperty("--my", `${clientY - rect.top}px`);
          sheenRaf = 0;
        });
      });
    });
  }

  window.addEventListener("resize", drawChart);
}

/* Bootstrap */

initTheme();
bindEvents();
syncSettingsUi();
resetChat();
startDemoMode();
})();
