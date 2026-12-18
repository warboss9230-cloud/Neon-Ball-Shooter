
(() => {

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const wrap = document.getElementById("gameWrap");

const $ = id => document.getElementById(id);

let W = 360;
let H = 600;
let dpr = 1;

let balls = [];
let shots = [];
let particles = [];
let powerups = [];

let score = 0;
let best = +(localStorage.getItem("neonBest") || 0);
let level = 1;
let lives = 3;

let aim = { x: 180, y: 300 };

let drag = false;
let playing = false;
let paused = false;
let gameOver = false;

let shotCooldown = 0;
let spawnClock = 0;
let sound = true;
let audio = null;

let rapid = 0;
let shield = 0;

const colors = [
  "#45e7ff",
  "#ff4f9a",
  "#ffd166",
  "#9b82ff",
  "#7cff9b"
];

$("best").textContent = best;


// RESIZE CANVAS

function resize() {

  const r = wrap.getBoundingClientRect();

  dpr = Math.min(devicePixelRatio || 1, 2);

  W = r.width;
  H = r.height;

  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

new ResizeObserver(resize).observe(wrap);
resize();


// SOUND SYSTEM

function beep(freq = 440, dur = 0.06) {

  if (!sound) return;

  try {

    audio = audio ||
      new (window.AudioContext ||
      window.webkitAudioContext)();

    if (audio.state === "suspended") {
      audio.resume();
    }

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.frequency.value = freq;

    gain.gain.setValueAtTime(
      0.045,
      audio.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + dur
    );

    oscillator.start();
    oscillator.stop(audio.currentTime + dur);

  } catch (e) {}
}


// HUD UPDATE

function updateHud() {

  $("score").textContent = score;
  $("best").textContent = best;
  $("level").textContent = level;
}


// CREATE NEW BALLS

function spawnRow() {

  const count = Math.min(
    5,
    2 + Math.floor(level / 2)
  );

  const gap = W / (count + 1);

  for (let i = 0; i < count; i++) {

    const r = 17 + Math.random() * 7;

    const hp = Math.max(
      1,
      Math.floor(
        (level + 1) * (0.55 + Math.random() * 0.55)
      )
    );

    balls.push({

      x: gap * (i + 1) + (Math.random() - 0.5) * 8,

      y: 24 - r,

      r: r,

      hp: hp,

      max: hp,

      color: colors[
        Math.floor(Math.random() * colors.length)
      ],

      speed: 0.22 + level * 0.025

    });

  }
}


// START GAME

function startGame() {

  score = 0;
  level = 1;
  lives = 3;

  balls = [];
  shots = [];
  particles = [];
  powerups = [];

  rapid = 0;
  shield = 0;

  shotCooldown = 0;
  spawnClock = 0;

  gameOver = false;
  paused = false;
  playing = true;

  spawnRow();

  $("startScreen").classList.add("hidden");
  $("pauseScreen").classList.add("hidden");
  $("overScreen").classList.add("hidden");

  updateHud();

  toast("GOOD LUCK!");

}


// GAME OVER

function endGame() {

  playing = false;
  gameOver = true;

  best = Math.max(best, score);

  localStorage.setItem("neonBest", best);

  updateHud();

  $("finalText").textContent =
    `Score: ${score} • Best: ${best}`;

  $("overScreen").classList.remove("hidden");

  beep(130, 0.3);

}


// SHOOT BALL

function shoot() {

  if (!playing || paused || shotCooldown > 0) {
    return;
  }

  const dx = aim.x - W / 2;

  let dy = aim.y - (H - 48);

  const len = Math.hypot(dx, dy) || 1;

  if (dy > -15) {
    dy = -Math.abs(dy) - 30;
  }

  const finalLen = Math.hypot(dx, dy) || 1;

  const speed = rapid > 0 ? 13 : 11;

  shots.push({

    x: W / 2,
    y: H - 48,

    vx: dx / finalLen * speed,
    vy: dy / finalLen * speed,

    r: 6,
    color: "#e9fcff"

  });

  if (rapid > 0) {

    shots.push({

      x: W / 2 - 8,
      y: H - 48,

      vx: dx / finalLen * speed - 0.6,
      vy: dy / finalLen * speed,

      r: 4,
      color: "#ffd166"

    });

  }

  shotCooldown = rapid > 0 ? 0.12 : 0.23;

  beep(rapid > 0 ? 760 : 520, 0.045);

}


// PARTICLE EFFECT

function burst(x, y, color, n = 7) {

  for (let i = 0; i < n; i++) {

    const a = Math.random() * Math.PI * 2;
    const s = 1 + Math.random() * 3;

    particles.push({

      x,
      y,

      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,

      life: 25 + Math.random() * 15,

      color

    });

  }

}


// BALL DAMAGE

function hitBall(b, damage = 1) {

  b.hp -= damage;

  burst(b.x, b.y, b.color, 4);

  if (b.hp <= 0) {

    score += b.max * 10;

    burst(b.x, b.y, b.color, 13);

    if (Math.random() < 0.075) {

      powerups.push({

        x: b.x,
        y: b.y,
        r: 10,

        type: Math.random() < 0.5
          ? "rapid"
          : "shield"

      });

    }

    balls.splice(balls.indexOf(b), 1);

    updateHud();

    beep(900, 0.04);

  } else {

    beep(300, 0.025);

  }

}


// TOAST MESSAGE

function toast(message) {

  $("toast").textContent = message;
  $("toast").style.opacity = 1;

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    $("toast").style.opacity = 0;
  }, 1000);

}


// TOUCH CONTROLS

function pointer(e) {

  const r = canvas.getBoundingClientRect();

  return {

    x: e.clientX - r.left,
    y: e.clientY - r.top

  };

}

canvas.addEventListener("pointerdown", e => {

  if (!playing || paused) return;

  drag = true;

  aim = pointer(e);

  canvas.setPointerCapture(e.pointerId);

});

canvas.addEventListener("pointermove", e => {

  if (drag) {
    aim = pointer(e);
  }

});

canvas.addEventListener("pointerup", e => {

  if (drag) {

    aim = pointer(e);

    drag = false;

    shoot();

  }

});


// BUTTON CONTROLS

$("fire").addEventListener("pointerdown", e => {

  e.preventDefault();

  shoot();

});

$("start").onclick = startGame;
$("again").onclick = startGame;
$("pauseRestart").onclick = startGame;

$("home").onclick = () => {

  $("overScreen").classList.add("hidden");
  $("startScreen").classList.remove("hidden");

};

$("pause").onclick = () => {

  if (!playing) return;

  paused = !paused;

  $("pauseScreen").classList.toggle(
    "hidden",
    !paused
  );

};

$("resume").onclick = () => {

  paused = false;

  $("pauseScreen").classList.add("hidden");

};

$("restart").onclick = () => {

  startGame();

};

$("sound").onclick = () => {

  sound = !sound;

  $("sound").innerHTML = sound
    ? "♫<br>SOUND"
    : "🔇<br>MUTE";

  toast(sound ? "SOUND ON" : "SOUND OFF");

};


// DRAW NUMBERED BALLS

function drawBall(b) {

  const g = ctx.createRadialGradient(
    b.x - b.r * 0.35,
    b.y - b.r * 0.4,
    2,
    b.x,
    b.y,
    b.r
  );

  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.18, b.color);
  g.addColorStop(1, "#141b39");

  ctx.fillStyle = g;

  ctx.shadowColor = b.color;
  ctx.shadowBlur = 13;

  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  ctx.strokeStyle = "#ffffff88";
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = "#fff";

  ctx.font = `bold ${Math.max(12, b.r * 0.85)}px system-ui`;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillText(b.hp, b.x, b.y + 0.5);

  // HEALTH BAR

  ctx.fillStyle = "#ffffff55";

  ctx.fillRect(
    b.x - b.r,
    b.y + b.r + 4,
    b.r * 2,
    3
  );

  ctx.fillStyle = "#fff";

  ctx.fillRect(
    b.x - b.r,
    b.y + b.r + 4,
    b.r * 2 * Math.max(0, b.hp / b.max),
    3
  );

}


