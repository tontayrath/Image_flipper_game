const DEFAULT_MEMORY_JEWELRY = [
  { id: 1, name: "Solitaire Diamond Ring", src: "./images/01-diamond-ring.jpg" },
  { id: 2, name: "Royal Emerald Necklace", src: "./images/02-emerald-necklace.jpg" },
  { id: 3, name: "South Sea Pearl Earrings", src: "./images/03-pearl-earrings.jpg" },
  { id: 4, name: "Gold Diamond Bracelet", src: "./images/04-gold-bracelet.jpg" },
  { id: 5, name: "Royal Sapphire Halo Ring", src: "./images/05-sapphire-ring.jpg" },
  { id: 6, name: "Imperial Ruby Brooch", src: "./images/06-ruby-brooch.jpg" },
  { id: 7, name: "Luxury Gold Dress Watch", src: "./images/07-luxury-watch.jpg" },
  { id: 8, name: "Royal Diamond Tiara", src: "./images/08-diamond-tiara.jpg" },
  { id: 9, name: "Imperial Jade & Gold Bangle", src: "./images/09-jade-bangle.jpg" },
];

const DEFAULT_BLIND_JEWELRY = [
  ...DEFAULT_MEMORY_JEWELRY.map((item) => ({ ...item })),
  { id: 10, name: "Royal Diamond Gold Choker", src: "./images/10-diamond-choker.jpg" },
];

const LOGO_SRC = "./Logo/EXE_VANHONG_PRIMARY_LOGO_DIGITAL_18K%20Rose%20Gold.png";
const MEMORY_STORAGE_KEY = "vip_jewelry_memory_custom_v1";
const BLIND_STORAGE_KEY = "vip_blind_guess_photos_v1";
const BLIND_TEAMS_KEY = "vip_blind_guess_teams_v1";
const BLIND_TARGET_KEY = "vip_blind_guess_target_v1";
const CAPTION_KEY = "vip_jewelry_memory_captions_v1";
const DEDUPE_KEY = "vip_jewelry_prevent_dupes_v1";
const TURN_SECONDS = 10;
const MEMORY_MAX_POOL = 25;
const PHOTO_DB_NAME = "vanhong_jewelry_games_db";
const PHOTO_STORE_NAME = "photos";

// Shared header & views
const heroTitle = document.getElementById("heroTitle");
const tabMemory = document.getElementById("tabMemory");
const tabBlind = document.getElementById("tabBlind");
const viewMemory = document.getElementById("viewMemory");
const viewBlind = document.getElementById("viewBlind");
const brandLogo = document.getElementById("brandLogo");
const logoSlot = document.getElementById("logoSlot");
const bulkUploadInput = document.getElementById("bulkUploadInput");
const singleUploadInput = document.getElementById("singleUploadInput");

// Memory Challenge elements
const cardGrid = document.getElementById("cardGrid");
const flipAllBtn = document.getElementById("flipAllBtn");
const flipAllLabel = document.getElementById("flipAllLabel");
const shuffleBtn = document.getElementById("shuffleBtn");
const photosBtn = document.getElementById("photosBtn");

// Blind Guess elements
const bgRandomBtn = document.getElementById("bgRandomBtn");
const bgNewGameBtn = document.getElementById("bgNewGameBtn");
const bgPhotosBtn = document.getElementById("bgPhotosBtn");
const bgCard = document.getElementById("bgCard");
const bgCardShell = bgCard.closest(".bg-card-shell");
const wrapEl = document.querySelector(".wrap");
const panicVignette = document.getElementById("panicVignette");
const countdownGhost = document.getElementById("countdownGhost");
const fxLayer = document.getElementById("fxLayer");
const bgBackTag = document.getElementById("bgBackTag");
const bgBackTitle = document.getElementById("bgBackTitle");
const bgBackSub = document.getElementById("bgBackSub");
const bgFrontTag = document.getElementById("bgFrontTag");
const bgPhotoBg = document.getElementById("bgPhotoBg");
const bgPhoto = document.getElementById("bgPhoto");
const bgCaption = document.getElementById("bgCaption");
const bgRoundPill = document.getElementById("bgRoundPill");
const bgWinTargetSelect = document.getElementById("bgWinTarget");
const bgTimerBtn = document.getElementById("bgTimerBtn");
const bgTimerBar = document.getElementById("bgTimerBar");
const bgTimerLabel = document.getElementById("bgTimerLabel");
const bgTimerSecs = document.getElementById("bgTimerSecs");
const bgCorrectBtn = document.getElementById("bgCorrectBtn");
const bgWrongBtn = document.getElementById("bgWrongBtn");
const teamCards = [document.getElementById("teamCard0"), document.getElementById("teamCard1")];
const teamBadges = [document.getElementById("teamBadge0"), document.getElementById("teamBadge1")];
const teamNameInputs = [document.getElementById("teamName0"), document.getElementById("teamName1")];
const teamScoreEls = [document.getElementById("teamScore0"), document.getElementById("teamScore1")];

// Shared state
let activeGame = "welcome";
let showCaptions = localStorage.getItem(CAPTION_KEY) !== "false";
let preventDuplicates = localStorage.getItem(DEDUPE_KEY) !== "false";
let soundEnabled = true;
let audioCtx = null;

// Upload context ("memory" | "blind")
let uploadMode = "memory";
let pendingSingleSlot = null;

// Memory Challenge state (pool of 9..25 photos, 9 randomly selected for the board)
let memoryPool = loadLocalFallback(MEMORY_STORAGE_KEY, DEFAULT_MEMORY_JEWELRY, 9, MEMORY_MAX_POOL);
let memoryBoard = pickRandomNine(memoryPool);
let flipped = Array(9).fill(false);

// Blind Guess state
let blindItems = loadLocalFallback(BLIND_STORAGE_KEY, DEFAULT_BLIND_JEWELRY, 10, 10);
let blindDeck = [];
let blindCurrent = null;
let blindPlayedCount = 0;
let blindTeamNames = loadTeamNames();
let blindScores = [0, 0];
let blindActiveTeam = 0;
let blindWinTarget = Number(localStorage.getItem(BLIND_TARGET_KEY)) || 3;
let blindCardOpen = false;
let blindGameOver = false;
let blindTimeLeft = TURN_SECONDS;
let blindTimerId = null;

// Crisp architectural SweetAlert2 presets
const VHAlert = Swal.mixin({
  customClass: { popup: "vh-swal" },
  buttonsStyling: true,
});

