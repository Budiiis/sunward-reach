// Visual polish particles: dust puffs, boat foam wakes, petals/fireflies, discovery rings, and floating popups.

export function createParticles() {
  const dots = [];
  const rings = [];
  const popups = [];
  const ambient = Array.from({ length: 48 }, (_, i) => ({
    x: (i * 197) % 1280,
    y: (i * 311) % 720,
    vx: 14 + (i % 7) * 4,
    vy: 6 + (i % 5) * 3,
    size: 2 + (i % 3),
    phase: i * 0.7,
  }));

  function spawnDust(x, y, color = '#d8ccb0') {
    if (dots.length > 260) return;
    dots.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 24,
      vy: -8 - Math.random() * 14,
      r: 3 + Math.random() * 3.5,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      color,
    });
  }

  function spawnWake(x, y, radius = 14) {
    if (rings.length > 90) return;
    rings.push({
      x,
      y,
      r: radius * 0.45,
      grow: radius * 2.1,
      life: 0.9,
      maxLife: 0.9,
      color: 'rgba(235, 250, 255, 0.7)',
    });
  }

  function spawnRing(x, y, color = '#ffe082', radius = 130) {
    rings.push({
      x,
      y,
      r: 18,
      grow: radius * 1.6,
      life: 0.95,
      maxLife: 0.95,
      color,
    });
  }

  function spawnBurst(x, y, color = '#ffd86b', count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 45 + Math.random() * 95;
      dots.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 22,
        r: 2.5 + Math.random() * 3,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        color,
      });
    }
  }

  function spawnPopup(x, y, text, color = '#ffe58f') {
    popups.push({ x, y, text, color, life: 1.85, maxLife: 1.85 });
  }

  function update(dt) {
    for (let i = dots.length - 1; i >= 0; i--) {
      const p = dots[i];
      p.life -= dt;
      if (p.life <= 0) {
        dots.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      r.r += r.grow * dt;
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y -= 28 * dt;
    }

    for (const a of ambient) {
      a.phase += dt * 1.9;
      a.x = (a.x + a.vx * dt + 1280) % 1280;
      a.y = (a.y + (a.vy + Math.sin(a.phase) * 9) * dt + 720) % 720;
    }
  }

  return {
    dots,
    rings,
    popups,
    ambient,
    spawnDust,
    spawnWake,
    spawnRing,
    spawnBurst,
    spawnPopup,
    update,
  };
}
