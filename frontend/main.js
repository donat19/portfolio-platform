const root = document.documentElement;
const stage = document.getElementById("stage");
const scene = document.getElementById("scene");
const cube = document.getElementById("cube");
const hint = document.getElementById("hint");
const projectCard = document.getElementById("project");
const faces = Array.from(document.querySelectorAll(".face"));
const tabs = Array.from(document.querySelectorAll(".tab"));
const pcubes = Array.from(document.querySelectorAll(".pcube"));
// The six walls of every cube, for setting their opacity directly during the spin.
const walls = new Map([cube, ...pcubes].map((el) => [el, Array.from(el.querySelectorAll(".face, .pcube__face, .side"))]));
const cubeQuery = matchMedia("(min-width: 1100px) and (min-height: 600px)");
const calmQuery = matchMedia("(prefers-reduced-motion: reduce)");

const ORDER = ["home", "projects", "skills", "contact"];
// Neighbouring sections sit a quarter turn apart, so every step is one clean 90° roll.
const ANGLE = { home: -90, projects: 0, skills: 90, contact: 180 };
const TURN_MS = 700;      // same as the transform transition in styles.css

/* Opening Projects, in seconds: wind-up, a lap of the drum, then a spring pulls it into place. */
const SPIN = {
  windUp: 0.26,    // the drum leans back before it goes
  pullBack: 0.10,  // how far it leans back, 1 is a whole project
  lap: 1.0,        // the fast part
  settle: 1.0,     // the spring at the end
  arrive: 4.5,     // speed at which it hits the spring, projects per second: more = flies further past
  stiffness: 10,   // higher = the jerk back is sharper
  damping: 0.35,   // lower = it rocks for longer
  stagger: 0.05,   // each next cube comes to rest this much later
  dolly: 300,      // the camera steps back this far during the lap...
  pitch: 8,        // ...and looks down by this many degrees
};

const PERSPECTIVE = 1500; // same as .stage in styles.css
const PUSH_BACK = 400;    // on Projects the cube steps back to make room for its neighbours
const DRUM_STEP = 72;     // degrees between project cubes on the drum

let current = "home";
let angle = ANGLE.home;
let project = 0;
let away = 0;             // where the main cube is on the drum, 0 is the middle
let radius = 1400;
let finishTimer = 0;
let pending = null;
let spinFrame = 0;
let glideTo = null;       // project a dot is taking us to
let spinFrom = 0;         // angle the cube had when the spin started

const count = pcubes.length;
const isCube = () => root.classList.contains("is-cube");
const wrap = (n) => ((n % count) + count + Math.floor(count / 2)) % count - Math.floor(count / 2);
const fromHash = () => {
  const id = location.hash.slice(1);
  return ORDER.includes(id) ? id : null;
};

/* ===== drum geometry ===== */
// The tightest circle on which the cubes still pass each other without touching:
// side by side when two of them swap places, and one behind the other when they stand still.
const GAP = 40;
function measure() {
  const a = DRUM_STEP * Math.PI / 180;
  const beside = (cube.offsetWidth + GAP) / (2 * Math.sin(a / 2));
  const behind = (cube.offsetHeight + GAP) / (1 - Math.cos(a));
  radius = Math.max(beside, behind);
}
function onDrum(slot, back, trail = 0) {
  const a = slot * DRUM_STEP;
  return `translateZ(${-back}px) translateZ(${-radius}px) rotateY(${a}deg) translateZ(${radius}px) rotateY(${-a * 0.9 + trail}deg) translateZ(calc(var(--z) * -1))`;
}

function drawCube() {
  cube.style.transform = `${onDrum(away, current === "projects" ? PUSH_BACK : 0)} rotateX(${angle}deg)`;
}

function drawDrum() {
  markDots(cubeDots, glideTo ?? project);
  const open = current === "projects";
  pcubes.forEach((el, i) => {
    const slot = wrap(i - project);
    const seat = open ? slot : slot + Math.sign(slot) * 0.6; // waits further round when closed
    const isMain = pending ? i === pending.from : slot === 0; // this one is played by the main cube
    const jump = el.seat !== undefined && Math.abs(seat - el.seat) > 1.7;
    if (jump) el.style.transition = "none";
    el.style.transform = `${onDrum(seat, PUSH_BACK)} rotateX(0deg)`;
    if (jump) { el.getBoundingClientRect(); el.style.transition = ""; }
    el.seat = seat;
    el.classList.toggle("is-main", isMain);
    el.classList.toggle("is-shown", open && !isMain && Math.abs(slot) <= 1);
    el.classList.toggle("is-middle", open && !isMain && slot === 0);
    el.inert = !(open && !isMain && Math.abs(slot) === 1);
  });
}