const VHToast = Swal.mixin({
  toast: true,
  position: "bottom-end",
  showConfirmButton: false,
  timer: 1800,
  timerProgressBar: true,
  customClass: { popup: "vh-toast" },
});

// ==================== RICH WEB AUDIO SOUND ENGINE ====================
function getAudioCtx() {
  if (!soundEnabled) return null;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(freq, duration = 0.14, delay = 0, gainPeak = 0.08, type = "sine", slideTo = null) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const safeDur = Math.max(0.025, duration);
    const safePeak = Math.max(0.0005, gainPeak);
    const attack = Math.min(0.014, safeDur * 0.4);
    const t = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + safeDur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(safePeak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + safeDur + 0.02);
  } catch {
    // Never let audio interrupt gameplay
  }
}

function playNoiseBurst(duration = 0.08, delay = 0, gainPeak = 0.05, filterFreq = 1800) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const safeDur = Math.max(0.025, duration);
    const safePeak = Math.max(0.0005, gainPeak);
    const attack = Math.min(0.01, safeDur * 0.35);
    const t = ctx.currentTime + Math.max(0, delay);
    const len = Math.max(1, Math.floor(ctx.sampleRate * safeDur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(safePeak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + safeDur + 0.02);
  } catch {
    // Never let audio interrupt gameplay
  }
}

function playFlipSound(opening) {
  playNoiseBurst(0.075, 0, 0.045, opening ? 2400 : 1200);
  if (opening) {
    playTone(587, 0.12, 0.01, 0.07, "sine");
    playTone(880, 0.16, 0.05, 0.06, "triangle");
    playTone(1318, 0.18, 0.09, 0.04, "sine");
  } else {
    playTone(440, 0.1, 0, 0.06, "sine", 290);
  }
}

function playSweepSound(opening) {
  const notes = opening ? [440, 523, 659, 784, 1046] : [784, 659, 523, 392];
  notes.forEach((n, i) => {
    playNoiseBurst(0.04, i * 0.045, 0.025, 2000);
    playTone(n, 0.16, i * 0.05, 0.06, "triangle");
  });
}

function playShuffleSound() {
  for (let i = 0; i < 8; i++) {
    playNoiseBurst(0.03, i * 0.038, 0.05, 1600 + i * 160);
    playTone(280 + i * 45, 0.04, i * 0.038, 0.03, "triangle");
  }
  playTone(784, 0.14, 0.34, 0.06, "sine");
  playTone(1046, 0.18, 0.4, 0.06, "sine");
}

function playApplause(durationSec = 1.6, startDelay = 0.12) {
  // Multi-hand layered crowd clapping using staggered filtered noise bursts
  const claps = Math.floor(durationSec * 28);
  for (let i = 0; i < claps; i++) {
    const progress = (i + 1) / claps;
    const t = startDelay + (i / claps) * durationSec + Math.random() * 0.04;
    const env = progress < 0.2 ? 0.2 + 0.8 * (progress / 0.2) : progress > 0.72 ? Math.max(0.12, (1 - progress) / 0.28) : 1;
    const freq = 950 + Math.random() * 1400;
    const gain = (0.032 + Math.random() * 0.036) * env;
    playNoiseBurst(0.035 + Math.random() * 0.025, t, gain, freq);
  }
}

function playPartyHorn(delay = 0) {
  // Festive birthday-surprise party horn ("bwaaa-TADA!") + popper pop
  playNoiseBurst(0.045, delay, 0.09, 2600);
  playTone(392, 0.14, delay + 0.02, 0.09, "sawtooth", 523);
  playTone(523, 0.34, delay + 0.14, 0.09, "sawtooth", 545);
  playTone(659, 0.34, delay + 0.14, 0.075, "triangle");
  playTone(784, 0.38, delay + 0.16, 0.08, "triangle");
  // Sparkling birthday bells
  [1046, 1318, 1568, 2093].forEach((n, i) => {
    playTone(n, 0.22, delay + 0.2 + i * 0.055, 0.055, "sine");
  });
}

function playCorrectSound() {
  // Birthday surprise party horn + sparkling arpeggio + room clapping hands!
  playPartyHorn(0);
  playApplause(1.5, 0.18);
}

function playSadTrombone(delay = 0.16) {
  // Classic dramatic sad "wah-wah-wah-waaaah" with mournful slide down
  playTone(392, 0.26, delay, 0.095, "sawtooth", 372);
  playTone(370, 0.26, delay + 0.28, 0.095, "sawtooth", 350);
  playTone(349, 0.26, delay + 0.56, 0.095, "sawtooth", 330);
  playTone(330, 0.72, delay + 0.84, 0.105, "sawtooth", 262);
  // Soft sad low bass sigh underneath
  playTone(165, 0.72, delay + 0.84, 0.07, "triangle", 130);
}

function playWrongBuzz() {
  // Crisp TV game-show double-buzz ("EH-EH!") — punchy for rapid wrong guesses
  [0, 0.17].forEach((d) => {
    playTone(150, 0.13, d, 0.12, "sawtooth", 132);
    playTone(212, 0.13, d, 0.08, "square", 185);
    playNoiseBurst(0.08, d, 0.035, 900);
  });
}

function playBuzzerSound() {
  // Time's Up: dramatic buzzer + sad trombone descend
  playTone(155, 0.22, 0, 0.1, "sawtooth", 120);
  playSadTrombone(0.18);
}

function playStealStinger() {
  playTone(293, 0.14, 1.45, 0.08, "triangle");
  playTone(440, 0.26, 1.59, 0.1, "triangle");
}

function playWinnerFanfare() {
  // Full birthday celebration fanfare + big applause + party horn
  playPartyHorn(0);
  const melody = [
    [523, 0.38, 0.14],
    [659, 0.5, 0.14],
    [784, 0.62, 0.14],
    [1046, 0.76, 0.52],
    [784, 0.76, 0.52],
    [523, 0.76, 0.52],
  ];
  melody.forEach(([f, d, dur]) => playTone(f, dur, d, 0.085, "triangle"));
  [1318, 1568, 2093, 2637].forEach((f, i) => playTone(f, 0.26, 0.84 + i * 0.055, 0.05, "sine"));
  playApplause(2.4, 0.35);
}