// DRAW GAME

function draw() {

  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createLinearGradient(0, 0, 0, H);

  bg.addColorStop(0, "#101936");
  bg.addColorStop(1, "#14102b");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // STARS

  for (let i = 0; i < 35; i++) {

    const x = (i * 97) % W;
    const y = (i * 157) % H;

    ctx.fillStyle = "#ffffff22";
    ctx.fillRect(x, y, 1.4, 1.4);

  }

  // DANGER LINE

  ctx.strokeStyle = "#ffffff12";
  ctx.setLineDash([5, 7]);

  ctx.beginPath();
  ctx.moveTo(0, H - 105);
  ctx.lineTo(W, H - 105);
  ctx.stroke();

  ctx.setLineDash([]);

  // BALLS

  balls.forEach(drawBall);

  // SHOTS

  shots.forEach(s => {

    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

  });

  // POWERUPS

  powerups.forEach(p => {

    ctx.fillStyle =
      p.type === "rapid" ? "#ffd166" : "#7cff9b";

    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#17203e";
    ctx.font = "bold 12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
      p.type === "rapid" ? "⚡" : "✚",
      p.x,
      p.y
    );

  });

  // PARTICLES

  particles.forEach(p => {

    ctx.globalAlpha = Math.max(0, p.life / 35);

    ctx.fillStyle = p.color;

    ctx.fillRect(p.x, p.y, 3, 3);

    ctx.globalAlpha = 1;

  });

  // SHOOTER

  const lx = W / 2;
  const ly = H - 48;

  ctx.save();

  ctx.translate(lx, ly);

  let dx = aim.x - lx;
  let dy = aim.y - ly;

  if (dy > 0) dy = -dy;

  const a = Math.atan2(dy, dx);

  ctx.rotate(a + Math.PI / 2);

  ctx.fillStyle = "#5cecff";

  ctx.shadowColor = "#45e7ff";
  ctx.shadowBlur = 18;

  ctx.beginPath();

  ctx.moveTo(0, -25);
  ctx.lineTo(-11, 14);
  ctx.lineTo(0, 8);
  ctx.lineTo(11, 14);

  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;

  ctx.restore();

  ctx.fillStyle = "#fff";

  ctx.beginPath();
  ctx.arc(lx, ly + 13, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#45e7ff";

  ctx.beginPath();
  ctx.arc(lx, ly + 13, 6, 0, Math.PI * 2);
  ctx.fill();

  // LIVES

  ctx.fillStyle = "#c8d4ff";
  ctx.font = "11px system-ui";
  ctx.textAlign = "center";

  ctx.fillText(
    `LIVES  ${"♥ ".repeat(lives)}`,
    W / 2,
    H - 12
  );

  // SHIELD EFFECT

  if (shield > 0) {

    ctx.strokeStyle = "#7cff9b";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(lx, ly, 27, 0, Math.PI * 2);
    ctx.stroke();

  }

}