function withoutAnimation(fn) {
  root.classList.remove("is-ready");
  fn();
  cube.getBoundingClientRect();
  root.classList.add("is-ready");
}

/* ===== project drum ===== */
function fillMainCube() {
  projectCard.innerHTML = projectHTML(C.projects[project], project);
  cube.querySelectorAll(":scope > .side").forEach((el) => { el.innerHTML = sideHTML(C.projects[project]); });
}

const cubeDots = Array.from(document.querySelectorAll("#dots .dot"));
function markDots(dots, active) {
  dots.forEach((dot, i) => {
    if (i === active) dot.setAttribute("aria-current", "true");
    else dot.removeAttribute("aria-current");
  });
}

// Jump to any project from its dot, the short way round and in one movement.
function goToProject(target) {
  finishSpin();
  finishDrum();
  const way = wrap(target - project);
  if (!way) return;
  if (Math.abs(way) === 1 || calmQuery.matches) {
    if (Math.abs(way) === 1) return turnDrum(way);
    project = target;
    withoutAnimation(() => { fillMainCube(); drawDrum(); });
    return;
  }
  glideTo = target;
  hint.classList.add("is-done");
  root.classList.add("is-spinning", "is-gliding");
  drawDrum();
  const length = 500 + 250 * Math.abs(way);
  let start = 0;
  const tick = (now) => {
    start ||= now;
    const t = clamp01((now - start) / length);
    const turned = way * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
    [cube, ...pcubes].forEach((el, n) => {
      const i = n === 0 ? project : n - 1;
      const raw = i - project - turned;
      const slot = raw - count * Math.round(raw / count);
      const far = Math.abs(slot);
      const opacity = n > 0 && i === project ? 0 : far < 1 ? 1 - 0.4 * far : Math.max(0, 1.6 - far);
      walls.get(el).forEach((wall) => { wall.style.opacity = opacity; });
      el.style.transform = `${onDrum(slot, PUSH_BACK)} rotateX(${n === 0 ? angle : 0}deg)`;
    });
    if (t < 1) spinFrame = requestAnimationFrame(tick);
    else finishSpin();
  };
  spinFrame = requestAnimationFrame(tick);
}

function turnDrum(dir) {
  finishSpin();
  if (pending || count < 2) return;
  const keepFocus = document.activeElement?.closest(".pcube") ? dir : 0;
  pending = { from: project, keepFocus };
  project = (project + dir + count) % count;
  away = -dir;
  cube.classList.add("is-away");
  hint.classList.add("is-done");
  drawCube();
  drawDrum();
  finishTimer = setTimeout(finishDrum, calmQuery.matches ? 0 : TURN_MS + 20);
}

// The arriving cube has landed: hand its place to the main cube without a visible change.
function finishDrum() {
  if (!pending) return;
  clearTimeout(finishTimer);
  const { keepFocus } = pending;
  pending = null;
  withoutAnimation(() => {
    away = 0;
    fillMainCube();
    cube.classList.remove("is-away");
    drawCube();
    drawDrum();
  });
  if (keepFocus) pcubes[(project + keepFocus + count) % count].querySelector("button").focus({ preventScroll: true });
}

/* ----- revolver spin -----
   Opening Projects is one movement on one clock: every cube rolls to its front face while the
   drum makes a fast lap through all projects, and both stop together where they started. */
const clamp01 = (n) => Math.min(1, Math.max(0, n));

const smooth = (n) => { const x = clamp01(n); return x * x * x * (x * (6 * x - 15) + 10); };
const LAP_END = SPIN.windUp + SPIN.lap;
const SPIN_END = LAP_END + SPIN.settle;
const CATCH = 0.35; // the spring grabs the drum this far before its place