function playDrumroll() {
  for (let i = 0; i < 18; i++) {
    const t = i * 0.065;
    const peak = 0.025 + (i / 18) * 0.085;
    playNoiseBurst(0.055, t, peak, 1100 + i * 70);
    playTone(130 + (i % 2) * 18, 0.045, t, peak * 0.6, "triangle");
  }
  playNoiseBurst(0.32, 1.2, 0.11, 3200);
  playTone(523, 0.28, 1.2, 0.09, "triangle");
}

function playFunnyFail() {
  playSadTrombone(0);
}

function playTickSound(urgent) {
  if (urgent) {
    playTone(95, 0.11, 0, 0.17, "sine");
    playTone(72, 0.14, 0.14, 0.15, "sine");
    playTone(980, 0.05, 0, 0.075, "triangle");
  } else {
    playTone(640, 0.055, 0, 0.045);
  }
}

// ==================== THRILL & CELEBRATION FX ====================
function setPanicMode(active) {
  panicVignette.classList.toggle("is-panic", active);
  bgCardShell.classList.toggle("is-tremble", active);
}

function flashCountdownGhost(num) {
  countdownGhost.textContent = String(num);
  countdownGhost.classList.remove("is-pop");
  void countdownGhost.offsetWidth;
  countdownGhost.classList.add("is-pop");
}

function triggerImpactShake() {
  setPanicMode(false);
  panicVignette.classList.add("is-flash");
  bgCardShell.classList.remove("is-shake");
  wrapEl.classList.remove("is-stage-shake");
  void bgCardShell.offsetWidth;
  bgCardShell.classList.add("is-shake");
  wrapEl.classList.add("is-stage-shake");
  setTimeout(() => panicVignette.classList.remove("is-flash"), 420);
  setTimeout(() => {
    bgCardShell.classList.remove("is-shake");
    wrapEl.classList.remove("is-stage-shake");
  }, 520);
}

function showStageStamp(text, type = "good") {
  const el = document.createElement("div");
  el.className = `stage-stamp ${type === "good" ? "is-good" : "is-bad"}`;
  el.textContent = text;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function triggerConfettiBurst(originEl, count = 36) {
  const rect = originEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ["#582c5f", "#e8b78a", "#f5d3b3", "#eaccce", "#b87b56", "#ffd166", "#ffffff"];
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
    const dist = 120 + Math.random() * 280;
    bit.className = "confetti-bit";
    bit.style.left = `${cx}px`;
    bit.style.top = `${cy}px`;
    bit.style.setProperty("--w", `${8 + Math.random() * 8}px`);
    bit.style.setProperty("--h", `${9 + Math.random() * 12}px`);
    bit.style.setProperty("--c", colors[i % colors.length]);
    bit.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    bit.style.setProperty("--ty", `${Math.sin(angle) * dist - 120}px`);
    bit.style.setProperty("--rot", `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 480)}deg`);
    bit.style.setProperty("--dur", `${1.15 + Math.random() * 0.55}s`);
    frag.appendChild(bit);
    setTimeout(() => bit.remove(), 1750);
  }
  fxLayer.appendChild(frag);
}

function triggerCelebrationShower(teamIndex) {
  triggerConfettiBurst(bgCard, 44);
  setTimeout(() => triggerConfettiBurst(teamCards[teamIndex], 30), 110);
  setTimeout(() => triggerConfettiBurst(teamCards[1 - teamIndex], 20), 220);
}

// ==================== INDEXEDDB + STORAGE HELPERS ====================
function openPhotoDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(PHOTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        req.result.createObjectStore(PHOTO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openPhotoDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE_NAME, "readonly");
      const req = tx.objectStore(PHOTO_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, val) {
  try {
    const db = await openPhotoDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE_NAME, "readwrite");
      tx.objectStore(PHOTO_STORE_NAME).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

async function idbDel(key) {
  try {
    const db = await openPhotoDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE_NAME, "readwrite");
      tx.objectStore(PHOTO_STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

function loadLocalFallback(key, defaults, minCount, maxCount) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(saved) && saved.length >= minCount && saved.length <= maxCount) return saved;
  } catch {
    // Fall back to defaults
  }
  return defaults.map((item) => ({ ...item }));
}

async function saveStoredItems(key, list) {
  const savedInIdb = await idbSet(key, list);
  if (savedInIdb) return;
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    VHToast.fire({ title: "Loaded for this session" });
  }
}

function pickRandomNine(pool) {
  return shuffledCopy(pool).slice(0, 9);
}

