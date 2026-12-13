"use strict";
// Объёмная поверхность. Нормали считаются на GPU, цвет зависит от направления отражения.
function makeGlass() {
  const surface = document.createElement("canvas");
  surface.width = 1080;
  surface.height = 630;
  const gl = surface.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  const vertex = `#version 300 es
 precision highp float;
 uniform vec4 anim;
 uniform vec2 mode;
 in vec2 uv;
 out vec3 normal, pos;
 mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 path(float u){
   float r=1.04+.4*cos(3.*u+anim.x*.24);
   return vec3(r*cos(2.*u),r*sin(2.*u),.64*sin(3.*u+anim.x*.24));
 }
 vec3 surface(float u,float v){
   vec3 p;
   float time=anim.x, k=mode.y;
   if(mode.x<1.){
     vec3 d=normalize(path(u+.004)-path(u-.004));
     vec3 n=normalize(cross(d,vec3(0,0,1)));
     float m=v+u*4.+.25*sin(time+u*8.);
     float r=.347+.045*k*sin(5.*m+time*1.2)+.016*k*sin(12.*m-2.*time);
     p=(path(u)+(n*cos(v)+cross(n,d)*sin(v))*r)*.93;
   }else{
     vec3 dir=vec3(sin(u)*cos(v),cos(u),sin(u)*sin(v));
     float f=sin(dir.x*4.+time)*cos(dir.y*5.-time*.75)*sin(dir.z*4.+time*.56);
     p=dir*(1.19+k*(.29*f+.16*cos(6.*dir.z+3.*dir.y+time)+.044*sin(13.*dir.y+8.*dir.x+time*1.5)));
   }
   p.xz*=rotate(anim.y);p.yz*=rotate(anim.z);p.xy*=rotate(.38+time*.083);
   return p;
 }
 void main(){
   pos=surface(uv.x,uv.y);
   vec3 a=surface(uv.x+.002,uv.y)-pos;
   vec3 b=surface(uv.x,uv.y+.002)-pos;
   normal=normalize(cross(a,b));
   float w=1.-pos.z*.084;
   gl_Position=vec4(pos.x*.333,pos.y*.57,-pos.z*.24,w);
 }`;
  const fragment = `#version 300 es
 precision highp float;
 in vec3 normal,pos;
 uniform vec4 anim;
 out vec4 color;
 float strip(float v,float width){return exp(-abs(v)/width);}
 vec3 spectrum(float x){return .5+.5*cos(6.283*(vec3(.02,.68,.38)+x));}
 void main(){
   vec3 V=normalize(vec3(0.,0.,6.)-pos),N=normalize(normal);
   if(dot(N,V)<0.)N=-N;
   vec3 R=reflect(-V,N);
   float f=1.-max(0.,dot(N,V));
   float h=anim.w+.61+.13*pos.x+.1*pos.y+.32*f+.055*R.x;
   vec3 blue=spectrum(h), rim=spectrum(h+.34);
   float y=R.y+.32*sin(R.x*3.+R.z*1.9+anim.x*.25);
   float light=strip(y-.45,.29)+strip(y+.8,.12)+.5*strip(R.x+.52,.09);
   vec3 base=vec3(.026,.02,.08)+(.09+pow(blue,vec3(1.8)))*(.16+1.16*light);
   base+=vec3(.76,.88,1.)*(strip(y-.5,.038)+.65*strip(y-.34,.016)+.66*strip(R.x+.67,.019));
   base+=rim*(.42*strip(y+.18,.068)+1.4*pow(f,2.)+.55*strip(R.z-.37,.026));
   base+=vec3(.8,.88,1.)*pow(f,7.);
   base*=.83+.19*pos.z;
   color=vec4(pow(max(base,vec3(0)),vec3(.81)),1.);
 }`;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const anim = gl.getUniformLocation(program, "anim"),
    mode = gl.getUniformLocation(program, "mode");
  const meshes = [false, true].map((sphere) => {
    const geo = gl.createVertexArray();
    gl.bindVertexArray(geo);
    const verts = [],
      indices = [],
      m = sphere ? 114 : 240,
      n = sphere ? 160 : 72;
    for (let i = 0; i <= m; i++)
      for (let j = 0; j <= n; j++) {
        verts.push(sphere ? 0.0001 + (i / m) * (PI - 0.0002) : (i / m) * PI * 2, (j / n) * PI * 2);
        const k = i * (n + 1) + j;
        if (i < m && j < n) indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
    const attr = gl.getAttribLocation(program, "uv");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return { geo, count: indices.length };
  });
  return (t, x, y, p, shape, k) => {
    if (gl.isContextLost()) return null;
    const mesh = meshes[Number(shape === 2)];
    gl.bindVertexArray(mesh.geo);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(anim, t, x, y, p);
    gl.uniform2f(mode, shape, k);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    return surface;
  };
}

function mountStudio() {
  const canvas = $("#sculpture"),
    ctx = canvas.getContext("2d"),
    half = canvas.width / 2,
    mid = canvas.height / 2;
  let renderer,
    rotation = 0,
    tilt = 0,
    drag,
    frame,
    explosion = -6000,
    palette = 0,
    letters = [],
    clock = 0,
    prev = 0;
  const hues = [0, 0.25, 0.56, 0.82];
  const palettes = [
    ["#75fbff", "#8b77ff", "#ff9eee"],
    ["#ffc27e", "#ff739a", "#fffeba"],
    ["#72e5a0", "#b9ff52", "#78fff9"],
    ["#ff8ce6", "#fa5374", "#ffd6a4"],
  ];
  const artButtons = [...document.querySelectorAll("[data-shape]")],
    panel = $(".studio");
  const dust = Array.from({ length: 280 }, () => [
    Math.random() * 1080,
    Math.random() * 630,
    Math.random(),
  ]);
  const paint = $("#flow");
  const tau = PI * 2;
  function dots(t, ang, pitch, power, amt) {
    const count = shape === 3 ? 5700 : 4200;
    const colors = palettes[palette];
    if (shape === 1) {
      ctx.save();
      ctx.translate(half, mid);
      const nx = sin(ang),
        ny = -cos(ang) * sin(pitch);
      ctx.rotate(Math.atan2(ny, nx) + PI / 2);
      ctx.scale(1, 0.23 + 0.77 * Math.abs(cos(ang) * cos(pitch)));
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 235 + 18 * sin(t * 2));
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.04, colors[2]);
      glow.addColorStop(0.16, colors[0] + "94");
      glow.addColorStop(0.48, colors[1] + "42");
      glow.addColorStop(1, colors[1] + "00");
      ctx.globalAlpha = (1 - power) ** 2;
      ctx.fillStyle = glow;
      ctx.fillRect(-255, -255, 510, 510);
      ctx.restore();
    }
    for (let i = 0; i < count; i++) {
      let x, y, z;
      const d = i / count,
        a = (tau * (i % 100)) / 100;
      if (shape === 3) {
        [x, y] = letters[i];
        z = (cos(i * 411) * 14 + sin(x * 0.013 + t) * 18) * amt;
      } else if (shape === 1) {
        const r = 435 * Math.sqrt(d),
          u = ((i % 5) * tau) / 5 + r * 0.014 * amt + t * 0.42 + sin(i * 23) * 0.23;
        x = r * cos(u);
        y = r * sin(u);
        z = sin(i * 271) * 28 * cos(d * 1.2) + sin(u * 3 + t) * 16;
      } else if (shape === 2) {
        const v = Math.acos(1 - 2 * d),
          r = 204 + amt * (20 * sin(5 * a + t) * sin(v * 4) + 29 * cos(7 * v + t * 0.5));
        x = r * cos(a) * sin(v);
        y = r * sin(a) * sin(v);
        z = r * cos(v);
      } else {
        const u = (tau * Math.floor(i / 40)) / 105,
          r = 176 + 67 * cos(u * 3),
          b = (tau * i) / 40;
        x = (r + 50 * cos(b)) * cos(2 * u);
        y = (r + 50 * cos(b)) * sin(2 * u);
        z = 84 * sin(3 * u) + 52 * sin(b);
      }
      x += power * 420 * sin(i * 113);
      y += power * 305 * cos(i * 123);
      z += power * 207 * sin(i * 15);
      const X = x * cos(ang) + z * sin(ang),
        Z = z * cos(ang) - x * sin(ang);
      const depth = y * sin(pitch) + Z * cos(pitch),
        Y = y * cos(pitch) - Z * sin(pitch),
        zoom = 1550 / (1550 - depth);
      const r = (shape === 3 ? 2 : 1.55) * zoom;
      ctx.globalAlpha = (0.48 + 0.37 * cos(i * 73 + t * 2)) * (1 - 0.4 * power);
      ctx.fillStyle = colors[i % 3];
      ctx.fillRect(half + X * zoom, mid + Y * zoom, r * 2, r * 2);
      if (i % 8 === 0) {
        ctx.globalAlpha = 0.06;
        ctx.fillRect(half + X * zoom - 5, mid + Y * zoom - 5, 13, 13);
      }
    }
  }
  function render(now = performance.now()) {
    cancelAnimationFrame(frame);
    if (
      document.body.dataset.era !== "y2026" ||
      document.querySelector("dialog[open]") ||
      document.hidden
    )
      return;
    if (!reduced.matches) clock += Math.max(0, Math.min(70, now - prev)) * 0.001;
    prev = now;
    const t = clock,
      amt = paint.value / 100,
      age = (now - explosion) / 1700,
      power = age > 0 && age < 1 ? sin(age * PI) ** 0.6 : 0;
    const ang = rotation + (shape === 1 ? 0 : shape === 3 ? 0.06 * sin(t) : 0.35 * sin(t * 0.5)),
      pitch = tilt + (shape === 1 ? 1.02 : shape === 3 ? 0 : 0.2 * cos(t * 0.57));
    ctx.clearRect(0, 0, 1080, 630);
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, f] of dust) {
      ctx.fillStyle = palettes[palette][f < 0.5 ? 0 : 2];
      ctx.globalAlpha = (0.5 + 0.5 * sin(t * 1.2 + x)) * 0.64;
      ctx.fillRect((x + clock * 10 * f) % 1080, (y + 3 * clock * f) % 630, 1 + f, 1 + f);
    }
    ctx.globalAlpha = 1;
    const solid = shape === 0 || shape === 2;
    if (solid && renderer === undefined) renderer = makeGlass();
    const mesh = solid && power < 0.91 && renderer?.(t, ang, pitch, hues[palette], shape, amt);
    if (mesh) {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = Math.max(0, 1 - power * 1.7);
      ctx.drawImage(mesh, 0, 0);
      ctx.restore();
    }
    if (!mesh || power > 0.04) {
      ctx.save();

      dots(t, ang, pitch, power, amt);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (!reduced.matches || power) frame = requestAnimationFrame(render);
  }
  function reset() {
    tilt = rotation = 0;
    artButtons.forEach((b, i) => (b.ariaPressed = i === shape));
    $("#studioTitle").textContent = ["Узел", "Галактика", "Плазма", "Типографика"][shape];
    render();
  }
  artButtons.forEach(
    (b, i) =>
      (b.onclick = () => {
        shape = i;
        reset();
        tone(420 + i * 90, 0.09);
      }),
  );
  $("#typeArt").onsubmit = (e) => {
    e.preventDefault();
    const word = e.target.querySelector("input").value.trim().toUpperCase();
    if (!word) return;
    const map = document.createElement("canvas");
    map.width = 470;
    map.height = 166;
    const c = map.getContext("2d");
    c.font = "900 144px Golos, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(word, 235, 83, 450);
    const pixels = c.getImageData(0, 0, 470, 166).data,
      points = [];
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i + 3] > 100)
        points.push([(((i / 4) % 470) - 235) * 2, (Math.floor(i / 1880) - 83) * 2]);
    if (!points.length) return;
    letters = Array.from({ length: 5700 }, (_, i) => points[Math.floor((i * points.length) / 5700)]);
    shape = 3;
    reset();
    tone(690, 0.12);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, rotation, tilt];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    rotation = drag[2] + (e.clientX - drag[0]) * 0.009;
    tilt = drag[3] + (e.clientY - drag[1]) * 0.009;
    render();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onkeydown = (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      e.stopPropagation();
      rotation += e.key === "ArrowLeft" ? -0.17 : e.key === "ArrowRight" ? 0.17 : 0;
      tilt += e.key === "ArrowUp" ? -0.17 : e.key === "ArrowDown" ? 0.17 : 0;
      render();
    }
  };
  $("#blast").onclick = () => {
    explosion = performance.now() - 24;
    tone(134, 0.3);
    render();
  };
  $("#color").onclick = () => {
    palette = (palette + 1) % 4;
    panel.style.setProperty("--glint", palettes[palette][1]);
    render();
  };
  paint.oninput = () => {
    render();
  };
  $("#shot").onclick = () => {
    const print = document.createElement("canvas");
    print.width = 1080;
    print.height = 740;
    const pc = print.getContext("2d"),
      g = pc.createRadialGradient(540, 315, 12, 540, 315, 605);
    g.addColorStop(0, palettes[palette][1] + "66");
    g.addColorStop(1, "#060615");
    pc.fillStyle = "#08091b";
    pc.fillRect(0, 0, 1080, 740);
    pc.fillStyle = g;
    pc.fillRect(0, 0, 1080, 740);
    pc.drawImage(canvas, 0, 0);
    pc.fillStyle = "#fbfbff";
    pc.font = "bold 23px monospace";
    pc.fillText("TIME MACHINE   /   2026", 54, 680);
    pc.textAlign = "right";
    pc.fillText($("#studioTitle").textContent.toUpperCase(), 1026, 680);
    const a = document.createElement("a");
    a.download = "Time-Machine-2026.png";
    a.href = print.toDataURL();
    a.click();
  };
  reduced.addEventListener("change", () => render());
  document.addEventListener("visibilitychange", () => render());
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", () => render()));
  return render;
}