// How far the drum has turned after t seconds. Position and speed are continuous throughout,
// so there is no moment where one movement stops and another one starts.
function drumAt(t) {
  if (t <= SPIN.windUp) return -SPIN.pullBack * (1 - Math.cos(Math.PI * Math.max(0, t) / SPIN.windUp)) / 2;
  if (t <= LAP_END) {
    const u = (t - SPIN.windUp) / SPIN.lap;
    const end = count - CATCH;
    return -SPIN.pullBack * (2 * u ** 3 - 3 * u ** 2 + 1)
      + end * (3 * u ** 2 - 2 * u ** 3)
      + SPIN.arrive * SPIN.lap * (u ** 3 - u ** 2);
  }
  const s = t - LAP_END;
  const decay = SPIN.damping * SPIN.stiffness;
  const wave = SPIN.stiffness * Math.sqrt(1 - SPIN.damping ** 2);
  const b = (SPIN.arrive - decay * CATCH) / wave;
  const spring = Math.exp(-decay * s) * (b * Math.sin(wave * s) - CATCH * Math.cos(wave * s));
  return count + spring * (1 - smooth((s - 0.55 * SPIN.settle) / (0.45 * SPIN.settle)));
}

// The main cube plays the current project, so that project's own cube stays hidden.
const isOwnDouble = (i, isMain) => !isMain && i === project;
const clearWalls = () => walls.forEach((list) => list.forEach((wall) => { wall.style.opacity = ""; }));

function spinAt(t) {
  const speed = (drumAt(t + 0.01) - drumAt(t - 0.01)) / 0.02;
  const ring = smooth((t - 0.08) / 0.4);             // the other cubes come in
  const back = ring * (1 - smooth((t - LAP_END) / 0.6)); // those behind the middle one leave
  const place = (el, i, isMain) => {
    const order = Math.abs(wrap(i - project));
    // Once the drum is caught, every next cube follows a little later than the one before it.
    const lag = SPIN.stagger * order * smooth((t - LAP_END) / 0.2);
    const raw = i - project - drumAt(t - lag);
    const slot = raw - count * Math.round(raw / count);
    const far = Math.abs(slot);
    const roll = smooth((t - 0.14 - 0.06 * order) / (LAP_END - 0.02));
    // Cubes trail behind the drum while it is fast and swing through when it stops.
    const trail = Math.max(-12, Math.min(12, speed * 1.8));
    const nod = t > SPIN.windUp ? (drumAt(t - lag - 0.05) - drumAt(t - lag)) * 9 * smooth((t - LAP_END + 0.1) / 0.2) : 0;
    const seen = far < 1 ? 1 - 0.4 * far : 0.6 - 0.2 * (far - 1);
    const beyond = clamp01((far - 1) / 0.5); // 0 up to the side places, 1 at the back
    // Set on the walls themselves: an inherited variable would restyle everything inside them each frame.
    const opacity = isOwnDouble(i, isMain) ? 0 : seen * (isMain ? 1 : ring + (back - ring) * beyond);
    walls.get(el).forEach((wall) => { wall.style.opacity = opacity; });
    el.style.transform = `${onDrum(slot, PUSH_BACK * roll, trail)} rotateX(${spinFrom + (angle - spinFrom) * roll + nod}deg)`;
  };
  place(cube, project, true);
  pcubes.forEach((el, i) => place(el, i, false));
  // The camera starts after the drum and comes home after it.
  const away = smooth((t - 0.12) / 0.6) * (1 - smooth((t - LAP_END + 0.12) / 0.9));
  setCamera(away);
}

function setCamera(away) {
  scene.style.transformOrigin = `50% 50% ${-radius}px`;
  scene.style.transform = `translateZ(${-SPIN.dolly * away}px) rotateX(${-SPIN.pitch * away}deg)`;
}

function startSpin(from) {
  spinFrom = from;
  root.classList.add("is-spinning");
  drawDrum();
  spinAt(0);
  let start = 0;
  let warmUp = 6; // let the browser paint the cubes once before the clock starts, or the first lap stutters
  const tick = (now) => {
    if (warmUp > 0) { warmUp -= 1; start = now; }
    const t = (now - start) / 1000;
    spinAt(t);
    // While the cubes only rock a little they can already be clicked.
    root.classList.toggle("is-settling", t > LAP_END + 0.4);
    if (t < SPIN_END) spinFrame = requestAnimationFrame(tick);
    else finishSpin();
  };
  spinFrame = requestAnimationFrame(tick);
}