function nextPoolId(list) {
  return list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

function loadTeamNames() {
  try {
    const saved = JSON.parse(localStorage.getItem(BLIND_TEAMS_KEY) || "null");
    if (Array.isArray(saved) && saved.length === 2) return saved;
  } catch {
    // Ignore
  }
  return ["Team 1", "Team 2"];
}

function applyCaptionPreference() {
  document.body.classList.toggle("hide-captions", !showCaptions);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function shuffledCopy(list) {
  const arr = list.map((item) => ({ ...item }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ==================== GAME SWITCHER ====================
function switchGame(game) {
  if (activeGame === game) return;
  pauseBlindTimer();
  activeGame = game;
  const home = game === "welcome";
  document.getElementById("welcome").hidden = !home;
  document.getElementById("gameShell").hidden = home;

  const isMemory = game === "memory";
  const tabs = { memory: tabMemory, blind: tabBlind, price: document.getElementById("tabPrice"), wheel: document.getElementById("tabWheel"), spin: document.getElementById("tabSpin") };
  const views = { memory: viewMemory, blind: viewBlind, price: document.getElementById("viewPrice"), wheel: document.getElementById("viewWheel"), spin: document.getElementById("viewSpin") };
  Object.keys(tabs).forEach((k) => {
    tabs[k].classList.toggle("is-active", k === game);
    views[k].hidden = k !== game;
  });

  if (home) return;
  if (game === "spin") {
    heroTitle.innerHTML = 'Spin <span class="accent">Wheel</span>';
  } else if (game === "wheel") {
    heroTitle.innerHTML = 'Lucky <span class="accent">Draw</span>';
  } else if (game === "price") {
    heroTitle.innerHTML = `<span class="accent">Price</span> Guess`;
  } else if (isMemory) {
    heroTitle.innerHTML = `<span class="accent">Jewelry</span> Memory Challenge`;
  } else {
    heroTitle.innerHTML = `<span class="accent">Blind</span> Guess`;
  }
}

document.querySelectorAll("[data-play]").forEach(button => {
  const notes = {
    memory: [523.25, 659.25, 783.99],
    blind: [392, 523.25, 698.46],
    price: [587.33, 739.99, 880],
    wheel: [440, 554.37, 880],
    spin: [493.88, 659.25, 987.77],
  }[button.dataset.play];
  function previewNote() {
    if (audioCtx?.state === 'running') playTone(notes[0], 0.09, 0, 0.025);
  }
  button.addEventListener("pointerenter", previewNote);
  button.addEventListener("focus", previewNote);
  button.addEventListener("click", () => {
    notes.forEach((note, index) => playTone(note, 0.22, index * 0.085, 0.055));
    switchGame(button.dataset.play);
    document.querySelector(".game-tabs .is-active").focus();
  });
});
document.getElementById("gameHome").addEventListener("click", () => {
  const previousGame = activeGame;
  switchGame("welcome");
  document.querySelector(`[data-play="${previousGame}"]`).focus();
});
tabMemory.addEventListener("click", () => switchGame("memory"));
tabBlind.addEventListener("click", () => switchGame("blind"));

// ==================== GAME 1: MEMORY CHALLENGE ====================
function renderMemoryCards() {
  cardGrid.innerHTML = memoryBoard
    .map(
      (item, index) => `
      <div
        class="card ${flipped[index] ? "is-flipped" : ""}"
        data-index="${index}"
        role="button"
        tabindex="0"
        aria-pressed="${flipped[index]}"
        aria-label="Card ${index + 1}"
      >
        <div class="card-inner">
          <div class="card-face card-back">
            <span class="card-index-tag">${pad(index + 1)}</span>
            <div class="card-watermark">
              <img src="${LOGO_SRC}" alt="" />
            </div>
            <span class="card-num">${index + 1}</span>
            <span class="card-hint">Tap to flip</span>
          </div>

          <div class="card-face card-front">
            <div class="card-media">
              <img loading="lazy" class="card-photo-bg" src="${item.src}" alt="" aria-hidden="true" />
              <img loading="lazy" class="card-photo" src="${item.src}" alt="${escapeHtml(item.name)}" />
              <span class="card-pill">${pad(index + 1)}</span>
            </div>
            <div class="card-caption">${escapeHtml(item.name)}</div>
          </div>
        </div>
      </div>
    `
    )
    .join("");

  updateMemoryUI();
}

function updateMemoryUI() {
  const openCount = flipped.filter(Boolean).length;
  flipAllLabel.textContent = openCount === 9 ? "Hide All 9" : "Flip All 9";
  const photosSpan = photosBtn.querySelector("span");
  if (photosSpan) photosSpan.textContent = `Photos (${memoryPool.length}/${MEMORY_MAX_POOL})`;
}

function setCardFlipped(index, state) {
  flipped[index] = state;
  const el = cardGrid.children[index];
  if (!el) return;
  el.classList.toggle("is-flipped", state);
  el.setAttribute("aria-pressed", String(state));
}

function toggleMemoryCard(index) {
  const next = !flipped[index];
  setCardFlipped(index, next);
  playFlipSound(next);
  updateMemoryUI();
}

function toggleFlipAll() {
  const reveal = !flipped.every(Boolean);
  playSweepSound(reveal);

  for (let i = 0; i < 9; i++) {
    setTimeout(() => {
      setCardFlipped(i, reveal);
      if (i === 8) updateMemoryUI();
    }, i * 38);
  }

  VHToast.fire({
    icon: reveal ? "success" : "info",
    title: reveal ? "All 9 pieces revealed" : "All cards flipped back",
  });
}

function handleShuffle() {
  const anyOpen = flipped.some(Boolean);
  if (anyOpen) {
    for (let i = 0; i < 9; i++) setCardFlipped(i, false);
    updateMemoryUI();
  }

  setTimeout(() => {
    memoryBoard = pickRandomNine(memoryPool);
    renderMemoryCards();
    playShuffleSound();

    Array.from(cardGrid.children).forEach((card, idx) => {
      setTimeout(() => {
        card.classList.add("is-shuffling");
        setTimeout(() => card.classList.remove("is-shuffling"), 640);
      }, idx * 28);
    });

    VHToast.fire({
      icon: "success",
      title: memoryPool.length > 9
        ? `Picked 9 random from ${memoryPool.length} pieces!`
        : "Shuffled & ready!",
    });
  }, anyOpen ? 340 : 0);
}

cardGrid.addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  toggleMemoryCard(Number(card.dataset.index));
});

cardGrid.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target.closest(".card");
  if (!card) return;
  e.preventDefault();
  toggleMemoryCard(Number(card.dataset.index));
});

flipAllBtn.addEventListener("click", toggleFlipAll);
shuffleBtn.addEventListener("click", handleShuffle);
photosBtn.addEventListener("click", () => openPhotoManager("memory"));

// ==================== GAME 2: BLIND GUESS ====================
function drawRandomBlindPiece(avoidId = null) {
  if (!blindDeck.length) {
    blindDeck = shuffledCopy(blindItems);
    // Avoid showing the exact same piece back-to-back after a reshuffle
    if (avoidId !== null && blindDeck.length > 1 && blindDeck[blindDeck.length - 1].id === avoidId) {
      [blindDeck[0], blindDeck[blindDeck.length - 1]] = [blindDeck[blindDeck.length - 1], blindDeck[0]];
    }
  }
  const pickIdx = Math.floor(Math.random() * blindDeck.length);
  const [picked] = blindDeck.splice(pickIdx, 1);
  return picked;
}

function startNewBlindGame(silent = false) {
  pauseBlindTimer();
  blindDeck = shuffledCopy(blindItems);
  blindCurrent = drawRandomBlindPiece();
  blindPlayedCount = 1;
  blindScores = [0, 0];
  blindActiveTeam = 0;
  blindCardOpen = false;
  blindGameOver = false;
  blindTimeLeft = TURN_SECONDS;
  bgWinTargetSelect.value = String(blindWinTarget);
  renderBlindState();

  if (!silent) {
    playShuffleSound();
    VHToast.fire({ icon: "success", title: `New game — First to ${blindWinTarget} wins!` });
  }
}

function renderBlindState() {
  const piece = blindCurrent || blindItems[0];
  const activeName = blindTeamNames[blindActiveTeam] || `Team ${blindActiveTeam + 1}`;

  bgRoundPill.textContent = `ROUND ${blindPlayedCount} · POOL ${blindItems.length}`;

  bgBackTag.textContent = `R${pad(blindPlayedCount)}`;
  bgFrontTag.textContent = `#${pad(piece.id)}`;
  bgBackTitle.textContent = `${activeName}'s Turn`;
  bgBackSub.textContent = "Click timer or card to reveal & start 10s";

  bgPhotoBg.src = piece.src;
  bgPhoto.src = piece.src;
  bgPhoto.alt = piece.name;
  bgCaption.textContent = piece.name;
  bgCard.classList.toggle("is-flipped", blindCardOpen);

  for (let t = 0; t < 2; t++) {
    teamNameInputs[t].value = blindTeamNames[t];
    teamScoreEls[t].textContent = String(blindScores[t]);
    const isTurn = !blindGameOver && blindActiveTeam === t;
    teamCards[t].classList.toggle("is-active", isTurn);
    teamCards[t].classList.remove("is-steal");
    teamBadges[t].textContent = isTurn ? `ACTIVE · ${blindScores[t]}/${blindWinTarget}` : `WAITING · ${blindScores[t]}/${blindWinTarget}`;
  }

  renderBlindTimer();
}

function renderBlindTimer() {
  const pct = Math.max(0, (blindTimeLeft / TURN_SECONDS) * 100);
  bgTimerBar.style.width = `${pct}%`;
  bgTimerSecs.textContent = `${blindTimeLeft}s`;
  bgTimerBtn.classList.toggle("is-warn", blindTimeLeft <= 5 && blindTimeLeft > 3);
  bgTimerBtn.classList.toggle("is-danger", blindTimeLeft <= 3);

  const running = blindTimerId !== null;
  bgTimerLabel.textContent = running
    ? "RUNNING — CLICK TO PAUSE"
    : blindCardOpen && blindTimeLeft < TURN_SECONDS && blindTimeLeft > 0
      ? "PAUSED — CLICK TO RESUME"
      : "CLICK TO START 10s";
}

function pauseBlindTimer() {
  if (blindTimerId !== null) {
    clearInterval(blindTimerId);
    blindTimerId = null;
  }
  setPanicMode(false);
}

function toggleBlindTimer() {
  if (blindGameOver) {
    startNewBlindGame();
    return;
  }

  if (blindTimerId !== null) {
    pauseBlindTimer();
    renderBlindTimer();
    return;
  }

  if (blindTimeLeft <= 0) blindTimeLeft = TURN_SECONDS;

  if (!blindCardOpen) {
    blindCardOpen = true;
    bgCard.classList.add("is-flipped");
    playFlipSound(true);
  }

  setPanicMode(blindTimeLeft <= 3 && blindTimeLeft > 0);
  blindTimerId = setInterval(() => {
    blindTimeLeft -= 1;
    renderBlindTimer();

    if (blindTimeLeft > 0) {
      const urgent = blindTimeLeft <= 3;
      playTickSound(urgent);
      setPanicMode(urgent);
      if (urgent) flashCountdownGhost(blindTimeLeft);
    } else {
      pauseBlindTimer();
      playBuzzerSound();
      triggerImpactShake();
      handleBlindTimeout();
    }
  }, 1000);
  renderBlindTimer();
}

function handleBlindCorrect() {
  if (blindGameOver) return;
  pauseBlindTimer();
  const team = blindActiveTeam;
  blindScores[team] += 1;
  playCorrectSound();
  triggerCelebrationShower(team);
  showStageStamp(`★ ${blindTeamNames[team]} +1!`, "good");

  const scoreEl = teamScoreEls[team];
  scoreEl.classList.remove("is-bump");
  teamCards[team].classList.remove("is-win-flash");
  void scoreEl.offsetWidth;
  scoreEl.classList.add("is-bump");
  teamCards[team].classList.add("is-win-flash");

  const teamName = blindTeamNames[team];
  VHToast.fire({
    icon: "success",
    title: `${teamName} +1! (${blindScores[team]}/${blindWinTarget})`,
  });

  // Check if this team reached the win target
  if (blindScores[team] >= blindWinTarget) {
    blindGameOver = true;
    renderBlindState();
    setTimeout(() => showBlindWinner(), 550);
    return;
  }

  // Switch to the other team and flip to a new random image
  blindActiveTeam = 1 - team;
  advanceBlindRound();
}

function handleBlindWrong() {
  if (blindGameOver) return;
  // Unlimited wrong guesses while time is left — keep timer running & card open!
  playWrongBuzz();
  triggerImpactShake();
  showStageStamp("WRONG! TRY AGAIN!", "bad");
}

function handleBlindTimeout() {
  if (blindGameOver) return;
  // Time ended: keep the SAME image open (no flip back!), switch to the next team, reset 10s
  blindActiveTeam = 1 - blindActiveTeam;
  blindCardOpen = true;
  blindTimeLeft = TURN_SECONDS;
  renderBlindState();
  playStealStinger();
  showStageStamp(`TIME'S UP! ${blindTeamNames[blindActiveTeam]}'S TURN`, "bad");

  VHToast.fire({
    icon: "warning",
    title: `Time's up! ${blindTeamNames[blindActiveTeam]} — click 10s to guess the same piece!`,
  });
}

function advanceBlindRound() {
  blindCardOpen = false;
  blindTimeLeft = TURN_SECONDS;
  const prevId = blindCurrent ? blindCurrent.id : null;

  bgCard.classList.remove("is-flipped");
  setTimeout(() => {
    blindCurrent = drawRandomBlindPiece(prevId);
    blindPlayedCount += 1;
    renderBlindState();
    bgCardShell.classList.remove("is-deal");
    void bgCardShell.offsetWidth;
    bgCardShell.classList.add("is-deal");
  }, 300);
}

function pickAnotherRandomBlindPiece() {
  if (blindGameOver) return;
  pauseBlindTimer();
  const prevId = blindCurrent ? blindCurrent.id : null;
  blindCurrent = drawRandomBlindPiece(prevId);
  blindCardOpen = false;
  blindTimeLeft = TURN_SECONDS;
  renderBlindState();
  playShuffleSound();
  bgCardShell.classList.remove("is-deal");
  void bgCardShell.offsetWidth;
  bgCardShell.classList.add("is-deal");
  VHToast.fire({ icon: "info", title: "Picked a new random image!" });
}

function showBlindWinner() {
  showWinnerModal(blindScores, blindTeamNames, "Blind Guess", () => startNewBlindGame());
}

function showWinnerModal(scores, names, gameLabel, onReplay) {
  const [s0, s1] = scores;
  const [n0, n1] = names;
  const isTie = s0 === s1;
  const winnerIdx = s0 >= s1 ? 0 : 1;
  const winnerName = names[winnerIdx];

  playWinnerFanfare();
  triggerConfettiBurst(
    { getBoundingClientRect: () => ({ left: window.innerWidth / 2, top: window.innerHeight * 0.42, width: 0, height: 0 }) },
    60
  );

  // Continuous festive confetti waves while the grand winner banner is open
  const celebrationInterval = setInterval(() => {
    const x = 0.15 + Math.random() * 0.7;
    const y = 0.2 + Math.random() * 0.35;
    const fakeAnchor = {
      getBoundingClientRect: () => ({
        left: window.innerWidth * x,
        top: window.innerHeight * y,
        width: 0,
        height: 0,
      }),
    };
    triggerConfettiBurst(fakeAnchor, 28);
  }, 650);

  Swal.fire({
    width: "min(92vw, 900px)",
    customClass: { popup: "vh-winner-swal" },
    buttonsStyling: true,
    backdrop: "rgba(32, 12, 38, 0.72)",
    html: `
      <div class="winner-stage">
        <div class="winner-trophy-wrap">
          <div class="winner-rays"></div>
          <div class="winner-trophy">${isTie ? "✨" : "🏆"}</div>
        </div>
        <span class="winner-eyebrow">${isTie ? "VANHONG HIGH TEA · GRAND DRAW" : "VANHONG HIGH TEA · CHAMPION"}</span>
        <div class="winner-headline">${isTie ? "It's a Royal Tie!" : `${escapeHtml(winnerName)} Wins!`}</div>
        <div class="winner-sub">${isTie ? "Both teams played brilliantly!" : `Congratulations to our ${escapeHtml(gameLabel)} Champions!`}</div>

        <div class="winner-board">
          <div class="winner-team-box ${!isTie && s0 > s1 ? "is-champ" : ""}">
            <span class="winner-team-tag">${!isTie && s0 > s1 ? "★ CHAMPION" : "TEAM 1"}</span>
            <div class="winner-team-name">${escapeHtml(n0)}</div>
            <div class="winner-team-pts">${s0}</div>
          </div>
          <div class="winner-vs">VS</div>
          <div class="winner-team-box ${!isTie && s1 > s0 ? "is-champ" : ""}">
            <span class="winner-team-tag">${!isTie && s1 > s0 ? "★ CHAMPION" : "TEAM 2"}</span>
            <div class="winner-team-name">${escapeHtml(n1)}</div>
            <div class="winner-team-pts">${s1}</div>
          </div>
        </div>
      </div>
    `,
    confirmButtonText: "Play Again",
    showCancelButton: true,
    cancelButtonText: "Close",
    willClose: () => {
      clearInterval(celebrationInterval);
    },
  }).then((res) => {
    clearInterval(celebrationInterval);
    if (res.isConfirmed) onReplay();
  });
}

bgTimerBtn.addEventListener("click", toggleBlindTimer);
bgCard.addEventListener("click", () => {
  if (!blindCardOpen || blindTimerId === null) toggleBlindTimer();
});
bgCard.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    toggleBlindTimer();
  }
});
bgCorrectBtn.addEventListener("click", handleBlindCorrect);
bgWrongBtn.addEventListener("click", handleBlindWrong);
bgRandomBtn.addEventListener("click", pickAnotherRandomBlindPiece);
bgNewGameBtn.addEventListener("click", () => startNewBlindGame());
bgPhotosBtn.addEventListener("click", () => openPhotoManager("blind"));