// MAIN GAME LOOP

let last = 0;

function loop(t) {

  const dt = Math.min(32, t - last || 16);

  last = t;

  if (playing && !paused) {

    const f = dt / 16.67;

    shotCooldown = Math.max(
      0,
      shotCooldown - dt / 1000
    );

    rapid = Math.max(0, rapid - dt / 1000);
    shield = Math.max(0, shield - dt / 1000);

    spawnClock += dt;

    // SPAWN NEW BALLS

    if (spawnClock > Math.max(900, 2400 - level * 100)) {

      spawnClock = 0;

      spawnRow();

    }

    // BALL MOVEMENT

    for (const b of balls) {
      b.y += b.speed * f;
    }

    // SHOT MOVEMENT

    for (const s of shots) {

      s.x += s.vx * f;
      s.y += s.vy * f;

    }

    // COLLISION DETECTION

    for (let i = shots.length - 1; i >= 0; i--) {

      const s = shots[i];

      if (
        s.y < -15 ||
        s.x < -15 ||
        s.x > W + 15
      ) {

        shots.splice(i, 1);
        continue;

      }

      let hit = false;

      for (const b of [...balls]) {

        const distance = Math.hypot(
          s.x - b.x,
          s.y - b.y
        );

        if (distance < s.r + b.r) {

          hitBall(b);

          hit = true;

          break;

        }

      }

      if (hit) {
        shots.splice(i, 1);
      }

    }

    // POWERUP MOVEMENT AND COLLECTION

    for (const p of [...powerups]) {

      p.y += 0.7 * f;

      if (
        Math.hypot(
          p.x - W / 2,
          p.y - (H - 48)
        ) < 28
      ) {

        if (p.type === "rapid") {
          rapid = 8;
        } else {
          shield = 8;
        }

        toast(
          p.type === "rapid"
            ? "RAPID FIRE!"
            : "SHIELD!"
        );

        powerups.splice(
          powerups.indexOf(p),
          1
        );

        beep(1000, 0.12);

      } else if (p.y > H) {

        powerups.splice(
          powerups.indexOf(p),
          1
        );

      }

    }

    // LIFE SYSTEM

    for (const b of [...balls]) {

      if (b.y + b.r > H - 90) {

        if (shield <= 0) {

          lives--;

          beep(110, 0.15);

        }

        balls.splice(balls.indexOf(b), 1);

        if (lives <= 0) {

          endGame();

          break;

        }

      }

    }

    // PARTICLE MOVEMENT

    for (const p of particles) {

      p.x += p.vx * f;
      p.y += p.vy * f;

      p.life -= f;

    }

    particles = particles.filter(
      p => p.life > 0
    );

    // LEVEL SYSTEM

    if (score >= level * 250) {

      level++;

      updateHud();

      toast("LEVEL " + level + "!");

      beep(1100, 0.15);

    }

  }

  draw();

  requestAnimationFrame(loop);

}


// START ANIMATION

requestAnimationFrame(loop);

})();