const isSpinning = () => root.classList.contains("is-spinning");

// The lap is over (or a project was chosen mid-spin): settle in the final position.
function finishSpin() {
  if (!isSpinning()) return;
  cancelAnimationFrame(spinFrame);
  withoutAnimation(() => {
    if (glideTo !== null) {
      project = glideTo;
      glideTo = null;
      fillMainCube();
    }
    root.classList.remove("is-spinning", "is-settling", "is-gliding");
    clearWalls();
    setCamera(0);
    drawCube();
    drawDrum();
  });
}

// Leaving Projects mid-spin: carry on smoothly from wherever the cubes are right now.
function releaseSpin() {
  if (!isSpinning()) return;
  cancelAnimationFrame(spinFrame);
  glideTo = null;
  cube.getBoundingClientRect();
  root.classList.remove("is-spinning", "is-settling", "is-gliding");
    clearWalls();
  setCamera(0);
}

scene.addEventListener("click", (e) => {
  const hit = e.target.closest(".pcube__hit");
  if (hit) turnDrum(wrap(Number(hit.closest(".pcube").dataset.project) - project));
});

document.getElementById("dots").addEventListener("click", (e) => {
  const dot = e.target.closest(".dot");
  if (dot) goToProject(Number(dot.dataset.go));
});

/* On phones the projects are a strip, its dots follow the swipe */
const strip = document.querySelector(".strip ul");
const stripDots = Array.from(document.querySelectorAll(".strip .dot"));
const stripCards = Array.from(strip.children);
const markStrip = () => {
  const atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
  const x = (el) => Math.abs(el.offsetLeft - stripCards[0].offsetLeft - strip.scrollLeft);
  const nearest = stripCards.reduce((best, el, i) => (x(el) < x(stripCards[best]) ? i : best), 0);
  markDots(stripDots, atEnd ? count - 1 : nearest);
};
strip.addEventListener("scroll", markStrip, { passive: true });
markStrip();
document.querySelector(".strip .dots").addEventListener("click", (e) => {
  const dot = e.target.closest(".dot");
  if (!dot) return;
  strip.scrollTo({
    left: stripCards[dot.dataset.go].offsetLeft - stripCards[0].offsetLeft,
    behavior: calmQuery.matches ? "auto" : "smooth",
  });
});

/* ===== sections ===== */
function markTab(id) {
  tabs.forEach((tab) => {
    const active = tab.hash === `#${id}`;
    tab.classList.toggle("is-active", active);
    if (active) tab.setAttribute("aria-current", "true");
    else tab.removeAttribute("aria-current");
  });
}

const HINTS = {
  home: "Scroll or use the arrow keys to turn the cube",
  projects: "Swipe sideways, press ← → or click a cube to switch projects",
};
const seenHints = new Set();
function showHint(id) {
  const text = seenHints.has(id) ? "" : HINTS[id];
  hint.classList.toggle("is-done", !text);
  if (text) hint.textContent = text;
  seenHints.add(id);
}

function show(id) {
  if (id === "projects") finishSpin();
  else releaseSpin();
  finishDrum();
  const changed = current !== id;
  current = id;
  markTab(id);
  root.classList.toggle("on-projects", id === "projects");
  if (!isCube()) return;
  const from = angle;
  angle += ((ANGLE[id] - angle + 540) % 360 + 360) % 360 - 180; // shortest way round
  if (changed && id === "projects" && count > 2 && !calmQuery.matches) {
    startSpin(from);
  } else {
    drawCube();
    drawDrum();
  }
  if (changed || !seenHints.size) showHint(id);
  // Hidden faces stay visible through the glass but cannot be focused or clicked.
  faces.forEach((face) => { face.inert = face.id !== id; });
}

function go(id) {
  show(id);
  history.replaceState(null, "", `#${id}`);
}

function step(dir) {
  const next = ORDER.indexOf(current) + dir;
  if (next >= 0 && next < ORDER.length) go(ORDER[next]);
}

// Sideways means "next project" on Projects and "next section" everywhere else.
function sideways(dir) {
  if (current === "projects") turnDrum(dir);
  else step(dir);
}