bgWinTargetSelect.addEventListener("change", () => {
  blindWinTarget = Number(bgWinTargetSelect.value) || 3;
  localStorage.setItem(BLIND_TARGET_KEY, String(blindWinTarget));
  renderBlindState();
  VHToast.fire({ icon: "info", title: `First to ${blindWinTarget} correct guesses wins!` });
});

teamNameInputs.forEach((input, idx) => {
  input.addEventListener("input", () => {
    blindTeamNames[idx] = input.value.trim() || `Team ${idx + 1}`;
    localStorage.setItem(BLIND_TEAMS_KEY, JSON.stringify(blindTeamNames));
    if (blindActiveTeam === idx) {
      bgBackTitle.textContent = `${blindTeamNames[idx]}'s Turn`;
    }
  });
});

// Clicking a team card manually switches active turn if host ever needs to
teamCards.forEach((card, idx) => {
  card.addEventListener("click", (e) => {
    if (e.target.closest("input, button") || blindGameOver) return;
    if (blindActiveTeam !== idx) {
      blindActiveTeam = idx;
      renderBlindState();
    }
  });
});

document.querySelectorAll("#viewBlind .adj-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const t = Number(btn.dataset.team);
    const delta = Number(btn.dataset.delta);
    blindScores[t] = Math.max(0, blindScores[t] + delta);
    teamScoreEls[t].textContent = String(blindScores[t]);
  });
});

