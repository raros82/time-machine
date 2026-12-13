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
      "Веди ядро за пальцем или мышью. Притягивай звёзды, избегай розовых разломов. У тебя три жизни.",
      gravity,
      12,
      "#ceff89",
    ],
    [
      "2050",
      "Гипертрасса",
      "Пройди 8 порталов",
      "Меняй полосу стрелками или касанием. Влетай в светящиеся ворота. Можно пропустить только два.",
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
      box(p.x, p.y, 4, 4, p.color);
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
  function gravity() {
    let x = 270,
      y = 180,
      tx = x,
      ty = y,
      t = 0,
      lives = 3,
      safe = 1;
    const dots = Array.from({ length: 14 }, () => [20 + rand(500), 20 + rand(320)]),
      danger = [];
    function move(a, b) {
      tx = clamp(a, 12, 528);
      ty = clamp(b, 12, 348);
    }
    return {
      tap: move,
      move,
      update(dt) {
        t += dt;
        safe -= dt;
        if (pressed.size)
          move(
            tx + axis() * dt * 285,
            ty + (Number(pressed.has("ArrowDown")) - Number(pressed.has("ArrowUp"))) * dt * 285,
          );
        x += (tx - x) * dt * 8;
        y += (ty - y) * dt * 8;
        for (let p of dots) {
          const d = Math.hypot(x - p[0], y - p[1]);
          if (d < 65) {
            p[0] += (x - p[0]) * dt * 5;
            p[1] += (y - p[1]) * dt * 5;
          }
          if (d < 17) {
            burst(...p, "#dfff75", 8);
            score();
            tone(550 + (points % 7) * 50, 0.1);
            p[0] = 20 + rand(500);
            p[1] = 20 + rand(320);
          }
        }
        if (!danger.length || danger.at(-1).x < 540 - Math.max(72, 196 - points * 1.5))
          danger.push({ x: 568, y: rand(292) + 34 });
        danger.forEach((p) => {
          p.x -= dt * Math.min(290, 134 + points * 1.6);
          if (safe <= 0 && Math.hypot(x - p.x, y - p.y) < 31) {
            lives--;
            safe = 1.4;
            tone(95, 0.23);
            if (!lives) finish("Разлом");
          }
        });
        if (danger[0].x < -25) danger.shift();
        hud("♥".repeat(lives));
      },
      paint() {
        bg("#08081b", "#050f13");
        stars(t * 0.35);
        dots.forEach(([a, b]) => {
          glow(a, b, 16, "#c6ff566e");
          star(a, b, 9, "#d5ff70");
        });
        for (const p of preview
          ? [
              { x: 140, y: 111 },
              { x: 420, y: 250 },
            ]
          : danger) {
          glow(p.x, p.y, 41, "#ff2657");
          c.save();
          c.translate(p.x, p.y);
          c.rotate(t * 3);
          star(0, 0, 25, "#ff3679");
          disk(0, 0, 7, "white");
          c.restore();
        }
        glow(x, y, 72, "#68ffb68c");
        for (let i = 0; i < 150; i++) {
          let a = i * 0.15 + t * 2,
            r = 12 + i * 0.345;
          disk(x + r * cos(a), y + sin(a) * r, 1.8, "#91fff0");
        }
        disk(x, y, 12, safe > 0 ? "#78faff" : "#ebffc1");
      },
    };
  }
  function race() {
    let lane = 1,
      car = 1,
      next = 1,
      lives = 3,
      t = 0,
      travel = preview ? 0.68 : 0;
    function choose(dir) {
      lane = clamp(lane + dir, 0, 2);
    }
    return {
      key(k) {
        if (k === "ArrowLeft") choose(-1);
        if (k === "ArrowRight") choose(1);
      },
      tap(x) {
        lane = clamp(Math.floor(x / 180), 0, 2);
      },
      update(dt) {
        t += dt;
        travel += dt * Math.min(1.42, 0.64 + points * 0.035);
        car += (lane - car) * Math.min(1, dt * 19);
        if (travel >= 1) {
          if (lane === next) {
            burst(270 + (lane - 1) * 185, 287, "#65fff9", 24);
            score();
            tone(780, 0.12);
          } else {
            tone(116, 0.23);
            if (!--lives) return finish("Портал закрыт");
          }
          travel -= 1;
          next = (next + 1 + Math.floor(rand(2))) % 3;
        }
        hud("♥".repeat(lives) + " · " + Math.round(160 + points * 14) + " км/ч");
      },
      paint() {
        bg("#0d082d", "#711160", "#080521");
        stars();
        glow(270, 98, 140, "#fc306c");
        disk(270, 98, 65, "#ffac65");
        for (let i = 0; i < 7; i++) box(202, 58 + i * 10, 136, 1 + i * 0.62, "#da335c");
        for (let i = 0; i < 32; i++) {
          let h = 20 + 37 * (sin(i * 312) + 1);
          box(i * 18, 152 - h, 17, h, "#160932");
          for (let j = 0; j < h / 12; j++)
            box(i * 18 + 4, 158 - h + j * 11, 6, 2, i % 2 ? "#7b45cc" : "#ec3291");
        }
        box(0, 150, W, 210, "#090e2a");
        for (let i = -5; i <= 5; i++)
          poly(
            i % 2 ? "#38aff9" : "#bf3dce",
            [270 + i * 17, 150],
            [270 + i * 126 - 2, 360],
            [270 + i * 126 + 2, 360],
          );
        for (let i = 0; i < 14; i++) {
          let z = ((i / 14 + t * 0.7) % 1) ** 2;
          box(0, 151 + 209 * z, 540, 1 + 2 * z, "#463d8f");
        }
        const z = travel ** 2,
          gw = 26 + 116 * z,
          gx = 270 + (next - 1) * (36 + 154 * z),
          gy = 150 + 160 * z;
        c.shadowBlur = 18;
        c.shadowColor = "#54ffdf";
        box(gx - gw / 2, gy - gw * 0.76, gw, 7, "#a3fff8");
        for (let j of [-1, 1]) box(gx + j * (gw / 2 - 3), gy - gw * 0.76, 6, gw * 0.76, "#5affef");
        c.shadowBlur = 0;
        const x = 270 + (car - 1) * 185;
        glow(x, 316, 54, "#21bcff");
        poly("#ece2ff", [x - 55, 316], [x - 22, 281], [x + 22, 281], [x + 55, 316], [x, 307]);
        poly("#824de4", [x - 36, 310], [x, 266], [x + 36, 310]);
        poly("#0a1941", [x - 21, 300], [x, 276], [x + 21, 300]);
        box(x - 28, 305, 56, 5, "#ff7de8");
        for (let i of [-1, 1])
          poly(
            "#5fffff",
            [x + 22 * i - 5, 316],
            [x + 22 * i + 5, 316],
            [x + 22 * i, 344 + sin(t * 40) * 8],
          );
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
    if (state !== "live") return;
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
    state = "ready";
    cabinet.style.setProperty("--light", games[i][6]);
    $("#gameYear").textContent = "TIME MACHINE  /  " + games[i][0];
    $("#gameTitle").textContent = games[i][1];
    $("#gameSound").textContent = soundOn ? "Звук вкл." : "Звук выкл.";
    $("#manual").textContent = games[i][3];
    if (id === 2) $("#manual").textContent += " Трек «" + tracks[track][0] + "».";
    if (id === 3) $("#manual").textContent += " С клавиатуры — стрелки и пробел.";
    const keys = [
      ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"],
      ["ArrowLeft", "ArrowRight"],
      ["KeyD", "KeyF", "KeyJ", "KeyK"],
      [],
      ["Space"],
      [],
      [],
      ["ArrowLeft", "ArrowRight"],
      ["ArrowLeft", "ArrowUp", "ArrowRight"],
    ][i];
    $("#touch").replaceChildren();
    for (const key of keys) {
      const btn = document.createElement("button");
      btn.textContent =
        { ArrowUp: "↑", ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→", Space: "Взлететь" }[key] ||
        key.slice(-1);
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
    card.querySelector("img").src = thumb.toDataURL();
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

  games.push([
    "1984",
    "Тихая посадка",
    "Посади модуль на платформу",
    "Удерживай ↑ или поле для тяги, ← и → для манёвра. Над площадкой погаси обе скорости до 25. Береги топливо.",
    lander,
    1,
    "#98ffc5",
  ]);
  try {
    scores.push(Number(localStorage.getItem("tm-best-1984")) || 0);
  } catch {
    scores.push(0);
  }
  function lander() {
    let x = 138,
      y = 48,
      vx = 17,
      vy = 5,
      fuel = 100,
      touch = false,
      pad = 260 + rand(140),
      t = 0;
    const heights = Array.from({ length: 55 }, (_, i) =>
      Math.abs(i * 10 - pad) < 59 ? 307 : 280 + sin(i * 0.45) * 24 + rand(24),
    );
    return {
      tap() {
        touch = true;
      },
      release() {
        touch = false;
      },
      update(dt) {
        t += dt;
        const thrust = (pressed.has("ArrowUp") || touch) && fuel > 0;
        if (thrust) fuel = Math.max(0, fuel - dt * 10);
        if (fuel > 0) {
          vx += axis() * dt * 46;
          fuel = Math.max(0, fuel - Math.abs(axis()) * dt * 4);
        }
        vy += dt * (thrust ? -48 : 26);
        x += vx * dt;
        y += vy * dt;
        if (y < 13) {
          y = 13;
          vy = 0;
        }
        if (x < 13 || x > 527) {
          x = clamp(x, 13, 527);
          vx = -vx * 0.42;
        }
        hud("Топливо " + Math.round(fuel) + "%");
        if (y + 14 >= heights[Math.round(x / 10)]) {
          if (Math.abs(x - pad) < 40 && Math.abs(vy) <= 25 && Math.abs(vx) <= 25) {
            score(Math.max(1, Math.floor(fuel * 10)));
            finish("Мягкая посадка");
          } else finish("Жёсткая посадка");
        }
      },
      paint() {
        box(0, 0, 540, 360, "#05130f");
        stars();
        const green = "#98ffc5";
        c.shadowColor = "#53ff73";
        c.shadowBlur = 7;
        c.strokeStyle = green;
        c.lineWidth = 1.5;
        c.beginPath();
        heights.forEach((h, i) => c.lineTo(i * 10, h));
        c.stroke();
        for (let i = 0; i < 54; i++) box(i * 10, heights[i] + 5, 1, 360 - heights[i], "#246d48");
        box(pad - 52, 305, 104, 4, green);
        label("LAND", pad, 335, 18, green);
        label(
          "↔ " + Math.round(Math.abs(vx)) + "   ↕ " + Math.round(Math.abs(vy)),
          424,
          30,
          19,
          Math.max(Math.abs(vx), Math.abs(vy)) <= 25 ? green : "#ffad71",
        );
        c.beginPath();
        for (const [a, b] of [
          [-13, 14],
          [-7, 5],
          [7, 5],
          [13, 14],
          [7, 5],
          [10, -5],
          [5, -12],
          [-5, -12],
          [-10, -5],
          [-7, 5],
        ])
          c.lineTo(x + a, y + b);
        c.stroke();
        box(x - 15, y + 13, 8, 2, green);
        box(x + 7, y + 13, 8, 2, green);
        box(x - 5, y - 6, 10, 5, green);
        if ((pressed.has("ArrowUp") || touch) && fuel > 0)
          poly("#ffed97", [x - 5, y + 7], [x, y + 21 + sin(48 * t) * 5], [x + 5, y + 7]);
        c.shadowBlur = 0;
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
