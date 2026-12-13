"use strict";

const $ = (selector) => document.querySelector(selector);
const sections = Array.from(document.querySelectorAll("main > section"));
const years = Array.from(document.querySelectorAll(".years a"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const about = $("#about");
let active = -1;

$("#info").onclick = () => about.showModal();
about.onclick = (event) => {
  if (event.target === about) {
    const rect = about.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      about.close();
  }
};

// Нативная прокрутка работает и на высоких секциях, и при переходе по ссылке.
function syncEra() {
  const center = ($("header").getBoundingClientRect().bottom + $("nav").getBoundingClientRect().top) / 2;
  const index = sections.findLastIndex((section) => section.getBoundingClientRect().top <= center);
  if (index === active || index < 0) return;
  active = index;
  const era = sections[index].id;
  document.body.dataset.era = era;
  years.forEach((link, i) => {
    if (i + 1 === index) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
  $("#back").href = "#" + sections[(index + years.length) % sections.length].id;
  $("#forward").href = "#" + sections[(index + 1) % sections.length].id;
  $('meta[name="theme-color"]').content = getComputedStyle($("header")).backgroundColor;
  if (era !== "y2005") pauseTrack();
  if (era === "y2026") draw();
  clearTimeout(syncEra.chime);
  if (soundOn) syncEra.chime = setTimeout(() => tone(330 * 2 ** (index / 12), 0.12), 160);
}
window.addEventListener("scroll", syncEra, { passive: true });
window.addEventListener("resize", syncEra);
document.addEventListener("keydown", (e) => {
  if (
    about.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.target.closest("input,select,textarea,[contenteditable]")
  )
    return;
  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    $(e.key === "ArrowLeft" ? "#back" : "#forward").click();
  }
});

// Звук запускается только по действию пользователя.
const sound = $("#sound");
let audio,
  soundOn = false;
function tone(hz, duration, volume = 0.045, wave = "sine") {
  if (!soundOn || !hz || document.hidden) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = wave;
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.013);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(now + duration);
}
function toggleSound(on) {
  if (on) {
    audio ??= new AudioContext();
    audio.resume();
  } else pauseTrack();
  soundOn = on;
  sound.setAttribute("aria-pressed", on);
  sound.querySelector("span").textContent = on ? "Звук вкл." : "Звук выкл.";
}
sound.onclick = () => {
  toggleSound(!soundOn);
  tone(659, 0.18);
};

// Гостевая книга хранит только локальные записи. Пользовательский текст не вставляется в HTML.
let notes = [];
try {
  const saved = JSON.parse(localStorage.getItem("tm-notes"));
  if (Array.isArray(saved)) notes = saved.filter((x) => typeof x === "string").slice(-20);
} catch {
  /* Приватный режим, работаем без сохранения. */
}
function showNote(text) {
  const entry = document.createElement("p");
  const name = document.createElement("b");
  name.textContent = "Путешественник";
  entry.append(name, " пишет", document.createElement("br"), text);
  $("#entries").prepend(entry);
  $("#entries").scrollTop = 0;
}
notes.forEach(showNote);
$("#count").value = String(42 + notes.length).padStart(6, "0");
$("#guest").onsubmit = (e) => {
  e.preventDefault();
  const text = $("#msg").value.trim();
  if (!text) return;
  showNote(text);
  notes.push(text);
  notes = notes.slice(-20);
  try {
    localStorage.setItem("tm-notes", JSON.stringify(notes));
  } catch {}
  $("#count").value = String(Number($("#count").value) + 1).padStart(6, "0");
  $("#msg").value = "";
  tone(740, 0.12);
};

function choice(group, onSelect) {
  const buttons = document.querySelectorAll(group + " .choices button");
  buttons.forEach((button, i) =>
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.setAttribute("aria-pressed", b === button));
      onSelect(button, i);
      tone(420 + i * 90, 0.09);
    }),
  );
}
choice("#y2000", (button) => ($("#y2000").dataset.skin = button.dataset.skin));

// Три коротких авторских мелодии, синтезируемых прямо в браузере.
const tracks = [
  ["Dial-up Dreams", [0, 7, 12, 14, 16, 14, 12, 7, 5, 9, 12, 16, 14, 12, 9, 7], 220, 205],
  ["Pixel Summer", [4, 7, 11, 7, 12, 11, 7, 2, 4, 9, 12, 16, 14, 9, 7, 4], 247, 175],
  ["Night Online", [0, 3, 7, 10, 14, 10, 7, 3, -2, 2, 5, 9, 12, 9, 5, 2], 196, 250],
];
let track = 0,
  beat = 0,
  timer = null;
const play = $("#play");
for (let i = 0; i < 36; i++) {
  const bar = document.createElement("i");
  bar.style.height = 20 + 70 * Math.abs(Math.cos(i * 0.4) * Math.sin(i * 1.7)) + "%";
  bar.style.animationDelay = -i * 0.17 + "s";
  $("#bars").append(bar);
}
function pauseTrack() {
  clearInterval(timer);
  timer = null;
  play.textContent = "▶";
  play.setAttribute("aria-label", "Воспроизвести");
  play.setAttribute("aria-pressed", "false");
  $(".player").classList.remove("playing");
}
function playTrack() {
  toggleSound(true);
  const [, notes, base, speed] = tracks[track];
  function tick() {
    if (beat >= 32) {
      beat = 0;
      pauseTrack();
      return;
    }
    const n = beat % 16;
    tone(base * 2 ** (notes[n] / 12), 0.38, 0.065, "triangle");
    if (beat % 4 === 0) tone((base / 2) * 2 ** (notes[n] / 12), 0.62, 0.065);
    $("#progress").value = ++beat;
  }
  if (beat >= 32) beat = 0;
  play.textContent = "Ⅱ";
  play.setAttribute("aria-label", "Пауза");
  play.setAttribute("aria-pressed", "true");
  $(".player").classList.add("playing");
  tick();
  timer = setInterval(tick, speed);
}
play.onclick = () => (timer ? pauseTrack() : playTrack());
function changeTrack(delta) {
  const wasPlaying = !!timer;
  pauseTrack();
  track = (track + delta + tracks.length) % tracks.length;
  beat = $("#progress").value = 0;
  $("#track").textContent = "0" + (track + 1) + " / " + tracks[track][0];
  if (wasPlaying) playTrack();
}
$("#prev").onclick = () => changeTrack(-1);
$("#next").onclick = () => changeTrack(1);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseTrack();
});