// ==================== PHOTO MANAGER (SHARED FOR MEMORY 9 & BLIND 10) ====================
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = () => resolve(reader.result);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function cleanFileName(filename) {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function openPhotoManager(mode) {
  uploadMode = mode;
  const isMemory = mode === "memory";
  const list = isMemory ? memoryPool : blindItems;
  const maxCount = isMemory ? MEMORY_MAX_POOL : 10;
  const remaining = Math.max(0, maxCount - list.length);
  const canDelete = isMemory && list.length > 9;

  const slotsHtml = list
    .map(
      (item, idx) => `
      <div class="photo-slot-card">
        <div class="photo-slot" data-slot="${idx}" title="Click to replace photo ${idx + 1}">
          <img src="${item.src}" alt="${escapeHtml(item.name)}" />
          <span class="photo-slot-num">${pad(idx + 1)}</span>
          ${canDelete ? `<button type="button" class="photo-slot-del" data-del="${idx}" title="Remove photo" aria-label="Remove photo ${idx + 1}">×</button>` : ""}
          <div class="photo-slot-overlay">Replace</div>
        </div>
        <input
          type="text"
          class="photo-name-input"
          data-slot="${idx}"
          value="${escapeHtml(item.name)}"
          placeholder="Add picture name..."
          aria-label="Name for photo ${idx + 1}"
        />
      </div>
    `
    )
    .join("");

  VHAlert.fire({
    title: isMemory
      ? `Memory Photo Pool (${list.length} / ${MEMORY_MAX_POOL})`
      : "Customize Blind Guess Photos (10)",
    width: 680,
    html: `
      <div class="photo-manager">
        <div class="photo-manager-bar">
          <button type="button" class="pm-btn" id="pmBulkBtn" ${isMemory && remaining === 0 ? "disabled" : ""}>
            ${isMemory ? (remaining > 0 ? `+ Add Photos (${remaining} left)` : "Pool Full (25 / 25)") : "Upload Up to 10 Photos"}
          </button>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <label class="pm-toggle">
              <input type="checkbox" id="pmDedupeToggle" ${preventDuplicates ? "checked" : ""} />
              <span>Prevent duplicates</span>
            </label>
            <label class="pm-toggle">
              <input type="checkbox" id="pmCaptionToggle" ${showCaptions ? "checked" : ""} />
              <span>Show captions</span>
            </label>
          </div>
        </div>
        <div class="photo-slots">${slotsHtml}</div>
      </div>
    `,
    showDenyButton: true,
    confirmButtonText: "Done",
    denyButtonText: "Reset Defaults",
    didOpen: (popup) => {
      const bulkBtn = popup.querySelector("#pmBulkBtn");
      if (bulkBtn) {
        bulkBtn.addEventListener("click", () => {
          bulkUploadInput.value = "";
          bulkUploadInput.click();
        });
      }

      popup.querySelector("#pmDedupeToggle").addEventListener("change", (e) => {
        preventDuplicates = e.target.checked;
        localStorage.setItem(DEDUPE_KEY, String(preventDuplicates));
      });

      popup.querySelector("#pmCaptionToggle").addEventListener("change", (e) => {
        showCaptions = e.target.checked;
        localStorage.setItem(CAPTION_KEY, String(showCaptions));
        applyCaptionPreference();
      });

      popup.querySelectorAll(".photo-slot-del").forEach((delBtn) => {
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = Number(delBtn.dataset.del);
          if (memoryPool.length <= 9) return;
          const removedId = memoryPool[idx].id;
          memoryPool.splice(idx, 1);
          saveStoredItems(MEMORY_STORAGE_KEY, memoryPool);
          if (memoryBoard.some((b) => b.id === removedId)) {
            memoryBoard = pickRandomNine(memoryPool);
          }
          renderMemoryCards();
          openPhotoManager("memory");
        });
      });

      popup.querySelectorAll(".photo-slot").forEach((slot) => {
        slot.addEventListener("click", () => {
          pendingSingleSlot = Number(slot.dataset.slot);
          singleUploadInput.value = "";
          singleUploadInput.click();
        });
      });

      popup.querySelectorAll(".photo-name-input").forEach((input) => {
        input.addEventListener("input", (e) => {
          const idx = Number(e.target.dataset.slot);
          const name = e.target.value;
          list[idx].name = name;
          saveStoredItems(isMemory ? MEMORY_STORAGE_KEY : BLIND_STORAGE_KEY, list);

          if (isMemory) {
            const targetId = list[idx].id;
            memoryBoard.forEach((b, bIdx) => {
              if (b.id === targetId) {
                b.name = name;
                const cardEl = cardGrid.children[bIdx];
                if (cardEl) {
                  const cap = cardEl.querySelector(".card-caption");
                  const img = cardEl.querySelector(".card-photo");
                  if (cap) cap.textContent = name;
                  if (img) img.alt = name;
                }
              }
            });
          } else {
            const targetId = list[idx].id;
            if (blindCurrent && blindCurrent.id === targetId) blindCurrent.name = name;
            blindDeck.forEach((d) => {
              if (d.id === targetId) d.name = name;
            });
            renderBlindState();
          }
        });
      });
    },
  }).then((res) => {
    if (res.isDenied) {
      if (isMemory) {
        memoryPool = DEFAULT_MEMORY_JEWELRY.map((item) => ({ ...item }));
        memoryBoard = pickRandomNine(memoryPool);
        localStorage.removeItem(MEMORY_STORAGE_KEY);
        idbDel(MEMORY_STORAGE_KEY);
        renderMemoryCards();
      } else {
        blindItems = DEFAULT_BLIND_JEWELRY.map((item) => ({ ...item }));
        localStorage.removeItem(BLIND_STORAGE_KEY);
        idbDel(BLIND_STORAGE_KEY);
        startNewBlindGame(true);
      }
      VHToast.fire({ icon: "success", title: "Restored default collection" });
    }
  });
}

