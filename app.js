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
    document.querySelector("dialog[open]") ||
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
  $("#gameSound").textContent = on ? "Звук вкл." : "Звук выкл.";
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

// Музыкальный движок. Темп трека определяет также скорость ритм-игры.
const tracks = [
  ["Dial-up Dreams", 102, 220, [0, -5, -3, -7], [0, 7, 12, 15, 14, 12, 7, 3], "triangle"],
  ["Solar Pop", 126, 247, [0, 5, 7, 5], [4, 7, 11, 7, 12, 11, 7, 2], "sine"],
  ["Night Online", 86, 196, [0, -2, -5, -7], [0, 3, 7, 10, 14, 10, 7, 3], "triangle"],
  ["Disko.zip", 138, 165, [0, 3, 5, -2], [12, 0, 7, 0, 10, 7, 15, 14], "square"],
  ["Café 56K", 94, 262, [0, -3, 5, 7], [7, 11, 16, 14, 9, 14, 11, 4], "sine"],
  ["Turbo Mode", 156, 175, [0, 7, 5, 3], [0, 12, 7, 12, 3, 10, 14, 12], "triangle"],
];
let track = 0,
  beat = 0,
  timer = null,
  bus,
  analyser,
  noise,
  meterFrame;
const play = $("#play"),
  mix = [...document.querySelectorAll("#mix button")];
function setupBus() {
  if (bus) return;
  bus = audio.createGain();
  analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  bus.connect(analyser).connect(audio.destination);
  noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.14), audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
function musicStep(step, when) {
  if (!soundOn || document.hidden) return;
  setupBus();
  const [, bpm, root, chords, melody, wave] = tracks[track],
    d = 30 / bpm,
    base = root * 2 ** (chords[(step >> 3) % 4] / 12);
  function voice(f, duration, vol, type, drop = false) {
    const osc = type === "noise" ? audio.createBufferSource() : audio.createOscillator(),
      env = audio.createGain();
    if (type === "noise") {
      osc.buffer = noise;
    } else {
      osc.frequency.value = f;
      osc.type = type;
      if (drop) osc.frequency.exponentialRampToValueAtTime(43, when + 0.105);
    }
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vol, when + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(env).connect(bus);
    osc.start(when);
    osc.stop(when + duration + 0.01);
  }
  const enabled = (i) => mix[i].ariaPressed === "true";
  if (enabled(0)) {
    if (step % 4 === 0 || (track % 2 === 1 && step % 2 === 0)) voice(155, 0.28, 0.24, "sine", true);
    if (step % 4 === 2) voice(0, 0.14, 0.088, "noise");
    if (step % 2) voice(0, 0.047, 0.037, "noise");
  }
  if (enabled(1) && step % 2 === 0) voice(base / (step % 8 === 6 ? 2 : 4), d * 2.5, 0.145, "triangle");
  if (enabled(2) && step % 4 === 0)
    for (const n of [0, track === 1 || track === 4 ? 4 : 3, 7])
      voice(base * 2 ** (n / 12), d * 6, 0.034, "sine");
  if (enabled(3)) {
    const note = melody[(step + ((step >> 5) % 2) * 3) % 8] + (step % 32 >= 24 ? 12 : 0);
    voice(base * 2 ** (note / 12), d * 1.85, wave === "square" ? 0.024 : 0.085, wave);
  }
}
function drawMeter() {
  if (!timer) return;
  const spectrum = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(spectrum);
  [...$("#bars").children].forEach(
    (b, i) => (b.style.height = 5 + spectrum[Math.floor(1.5 ** (i / 3.1))] * 0.36 + "%"),
  );
  if (!reduced.matches) meterFrame = requestAnimationFrame(drawMeter);
}
for (let i = 0; i < 36; i++) {
  const bar = document.createElement("i");
  bar.style.height = 20 + 70 * Math.abs(Math.cos(i * 0.4) * Math.sin(i * 1.7)) + "%";
  $("#bars").append(bar);
}
function trackLabel() {
  $("#track").textContent = "0" + (track + 1) + " / " + tracks[track][0];
  $("#bpm").textContent = tracks[track][1] + " BPM";
  [...$("#playlist").children].forEach((btn, i) => (btn.ariaPressed = i === track));
}
function pauseTrack() {
  clearInterval(timer);
  timer = null;
  cancelAnimationFrame(meterFrame);
  play.textContent = "▶";
  play.setAttribute("aria-label", "Воспроизвести");
  play.ariaPressed = false;
  if (bus) {
    bus.disconnect();
    bus = null;
  }
}
function playTrack() {
  toggleSound(true);
  let next = audio.currentTime + 0.02;
  function tick() {
    while (next < audio.currentTime + 0.1) {
      if (beat >= 128) {
        beat = 0;
        track = (track + 1) % tracks.length;
        trackLabel();
      }
      next = Math.max(next, audio.currentTime);
      musicStep(beat, next);
      next += 30 / tracks[track][1];
      $("#progress").value = ++beat;
    }
  }
  play.textContent = "Ⅱ";
  play.setAttribute("aria-label", "Пауза");
  play.ariaPressed = true;
  tick();
  timer = setInterval(tick, 35);
  drawMeter();
}
function chooseTrack(i) {
  pauseTrack();
  beat = $("#progress").value = 0;
  track = i;
  trackLabel();
  playTrack();
}
tracks.forEach(([name], i) => {
  const btn = document.createElement("button");
  btn.textContent = name;
  btn.onclick = () => chooseTrack(i);
  $("#playlist").append(btn);
});
mix.forEach(
  (b) =>
    (b.onclick = () => {
      b.ariaPressed = b.ariaPressed !== "true";
      if (!mix.some((x) => x.ariaPressed === "true")) mix.forEach((x) => (x.ariaPressed = true));
    }),
);
trackLabel();
play.onclick = () => (timer ? pauseTrack() : playTrack());
$("#prev").onclick = () => chooseTrack((track + tracks.length - 1) % tracks.length);
$("#next").onclick = () => chooseTrack((track + 1) % tracks.length);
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