$(".paper").onchange = () => {
  $("#done").value = "Готово " + document.querySelectorAll(".paper :checked").length + " из 3";
  tone(580, 0.1);
};
choice("#y2015", (button, i) => {
  $(".weather").dataset.day = i;
  $("#temp").textContent = ["+24°", "+18°", "+12°"][i];
  const wave = document.createElement("i");
  wave.className = "ripple";
  button.append(wave);
  setTimeout(() => wave.remove(), 550);
});
$("#blur").oninput = (e) => {
  $(".glass").style.setProperty("--blur", e.target.value + "px");
  $("#px").value = e.target.value + " px";
};

// Параметрические поверхности в трёх измерениях с перспективной проекцией.
const canvas = $("#sculpture");
const ctx = canvas.getContext("2d");
let shape = 0,
  frame;
function draw() {
  cancelAnimationFrame(frame);
  if (document.body.dataset.era !== "y2026") return;
  const t = reduced.matches ? 1 : performance.now() * 0.0005;
  const angle = t * 0.8;
  const sin = Math.sin,
    cos = Math.cos;
  ctx.clearRect(0, 0, 820, 500);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = ["#c7ff64", "#df98ff", "#64e8ff"][shape];
  for (let i = 0; i < 4200; i++) {
    const u = (Math.PI * 2 * (i % 100)) / 100;
    const v = (Math.PI * 2 * Math.floor(i / 100)) / 42;
    let x, y, z;
    if (shape === 0) {
      const r = 151 + 64 * cos(v);
      x = r * cos(u);
      y = r * sin(u);
      z = 64 * sin(v) + 34 * sin(3 * u + t * 2);
    } else if (shape === 1) {
      const r = 255 * Math.sqrt(i / 4200);
      const a = r * 0.026 + (i % 5) * 1.257 + sin(i * 343) * 0.25;
      x = r * cos(a);
      y = r * sin(a);
      z = 24 * cos(i * 124);
    } else {
      x = (u - Math.PI) * 90;
      y = (v - Math.PI) * 53;
      z = 60 * sin(u * 1.4 + t * 3) * cos(v * 0.75 + t);
    }
    const turn = shape === 2 ? 0.13 : angle;
    const X = x * cos(turn) - y * sin(turn);
    const Y = x * sin(turn) + y * cos(turn);
    const tilt = shape === 2 ? 1.05 : 0.9 + 0.35 * sin(t);
    const depth = Y * sin(tilt) + z * cos(tilt);
    const zoom = 850 / (850 - depth);
    ctx.globalAlpha = Math.max(0.19, Math.min(0.95, 0.53 + depth / 500));
    ctx.beginPath();
    ctx.arc(
      410 + X * zoom,
      225 + (Y * cos(tilt) - z * sin(tilt) + X * 0.18) * zoom,
      2.35 * zoom,
      0,
      2 * Math.PI,
    );
    ctx.fill();
  }
  if (!reduced.matches) frame = requestAnimationFrame(draw);
}
choice("#y2026", (_, i) => {
  shape = i;
  draw();
});
reduced.addEventListener("change", draw);

// Билет создаётся локально и не требует сервера.
const destination = $("#destination");
years.slice(0, -1).forEach((a) => destination.add(new Option(a.textContent, a.textContent)));
$("#save").onclick = async () => {
  await document.fonts.ready;
  const year = destination.value;
  const ticket = document.createElement("canvas");
  ticket.width = 1200;
  ticket.height = 660;
  const c = ticket.getContext("2d");
  const gradient = c.createLinearGradient(0, 0, 1200, 660);
  ["#cffffc", "#7ef7ed", "#a6b6ff", "#fbcbfc"].forEach((color, i) =>
    gradient.addColorStop(i / 3, color),
  );
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1200, 660);
  c.strokeStyle = c.fillStyle = "#031822";
  c.lineWidth = 4;
  c.strokeRect(24, 24, 1152, 612);
  c.font = "bold 42px monospace";
  c.fillText("TIME MACHINE     //     ОБРАТНЫЙ БИЛЕТ", 72, 110);
  c.setLineDash([17, 10]);
  c.beginPath();
  c.moveTo(72, 155);
  c.lineTo(1128, 155);
  c.stroke();
  c.font = "bold 134px Golos, sans-serif";
  c.fillText("2050  →  " + year, 72, 335);
  c.font = "38px Golos, sans-serif";
  c.fillText($("#y" + year + " h2").textContent, 72, 426);
  for (let x = 72; x < 1120; x += 16) c.fillRect(x, 495, 3 + Math.abs(Math.sin(x * year)) * 10, 80);
  const link = document.createElement("a");
  link.download = "Time-Machine-2050-" + year + ".png";
  link.href = ticket.toDataURL();
  link.click();
  tone(880, 0.25);
};
syncEra();