/* ===== layout mode ===== */
function applyMode() {
  finishSpin();
  finishDrum();
  root.classList.toggle("is-cube", cubeQuery.matches);
  if (isCube()) {
    scrollTo(0, 0);
    show(current);
  } else {
    cube.style.transform = "";
    faces.forEach((face) => { face.inert = false; });
    document.getElementById(current).scrollIntoView({ behavior: "instant" });
  }
}
cubeQuery.addEventListener("change", applyMode);
addEventListener("resize", () => {
  if (!isCube()) return;
  finishSpin();
  measure();
  withoutAnimation(() => { drawCube(); drawDrum(); });
});

/* ===== input ===== */
document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || !isCube()) return;
  const id = link.hash.slice(1);
  if (!ORDER.includes(id)) return;
  e.preventDefault();
  go(id);
});

addEventListener("hashchange", () => {
  const id = fromHash();
  if (id) show(id);
});

/* Mouse wheel and trackpad. One swipe is one step: after the fingers leave the trackpad macOS
   keeps sending a fading tail of events for about a second, and that tail must not count. */
const swipe = { time: 0, axis: "", sum: 0, armed: true, lockedUntil: 0, peak: 0, last: 0 };
stage.addEventListener("wheel", (e) => {
  if (!isCube() || e.ctrlKey) return;
  const now = performance.now();
  if (now - swipe.time > 160) Object.assign(swipe, { axis: "", sum: 0, armed: true, peak: 0, last: 0 });
  swipe.time = now;

  // The direction is decided once per swipe, so a slightly diagonal one does not do both things.
  if (!swipe.axis) swipe.axis = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? "x" : "y";
  // Sideways belongs to the projects. Elsewhere it stays with the browser (back and forward).
  if (swipe.axis === "x" && current !== "projects") return;
  e.preventDefault();

  const unit = e.deltaMode === 1 ? 33 : 1; // some mice report lines instead of pixels
  const delta = (swipe.axis === "x" ? e.deltaX : e.deltaY) * unit;
  const size = Math.abs(delta);
  if (!swipe.armed) {
    // A new push: the movement grew again, or never faded (a wheel still turning, fingers still moving).
    const pushed = size > 12 && (size > swipe.last * 1.6 || size >= swipe.peak * 0.9);
    swipe.last = size;
    if (now < swipe.lockedUntil) { swipe.peak = Math.max(swipe.peak, size); return; }
    if (!pushed) return;
    Object.assign(swipe, { armed: true, sum: 0, peak: 0 });
  }
  swipe.sum += delta;
  swipe.peak = Math.max(swipe.peak, size);
  swipe.last = size;
  if (Math.abs(swipe.sum) < 30) return;
  const dir = Math.sign(swipe.sum);
  Object.assign(swipe, { armed: false, sum: 0, lockedUntil: now + TURN_MS + 50 });
  if (swipe.axis === "x") turnDrum(dir);
  else step(dir);
}, { passive: false });

addEventListener("keydown", (e) => {
  if (!isCube() || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "ArrowRight") sideways(1);
  else if (e.key === "ArrowLeft") sideways(-1);
  else if (e.key === "ArrowDown" || e.key === "PageDown") step(1);
  else if (e.key === "ArrowUp" || e.key === "PageUp") step(-1);
  else return;
  e.preventDefault();
});

let touch = null;
stage.addEventListener("touchstart", (e) => {
  touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
stage.addEventListener("touchend", (e) => {
  if (!touch || !isCube()) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
  if (Math.abs(dx) > Math.abs(dy)) sideways(dx < 0 ? 1 : -1);
  else step(dy < 0 ? 1 : -1);
}, { passive: true });

/* ===== scroll mode: highlight the section in view ===== */
const observer = new IntersectionObserver((entries) => {
  if (isCube()) return;
  entries.forEach((entry) => {
    if (entry.isIntersecting) { current = entry.target.id; markTab(current); }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
faces.forEach((face) => observer.observe(face));

/* ===== init ===== */
document.getElementById("year").textContent = new Date().getFullYear();
measure();
current = fromHash() || "home";
show(current);
// The sections were empty when the browser handled the #link, so scroll again.
if (!isCube() && fromHash()) document.getElementById(current).scrollIntoView({ behavior: "instant" });
// Enable the turn animation only after the first position is set.
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("is-ready")));