// Плавающая типографика и объёмные поверхности.
const canvas = $("#sculpture"),
  ctx = canvas.getContext("2d"),
  { sin, cos, PI } = Math;
let shape = 0,
  frame,
  rotation = 0,
  tilt = 0,
  drag = null,
  explosion = -10000,
  palette = 0,
  letters = [],
  word = "";
const palettes = [
  ["#bef851", "#38ffa6", "#fffde2"],
  ["#895aff", "#ff78df", "#ffde93"],
  ["#41a5ff", "#36fff6", "#f7e0ff"],
];
const artButtons = [...document.querySelectorAll("[data-shape]")];
function draw() {
  cancelAnimationFrame(frame);
  if (document.body.dataset.era !== "y2026" || document.querySelector("dialog[open]")) return;
  const t = reduced.matches ? 1 : performance.now() * 0.0005;
  const age = (performance.now() - explosion) / 1550;
  const power = age < 1 ? sin(age * PI) ** 0.55 : 0;
  const angle = rotation + (shape === 3 ? 0.08 * sin(t * 2) : shape === 2 ? 0.13 : t * 0.8);
  const pitch = tilt + (shape === 3 ? 0 : shape === 2 ? 1 : 0.9 + 0.3 * sin(t));
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, 820, 500);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4800; i++) {
    const u = (2 * PI * (i % 100)) / 100,
      v = (2 * PI * Math.floor(i / 100)) / 48;
    let x, y, z;
    if (shape === 0) {
      let r = 160 + 65 * cos(v);
      x = r * cos(u);
      y = r * sin(u);
      z = 65 * sin(v) + 44 * sin(3 * u + t * 2);
    }
    if (shape === 1) {
      let r = 252 * Math.sqrt(i / 4800),
        a = r * 0.026 + (i % 5) * 1.257 + sin(i * 343) * 0.27;
      x = r * cos(a);
      y = r * sin(a);
      z = 26 * cos(i * 124);
    }
    if (shape === 2) {
      x = (u - PI) * 92;
      y = (v - PI) * 56;
      z = 74 * sin(u * 1.4 + t * 3) * cos(v * 0.75 + t);
    }
    if (shape === 3) {
      [x, y] = letters[i % letters.length];
      z = sin(i * 345) * 21 + 16 * cos(x * 0.02 + t * 4);
    }
    x += power * 255 * sin(i * 25);
    y += power * 200 * cos(i * 133);
    z += power * 205 * sin(i * 13);
    const X = x * cos(angle) - y * sin(angle),
      Y = x * sin(angle) + y * cos(angle);
    const depth = Y * sin(pitch) + z * cos(pitch),
      zoom = 960 / (960 - depth);
    const px = 410 + X * zoom,
      py = 235 + (Y * cos(pitch) - z * sin(pitch) + X * (shape === 3 ? 0 : 0.14)) * zoom;
    ctx.fillStyle = palettes[palette][i % 17 === 0 ? 2 : depth > 20 ? 1 : 0];
    ctx.globalAlpha = Math.max(0.23, Math.min(0.93, 0.56 + depth / 540));
    const r = (shape === 3 ? 1.75 : 2.1) * zoom;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
    if (i % 4 === 0) {
      ctx.globalAlpha = 0.05;
      ctx.fillRect(px - 4 * r, py - 4 * r, 8 * r, 8 * r);
    }
  }
  if (!reduced.matches || power) frame = requestAnimationFrame(draw);
}
function rotateReset() {
  tilt = rotation = 0;
  draw();
}
choice("#y2026", (_, i) => {
  shape = i;
  palette = i;
  rotateReset();
});
$("#typeArt").onsubmit = (e) => {
  e.preventDefault();
  word = e.target.querySelector("input").value.trim().toUpperCase();
  if (!word) return;
  const map = document.createElement("canvas");
  map.width = 360;
  map.height = 120;
  const c = map.getContext("2d");
  c.font = "900 106px Golos, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(word, 180, 60, 335);
  const pixels = c.getImageData(0, 0, 360, 120).data,
    points = [];
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3] > 100)
      points.push([(((i / 4) % 360) - 180) * 2.12, (Math.floor(i / 1440) - 60) * 2.12]);
  if (!points.length) return;
  letters = Array.from({ length: 4800 }, (_, i) => points[Math.floor((i * points.length) / 4800)]);
  shape = 3;
  artButtons.forEach((b) => (b.ariaPressed = false));
  rotateReset();
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, rotation, tilt];
};
canvas.onpointermove = (e) => {
  if (drag) {
    rotation = drag[2] + (e.clientX - drag[0]) * 0.009;
    tilt = drag[3] + (e.clientY - drag[1]) * 0.009;
    draw();
  }
};
canvas.onlostpointercapture = () => {
  drag = null;
};
$("#blast").onclick = () => {
  explosion = performance.now() - 10;
  tone(134, 0.3);
  draw();
};
$("#color").onclick = () => {
  palette = (palette + 1) % 3;
  draw();
};
$("#shot").onclick = () => {
  const a = document.createElement("a");
  a.download = "Time-Machine-2026.png";
  a.href = canvas.toDataURL();
  a.click();
};
reduced.addEventListener("change", draw);
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", draw));
document.querySelectorAll("#swatches button").forEach(
  (b, i) =>
    (b.onclick = () => {
      $("#y2020").style.setProperty("--hue", i * 115 + "deg");
    }),
);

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
  ($("#tally").textContent === "8/8"
    ? ["#fffbc2", "#ffc348", "#fff6ab", "#ffa559"]
    : ["#cffffc", "#7ef7ed", "#a6b6ff", "#fbcbfc"]
  ).forEach((color, i) => gradient.addColorStop(i / 3, color));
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
  c.fillText($("#passenger").value.trim() || $("#y" + year + " h2").textContent, 72, 426, 730);
  c.font = "bold 30px Golos, sans-serif";
  c.fillText("Награды  " + $("#tally").textContent, 855, 426);
  for (let x = 72; x < 1120; x += 16) c.fillRect(x, 495, 3 + Math.abs(Math.sin(x * year)) * 10, 80);
  const link = document.createElement("a");
  link.download = "Time-Machine-2050-" + year + ".png";
  link.href = ticket.toDataURL();
  link.click();
  tone(880, 0.25);
};
syncEra();