function isDuplicatePhoto(list, dataUrl, ignoreIdx = -1) {
  return list.some((item, i) => i !== ignoreIdx && item.src === dataUrl);
}

bulkUploadInput.addEventListener("change", async (e) => {
  const isMemory = uploadMode === "memory";
  const files = Array.from(e.target.files || []);
  if (!files.length) return;

  if (isMemory) {
    let added = 0;
    let skipped = 0;

    for (let i = 0; i < files.length; i++) {
      if (memoryPool.length >= MEMORY_MAX_POOL) break;
      const dataUrl = await fileToDataUrl(files[i]);
      if (preventDuplicates && isDuplicatePhoto(memoryPool, dataUrl)) {
        skipped += 1;
        continue;
      }
      const id = nextPoolId(memoryPool);
      memoryPool.push({
        id,
        name: cleanFileName(files[i].name) || `Jewelry Piece ${id}`,
        src: dataUrl,
      });
      added += 1;
    }

    if (added > 0) {
      await saveStoredItems(MEMORY_STORAGE_KEY, memoryPool);
      memoryBoard = pickRandomNine(memoryPool);
      renderMemoryCards();
    }
    openPhotoManager("memory");

    if (added > 0 && skipped > 0) {
      VHToast.fire({
        icon: "info",
        title: `Added ${added} · Skipped ${skipped} duplicate${skipped > 1 ? "s" : ""}`,
      });
    } else if (added === 0 && skipped > 0) {
      VHToast.fire({
        icon: "warning",
        title: `Skipped ${skipped} duplicate photo${skipped > 1 ? "s" : ""}`,
      });
    } else if (added > 0) {
      VHToast.fire({
        icon: "success",
        title: `Added ${added} photo${added > 1 ? "s" : ""} (${memoryPool.length}/${MEMORY_MAX_POOL})`,
      });
    }
  } else {
    const seen = new Set();
    let updated = 0;
    let skipped = 0;

    for (let i = 0; i < files.length && updated < 10; i++) {
      const dataUrl = await fileToDataUrl(files[i]);
      if (preventDuplicates && seen.has(dataUrl)) {
        skipped += 1;
        continue;
      }
      seen.add(dataUrl);
      blindItems[updated] = {
        id: updated + 1,
        name: cleanFileName(files[i].name) || `Jewelry Piece ${updated + 1}`,
        src: dataUrl,
      };
      updated += 1;
    }

    if (updated > 0) {
      await saveStoredItems(BLIND_STORAGE_KEY, blindItems);
      startNewBlindGame(true);
    }
    Swal.close();
    VHToast.fire({
      icon: skipped > 0 ? "info" : "success",
      title: skipped > 0
        ? `Updated ${updated} · Skipped ${skipped} duplicate${skipped > 1 ? "s" : ""}`
        : `Updated ${updated} photo${updated > 1 ? "s" : ""}`,
    });
  }
});

