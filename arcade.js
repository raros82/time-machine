"use strict";
// Все автоматы используют одно поле 540 × 360. Рисуем также уменьшенные обложки игр.
(() => {
  const field = $("#field"),
    cabinet = $("#cabinet"),
    library = $("#library");
  let c = field.getContext("2d"),
    session,
    id,
    state = "off",
    animation,
    last,
    points,
    message,
    preview = false;
  const W = 540,
    H = 360,
    rand = (n) => Math.random() * n,
    clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const games = [
    [
      "1995",
      "Змейка",
      "Собери 5 яблок",
      "Стрелки или свайп. Проходи сквозь края экрана, но не задень свой хвост.",
      snake,
      5,
      "#c5f279",
    ],
    [
      "2000",
      "Неоновый отскок",
      "Разбей 10 блоков",
      "Веди платформу мышью, пальцем или стрелками. Попади краем, чтобы изменить угол отскока.",
      bricks,
      10,
      "#74fff8",
    ],
    [
      "2005",
      "Бит в бит",
      "Попади в 12 нот",
      "Нажимай D, F, J, K или касайся нужной дорожки, когда нота пересекает линию.",
      rhythm,
      12,
      "#ffbff7",
    ],
    [
      "2010",
      "Парные снимки",
      "Найди все 6 пар",
      "Открывай карточки по две. Чем меньше ходов, тем больше очков.",
      memory,
      6,
      "#ffd697",
    ],
    [
      "2015",
      "Бумажный рейс",
      "Пролети 4 ворот",
      "Клик, касание или пробел приподнимает самолётик. Не задень колонны и границы неба.",
      flight,
      4,
      "#ffda58",
    ],
    [
      "2020",
      "Ловец пузырей",
      "Лопни 15 пузырей",
      "Лови пузыри нужного цвета за 30 секунд. Ориентируйся по знаку в центре. Ошибка отнимает секунду.",
      bubbles,
      15,
      "#90faff",
    ],
    [
      "2026",
      "Сила притяжения",
      "Собери 12 звёзд",
      "Направляй ядро мышью, пальцем или стрелками. Собирай золотые звёзды. Пробел или кнопка импульса разрушает красные разломы и притягивает звёзды.",
      gravity,
      12,
      "#ceff89",
    ],
    [
      "2050",
      "Гипертрасса",
      "Пройди 8 порталов",
      "Веди корабль мышью, пальцем или стрелками к белому прицелу. Он станет зелёным при верном курсе. Три точных пролёта подряд вернут жизнь.",
      race,
      8,
      "#8affec",
    ],
  ];
  const pressed = new Set();
  let effects = [];
  function burst(x, y, color, n = 14) {
    if (reduced.matches) return;
    for (let i = 0; i < n; i++) {
      const angle = rand(PI * 2),
        speed = 38 + rand(130);
      effects.push({
        x,
        y,
        color,
        vx: cos(angle) * speed,
        vy: sin(angle) * speed,
        life: 0.28 + rand(0.3),
      });
    }
  }
  function particles(dt) {
    for (const p of effects) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 196 * dt;
      p.life -= dt;
      c.globalAlpha = clamp(p.life * 3, 0, 1);
      if (id >= 6) line(p.x, p.y, p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.color, 1.6);
      else box(p.x, p.y, 4, 4, p.color);
    }
    c.globalAlpha = 1;
    effects = effects.filter((p) => p.life > 0);
  }
  const scores = games.map(([year]) => {
    try {
      return Math.max(0, parseInt(localStorage.getItem("tm-best-" + year)) || 0);
    } catch {
      return 0;
    }
  });
  function box(x, y, w, h, color, r = 0) {
    c.fillStyle = color;
    if (!r) {
      c.fillRect(x, y, w, h);
      return;
    }
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function disk(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fill();
  }
  function poly(color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(...p[0]);
    p.slice(1).forEach((v) => c.lineTo(...v));
    c.closePath();
    c.fill();
  }
  function label(text, x, y, size, color = "white") {
    c.fillStyle = color;
    c.font = "bold " + size + "px Golos, Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y);
  }
  function bg(...cols) {
    const g = c.createLinearGradient(0, 0, 0, H);
    cols.forEach((s, i) => g.addColorStop(i / (cols.length - 1), s));
    box(0, 0, W, H, g);
  }
  function glow(x, y, r, col) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    disk(x, y, r, g);
  }
  function stars(t = 0) {
    for (let i = 0; i < 110; i++)
      disk(
        (i * i * 37.8 + i * 421) % W,
        (i * 113 + t * (1 + (i % 5)) * 6) % H,
        i % 7 === 1 ? 1.6 : 0.8,
        "#ffffffaf",
      );
  }
  function star(x, y, r, col) {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        d = i % 2 ? r * 0.32 : r;
      p.push([x + cos(a) * d, y + sin(a) * d]);
    }
    poly(col, ...p);
  }
  function hud(text) {
    if (!preview && message !== text) {
      message = text;
      $("#level").textContent = text;
    }
  }
  function axis() {
    return Number(pressed.has("ArrowRight")) - Number(pressed.has("ArrowLeft"));
  }
  function score(n = 1) {
    if (state !== "live") return;
    points += n;
    $("#score").textContent = points;
    const goal = games[id][5];
    if (points > scores[id]) {
      const award = scores[id] < goal && points >= goal;
      scores[id] = points;
      $("#high").textContent = points;
      try {
        localStorage.setItem("tm-best-" + games[id][0], points);
      } catch {}
      if (award && id < 8) {
        updateAlbum();
        $("#prize").textContent =
          earned() === 8 ? "★ 8/8 · Золотой билет открыт!" : "★ Награда за " + games[id][0] + " год!";
        $("#prize").classList.add("show");
        tone(988, 0.45);
        clearTimeout(score.timeout);
        score.timeout = setTimeout(() => $("#prize").classList.remove("show"), 2100);
      }
    }
  }
  function finish(reason) {
    if (state !== "live") return;
    state = "over";
    pauseTrack();
    tone(260, 0.32);
    overlay(reason + " · " + points, "Сыграть ещё");
  }
  function snake() {
    let body = [
        [10, 7],
        [9, 7],
        [8, 7],
        [7, 7],
        [6, 7],
        [6, 8],
        [6, 9],
        [6, 10],
        [5, 10],
        [4, 10],
        [3, 10],
      ],
      apple = [15, 7],
      dir = [1, 0],
      queue = [],
      clock = 0;
    const vectors = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    return {
      key(k) {
        const v = vectors[k],
          d = queue.at(-1) || dir;
        if (v && v[0] * d[0] + v[1] * d[1] === 0 && queue.length < 2) queue.push(v);
      },
      update(dt) {
        clock += dt;
        const speed = Math.max(0.083, 0.195 - points * 0.006);
        if (clock < speed) return;
        clock -= speed;
        dir = queue.shift() || dir;
        let x = (body[0][0] + dir[0] + 24) % 24,
          y = (body[0][1] + dir[1] + 16) % 16;
        const ate = x === apple[0] && y === apple[1];
        if (!ate) body.pop();
        if (body.some((p) => p[0] === x && p[1] === y)) return finish("Хвост пойман");
        body.unshift([x, y]);
        if (ate) {
          burst(x * 22.5 + 10, y * 22.5 + 10, "#ed4528");
          score();
          tone(500 + points * 22, 0.11);
          if (body.length === 384) return finish("Идеальный ход");
          do {
            apple = [Math.floor(rand(24)), Math.floor(rand(16))];
          } while (body.some((p) => p[0] === apple[0] && p[1] === apple[1]));
        }
        hud("Скорость " + Math.round((0.195 / speed) * 100) + "%");
      },
      paint() {
        box(0, 0, W, H, "#b5ce70");
        for (let i = 0; i < 384; i++) box((i % 24) * 22.5, Math.floor(i / 24) * 22.5, 21, 21, "#bfd87b");
        body.forEach(([x, y], i) => {
          box(x * 22.5, y * 22.5, 21, 21, i ? "#2c511f" : "#142c1b", 3);
          if (!i)
            for (let d of [-1, 1])
              disk(
                x * 22.5 + 10 + dir[0] * 5 + dir[1] * d * 5,
                y * 22.5 + 10 + dir[1] * 5 + dir[0] * d * 5,
                2.4,
                "white",
              );
        });
        const x = apple[0] * 22.5,
          y = apple[1] * 22.5;
        box(x, y + 4, 21, 17, "#b32d18", 5);
        box(x + 10, y - 2, 5, 8, "#22401e");
        box(x + 3, y + 7, 4, 4, "#ffdb8f");
      },
    };
  }
  function flight() {
    let t = 0,
      y = 180,
      vy = 0,
      gates = [
        { x: preview ? 260 : 490, y: 175 },
        { x: preview ? 486 : 716, y: 115 },
      ];
    let grace = 0.55;
    const day = Number($(".weather").dataset.day || 0);
    function jump() {
      grace = 0;
      vy = -224;
      tone(520, 0.09);
    }
    return {
      key(k) {
        if (k === "Space" || k === "ArrowUp") jump();
      },
      tap: jump,
      update(dt) {
        if ((grace -= dt) > 0) return;
        t += dt;
        vy += 642 * dt;
        y += vy * dt;
        if (y < 7 || y > 352) return finish("Посадка");
        hud(["Ясно", "Облачно", "Дождь"][day]);
        gates.forEach((g) => {
          g.x -= Math.min(205, 120 + points * 4) * dt;
          if (Math.abs(112 - g.x) < 32 && Math.abs(y - g.y) > 63) return finish("Посадка");
          if (!g.passed && g.x < 79) {
            g.passed = true;
            burst(112, y, "#fff591");
            score();
            tone(920, 0.12);
          }
          if (g.x < -32) {
            g.x += 452;
            g.y = 96 + rand(168);
            g.passed = false;
          }
        });
      },
      paint() {
        bg(
          ...[
            ["#38b4f5", "#a9f2ff"],
            ["#76a9ce", "#f3fcff"],
            ["#384d86", "#a5cde8"],
          ][day],
        );
        disk(430, 75, 42, "#ffe057");
        for (let i = 0; i < 5; i++) {
          let x = ((800 + i * 167 - ((t * 23) % 815)) % 815) - 130,
            h = 52 + (i % 3) * 29;
          for (let j = 0; j < 3; j++) disk(x + j * 24, h, j === 1 ? 30 : 19, "#ffffffc9");
        }
        for (let i = 0; i < 7; i++) {
          const x = i * 130 - 130 - ((t * 16) % 130);
          poly("#267eba", [x, H], [x + 100, 184 + (i % 2) * 45], [x + 245, H]);
          poly("#0e598c", [x + 100, 184 + (i % 2) * 45], [x + 245, H], [x + 128, H]);
        }
        for (const g of gates) {
          const x = g.x - 20;
          box(x, 0, 40, g.y - 70, "#533ac1");
          box(x, g.y + 70, 40, H - g.y - 70, "#533ac1");
          for (let h of [g.y - 82, g.y + 70]) box(x - 5, h, 50, 12, "#ffca35", 3);
        }
        if (day === 2)
          for (let i = 0; i < 85; i++) box((i * 157) % 540, (i * 77 + t * 415) % 360, 1, 14, "#fff8");
        c.save();
        c.translate(112, y);
        c.rotate(clamp(vy / 550, -0.45, 0.7));
        poly("#fa6237", [-28, -16], [32, 0], [-21, 17], [-12, 0]);
        poly("#fff", [-28, -16], [32, 0], [-10, 2]);
        poly("#ffb336", [-10, 2], [32, 0], [-20, 9]);
        c.restore();
      },
    };
  }
  function bubbles() {
    const cols = ["#67eeff", "#ff81cb", "#fed76d"],
      symbols = ["✦", "♥", "☀"];
    let left = 30,
      target = 0,
      rings = [];
    const items = Array.from({ length: 12 }, (_, i) => ({
      x: 67 + (i % 4) * 134,
      y: 80 + Math.floor(i / 4) * 102,
      k: i % 3,
    }));
    return {
      tap(x, y) {
        let item = items.find((b) => Math.hypot(b.x - x, b.y - y) < 45);
        if (!item) return;
        if (item.k !== target) {
          left = Math.max(0, left - 1);
          tone(120, 0.15);
          return;
        }
        rings.push({ ...item, r: 35 });
        item.y = Math.max(
          395,
          ...items.filter((b) => b !== item && Math.abs(b.x - item.x) < 60).map((b) => b.y + 89),
        );
        score();
        tone(520 + 120 * item.k, 0.14);
        if (points % 3 === 0) target = (target + 1) % 3;
      },
      update(dt) {
        left -= dt;
        hud(Math.max(0, Math.ceil(left)) + " с · " + symbols[target]);
        if (left <= 0) return finish("Время вышло");
        for (let i = 0; i < items.length; i++) {
          let b = items[i];
          b.y -= dt * (55 + (i % 4) * 3 + points * 0.42);
          b.x = 67 + (i % 4) * 134 + sin(left * 2 + i) * 17;
          if (b.y < -38)
            b.y = Math.max(
              395,
              ...items.filter((v) => v !== b && Math.abs(v.x - b.x) < 60).map((v) => v.y + 89),
            );
        }
        rings = rings.filter((r) => (r.r += dt * 170) < 85);
      },
      paint() {
        bg("#160e4e", "#432581");
        glow(400, 210, 245, "#7f45ef");
        glow(60, 80, 196, "#008eff");
        items.forEach(({ x, y, k }) => {
          const g = c.createRadialGradient(x - 12, y - 14, 1, x, y, 41);
          g.addColorStop(0, "#ffffffbf");
          g.addColorStop(0.35, cols[k] + "4a");
          g.addColorStop(0.8, cols[k] + "86");
          g.addColorStop(1, cols[k]);
          disk(x, y, 40, g);
          disk(x - 15, y - 18, 6, "#ffffffda");
          label(symbols[k], x, y + 2, 27, "#fff");
        });
        rings.forEach((b) => {
          c.strokeStyle = cols[b.k];
          c.lineWidth = 2;
          c.beginPath();
          c.arc(b.x, b.y, b.r, 0, PI * 2);
          c.stroke();
        });
        box(180, 5, 180, 42, "#1e1142ef", 22);
        label("Лови   " + symbols[target], 270, 26, 22, cols[target]);
      },
    };
  }

  // Общие функции для трёх космических игр.
  const TAU = PI * 2;
  const skies = {};
  function backdrop(key, x = 0, y = 0) {
    const sky = skies[key];
    if (sky?.naturalWidth) c.drawImage(sky, -12 + x, -8 + y, 564, 376);
    else {
      bg("#050919", "#161336");
      stars();
    }
  }
  function line(x, y, a, b, col, w = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function ring(x, y, r, col, w = 1, start = 0, end = TAU) {
    c.beginPath();
    c.arc(x, y, r, start, end);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function flare(x, y, r, col) {
    c.save();
    c.globalCompositeOperation = "lighter";
    glow(x, y, r, col + "af");
    c.translate(x, y);
    c.scale(1, 0.052);
    glow(0, 0, r * 1.9, col);
    c.restore();
  }
  function readout(text, x, y, size = 10, color = "#eef8ff", align = "left") {
    c.fillStyle = color;
    c.font = "bold " + size + "px monospace";
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(text, x, y);
  }
  function sweep(f1, f2, duration, amp = 0.05, type = "sine") {
    if (!soundOn || document.hidden || preview) return;
    const now = audio.currentTime,
      osc = audio.createOscillator(),
      env = audio.createGain();
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + duration);
    osc.type = type;
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env).connect(audio.destination);
    osc.start();
    osc.stop(now + duration + 0.01);
  }
  function vignette(col) {
    const shade = c.createRadialGradient(270, 178, 130, 270, 178, 328);
    shade.addColorStop(0, "#01031600");
    shade.addColorStop(1, col);
    box(0, 0, W, H, shade);
  }
  function vertical() {
    return +pressed.has("ArrowDown") - +pressed.has("ArrowUp");
  }

  // Гравитация. Жёлтые искры движутся по спирали, импульс разбивает разломы в радиусе действия.
  function gravity() {
    let x = 270,
      y = 180,
      tx = x,
      ty = y,
      t = 0,
      lives = 3,
      safe = 1,
      charge = 1,
      wave = null,
      spawn = 1.65,
      chain = 0,
      streak = 0,
      level = 1,
      flash = 0;
    const gems = [],
      danger = [],
      trail = [];
    function gem(a, b) {
      gems.push({ x: a, y: b, p: rand(TAU), vx: 0, vy: 0 });
    }
    for (let i = 0; i < 13; i++) {
      let a = i * 2.4,
        r = 95 + (64 * (i % 3)) / 2;
      gem(270 + 1.44 * cos(a) * r, 180 + sin(a) * r * 0.88);
    }
    function hazard(a, b, vx, vy, r) {
      danger.push({ x: a, y: b, vx, vy, r, angle: rand(TAU), twist: rand(2) + 1 });
    }
    hazard(96, 90, 24, 11, 14);
    hazard(443, 270, -26, -14, 16);
    function pulse() {
      if (charge < 1 || state !== "live") return;
      charge = 0;
      wave = { x, y, r: 0 };
      safe = Math.max(safe, 0.68);
      sweep(335, 37, 0.63, 0.12);
      burst(x, y, "#8aefff", 13);
    }
    function move(a, b) {
      tx = clamp(a, 13, 527);
      ty = clamp(b, 14, 346);
    }
    return {
      tap: move,
      move,
      key(k) {
        if (k === "Space") pulse();
      },
      update(dt) {
        t += dt;
        safe -= dt;
        streak -= dt;
        spawn -= dt;
        flash -= dt;
        charge = Math.min(1, charge + dt * 0.17);
        const next = 1 + Math.floor(points / 12);
        if (next !== level) {
          level = next;
          charge = 1;
          lives = Math.min(3, lives + 1);
          sweep(222, 1230, 0.45);
        }
        if (axis() || vertical()) move(tx + axis() * dt * 307, ty + vertical() * dt * 307);
        const speed = Math.min(1, dt * 11, (dt * 407) / (Math.hypot(tx - x, ty - y) || 1));
        x += (tx - x) * speed;
        y += (ty - y) * speed;
        if (!trail.length || Math.hypot(x - trail[0].x, y - trail[0].y) > 2) trail.unshift({ x, y });
        if (trail.length > 30) trail.pop();
        if (wave) {
          wave.r += dt * 330;
          if (wave.r > 203) wave = null;
        }
        for (const p of gems) {
          const dx = x - p.x,
            dy = y - p.y,
            d = Math.hypot(dx, dy);
          const force = wave && Math.hypot(p.x - wave.x, p.y - wave.y) < wave.r;
          if (d < 69 || force) {
            p.vx += (dx * 23 - dy * 11) * dt;
            p.vy += (dy * 23 + dx * 11) * dt;
          } else {
            p.vx += cos(t + p.p) * dt * 6;
            p.vy += sin(t + p.p) * dt * 6;
          }
          p.vx *= 1 - 3 * dt;
          p.vy *= 1 - 3 * dt;
          p.x = clamp(p.x + dt * p.vx, 18, 522);
          p.y = clamp(p.y + dt * p.vy, 22, 334);
          if (d < 22) {
            chain = streak > 0 ? chain + 1 : 1;
            streak = 1.6;
            score();
            charge = Math.min(1, charge + 0.055);
            burst(p.x, p.y, "#ffe8a9", 8);
            tone(372 * 2 ** ((chain % 9) / 9), 0.24, 0.08);
            do {
              p.x = 24 + rand(490);
              p.y = 30 + rand(295);
            } while (Math.hypot(p.x - x, p.y - y) < 98);
            p.vx = p.vy = 0;
          }
        }
        if (spawn < 0) {
          const a = rand(TAU),
            u = 270 + 330 * cos(a),
            v = 180 + 245 * sin(a);
          const s = 65 + rand(26) + Math.min(90, level * 10),
            dir = Math.atan2(y - v, x - u);
          hazard(u, v, s * cos(dir), s * sin(dir), 10 + rand(7));
          spawn = Math.max(0.45, 1.75 - level * 0.146);
        }
        for (let i = danger.length - 1; i >= 0; i--) {
          const p = danger[i];
          p.x += dt * p.vx;
          p.y += dt * p.vy;
          p.angle += dt * p.twist;
          const hit = Math.hypot(x - p.x, y - p.y) < p.r + 13;
          if (wave && Math.hypot(p.x - wave.x, p.y - wave.y) < wave.r + p.r) {
            burst(p.x, p.y, "#ff558c", 19);
            danger.splice(i, 1);
            tone(240, 0.22);
          } else if (hit && safe <= 0) {
            safe = 1.55;
            flash = 0.4;
            chain = 0;
            lives--;
            danger.splice(i, 1);
            sweep(164, 48, 0.44, 0.09, "triangle");
            if (lives <= 0) return finish("Ядро погасло");
          } else if (p.x < -92 || p.x > 632 || p.y < -92 || p.y > 452) danger.splice(i, 1);
        }
        hud("♥".repeat(lives) + " · Волна " + level);
      },
      paint() {
        c.save();
        backdrop("nebula", (270 - x) * 0.029, (180 - y) * 0.038);
        box(0, 0, W, H, "#06041833");
        c.globalCompositeOperation = "lighter";
        for (let j = 0; j < 135; j++) {
          const a = j * 2.4 + t * 0.16,
            r = (j * 37.3 + t * 9) % 336;
          const xx = x + r * cos(a),
            yy = y + r * sin(a);
          box(xx, yy, 1.1, 1.1, "#c8daff8f");
        }
        for (let i = trail.length - 1; i >= 0; i--)
          disk(trail[i].x, trail[i].y, 12 - i * 0.37, "#4e65ee1c");
        for (let p of gems) {
          const k = 1 + 0.18 * cos(p.p + t * 3);
          if (Math.hypot(p.x - x, p.y - y) < 72) line(x, y, p.x, p.y, "#9cf6ff9e", 1);
          glow(p.x, p.y, 20 * k, "#ff9e357d");
          star(p.x, p.y, 10 * k, "#ffbd4b");
          star(p.x, p.y, 6 * k, "#fff5b9");
          ring(p.x, p.y, 9 * k, "#ffd77e88", 0.7);
        }
        c.globalCompositeOperation = "source-over";
        for (let p of danger) {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(Math.atan2(p.vy, p.vx));
          const r = p.r;
          poly("#fa34666a", [-r * 4, 0], [0, -r * 0.7], [0, r * 0.7]);
          line(-r * 3, 0, 0, 0, "#ffafde9f", 1.5);
          glow(0, 0, r * 2.4, "#ff1867be");
          c.rotate(p.angle);
          for (let i = 0; i < 8; i++) {
            c.rotate(PI / 4);
            poly(
              i % 2 ? "#c71d51" : "#fe3674",
              [r * 1.38, 0],
              [r * 0.45, r * 0.6],
              [0, 0],
              [r * 0.72, -r * 0.37],
            );
            line(r * 0.5, r * 0.25, r * 1.3, 0, "#ffb9c4", 1.1);
          }
          disk(0, 0, r * 0.58, "#370422");
          ring(0, 0, r * 0.58, "#ff97ab", 1.2);
          star(0, 0, r * 0.53, "#ffb1b1");
          c.restore();
        }
        const ready = charge >= 1;
        if (!preview && id === 6) {
          const control = $("#touch button");
          const text = ready ? "✦ Импульс" : "Заряд " + Math.floor(100 * charge) + "%";
          if (control && control.textContent !== text) {
            control.textContent = text;
            control.style.setProperty("--charge", Math.floor(100 * charge) + "%");
            control.setAttribute("aria-disabled", String(!ready));
          }
        }
        c.save();
        c.translate(x, y);
        c.rotate(-0.32);
        for (let j = 0; j < 24; j++) {
          const radius = 26 + j * 1.18;
          c.save();
          c.scale(1, 0.21 + j * 0.004);
          ring(
            0,
            0,
            radius,
            j % 4 ? "#a44bff80" : "#94daffad",
            j % 3 ? 1.3 : 0.7,
            t + j * 3,
            t + j * 3 + 4.3,
          );
          c.restore();
        }
        c.restore();
        glow(x, y, 78, "#5a25ebc9");
        glow(x, y, 44, "#45f6ffbd");
        c.save();
        c.translate(x, y);
        for (let i = 0; i < 6; i++) {
          c.rotate(PI / 3);
          ring(0, 0, 29 + sin(t * 4) * 2, ready ? "#b2fffe" : "#9284d9", 1.4, t, t + 0.65);
          for (let j = 0; j < 32; j++) {
            const a = j * 0.089 + t * 1.7,
              r = 19 + j * j * 0.052;
            disk(cos(a) * r, sin(a) * r, 1.32 - j * 0.032, j % 3 ? "#8fddffaa" : "#e7d0ff");
          }
        }
        c.rotate(-0.36);
        c.scale(1, 0.32);
        for (let i = 0; i < 6; i++) ring(0, 0, 31 + i * 2, "#8bfbff9c", 0.9);
        c.restore();
        disk(x, y, 16, "#010015");
        ring(x, y, 17, "#c8ffff", 2.2);
        ring(x, y, 20, "#b9a4ff", 1.4, t * 0.9, t * 0.9 + 3);
        flare(x - 13, y - 9, 10, "#8beaff");
        c.save();
        c.translate(x, y);
        c.rotate(-0.32);
        c.scale(1, 0.18);
        ring(0, 0, 32, "#aeaffe", 3, 0, PI);
        ring(0, 0, 34, "#f4faff", 1.5, 0, PI);
        c.restore();
        if (safe > 0) ring(x, y, 36, "#86f5fa85", 1);
        if (wave) {
          c.globalAlpha = 1 - wave.r / 215;
          ring(wave.x, wave.y, wave.r, "#82fffa", 5);
          ring(wave.x, wave.y, wave.r * 0.93, "#e2ffff", 1);
          c.globalAlpha = 1;
        }
        vignette(flash > 0 ? "#ed004bda" : "#0500169c");
        if (!preview) {
          box(12, 325, 151, 24, "#08091dcc", 9);
          readout("ИМПУЛЬС", 21, 337, 11, "#d0fcff");
          box(81, 334, 72, 5, "#383753", 3);
          box(81, 334, 72 * charge, 5, ready ? "#82fff9" : "#b89eff", 3);
          if (streak > 0 && chain > 1) readout("СЕРИЯ ×" + chain, 523, 337, 14, "#ffe2a0", "right");
        }
        c.restore();
      },
    };
  }

  // Корпус корабля задан в локальных 3D-координатах. Камера смотрит вслед кораблю.
  function starship(x, y, roll, pitch, t, boost, scale = 1) {
    const faces = [];
    function project([a, b, z]) {
      const py = b * cos(pitch) + z * sin(pitch),
        pz = z * cos(pitch) - b * sin(pitch);
      const k = (scale * 180) / (180 + pz);
      return [x + k * (a * cos(roll) - py * sin(roll)), y + k * (a * sin(roll) + py * cos(roll)), pz];
    }
    function face(col, ...verts) {
      const p = verts.map(project);
      faces.push([p.reduce((s, v) => s + v[2], 0) / p.length, col, p]);
    }
    for (let s of [-1, 1]) {
      const l = s < 0;
      const wing = [s * 47, 3, -16],
        tip = [s * 42, -4, -31],
        base = [s * 8, -6, 21],
        root = [s * 10, 5, -21];
      face(l ? "#d5eafa" : "#687591", base, wing, [s * 20, 0, 12]);
      face(l ? "#6b86a5" : "#3e4a70", base, wing, root);
      face("#111f36", wing, root, tip);
      face("#3af7ff", [s * 46, 3, -16], [s * 40, 3, -17], tip);
      face(l ? "#fff2c2" : "#b9daef", [s * 8, -3, 17], [s * 32, 0, -14], [s * 24, -3, -16]);
      face("#101d32", [s * 7, -1, 43], root, [0, 8, -20], [0, 0, 54]);
      face(l ? "#f7f3ef" : "#7785a2", [0, 0, 54], [s * 13, 0, -17], [0, -12, 1]);
      face(l ? "#647594" : "#2f3a56", [0, -12, 1], [s * 13, 0, -17], [0, -6, -28]);
      face("#142840", [0, -5, 37], [s * 6, -8, 4], [0, -14, 6]);
      face("#57cfe9", [0, -14, 6], [s * 5, -8, 6], [0, -10, 0]);
      face(l ? "#ef914a" : "#a33f24", [s * 7, -7, -8], [s * 15, -21, -23], [s * 12, 1, -22]);
      face("#182238", [s * 15, -21, -23], [s * 17, -19, -24], [s * 12, 1, -22]);
      face("#071731", [s * 14, 2, -19], [0, -6, -28], [0, 8, -20]);
      // Внешняя консоль, гребень крыла и корпус двигателя
      face(l ? "#d4edff" : "#6d81ae", [s * 18, 0, 17], [s * 50, 1, -17], [s * 35, -6, -10]);
      face("#222c48", [s * 18, 0, 17], [s * 35, -6, -10], [s * 17, -8, -17]);
      face(
        l ? "#96b6ce" : "#7386aa",
        [s * 35, -6, -10],
        [s * 50, 1, -17],
        [s * 36, 0, -21],
        [s * 17, -8, -17],
      );
      face("#294365", [s * 35, -6, -10], [s * 52, -11, -19], [s * 50, 1, -17]);
      face("#ff8d43", [s * 50, -3, -17], [s * 52, -11, -19], [s * 48, -3, -15]);
      face("#e1edff", [s * 13, -5, 16], [s * 21, -2, 4], [s * 21, -3, -24], [s * 11, -7, -27]);
      face(
        l ? "#f6d4c6" : "#889aba",
        [s * 16, -7, 9],
        [s * 27, 1, 0],
        [s * 27, 1, -21],
        [s * 18, -5, -24],
      );
      face("#24374f", [s * 19, -3, -24], [s * 27, 1, -21], [s * 23, 6, -26], [s * 11, 5, -30]);
      face("#384866", [s * 9, -3, 1], [s * 13, -18, -24], [s * 17, -1, -27]);
      face("#ee8f55", [s * 10, -5, -14], [s * 13, -18, -24], [s * 14, -15, -25], [s * 12, -5, -18]);
    }
    for (const [, col, p] of faces.sort((a, b) => b[0] - a[0])) {
      poly(col, ...p);
      c.lineWidth = 0.42;
      c.strokeStyle = col;
      c.stroke();
    }
    for (const s of [-1, 1]) {
      const led = (a, b, col, w) => line(...project(a).slice(0, 2), ...project(b).slice(0, 2), col, w);
      led([s * 13, -18, -24], [s * 17, -1, -27], "#bad9fe", 0.8);
      led([s * 23, 1, -23], [s * 45, 1, -18], "#091428", 3.3);
      led([s * 25, 1, -23], [s * 44, 1, -18], "#6cdeff", 0.9);
      led([s * 32, -2, -16], [s * 45, -4, -17], "#e1ecfc", 0.7);
      const [wx, wy] = project([s * 51, -10, -19]);
      flare(wx, wy, 6, s > 0 ? "#32fafe" : "#ff3a1c");
      const [a, b] = project([s * 9, 1, -30]);
      const [u, v] = project([s * 22, 1, -26]);
      line(a, b, u, v, "#02111e", 11);
      line(a, b, u, v, "#375275", 8);
      line(a, b, u, v, "#00c2ff", 5);
      line(a, b, u, v, "#dcffff", 2);
      for (let i = 0; i < 4; i++)
        led([s * (11 + 3 * i), -2, -29 + i], [s * (11 + 3 * i), 4, -29 + i], "#005796", 0.62);
      c.save();
      c.translate((a + u) * 0.5, (b + v) * 0.5);
      c.rotate(roll * 0.47);
      c.globalCompositeOperation = "lighter";
      const len = scale * (42 + sin(t * 68) * 5 + boost * 45);
      const grad = c.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, "#7bffff");
      grad.addColorStop(0.19, "#1287ff9c");
      grad.addColorStop(1, "#2030ff00");
      poly(grad, [-6, 0], [6, 0], [s * 8, len]);
      glow(0, 0, 19, "#1ccfff");
      c.restore();
    }
  }
  function paintGate(x, y, r, t, lit, col, near) {
    c.save();
    c.translate(x, y);
    c.rotate(t * 0.26);
    c.globalAlpha = near ? 1 : 0.62;
    c.globalCompositeOperation = "lighter";
    for (let j = 0; j < 4; j++)
      ring(0, 0, r, col + ["12", "24", "77", "df"][j], r * [0.42, 0.22, 0.095, 0.033][j]);
    c.globalCompositeOperation = "source-over";
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      ring(0, 0, r * 1.114, "#101d38", r * 0.118, a, a + 0.485);
      ring(0, 0, r * 1.158, i % 3 ? "#8594ac" : "#e6e4d6", r * 0.023, a, a + 0.45);
      ring(0, 0, r * 1.1, col, r * 0.034, a + 0.04, a + 0.18);
      ring(0, 0, r * 0.911, col + "ac", r * 0.018, a + t * 0.32, a + t * 0.32 + 0.27);
      if (i % 3 === 0) {
        const px = r * 1.105 * cos(a),
          py = r * 1.105 * sin(a);
        flare(px, py, r * 0.27, col);
        disk(px, py, r * 0.031, "#fff");
      }
    }
    ring(0, 0, r, lit ? "white" : col, r * 0.04);
    if (lit) disk(0, 0, r * 0.9, col + "18");
    c.restore();
  }
  function race() {
    let x = 270,
      y = 231,
      tx = x,
      ty = y,
      vx = 0,
      vy = 0,
      t = 0,
      stage = 0,
      lives = 3,
      combo = 0,
      progress = 0.28,
      boost = 0,
      damage = 0,
      prevGate;
    const lanes = [
      [270, 190],
      [407, 121],
      [244, 92],
      [120, 213],
      [262, 251],
      [411, 207],
      [310, 106],
      [146, 129],
    ];
    const gates = lanes.map(([x, y]) => ({ x, y }));
    function move(a, b) {
      tx = clamp(a, 51, 489);
      ty = clamp(b, 54, 291);
    }
    function view(p, z) {
      const size = 1 / (1 + 1.65 * z);
      return [
        270 + (p.x - 270) * size - (x - 270) * (1 - size) * 0.21,
        160 + (p.y - 160) * size - (y - 160) * (1 - size) * 0.2,
        size,
      ];
    }
    return {
      tap: move,
      move,
      update(dt) {
        t += dt;
        boost = Math.max(0, boost - dt * 1.55);
        damage = Math.max(0, damage - dt * 2);
        if (axis() || vertical()) move(tx + axis() * dt * 330, ty + vertical() * dt * 285);
        vx += (clamp((tx - x) * 12, -465, 465) - vx) * dt * 18;
        vy += (clamp((ty - y) * 12, -425, 425) - vy) * dt * 18;
        x += vx * dt;
        y += vy * dt;
        progress += dt * Math.min(1.17, 0.53 + 0.027 * stage);
        if (progress >= 1) {
          const target = gates.shift(),
            d = Math.hypot(x - target.x, y - target.y);
          prevGate = target;
          if (d < 66) {
            score();
            combo = d < 30 ? combo + 1 : 0;
            boost = combo > 0 ? 1 : 0.57;
            if (combo > 0 && combo % 3 === 0) lives = Math.min(3, lives + 1);
            burst(x, y, "#7dfaff", 18);
            sweep(160, 830 + combo * 35, 0.32, 0.055);
          } else {
            damage = 1;
            combo = 0;
            lives--;
            sweep(170, 40, 0.39, 0.1, "triangle");
            if (!lives) return finish("Связь потеряна");
          }
          let p;
          do {
            p = { x: 85 + rand(370), y: 78 + rand(194) };
          } while (Math.hypot(p.x - gates.at(-1).x, p.y - gates.at(-1).y) > 265);
          gates.push(p);
          stage++;
          progress -= 1;
        }
        hud("♥".repeat(lives) + " · " + Math.round(285 + stage * 21 + boost * 110) + " км/ч");
      },
      paint() {
        c.save();
        backdrop("orbit", (270 - x) * 0.047, (150 - y) * 0.04);
        const dist = preview || state === "ready" ? 0.77 : progress;
        const col = stage % 12 < 4 ? "#45ebff" : stage % 12 < 8 ? "#ffaf42" : "#cd81ff";
        const [gx, gy, scale] = view(gates[0], 1 - dist),
          aligned = Math.hypot(x - gates[0].x, y - gates[0].y) < 66;
        const f = 270 - (x - 270) * 0.18,
          g = 155 - (y - 170) * 0.12;
        if (!reduced.matches || preview)
          for (let i = 0; i < 112; i++) {
            const d = (i * 0.618 + stage + dist) % 1,
              a = i * 68.29,
              r = 44 + d * d * 325,
              l = 1 + d * d * (12 + boost * 60);
            line(
              f + r * cos(a),
              g + r * sin(a),
              f + (r + l) * cos(a),
              g + (r + l) * sin(a),
              i % 4 ? "#ddfaff6b" : "#56faffaa",
              0.3 + d * 0.9,
            );
          }
        if (!preview)
          for (let i = 2; i > 0; i--) {
            const [a, b, k] = view(gates[i], i + 1 - dist);
            paintGate(a, b, k * 75, t * 0.7, false, "#849dca", false);
          }
        paintGate(gx, gy, scale * 75, t, aligned, col, true);
        if (prevGate && dist < 0.45) {
          c.globalAlpha = 1 - dist / 0.45;
          ring(prevGate.x, prevGate.y, 76 + dist * 780, damage > 0 ? "#ff5454" : col, 5);
          c.globalAlpha = 1;
        }
        if (!preview) {
          const px = gates[0].x,
            py = gates[0].y;
          c.setLineDash([2, 5]);
          line(x, y, px, py, "#f4feff99", 1.4);
          c.setLineDash([]);
          for (let j = 0; j < 4; j++)
            ring(
              px,
              py,
              14,
              aligned ? "#aaffb5" : "#ffffff",
              1.8,
              (j * PI) / 2 + 0.2,
              (j * PI) / 2 + 1.33,
            );
          disk(px, py, 2, "white");
        }
        starship(
          x,
          y,
          clamp(vx * 0.00165, -0.73, 0.73),
          -0.37 + vy * 0.00054,
          t,
          boost,
          preview ? 1.2 : 0.92,
        );
        vignette(damage > 0 ? "#e12351c9" : boost > 0.48 ? "#29d6ff8c" : "#020716bf");
        if (!preview) {
          if (aligned) {
            for (let i = 0; i < 2; i++) {
              const a = i * PI + 0.5;
              ring(x, y, 44, "#9dffe5d1", 1.4, a, a + 2.1);
            }
          }
          box(14, 13, 145, 26, "#010821bf", 8);
          readout("СЕКТОР  " + String(1 + Math.floor(stage / 8)).padStart(2, "0"), 26, 26, 12);
          for (let i = 0; i < 8; i++) box(18 + i * 17, 46, 14, 3, i < stage % 8 ? col : "#d4ebff55");
          if (combo > 0) readout("ТОЧНО ×" + combo, 519, 25, 13, col, "right");
          if (damage > 0.23) label("Мимо", 270, 303, 17, "#ffb5b4");
        }
        c.restore();
      },
    };
  }

  function bricks() {
    let x = 270,
      y = 261,
      vx = 134,
      vy = -225,
      pad = 270,
      lives = 3,
      level = 1,
      wait = 0.45,
      t = 0;
    const colors = ["#ff4289", "#ffaf28", "#fdff52", "#5fffa7", "#5bddff"];
    const wall = () =>
      Array.from({ length: 45 }, (_, i) => [
        10 + (i % 9) * 58,
        32 + Math.floor(i / 9) * 26,
        Math.floor(i / 9),
      ]);
    let blocks = wall();
    return {
      move(x) {
        pad = clamp(x, 52, 488);
      },
      update(dt) {
        t += dt;
        pad = clamp(pad + axis() * 410 * dt, 52, 488);
        hud("♥".repeat(lives) + " · Ур. " + level);
        if ((wait -= dt) > 0) {
          x = pad;
          return;
        }
        const oldY = y;
        x += vx * dt;
        y += vy * dt;
        if (x < 7 || x > 533) {
          vx *= -1;
          x = clamp(x, 7, 533);
        }
        if (y < 7) {
          vy = Math.abs(vy);
          y = 7;
        }
        if (y >= 308 && oldY <= 308 && vy > 0 && Math.abs(x - pad) < 59) {
          vx = (x - pad) * 4.2;
          vy = -Math.sqrt((275 + level * 12) ** 2 - vx * vx);
          y = 307;
          tone(310, 0.08);
        }
        if (y > 368) {
          if (!--lives) return finish("Мяч потерян");
          x = pad;
          y = 289;
          vx = 120;
          vy = -247;
          wait = 0.7;
        }
        let i = blocks.findIndex(
          ([bx, by]) => x >= bx - 6 && x <= bx + 60 && y >= by - 6 && y <= by + 28,
        );
        if (i >= 0) {
          const [, by, row] = blocks.splice(i, 1)[0];
          if (oldY <= by - 6 || oldY >= by + 28) vy = -vy;
          else vx = -vx;
          burst(x, y, colors[row]);
          score();
          tone(830 - row * 95, 0.11);
          if (!blocks.length) {
            if (level === 3) return finish("Все уровни пройдены");
            level++;
            blocks = wall().filter((_, i) => i % (level + 2));
            wait = 0.7;
            x = pad;
            y = 280;
            vy = -265;
          }
        }
      },
      paint() {
        bg("#10043c", "#280549", "#040c29");
        stars(t);
        glow(262, 270, 140, "#9910fd65");
        for (const [bx, by, row] of blocks) {
          box(bx, by, 54, 22, colors[row], 4);
          box(bx + 4, by + 3, 46, 3, "#ffffffa6", 2);
          box(bx + 1, by + 16, 52, 5, "#13032a51", 3);
        }
        for (let i = 10; i > 0; i--) {
          c.globalAlpha = (11 - i) / 20;
          disk(x - vx * i * 0.007, y - vy * i * 0.007, 7 - i * 0.5, "#3effff");
        }
        c.globalAlpha = 1;
        glow(x, y, 27, "#8ffaff");
        disk(x, y, 7, "white");
        box(pad - 52, 315, 104, 15, "#59edf7", 8);
        box(pad - 43, 316, 86, 4, "white", 3);
      },
    };
  }
  function rhythm() {
    const d = 60 / tracks[track][1],
      col = ["#56eaff", "#fd74ce", "#bdf853", "#ffb44a"],
      keys = ["KeyD", "KeyF", "KeyJ", "KeyK"];
    let time = 0,
      combo = 0,
      nextBeat = 0,
      hit = [0, 0, 0, 0],
      feedback = "",
      show = 0;
    const notes = Array.from({ length: 48 }, (_, i) => ({
      time: (i + 4) * d,
      lane: (tracks[track][4][i % 8] + (i >> 3) + track) % 4,
    }));
    function press(l) {
      if (l < 0) return;
      let n = notes.find((n) => !n.done && n.lane === l && Math.abs(n.time - time) < 0.195);
      hit[l] = 0.16;
      show = 0.38;
      if (n) {
        n.done = true;
        combo++;
        feedback = Math.abs(n.time - time) < 0.09 ? "Отлично!" : "В ритме!";
        burst(l * 135 + 67, 280, col[l]);
        score();
        tone(540 + l * 120, 0.09);
      } else {
        combo = 0;
        feedback = "Мимо";
      }
    }
    return {
      key(k) {
        press(keys.indexOf(k));
      },
      tap(x) {
        press(clamp(Math.floor(x / 135), 0, 3));
      },
      update(dt) {
        time += dt;
        show -= dt;
        while ((nextBeat * d) / 2 <= time) {
          if (soundOn) musicStep(nextBeat, audio.currentTime);
          nextBeat++;
        }
        hit = hit.map((v) => v - dt);
        notes.forEach((n) => {
          if (!n.done && time > n.time + 0.2) {
            n.done = true;
            combo = 0;
          }
        });
        hud("Серия ×" + combo);
        if (time > 52 * d) finish("Трек окончен");
      },
      paint() {
        bg("#101534", "#2e0a4a");
        for (let i = 0; i < 4; i++) {
          let x = i * 135;
          box(x + 3, 0, 129, H, col[i] + (hit[i] > 0 ? "66" : "12"));
          box(x + 6, 278, 123, 11, col[i], 6);
          label("DFJK"[i], x + 67, 326, 24, col[i]);
        }
        notes.forEach((n) => {
          const y = 284 + (time - n.time + (preview ? 4 * d : 0)) * 145;
          if (n.done || y < -24 || y > 360) return;
          let x = n.lane * 135 + 12;
          glow(x + 55, y, 46, col[n.lane] + "65");
          box(x, y - 10, 111, 20, col[n.lane], 9);
          box(x + 6, y - 7, 99, 5, "#fff9", 3);
        });
        label(show > 0 ? feedback : tracks[track][0], 270, 28, 22);
      },
    };
  }
  function memory() {
    const deck = Array.from({ length: 12 }, (_, i) => i % 6);
    for (let i = 11; i > 0; i--) {
      const j = Math.floor(rand(i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    let found = new Set(),
      pair = [],
      wait = 0,
      moves = 0,
      cursor = -1;
    function flip(i) {
      if (wait || pair.includes(i) || found.has(i) || i < 0 || i >= 12) return;
      pair.push(i);
      tone(470 + i * 18, 0.1);
      if (pair.length === 2) {
        moves++;
        wait = 0.63;
      }
    }
    return {
      tap(x, y) {
        flip(Math.floor(y / 120) * 4 + Math.floor(x / 135));
      },
      key(k) {
        if (cursor < 0) cursor = 0;
        else
          cursor =
            (cursor + ({ ArrowRight: 1, ArrowLeft: -1, ArrowUp: -4, ArrowDown: 4 }[k] || 0) + 12) % 12;
        if (k === "Space" || k === "Enter") flip(cursor);
      },
      update(dt) {
        hud("Ходы " + moves);
        if (wait > 0 && (wait -= dt) <= 0) {
          wait = 0;
          if (deck[pair[0]] === deck[pair[1]]) {
            pair.forEach((i) => found.add(i));
            tone(710, 0.18);
            score();
            if (found.size === 12) {
              score(Math.max(0, 20 - moves));
              finish("Все пары найдены");
            }
          }
          pair = [];
        }
      },
      paint() {
        bg("#613b29", "#9a6443");
        for (let i = 0; i < 75; i++) box(0, i * 5, W, 1, "#26090021");
        deck.forEach((n, i) => {
          let open = found.has(i) || pair.includes(i) || (preview && i % 3 > 0);
          c.save();
          c.translate((i % 4) * 135 + 67, Math.floor(i / 4) * 120 + 60);
          c.rotate(sin(i * 8) * 0.05);
          box(-53, -49, 114, 106, "#28140666", 5);
          box(-56, -53, 112, 106, cursor === i ? "#fddb45" : "#fff7df", 4);
          if (!open) {
            box(-50, -47, 100, 94, "#845042", 2);
            for (let x = -40; x < 50; x += 20)
              for (let y = -36; y < 45; y += 18) star(x, y, 7, "#eeac7270");
            label("?", 0, 0, 42, "#ffe7b8");
          } else {
            const colors = ["#e87966", "#398aac", "#8758c9", "#6e9e30", "#eca53b", "#4e61b0"];
            box(-50, -47, 100, 81, colors[n]);
            disk(18, -22, 12, "#fff0bd");
            poly("#142c4560", [-50, 29], [-22, -18], [18, 30], [34, -6], [50, 18], [50, 34], [-50, 34]);
            label(["♥", "♫", "★", "☘", "☀", "☂"][n], -5, -6, 42);
            if (found.has(i)) label("✓", 0, 43, 18, "#317c37");
          }
          c.restore();
        });
      },
    };
  }

  // Общие правила запуска и остановки. Скорость игры не зависит от частоты дисплея.
  function overlay(title, cta) {
    cabinet.dataset.status = state;
    $("#outcome").textContent = title;
    $("#launch").textContent = cta;
    $("#cover").hidden = false;
    $("#pause").disabled = state !== "paused";
    $("#pause").textContent = state === "paused" ? "▶ Продолжить" : "Ⅱ Пауза";
    $("#launch").focus({ preventScroll: true });
  }
  function reset() {
    cancelAnimationFrame(animation);
    pressed.clear();
    pauseTrack();
    $("#prize").classList.remove("show");
    effects = [];
    session = games[id][4]();
    points = 0;
    message = null;
    $("#score").textContent = "0";
    $("#high").textContent = scores[id];
    hud(games[id][2]);
    session.paint();
  }
  function frameLoop(now) {
    if (state !== "live" || !cabinet.open) return;
    let dt = Math.min(0.08, (now - last) / 1000);
    const elapsed = dt;
    last = now;
    while (dt > 0 && state === "live") {
      const step = Math.min(1 / 100, dt);
      session.update(step);
      dt -= step;
    }
    session.paint();
    particles(elapsed);
    if (state === "live") animation = requestAnimationFrame(frameLoop);
  }
  function start() {
    if (state !== "paused") reset();
    state = "live";
    cabinet.dataset.status = state;
    $("#cover").hidden = true;
    $("#pause").disabled = false;
    $("#pause").textContent = "Ⅱ Пауза";
    field.focus({ preventScroll: true });
    last = performance.now();
    animation = requestAnimationFrame(frameLoop);
  }
  function pause() {
    if (state !== "live") return;
    state = "paused";
    pressed.clear();
    session.release?.();
    cancelAnimationFrame(animation);
    pauseTrack();
    overlay("Пауза", "Продолжить");
  }
  function openGame(i) {
    if (library.open) library.close();
    id = i;
    cabinet.classList.toggle("space", id >= 6);
    cabinet.dataset.game = i;
    state = "ready";
    cabinet.style.setProperty("--light", games[i][6]);
    $("#gameYear").textContent = "TIME MACHINE  /  " + games[i][0];
    $("#gameTitle").textContent = games[i][1];
    $("#gameSound").textContent = soundOn ? "Звук вкл." : "Звук выкл.";
    $("#manual").textContent = games[i][3];
    if (id === 6) $("#manual").textContent += " Заряд восстанавливается со временем и за каждую звезду.";
    if (id === 2) $("#manual").textContent += " Трек «" + tracks[track][0] + "».";
    if (id === 3) $("#manual").textContent += " С клавиатуры — стрелки и пробел.";
    const keys = [
      ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"],
      ["ArrowLeft", "ArrowRight"],
      ["KeyD", "KeyF", "KeyJ", "KeyK"],
      [],
      ["Space"],
      [],
      ["Space"],
      [],
      ["ArrowLeft", "ArrowUp", "ArrowRight"],
    ][i];
    $("#touch").replaceChildren();
    for (const key of keys) {
      const btn = document.createElement("button");
      btn.textContent =
        {
          ArrowUp: "↑",
          ArrowLeft: "←",
          ArrowDown: "↓",
          ArrowRight: "→",
          Space: id === 6 ? "✦ Импульс" : "Взлететь",
        }[key] || key.slice(-1);
      if (id === 8)
        btn.ariaLabel = key === "ArrowUp" ? "Тяга" : key === "ArrowLeft" ? "Влево" : "Вправо";
      btn.onpointerdown = (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        down(key);
      };
      btn.onlostpointercapture = () => pressed.delete(key);
      btn.onclick = (e) => {
        if (e.detail === 0) {
          down(key);
          pressed.delete(key);
        }
      };
      $("#touch").append(btn);
    }
    reset();
    cabinet.showModal();
    overlay(games[i][2], id === 2 && !soundOn ? "Играть со звуком" : "Играть");
  }
  $("#launch").onclick = () => {
    if (state === "ready" && id === 2 && !soundOn && $("#launch").textContent.includes("звуком"))
      toggleSound(true);
    start();
  };
  $("#pause").onclick = () => (state === "paused" ? start() : pause());
  $("#restart").onclick = () => {
    state = "ready";
    start();
  };
  $("#leave").onclick = () => cabinet.close();
  $("#gameSound").onclick = () => {
    if (state === "live") field.focus({ preventScroll: true });
    toggleSound(!soundOn);
    if (id === 2 && state === "ready") $("#launch").textContent = "Играть";
  };
  function stopGame() {
    state = "off";
    cancelAnimationFrame(animation);
    pressed.clear();
    pauseTrack();
    updateAlbum();
  }
  cabinet.onclose = stopGame;
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  function down(key) {
    if (state !== "live") return;
    pressed.add(key);
    session.key?.(key);
  }
  document.addEventListener("keydown", (e) => {
    if (!cabinet.open) return;
    if (e.code === "KeyP") {
      if (!e.repeat) $("#pause").click();
      return;
    }
    if (state !== "live" || (e.target.tagName === "BUTTON" && ["Enter", "Space"].includes(e.code)))
      return;
    if (
      ![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Space",
        "Enter",
        "KeyD",
        "KeyF",
        "KeyJ",
        "KeyK",
      ].includes(e.code)
    )
      return;
    e.preventDefault();
    if (!e.repeat) down(e.code);
  });
  window.addEventListener("keyup", (e) => pressed.delete(e.code));
  function pointer(e) {
    const r = field.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  }
  let swipe;
  field.onpointerdown = (e) => {
    if (state !== "live") return;
    field.setPointerCapture(e.pointerId);
    swipe = pointer(e);
    session.tap?.(...swipe);
    session.move?.(...swipe);
  };
  field.onpointermove = (e) => {
    if (state !== "live") return;
    const [x, y] = pointer(e);
    session.move?.(x, y);
    if (id === 0 && field.hasPointerCapture(e.pointerId)) {
      const dx = x - swipe[0],
        dy = y - swipe[1];
      if (Math.hypot(dx, dy) > 20) {
        session.key(
          Math.abs(dx) > Math.abs(dy)
            ? dx < 0
              ? "ArrowLeft"
              : "ArrowRight"
            : dy < 0
              ? "ArrowUp"
              : "ArrowDown",
        );
        swipe = [x, y];
      }
    }
  };
  function earned() {
    return scores.slice(0, 8).filter((v, i) => v >= games[i][5]).length;
  }
  const launchers = [],
    cards = [];
  games.forEach(([year, title, goal, , make], i) => {
    const thumb = document.createElement("canvas");
    thumb.width = W;
    thumb.height = H;
    preview = true;
    c = thumb.getContext("2d");
    make().paint();
    preview = false;
    c = field.getContext("2d");
    c.setTransform(2, 0, 0, 2, 0, 0);
    const button = document.createElement("button");
    button.className = "launcher";
    button.innerHTML = "<span><b>" + title + "</b><small>" + goal + "</small></span><em>▶ Играть</em>";
    button.prepend(thumb);
    button.onclick = () => openGame(i);
    launchers.push(button);
    const copy = $("#y" + year + " .copy");
    copy.insertBefore(button, copy.querySelector("a"));
    const card = document.createElement("button");
    card.innerHTML = '<img alt=""><span>' + year + " · " + title + "</span><small></small>";
    if (i < 6) card.querySelector("img").src = thumb.toDataURL();
    else {
      const art = document.createElement("canvas");
      art.width = W;
      art.height = H;
      card.querySelector("img").replaceWith(art);
      art.getContext("2d").drawImage(thumb, 0, 0);
      const key = i === 6 ? "nebula" : "orbit";
      const pic = (skies[key] = new Image());
      pic.onload = () => {
        const prev = c;
        c = thumb.getContext("2d");
        preview = true;
        make().paint();
        preview = false;
        c = prev;
        art.getContext("2d").drawImage(thumb, 0, 0);
        if (cabinet.open && id === i && state === "ready") session.paint();
      };
      pic.src = "assets/" + key + ".webp";
    }
    card.onclick = () => openGame(i);
    cards.push(card);
    $("#catalog").append(card);
  });
  function updateAlbum() {
    const n = earned();
    $("#tally").textContent = n + "/8";
    $("#stamps").textContent = "★  " + n + " / 8  ·  " + (n === 8 ? "Золотой билет" : "Награды за игры");
    $(".ticket").classList.toggle("gold", n === 8);
    $("#libStatus").textContent =
      n === 8
        ? "Все награды собраны! В 2050-м тебя ждёт золотой билет."
        : "Награды " + n + " из 8. Собери все и получи золотой билет в 2050-м.";
    cards.forEach((card, i) => {
      const won = scores[i] >= games[i][5];
      card.classList.toggle("won", won);
      card.querySelector("small").textContent =
        (won ? "★ " : "") + (scores[i] ? "Рекорд " + scores[i] + " · " : "") + games[i][2];
      launchers[i].querySelector("small").textContent = won ? "★ Рекорд " + scores[i] : games[i][2];
      years[i].classList.toggle("won", won);
    });
  }
  function openLib() {
    pauseTrack();
    updateAlbum();
    library.showModal();
  }
  $("#album").onclick = openLib;
  $("#list").onclick = () => {
    cabinet.close();
    openLib();
  };
  $("#surprise").onclick = () => openGame(Math.floor(rand(8)));
  updateAlbum();

  skies.luna = new Image();
  skies.luna.onload = () => {
    if (cabinet.open && id === 8 && state === "ready") session.paint();
  };
  skies.luna.src = "assets/luna.webp";
  games.push([
    "1984",
    "Тихая посадка",
    "Посади модуль на платформу",
    "Удерживай ↑ или касайся поля для тяги. Стрелки ← и → меняют курс. Сядь между маяками, когда обе скорости зелёные. Впереди три базы.",
    lander,
    1,
    "#98ffc5",
  ]);
  try {
    scores.push(Number(localStorage.getItem("tm-best-1984")) || 0);
  } catch {
    scores.push(0);
  }

  // Лунный спуск. Каждый этап меняет рельеф, гравитацию и допустимую скорость.
  function lander() {
    let x,
      y,
      vx,
      vy,
      fuel,
      pad,
      touch = false,
      t = 0,
      thrust = false,
      roll = 0,
      mission = 0,
      limit,
      width,
      heights,
      landed = 0,
      report = "";
    function enter() {
      pad = [356, 172, 386][mission];
      x = [176, 393, 122][mission];
      y = 69;
      vx = [24, -21, 18][mission];
      vy = 9;
      fuel = [100, 92, 83][mission];
      width = [62, 50, 43][mission];
      limit = [32, 28, 25][mission];
      heights = Array.from({ length: 541 }, (_, i) => {
        const d = Math.abs(i - pad) - width - 4;
        return (
          302 -
          clamp(d / 48, 0, 1) *
            (13 + 16 * sin(i * 0.04 + mission) + 4 * sin(i * 0.25) + 6 * cos(i * 0.12) + rand(4))
        );
      });
      thrust = false;
      roll = 0;
      touch = false;
      landed = 0;
    }
    enter();
    function module() {
      c.save();
      c.translate(x, y);
      c.rotate(roll);
      if (thrust && !landed) {
        const r = 34 + sin(t * 64) * 6;
        const tail = c.createLinearGradient(0, 11, 0, 10 + r);
        tail.addColorStop(0, "#fff");
        tail.addColorStop(0.26, "#9bffff");
        tail.addColorStop(0.65, "#399afb9c");
        tail.addColorStop(1, "#5e85e500");
        poly(tail, [-5, 9], [5, 9], [10, r + 12], [0, r - 1], [-9, r + 10]);
        glow(0, 17, 32, "#4fbdffba");
        flare(0, 12, 14, "#9edbff");
      }
      for (const s of [-1, 1]) {
        line(s * 8, 1, s * 19, 18, "#382219", 3);
        line(s * 8, 1, s * 19, 18, "#fbe0a5", 1.5);
        line(s * 4, 10, s * 15, 12, "#8e9da9", 1.6);
        box(s * 20 - 5, 17, 10, 3, "#ffb043", 1);
        box(s * 14 - 4, -9, 8, 15, "#475361", 3);
        box(s * 14 - 3, -9, 5, 12, "#cec9bb", 2);
      }
      poly("#232338", [-4, 6], [4, 6], [8, 12], [-8, 12]);
      box(-12, 1, 24, 8, "#c37b26", 1);
      for (let i = 0; i < 5; i++) box(-11 + i * 5, 2, 3, 6, i % 2 ? "#82441a" : "#ffcf6f");
      poly("#c3c9cc", [-12, 0], [-10, -11], [-5, -17], [6, -17], [11, -11], [12, 0]);
      poly("#f7f5e9", [-11, 0], [-9, -11], [-4, -16], [2, -16], [-4, 0]);
      poly("#697785", [6, -17], [11, -11], [12, 0], [6, 0]);
      poly("#0d2032", [-8, -10], [6, -10], [8, -4], [-9, -4]);
      line(-7, -9, 5, -9, "#7cddf7", 1.2);
      line(-2, -16, -2, -24, "#e3e4ec", 1);
      disk(-2, -24, 1.5, "#ff5634");
      if (sin(t * 6) > 0) flare(-2, -24, 5, "#ff5140");
      c.restore();
    }
    function altitude() {
      return Math.max(0, heights[Math.round(x)] - y - 20);
    }
    function gentle() {
      return Math.abs(vx) <= limit && Math.abs(vy) <= limit;
    }
    return {
      tap() {
        touch = true;
      },
      release() {
        touch = false;
      },
      update(dt) {
        t += dt;
        if (landed > 0) {
          landed -= dt;
          if (landed <= 0) {
            mission++;
            enter();
          }
          return;
        }
        const steering = fuel > 0 ? axis() : 0;
        thrust = (pressed.has("ArrowUp") || touch) && fuel > 0;
        roll += (steering * 0.27 - roll) * dt * 6;
        fuel = Math.max(0, fuel - dt * ((thrust ? 12 : 0) + Math.abs(steering) * 4));
        vx += (steering * 58 - vx * 0.105) * dt;
        vy += dt * (20 + mission * 4 - (thrust ? 66 : 0));
        x += vx * dt;
        y += vy * dt;
        if (y < 42) {
          y = 42;
          vy = Math.max(0, vy);
        }
        if (x < 24 || x > 516) {
          x = clamp(x, 24, 516);
          vx *= -0.28;
        }
        if (altitude() <= 0) {
          if (Math.abs(x - pad) > width - 15) return finish("Вне платформы");
          if (!gentle()) return finish("Слишком быстро");
          y = 282;
          thrust = false;
          vx = vy = 0;
          score(Math.max(1, Math.round(fuel * 10 + 120 * (1 - Math.abs(x - pad) / width))));
          sweep(318, 846, 0.55);
          burst(x, y + 16, "#ffe4a1", 24);
          if (mission === 2) return finish("Все базы достигнуты");
          landed = 2.1;
          report = "База " + (mission + 1) + " · Посадка подтверждена";
        }
        hud("База " + (mission + 1) + "/3 · Топливо " + Math.ceil(fuel) + "%");
      },
      paint() {
        c.save();
        backdrop("luna", (270 - x) * 0.022, (180 - y) * 0.042);
        for (let i = 0; i < 540; i++) {
          const yy = heights[i];
          box(i, yy, 1, H - yy, "#10111b82");
          box(i, yy, 1, 1 + sin(i * 6) * 0.6, "#fdb05088");
        }
        for (let j = 0; j < 3; j++) {
          const a = pad + (j - 1) * width * 0.76;
          box(a - 3, 305, 6, 17, "#0c111a");
          line(a - 2, 305, a - 2, 320, "#ad8162", 1);
        }
        box(pad - width, 302, width * 2, 9, "#111c2a");
        box(pad - width, 301, width * 2, 2, "#5afff2");
        for (let i = 0; i < width * 2 - 8; i += 11)
          line(pad - width + 4 + i, 305, pad - width + 1 + i, 309, "#e99833", 3);
        for (let s of [-1, 1]) {
          const a = pad + s * (width - 3);
          box(a - 1, 285, 2, 17, "#ccccbd");
          flare(a, 285, 9 + sin(t * 6) * 2, "#47ffdd");
          disk(a, 285, 2, "white");
        }
        if (Math.abs(x - pad) > width - 15 || y < 235) {
          const h = 271 + sin(t * 3) * 3;
          poly("#81ffe1", [pad - 7, h], [pad + 7, h], [pad, h + 7]);
          readout("БАЗА 0" + (mission + 1), pad, h - 10, 11, "white", "center");
        }
        const ground = heights[Math.round(x)],
          alt = altitude();
        if (!landed) {
          c.setLineDash([3, 4]);
          line(x, y + 21, x, ground, "#d3fff6aa", 1);
          c.setLineDash([]);
          const dx = x + vx * 0.8,
            dy = Math.min(ground - 18, y + vy * 0.8 + 8);
          if (Math.hypot(dx - x, dy - y) > 25) {
            line(x, y, dx, dy, "#ffeab6af", 1);
            disk(dx, dy, 2, "#ffeab6");
          }
        }
        if (thrust && alt < 86) {
          glow(x, ground, 58, "#ffbd836e");
          for (let i = 0; i < 45; i++) {
            const a = (i * 0.256 + t * 1.6) % 1;
            disk(x + (i % 2 ? 1 : -1) * a * 74, ground - a * 17 * sin(i) - 4, 1.7, "#ffebbd85");
          }
        }
        module();
        vignette("#02061769");
        if (x < 155 || x > 364) c.globalAlpha = clamp((y - 55) / 47, 0.23, 1);
        box(12, 12, 132, 57, "#07111bc9", 8);
        readout("ВЫСОТА  " + String(Math.floor(alt)).padStart(3, "0") + " м", 22, 28, 12);
        readout("ТОПЛИВО", 22, 47, 10, "#cedbe7");
        box(22, 57, 110, 3, "#60717e");
        box(22, 57, 1.1 * fuel, 3, fuel < 25 ? "#ff7766" : "#ffcb79");
        box(372, 12, 156, 57, "#07111bd6", 8);
        readout("СКОРОСТЬ ≤ " + limit, 384, 28, 11, "#dddfe8");
        readout(
          "↔ " + Math.ceil(Math.abs(vx)),
          384,
          49,
          16,
          Math.abs(vx) > limit ? "#ff8568" : "#92ffe2",
        );
        readout(
          "↕ " + Math.ceil(Math.abs(vy)),
          454,
          49,
          16,
          Math.abs(vy) > limit ? "#ff8568" : "#92ffe2",
        );
        c.globalAlpha = 1;
        if (landed) label(report, 270, 157, 18);
        else if (alt < 100 && !gentle()) {
          box(186, 84, 168, 27, "#380e0bd9", 6);
          readout("СНИЗЬ СКОРОСТЬ", 270, 98, 13, "#ffac88", "center");
        }
        c.restore();
      },
    };
  }

  field.onlostpointercapture = () => session?.release?.();
  // Дополнительные находки не влияют на игровой счёт.
  const boot = $("#boot");
  let lastSpark = 0;
  $("#y2000").addEventListener("pointermove", (e) => {
    if (reduced.matches || performance.now() - lastSpark < 36) return;
    lastSpark = performance.now();
    const el = document.createElement("i");
    el.className = "spark";
    el.style.left = e.clientX + "px";
    el.style.top = e.clientY + "px";
    el.style.background = ["#ff64b3", "#7cffff", "#fff55f"][Math.floor(rand(3))];
    document.body.append(el);
    setTimeout(() => el.remove(), 620);
  });
  const portal = document.createElement("div");
  portal.id = "warp";
  portal.ariaHidden = "true";
  document.body.append(portal);
  function warp(text) {
    if (reduced.matches) return;
    portal.textContent = text;
    portal.animate(
      [
        { opacity: 0, transform: "scale(.88)" },
        { opacity: 1, offset: 0.25 },
        { opacity: 1, offset: 0.49 },
        { opacity: 0, transform: "scale(1.13)" },
      ],
      { duration: 610, easing: "ease-out" },
    );
  }
  document.querySelectorAll(".start,.years a,.step,.copy a").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || a.hash === "#home" || a.hash === "#" + document.body.dataset.era)
        return;
      warp(a.hash.slice(2));
    }),
  );
  function celebrate() {
    if (reduced.matches) return;
    for (let i = 0; i < 42; i++) {
      const bit = document.createElement("i");
      bit.className = "confetti";
      bit.style.left = rand(99) + "%";
      bit.style.background = ["#ff8f32", "#ffed40", "#58ffdf", "#82e7ff"][i % 4];
      bit.style.animationDelay = rand(0.48) + "s";
      document.body.append(bit);
      setTimeout(() => bit.remove(), 2300);
    }
  }
  $("#save").addEventListener("click", celebrate);

  boot.onclick = () => {
    if (boot.classList.contains("loading")) return;
    boot.classList.add("loading");
    tone(440, 0.15);
    boot.firstElementChild.textContent = "TM BIOS\nRAM OK\nLOADING...";
    setTimeout(() => {
      boot.firstElementChild.textContent = "▶ PLAY";
      boot.classList.remove("loading");
      if (!document.querySelector("dialog[open]")) openGame(8);
    }, 670);
  };
  let secret = "";
  document.addEventListener("keydown", (e) => {
    if (
      e.target.closest("input,select,textarea") ||
      e.ctrlKey ||
      e.metaKey ||
      document.querySelector("dialog[open]")
    )
      return;
    secret = (secret + e.code.replace("Key", "")).slice(-4);
    if (secret === "TIME") boot.click();
  });
  function reveal(el, text) {
    let note = el.querySelector(".hidden-note");
    if (!note) {
      note = document.createElement("div");
      note.className = "hidden-note";
      el.append(note);
    }
    note.textContent = text;
    tone(865, 0.2);
  }
  $("#guest").addEventListener("submit", () => {
    const text = $("#entries p").textContent;
    reveal(
      $(".sheet"),
      text.includes("2050")
        ? "Письмо из 2050-го. Коснись экрана старого компьютера на главной или нажми T I M E вне поля ввода."
        : text.includes("404")
          ? "404 · Будущее не найдено. Попробуй написать год последней остановки."
          : "Новое письмо от Webmaster. Как думаешь, в каком году закончится путешествие?",
    );
  });
  $(".paper").addEventListener("change", () => {
    if ($(".paper :not(:checked)[type=checkbox]")) {
      $(".paper .hidden-note")?.remove();
      return;
    }
    reveal(
      $(".paper"),
      "Алло, это 2050-й! В гостевую книгу можно писать из будущего. Попробуй мой год.",
    );
  });
  const orb = $(".orb");
  orb.role = "button";
  orb.tabIndex = 0;
  orb.ariaLabel = "Загадать желание";
  orb.onclick = () => {
    orb.classList.toggle("hyper");
    reveal(
      $(".portal"),
      orb.classList.contains("hyper")
        ? "Турборежим! Коснись экрана компьютера на главной."
        : "Связь с космосом восстановлена.",
    );
  };
  orb.onkeydown = (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      orb.click();
    }
  };
  let rained = false;
  $(".weather").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $(".weather").classList.toggle("rainbow", rained && b.dataset.weather === "0");
    rained = b.dataset.weather === "2";
  });
})();
