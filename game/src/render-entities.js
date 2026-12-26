// Detailed 2.5D procedural rendering for the Wayfarer character, land/sea vehicles, 8 landmarks, NPCs, and wildlife.

export function drawPlayerSprite(ctx, player, time, isMounted) {
  if (isMounted) return; // Rendered seated inside active vehicle
  const { x, y, facing, stridePhase, scarfPoints, lanternOn } = player;
  const speed = Math.hypot(player.vx, player.vy);
  const bob = speed > 10 ? Math.abs(Math.sin(stridePhase)) * 3.5 : Math.sin(time * 2.5) * 1.1;

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 18, 28, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing golden-amber scarf trail
  if (scarfPoints && scarfPoints.length > 1) {
    ctx.strokeStyle = '#ef9936';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y - 3);
    for (let i = 1; i < scarfPoints.length; i++) {
      ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y - 3);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffe194';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(1.22, 1.22);

  // Striding boots
  const stepA = Math.sin(stridePhase) * 5;
  ctx.fillStyle = '#3b281c';
  ctx.beginPath();
  ctx.ellipse(-5, 4 + stepA * 0.6, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(5, 4 - stepA * 0.6, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wayfarer cloak & teal tunic body
  ctx.fillStyle = '#1f5f68';
  ctx.beginPath();
  ctx.moveTo(-12, 3);
  ctx.quadraticCurveTo(-13, -15, 0, -21);
  ctx.quadraticCurveTo(13, -15, 12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0e2d34';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Leather travel satchel strap
  ctx.strokeStyle = '#8f5932';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-7, -15);
  ctx.lineTo(7, -3);
  ctx.stroke();

  // Shoulder mantle in warm amber-gold
  ctx.fillStyle = '#e59c3c';
  ctx.beginPath();
  ctx.ellipse(0, -14, 11.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Walking staff & glowing lantern on facing side
  const side = Math.cos(facing) >= 0 ? 1 : -1;
  ctx.strokeStyle = '#6c4424';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(side * 12, 4);
  ctx.lineTo(side * 15, -24);
  ctx.stroke();

  if (lanternOn) {
    ctx.fillStyle = 'rgba(255, 222, 120, 0.35)';
    ctx.beginPath();
    ctx.arc(side * 15, -22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1a8';
    ctx.beginPath();
    ctx.arc(side * 15, -22, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head & wide-brim wayfarer hat
  ctx.fillStyle = '#f3d4b0';
  ctx.beginPath();
  ctx.arc(0, -22, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Wide explorer brimmed hat
  ctx.fillStyle = '#2d4558';
  ctx.beginPath();
  ctx.ellipse(0, -26, 13.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3b5b73';
  ctx.beginPath();
  ctx.moveTo(-8, -26);
  ctx.quadraticCurveTo(0, -40, 8, -26);
  ctx.closePath();
  ctx.fill();
  // Gold hatband
  ctx.strokeStyle = '#f2c35e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-7.5, -26.5);
  ctx.lineTo(7.5, -26.5);
  ctx.stroke();

  ctx.restore();
}

export function drawVehicleSprite(ctx, v, player, time) {
  const occupied = player.vehicleId === v.id;
  ctx.save();
  ctx.translate(v.x, v.y);

  if (v.type === 'skiff') {
    // Ground shadow
    ctx.fillStyle = 'rgba(10, 16, 24, 0.34)';
    ctx.beginPath();
    ctx.ellipse(4, 10, 32, 16, v.angle * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(v.angle);

    // Spoked wheels
    ctx.fillStyle = '#3b2818';
    const wheels = [[-16, -15], [14, -14], [-16, 15], [14, 14]];
    for (const [wx, wy] of wheels) {
      ctx.fillRect(wx - 5, wy - 3, 10, 6);
    }

    // Sleek cedar & brass Wind-Skiff chassis
    ctx.fillStyle = '#9c6234';
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.quadraticCurveTo(18, -14, -22, -13);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-22, 13);
    ctx.quadraticCurveTo(18, 14, 28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f1c76b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner deck planking
    ctx.fillStyle = '#c48d57';
    ctx.beginPath();
    ctx.roundRect(-18, -8, 32, 16, 5);
    ctx.fill();

    // Headlamp glow
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(25, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Seated pilot when occupied
    if (occupied) {
      ctx.fillStyle = '#1f5f68';
      ctx.beginPath();
      ctx.arc(-4, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4558';
      ctx.beginPath();
      ctx.arc(-4, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2c35e';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Billowing Wind-Sail canopy
    const billow = 7 + v.sailFill * 12 + Math.sin(time * 5) * 1.5;
    ctx.fillStyle = 'rgba(255, 245, 220, 0.94)';
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.quadraticCurveTo(4 + billow, 0, 4, 20);
    ctx.quadraticCurveTo(0, 0, 4, -20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9693b';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else {
    // Timber Sailboat floating in water
    const bob = Math.sin(time * 2.6 + v.x * 0.01) * 2.2;
    ctx.translate(0, bob);

    // Water foam halo beneath hull
    ctx.strokeStyle = 'rgba(225, 250, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 16, v.angle, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(v.angle);

    // Curved timber boat hull
    ctx.fillStyle = '#7e4824';
    ctx.beginPath();
    ctx.moveTo(35, 0);
    ctx.quadraticCurveTo(18, -17, -26, -13);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-26, 13);
    ctx.quadraticCurveTo(18, 17, 35, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f3d9a4';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner deck
    ctx.fillStyle = '#b9824e';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(12, -11, -21, -9);
    ctx.lineTo(-21, 9);
    ctx.quadraticCurveTo(12, 11, 26, 0);
    ctx.closePath();
    ctx.fill();

    // Seated sailor
    if (occupied) {
      ctx.fillStyle = '#1f5f68';
      ctx.beginPath();
      ctx.arc(-10, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4558';
      ctx.beginPath();
      ctx.arc(-10, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2c35e';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Mast & billowing mainsail with turquoise coastal stripe
    const swell = 10 + v.sailFill * 15 + Math.sin(time * 4) * 2;
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.moveTo(4, -27);
    ctx.quadraticCurveTo(6 + swell, 0, 4, 27);
    ctx.quadraticCurveTo(-2, 0, 4, -27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#36a8a0';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(5 + swell * 0.48, -14);
    ctx.quadraticCurveTo(7 + swell * 0.78, 0, 5 + swell * 0.48, 14);
    ctx.stroke();

    // Mast finial
    ctx.fillStyle = '#f2c35e';
    ctx.beginPath();
    ctx.arc(4, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawLandmarkSprite(ctx, lm, time, isNight) {
  const { x, y, type, activated } = lm;
  ctx.save();
  ctx.translate(x, y);

  // Subtle paved stone plaza pad beneath every landmark
  ctx.fillStyle = 'rgba(205, 190, 155, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 88, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'lighthouse') {
    // Sweeping golden lighthouse light beam
    const beamAng = time * 0.65;
    ctx.save();
    ctx.translate(0, -108);
    ctx.rotate(beamAng);
    const grad = ctx.createLinearGradient(0, 0, 320, 0);
    grad.addColorStop(0, activated ? 'rgba(255, 232, 130, 0.56)' : 'rgba(255, 224, 150, 0.28)');
    grad.addColorStop(1, 'rgba(255, 232, 130, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(320, -78);
    ctx.lineTo(320, 78);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Long dramatic cast shadow
    ctx.fillStyle = 'rgba(12, 22, 32, 0.30)';
    ctx.beginPath();
    ctx.ellipse(58, 18, 76, 22, 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Stone cliff terrace & keeper cottage
    ctx.fillStyle = '#8b8378';
    ctx.beginPath();
    ctx.ellipse(0, 8, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dec6';
    ctx.fillRect(-58, -14, 38, 28);
    ctx.fillStyle = '#b94d3b';
    ctx.beginPath();
    ctx.moveTo(-64, -14);
    ctx.lineTo(-39, -34);
    ctx.lineTo(-14, -14);
    ctx.closePath();
    ctx.fill();

    // Tall red-and-cream striped Lighthouse tower
    const bands = ['#f7efe0', '#cf4b3c', '#f7efe0', '#cf4b3c', '#f7efe0'];
    for (let i = 0; i < bands.length; i++) {
      const y0 = 6 - i * 21;
      const y1 = y0 - 21;
      const w0 = 25 - i * 2.3;
      const w1 = 25 - (i + 1) * 2.3;
      ctx.fillStyle = bands[i];
      ctx.beginPath();
      ctx.moveTo(-w0, y0);
      ctx.lineTo(w0, y0);
      ctx.lineTo(w1, y1);
      ctx.lineTo(-w1, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30, 24, 20, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-25, 6);
    ctx.lineTo(-13.5, -99);
    ctx.lineTo(13.5, -99);
    ctx.lineTo(25, 6);
    ctx.stroke();

    // Iron balcony & glowing glass lantern dome
    ctx.fillStyle = '#293746';
    ctx.fillRect(-19, -103, 38, 6);
    ctx.fillStyle = activated ? '#fff4ab' : '#ffd27a';
    ctx.fillRect(-12, -120, 24, 17);
    ctx.fillStyle = '#b84234';
    ctx.beginPath();
    ctx.moveTo(-16, -120);
    ctx.lineTo(0, -138);
    ctx.lineTo(16, -120);
    ctx.closePath();
    ctx.fill();

    // Glowing lantern halo
    const glow = ctx.createRadialGradient(0, -112, 4, 0, -112, activated ? 54 : 32);
    glow.addColorStop(0, 'rgba(255, 244, 165, 0.85)');
    glow.addColorStop(1, 'rgba(255, 220, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -112, activated ? 54 : 32, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'outpost') {
    // Sunhearth Outpost: twin cottages, bazaar canopy, blazing crossroads hearth
    ctx.fillStyle = 'rgba(12, 20, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(20, 18, 90, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left Guild Hall
    ctx.fillStyle = '#efe1c4';
    ctx.fillRect(-76, -38, 56, 42);
    ctx.fillStyle = '#c45b3e';
    ctx.beginPath();
    ctx.moveTo(-84, -36);
    ctx.lineTo(-48, -68);
    ctx.lineTo(-12, -36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(-62, -22, 12, 12);
    ctx.fillRect(-38, -22, 12, 12);

    // Right Bazaar Awning Stall
    ctx.fillStyle = '#8b5732';
    ctx.fillRect(24, -24, 58, 32);
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#d8553f' : '#f7ebd2';
      ctx.fillRect(22 + s * 12.4, -36, 12.4, 16);
    }

    // Central Stone Hearth & Campfire
    ctx.fillStyle = '#737982';
    ctx.beginPath();
    ctx.arc(0, 14, 18, 0, Math.PI * 2);
    ctx.fill();
    const flicker = Math.sin(time * 11) * 3;
    ctx.fillStyle = '#ff8c38';
    ctx.beginPath();
    ctx.arc(0, 10, 10 + flicker * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff09c';
    ctx.beginPath();
    ctx.arc(0, 8, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'windmill') {
    // Twin golden highland windmills with rotating canvas sails
    const mills = [[-36, -6, 1.0], [42, 14, 0.82]];
    for (const [mx, my, sc] of mills) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(14, 20, 28, 0.28)';
      ctx.beginPath();
      ctx.ellipse(34, 16, 46, 18, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Tapered stone & timber tower
      ctx.fillStyle = '#e7d7b4';
      ctx.beginPath();
      ctx.moveTo(-24, 12);
      ctx.lineTo(-15, -72);
      ctx.lineTo(15, -72);
      ctx.lineTo(24, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6c4928';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Conical timber cap
      ctx.fillStyle = '#7a4526';
      ctx.beginPath();
      ctx.moveTo(-20, -70);
      ctx.lineTo(0, -96);
      ctx.lineTo(20, -70);
      ctx.closePath();
      ctx.fill();

      // Rotating 4-sail blades
      ctx.save();
      ctx.translate(0, -64);
      ctx.rotate(time * (activated ? 1.05 : 0.55) + mx);
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.strokeStyle = '#4e311a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -56);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 245, 218, 0.92)';
        ctx.fillRect(2, -52, 14, 40);
        ctx.strokeStyle = '#c89b52';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(2, -52, 14, 40);
      }
      ctx.fillStyle = '#f2c35e';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  } else if (type === 'harbor') {
    // Timber harbor house + long wooden dock piers extending toward boat mooring
    ctx.fillStyle = '#8b5b34';
    ctx.fillRect(-16, 10, 36, 130);
    ctx.fillRect(16, 78, 96, 28);
    ctx.strokeStyle = '#5a381d';
    ctx.lineWidth = 2;
    for (let p = 14; p < 138; p += 10) {
      ctx.beginPath();
      ctx.moveTo(-16, p);
      ctx.lineTo(20, p);
      ctx.stroke();
    }
    // Boathouse
    ctx.fillStyle = '#dfd5be';
    ctx.fillRect(-66, -34, 62, 42);
    ctx.fillStyle = '#2d6c7e';
    ctx.beginPath();
    ctx.moveTo(-74, -34);
    ctx.lineTo(-35, -62);
    ctx.lineTo(4, -34);
    ctx.closePath();
    ctx.fill();
    // Harbor lantern on pier corner
    ctx.fillStyle = '#ffdf7e';
    ctx.beginPath();
    ctx.arc(106, 92, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'ruins') {
    // Sunken Sun-Ruins: ancient golden colonnade + glowing sundial plaza
    ctx.fillStyle = '#d7b875';
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8d6e35';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner glowing sundial glyph
    ctx.strokeStyle = activated ? '#fff2a6' : '#a67d34';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Ring of sandstone temple columns
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + 0.3;
      const px = Math.cos(a) * 56;
      const py = Math.sin(a) * 42;
      const h = i % 2 === 0 ? 54 : 34;
      ctx.fillStyle = 'rgba(15, 22, 30, 0.25)';
      ctx.beginPath();
      ctx.ellipse(px + 12, py + 4, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ebd49a';
      ctx.fillRect(px - 8, py - h, 16, h);
      ctx.fillStyle = '#c9ad6c';
      ctx.fillRect(px - 11, py - h - 5, 22, 6);
    }

    // Center Sun-Obelisk
    ctx.fillStyle = activated ? '#ffe885' : '#cfa852';
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(0, -56);
    ctx.lineTo(12, 4);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'viaduct') {
    // Crimson sandstone canyon viaduct arches & glowing Waystone monolith
    ctx.fillStyle = '#a85138';
    ctx.fillRect(-92, -16, 184, 34);
    ctx.fillStyle = '#cf7452';
    ctx.fillRect(-92, -22, 184, 10);
    // Arch cutouts
    ctx.fillStyle = '#2d7b8c';
    for (let ax = -62; ax <= 62; ax += 42) {
      ctx.beginPath();
      ctx.arc(ax, 18, 15, Math.PI, 0);
      ctx.fill();
    }
    // Tall carved Waystone spire
    ctx.fillStyle = '#733a2c';
    ctx.beginPath();
    ctx.moveTo(-15, -14);
    ctx.lineTo(-9, -86);
    ctx.lineTo(0, -100);
    ctx.lineTo(9, -86);
    ctx.lineTo(15, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = activated ? '#8cf7eb' : '#f2c166';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -84);
    ctx.lineTo(0, -32);
    ctx.stroke();
  } else if (type === 'cavern') {
    // Amethyst Hollow: mossy rock cave arch + luminous violet crystal spires
    ctx.fillStyle = '#47525e';
    ctx.beginPath();
    ctx.arc(0, 0, 56, Math.PI, 0);
    ctx.lineTo(56, 18);
    ctx.lineTo(-56, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#181326';
    ctx.beginPath();
    ctx.arc(0, 14, 28, Math.PI, 0);
    ctx.fill();

    // Glowing amethyst crystal clusters
    const spires = [[-46, 6, 48, -0.25], [-26, -12, 62, -0.1], [28, -10, 68, 0.14], [48, 8, 46, 0.28], [0, -28, 52, 0]];
    for (const [cx, cy, ch, rot] of spires) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = activated ? '#d39bff' : '#a665eb';
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(-5, -ch * 0.72);
      ctx.lineTo(0, -ch);
      ctx.lineTo(6, -ch * 0.72);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-2, 2);
      ctx.lineTo(0, -ch);
      ctx.lineTo(4, -ch * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (type === 'observatory') {
    // Starpeak Observatory: grand stone rotunda + rotating brass telescope dome
    ctx.fillStyle = 'rgba(12, 20, 32, 0.32)';
    ctx.beginPath();
    ctx.ellipse(38, 18, 66, 26, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Stone drum base
    ctx.fillStyle = '#c8cfd9';
    ctx.fillRect(-44, -46, 88, 58);
    ctx.strokeStyle = '#6c7788';
    ctx.lineWidth = 2;
    ctx.strokeRect(-44, -46, 88, 58);

    // Golden brass observatory dome
    ctx.fillStyle = '#c89b44';
    ctx.beginPath();
    ctx.arc(0, -46, 44, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8df95';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Telescope tube peeking from dome slit
    const scopeAng = -0.6 + Math.sin(time * 0.4) * 0.25;
    ctx.save();
    ctx.translate(6, -74);
    ctx.rotate(scopeAng);
    ctx.fillStyle = '#31445a';
    ctx.fillRect(0, -7, 46, 14);
    ctx.fillStyle = '#8ce0ff';
    ctx.fillRect(42, -8, 6, 16);
    ctx.restore();

    if (activated) {
      const aura = ctx.createRadialGradient(0, -68, 8, 0, -68, 72);
      aura.addColorStop(0, 'rgba(140, 224, 255, 0.55)');
      aura.addColorStop(1, 'rgba(140, 224, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -68, 72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pulsing activation beacon ring when activated or actively targeted
  if (lm.pulse > 0 || (isNight && activated)) {
    const glowR = 54 + Math.sin(time * 3) * 8;
    const rg = ctx.createRadialGradient(0, -18, 6, 0, -18, glowR);
    rg.addColorStop(0, 'rgba(255, 226, 130, 0.34)');
    rg.addColorStop(1, 'rgba(255, 226, 130, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -18, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diegetic crisp landmark banner pill floating above structure
  const labelY = type === 'lighthouse' ? -156 : type === 'viaduct' ? -118 : type === 'observatory' ? -114 : -106;
  const label = `${lm.icon}  ${lm.name}`;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  const pw = tw + 24;
  ctx.fillStyle = 'rgba(13, 21, 31, 0.84)';
  ctx.beginPath();
  ctx.roundRect(-pw / 2, labelY - 13, pw, 25, 12);
  ctx.fill();
  ctx.strokeStyle = activated ? '#7ce8da' : '#f1c76b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fff9ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, labelY);

  ctx.restore();
}

export function drawNpcSprite(ctx, npc, time) {
  const bob = Math.sin(npc.bob + time) * 1.4;
  ctx.save();
  ctx.translate(npc.x, npc.y - bob);

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 18, 28, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 7 + bob, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak body
  ctx.fillStyle = npc.cloak;
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.quadraticCurveTo(-11, -13, 0, -18);
  ctx.quadraticCurveTo(11, -13, 10, 4);
  ctx.closePath();
  ctx.fill();

  // Head & hat
  ctx.fillStyle = '#f2d3b0';
  ctx.beginPath();
  ctx.arc(0, -20, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = npc.hat;
  ctx.beginPath();
  ctx.ellipse(0, -24, 10, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle nameplate
  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(npc.name).width + 14;
  ctx.fillStyle = 'rgba(14, 22, 32, 0.78)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -45, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9ae';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(npc.name, 0, -36.5);

  ctx.restore();
}

export function drawWildlifeSprite(ctx, w, time) {
  ctx.save();
  ctx.translate(w.x, w.y);

  if (w.kind === 'gull') {
    const flap = Math.sin(time * 7 + w.phase) * 7;
    // Soft shadow on water far below
    ctx.fillStyle = 'rgba(10, 26, 38, 0.16)';
    ctx.beginPath();
    ctx.ellipse(16, 44, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(w.angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(-6, -10 + flap * 0.4, -12, -14 + flap);
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(-6, 10 - flap * 0.4, -12, 14 - flap);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hop = Math.hypot(w.vx, w.vy) > 12 ? Math.abs(Math.sin(w.phase)) * 4 : 0;
  ctx.fillStyle = 'rgba(12, 20, 28, 0.24)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -hop);
  const flip = Math.cos(w.angle) < 0 ? -1 : 1;
  ctx.scale(flip, 1);

  if (w.kind === 'fox') {
    ctx.fillStyle = '#d9692f';
    ctx.beginPath();
    ctx.ellipse(0, -4, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bushy white-tipped tail
    ctx.beginPath();
    ctx.ellipse(-10, -5, 6, 3.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.arc(-14, -6, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9692f';
    ctx.beginPath();
    ctx.arc(8, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Meadow Deer
    ctx.fillStyle = '#9c6e44';
    ctx.beginPath();
    ctx.ellipse(0, -7, 12, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c492c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -2); ctx.lineTo(-7, 5);
    ctx.moveTo(6, -2); ctx.lineTo(7, 5);
    ctx.stroke();
    ctx.fillStyle = '#b48354';
    ctx.beginPath();
    ctx.arc(10, -14, 5, 0, Math.PI * 2);
    ctx.fill();
    // Small antlers
    ctx.strokeStyle = '#e8d7b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(9, -18); ctx.lineTo(13, -25);
    ctx.moveTo(11, -21); ctx.lineTo(16, -22);
    ctx.stroke();
  }

  ctx.restore();
}