singleUploadInput.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || pendingSingleSlot === null) return;

  const isMemory = uploadMode === "memory";
  const list = isMemory ? memoryPool : blindItems;
  const idx = pendingSingleSlot;
  pendingSingleSlot = null;

  const dataUrl = await fileToDataUrl(file);
  if (preventDuplicates && isDuplicatePhoto(list, dataUrl, idx)) {
    VHToast.fire({
      icon: "warning",
      title: "Duplicate photo skipped — already in pool!",
    });
    return;
  }

  const keepId = list[idx].id;
  list[idx] = {
    id: keepId,
    name: cleanFileName(file.name) || `Jewelry Piece ${idx + 1}`,
    src: dataUrl,
  };
  await saveStoredItems(isMemory ? MEMORY_STORAGE_KEY : BLIND_STORAGE_KEY, list);

  if (isMemory) {
    memoryBoard.forEach((b) => {
      if (b.id === keepId) {
        b.name = list[idx].name;
        b.src = list[idx].src;
      }
    });
    renderMemoryCards();
  } else {
    if (blindCurrent && blindCurrent.id === keepId) {
      blindCurrent.name = list[idx].name;
      blindCurrent.src = list[idx].src;
    }
    blindDeck.forEach((d) => {
      if (d.id === keepId) {
        d.name = list[idx].name;
        d.src = list[idx].src;
      }
    });
    renderBlindState();
  }
  openPhotoManager(uploadMode);
});

// ==================== SOUND TOGGLE & KEYBOARD SHORTCUTS ====================
function syncSoundButtons() {
  document.querySelectorAll(".sound-toggle").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(soundEnabled));
    btn.querySelector(".icon-sound-on").hidden = !soundEnabled;
    btn.querySelector(".icon-sound-off").hidden = soundEnabled;
    btn.querySelector(".sound-label").textContent = soundEnabled ? "SOUND ON" : "MUTED";
  });
}

document.querySelectorAll(".sound-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    syncSoundButtons();
    if (soundEnabled) playTone(660, 0.1, 0, 0.06);
  });
});

document.addEventListener("keydown", (e) => {
  if (Swal.isVisible() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

  const key = e.key.toLowerCase();
  if (activeGame === "memory") {
    if (e.key >= "1" && e.key <= "9") toggleMemoryCard(Number(e.key) - 1);
    else if (key === "a") toggleFlipAll();
    else if (key === "s") handleShuffle();
    else if (key === "p") openPhotoManager("memory");
  } else if (activeGame === "blind") {
    if (e.code === "Space") {
      e.preventDefault();
      toggleBlindTimer();
    } else if (key === "c") handleBlindCorrect();
    else if (key === "x") handleBlindWrong();
    else if (key === "n") pickAnotherRandomBlindPiece();
    else if (key === "r") startNewBlindGame();
    else if (key === "p") openPhotoManager("blind");
    else if (key === "d") playDrumroll();
    else if (key === "f") {
      playWinnerFanfare();
      triggerConfettiBurst(bgCard);
    } else if (key === "b") playFunnyFail();
  }
});

brandLogo.addEventListener("error", () => {
  logoSlot.classList.add("is-fallback");
});

// ==================== HIGH TEA AMBIENT FALLING FLAIR ====================
function initAmbientFlair() {
  const host = document.getElementById("ambientFlair");
  if (!host) return;
  const shapes = ["flair-petal", "flair-petal", "flair-diamond", "flair-blossom"];
  const count = 20;
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    const shape = shapes[i % shapes.length];
    el.className = `flair-item ${shape}`;
    el.style.setProperty("--x", `${((i + 0.5) / count) * 100 + (Math.random() * 6 - 3)}%`);
    el.style.setProperty("--size", `${shape === "flair-diamond" ? 8 + Math.random() * 6 : 11 + Math.random() * 10}px`);
    el.style.setProperty("--dur", `${12 + Math.random() * 11}s`);
    el.style.setProperty("--delay", `${-Math.random() * 20}s`);
    el.style.setProperty("--drift", `${(Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * 44)}px`);
    el.style.setProperty("--alpha", `${(0.3 + Math.random() * 0.32).toFixed(2)}`);
    frag.appendChild(el);
  }
  host.appendChild(frag);
}

// ==================== BOOT ====================
async function boot() {
  initAmbientFlair();
  applyCaptionPreference();
  syncSoundButtons();

  // Load larger persistent pools from IndexedDB (migrating any existing localStorage photos)
  const savedMem = await idbGet(MEMORY_STORAGE_KEY);
  if (Array.isArray(savedMem) && savedMem.length >= 9) {
    memoryPool = savedMem.slice(0, MEMORY_MAX_POOL);
  } else {
    await idbSet(MEMORY_STORAGE_KEY, memoryPool);
  }
  memoryBoard = pickRandomNine(memoryPool);
  renderMemoryCards();

  const savedBlind = await idbGet(BLIND_STORAGE_KEY);
  if (Array.isArray(savedBlind) && savedBlind.length === 10) {
    blindItems = savedBlind;
  } else {
    await idbSet(BLIND_STORAGE_KEY, blindItems);
  }
  startNewBlindGame(true);
}

const mainGamesReady = boot();
