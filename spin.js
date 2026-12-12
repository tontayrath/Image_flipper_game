(() => {
  const key = 'vanhong_spin_wheel_v1';
  const el = id => document.getElementById(id);
  const canvas = el('spinCanvas');
  const stage = canvas.closest('.wheel-stage');
  const spinMs = 6500;
  const revealMs = 900;
  const palette = ['#582C5F', '#E8B78A', '#431F49', '#EACCCE', '#6B3A6E', '#F3CFA4'];
  let draw = { names: [], history: [] };
  let spinning = false;
  let currentAngle = 0;

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.names) && saved.names.every(n => typeof n === 'string') &&
        Array.isArray(saved.history) && saved.history.every(h => h && saved.names.includes(h.name) &&
          ['pending', 'removed', 'kept'].includes(h.action))) draw = saved;
  } catch { /* Also works without browser storage. */ }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(draw)); }
    catch { el('spinStorage').textContent = 'Browser storage unavailable. Keep this page open to keep the draw.'; }
  }

  function eligible() {
    const removed = new Set(draw.history.filter(h => h.action === 'removed').map(h => h.name));
    return draw.names.filter(n => !removed.has(n));
  }

  function list(id, values) {
    el(id).replaceChildren(...values.map(value => {
      const item = document.createElement('li');
      item.textContent = value;
      return item;
    }));
  }

  function fitLabel(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1);
    return s + '…';
  }

  function paint(names, angle = 0, pointerTilt = 0, winnerIdx = -1, reveal = 0) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const radius = w * .337;
    const cy = radius + 36;
    const sliceCount = names.length || 12;
    const arc = (Math.PI * 2) / sliceCount;

    // Soft ambient halo behind wheel (neon flare while spinning)
    const halo = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius * 1.32);
    halo.addColorStop(0, spinning ? 'rgba(255, 224, 166, 0.52)' : 'rgba(232, 183, 138, 0.28)');
    halo.addColorStop(0.45, spinning ? 'rgba(255, 118, 214, 0.26)' : 'rgba(150, 95, 134, 0.12)');
    halo.addColorStop(0.78, spinning ? 'rgba(232, 183, 138, 0.14)' : 'rgba(150, 95, 134, 0.06)');
    halo.addColorStop(1, 'rgba(38, 22, 44, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.32, 0, Math.PI * 2);
    ctx.fill();

    // Small wrapped prizes frame the stage, away from the wheel face.
    function gift(x,y,size,tilt) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(tilt);
      ctx.scale(size,size);
      const foil=ctx.createLinearGradient(-25,0,25,40);
      foil.addColorStop(0,'#914d76'); foil.addColorStop(1,'#401d40');
      ctx.fillStyle=foil; ctx.strokeStyle='#d6a47a'; ctx.lineWidth=1.6;
      ctx.fillRect(-23,0,46,37); ctx.strokeRect(-23,0,46,37);
      ctx.fillRect(-26,-5,52,9); ctx.strokeRect(-26,-5,52,9);
      ctx.fillStyle='#dfb384'; ctx.fillRect(-3,-5,6,42);
      ctx.beginPath(); ctx.moveTo(0,-5);
      ctx.bezierCurveTo(-30,-30,-19,-32,0,-5);
      ctx.bezierCurveTo(16,-35,32,-23,0,-5); ctx.stroke();
      ctx.restore();
    }
    gift(65,cy+65,.88,-.23);
    gift(w-58,cy-68,.72,.22);

    // Draw the foot, post and collar behind the wheel on the same floor plane.
    ctx.save();
    const foot = h - 23;
    const brass = ctx.createLinearGradient(cx-18,0,cx+18,0);
    brass.addColorStop(0,'#784636');
    brass.addColorStop(.23,'#d5986f');
    brass.addColorStop(.42,'#fff0c2');
    brass.addColorStop(.65,'#d59b72');
    brass.addColorStop(1,'#724331');
    ctx.beginPath();
    ctx.ellipse(cx,foot+7,117,11,0,0,Math.PI*2);
    ctx.fillStyle='#24112388';ctx.fill();
    ctx.beginPath();
    ctx.roundRect(cx-92,foot-12,184,18,8);
    ctx.fillStyle='#956141';ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx,foot-10,92,10,0,0,Math.PI*2);
    ctx.fillStyle='#edc39a';ctx.fill();
    ctx.fillStyle=brass;
    ctx.fillRect(cx-18,cy,36,foot-cy-14);
    ctx.beginPath();
    ctx.moveTo(cx-18,foot-29);
    ctx.lineTo(cx-36,foot-13);
    ctx.quadraticCurveTo(cx,foot-4,cx+36,foot-13);
    ctx.lineTo(cx+18,foot-29);
    ctx.fill();
    ctx.fillStyle='#ffe7ba';
    ctx.fillRect(cx-20,cy+radius+22,40,4);
    ctx.restore();

    // Outer metallic rose-gold bezel (+ neon aura while spinning)
    ctx.save();
    if (spinning) {
      ctx.shadowColor = '#ff7bd5';
      ctx.shadowBlur = 26;
    }
    const rimGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    rimGrad.addColorStop(0, '#fae0c7');
    rimGrad.addColorStop(0.35, '#E8B78A');
    rimGrad.addColorStop(0.7, '#B87B56');
    rimGrad.addColorStop(1, '#f3cfa4');
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = spinning ? 2.8 : 2;
    ctx.strokeStyle = spinning ? '#ffe9b8' : 'rgba(255, 245, 228, 0.65)';
    ctx.stroke();

    // Sweeping lens-flare glint on rim while spinning
    if (spinning) {
      const flareA = angle * 1.3;
      const fx = cx + Math.cos(flareA) * (radius + 12);
      const fy = cy + Math.sin(flareA) * (radius + 12);
      const flare = ctx.createRadialGradient(fx, fy, 0, fx, fy, 34);
      flare.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      flare.addColorStop(0.35, 'rgba(255, 214, 150, 0.55)');
      flare.addColorStop(1, 'rgba(255, 130, 215, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(fx, fy, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rim jewel studs (marquee chase lights while spinning)
    const studCount = 36;
    for (let i = 0; i < studCount; i++) {
      const a = (i * Math.PI * 2) / studCount;
      const sx = cx + Math.cos(a) * (radius + 7);
      const sy = cy + Math.sin(a) * (radius + 7);
      const lit = spinning ? Math.cos(a-angle) > -.15 : i % 3 !== 1;
      ctx.beginPath();
      ctx.arc(sx, sy, lit && spinning ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#fff8df' : '#d29c6a';
      ctx.fill();
    }

    // Wheel wedges
    const fontSize = Math.max(10, Math.min(20, Math.round((radius * 0.55) / Math.max(4, sliceCount * 0.48))));
    ctx.font = `700 ${fontSize}px "Google Sans", Inter, "Noto Sans Khmer", sans-serif`;
    ctx.textBaseline = 'middle';

    for (let i = 0; i < sliceCount; i++) {
      const start = angle + i * arc;
      const end = start + arc;
      const isWinner = winnerIdx === i && reveal > 0;
      const bg = palette[i % palette.length];
      const isLight = bg === '#E8B78A' || bg === '#EACCCE' || bg === '#F3CFA4';

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();

      if (isWinner) {
        ctx.fillStyle = `rgba(255, 244, 198, ${0.32 * reveal})`;
        ctx.fill();
      }

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(250, 224, 199, 0.55)';
      ctx.stroke();

      if (names.length) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(start + arc / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = isLight ? '#2b1331' : '#fff6eb';
        const label = fitLabel(ctx, names[i], radius * 0.62);
        ctx.fillText(label, radius - 16, 0);
        ctx.restore();
      }
    }

    // Inner depth vignette on wheel face
    const faceShade = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
    faceShade.addColorStop(0, 'rgba(255, 248, 236, 0.08)');
    faceShade.addColorStop(0.82, 'rgba(0, 0, 0, 0)');
    faceShade.addColorStop(1, 'rgba(24, 10, 29, 0.28)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = faceShade;
    ctx.fill();

    // Center hub medallion
    const hubR = Math.max(26, radius * 0.15);
    const hubGrad = ctx.createRadialGradient(cx - hubR * 0.3, cy - hubR * 0.3, 2, cx, cy, hubR);
    hubGrad.addColorStop(0, '#fff4dc');
    hubGrad.addColorStop(0.45, '#E8B78A');
    hubGrad.addColorStop(1, '#582C5F');
    ctx.beginPath();
    ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fae0c7';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, hubR * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#431F49';
    ctx.fill();
    ctx.fillStyle = '#E8B78A';
    ctx.font = `800 ${Math.round(hubR * 0.42)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('VH', cx, cy + 1);
    ctx.restore();

    // Fade the wheel lighting into the stage before drawing the pointer.
    const rimTop = cy - radius - 14;
    const topFade = ctx.createLinearGradient(0, 0, 0, rimTop);
    topFade.addColorStop(0, 'black');
    topFade.addColorStop(1, 'transparent');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, w, rimTop);
    ctx.restore();

    // Top 12 o'clock pointer / clapper
    ctx.save();
    const py = cy - radius - 18;
    ctx.translate(cx, py);
    ctx.rotate(pointerTilt);
    ctx.shadowColor = 'rgba(20, 8, 26, 0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const ptrGrad = ctx.createLinearGradient(-16, 0, 16, 36);
    ptrGrad.addColorStop(0, '#fff3d6');
    ptrGrad.addColorStop(0.5, '#E8B78A');
    ptrGrad.addColorStop(1, '#993921');
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(-16, -6);
    ctx.quadraticCurveTo(0, -14, 16, -6);
    ctx.closePath();
    ctx.fillStyle = ptrGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff5e4';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -2, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#431F49';
    ctx.fill();
    ctx.restore();
  }

  function render(winnerIdx = -1, reveal = 0) {
    const names = eligible();
    const last = draw.history.at(-1);
    const pending = last?.action === 'pending';
    const locked = spinning || pending;
    const revealed = pending && !spinning;

    stage.classList.toggle('is-presenting', locked);
    stage.classList.toggle('is-spinning', spinning);
    stage.classList.toggle('has-winner', revealed);
    stage.querySelector('.winner-label').hidden = !revealed;

    el('spinRound').textContent = 'Draw ' + String(draw.history.length + (pending ? 0 : 1)).padStart(2, '0');
    el('spinStageGuests').textContent = names.length + (names.length === 1 ? ' guest' : ' guests');

    const activeWinnerIdx = revealed ? names.indexOf(last.name) : winnerIdx;
    paint(names, currentAngle, 0, activeWinnerIdx, revealed ? 1 : reveal);

    el('spinResult').textContent = spinning ? 'Spinning the wheel…' : revealed ? last.name :
      names.length ? 'Ready to spin' : draw.names.length ? 'All guests have been drawn.' : 'Add guest names to start.';
    el('spinDecision').hidden = !pending || spinning;
    el('spinTrigger').hidden = pending && !spinning;
    el('spinTrigger').disabled = locked || !names.length;
    el('spinNames').disabled = el('spinAdd').disabled = locked;
    if (document.activeElement !== el('spinNames')) {
      el('spinNames').value = draw.names.join('\n');
    }
    el('spinReset').disabled = spinning || !draw.history.length;
    el('spinCount').textContent = names.length + (names.length === 1 ? ' eligible guest' : ' eligible guests');
    list('spinPool', names);
    const labels = { removed: 'removed', kept: 'kept', pending: 'awaiting decision' };
    list('spinHistory', draw.history.slice().reverse().slice(spinning ? 1 : 0)
      .map(h => h.name + ' · ' + labels[h.action]));
  }

  el('spinForm').onsubmit = event => {
    event.preventDefault();
    const input = el('spinNames');
    if (input.disabled) return;
    const names = input.value.split(/\r?\n/).map(n => n.trim().normalize('NFC')).filter(Boolean);
    const clean = n => n.replace(/\s+/g, ' ').toLowerCase();
    const known = new Set();
    const duplicates = new Set();
    for (const name of names) {
      const keyName = clean(name);
      if (known.has(keyName)) duplicates.add(name);
      known.add(keyName);
    }
    if (duplicates.size) {
      el('spinFeedback').textContent = 'Repeated names: ' + [...duplicates].join(', ') +
        '. Remove the extra entry or add an initial.';
      input.focus();
      return;
    }
    draw.names = names;
    const activeSet = new Set(names);
    draw.history = draw.history.filter(h => activeSet.has(h.name));
    save();
    input.value = draw.names.join('\n');
    el('spinFeedback').textContent = names.length
      ? 'Saved ' + names.length + (names.length === 1 ? ' guest.' : ' guests.')
      : 'Guest list cleared.';
    render();
  };

  el('spinTrigger').onclick = () => {
    const names = eligible();
    if (spinning || !names.length || draw.history.at(-1)?.action === 'pending') return;

    const index = Math.floor(Math.random() * names.length);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const arc = (Math.PI * 2) / names.length;
    // Target angle places wedge `index` center (with small natural offset) at -PI/2 (top pointer)
    const offset = (Math.random() - 0.5) * arc * 0.56;
    const desiredMod = ((-Math.PI / 2) - (index + 0.5) * arc + offset) % (Math.PI * 2);
    const startAngle = currentAngle;
    const startMod = startAngle % (Math.PI * 2);
    let deltaMod = desiredMod - startMod;
    if (deltaMod < 0) deltaMod += Math.PI * 2;
    const extraTurns = (7 + Math.floor(Math.random() * 3)) * Math.PI * 2;
    const targetAngle = startAngle + extraTurns + deltaMod;

    draw.history.push({ name: names[index], action: 'pending' });
    save();
    spinning = true;
    render();

    const began = performance.now();
    let lastSlice = Math.floor((startAngle + Math.PI / 2) / arc);
    let pointerTilt = 0;

    function frame(now) {
      const elapsed = now - began;
      const t = reduced ? 1 : Math.min(1, elapsed / spinMs);
      const eased = 1 - (1 - t) ** 4;
      currentAngle = startAngle + (targetAngle - startAngle) * eased;

      const curSlice = Math.floor((currentAngle + Math.PI / 2) / arc);
      if (!reduced && t < 1 && curSlice !== lastSlice) {
        lastSlice = curSlice;
        pointerTilt = -0.34;
        if (activeGame === 'spin') playTickSound(false);
      }
      pointerTilt *= 0.84;

      const reveal = reduced ? 1 : Math.min(1, Math.max(0, (elapsed - spinMs) / revealMs));
      paint(names, currentAngle, pointerTilt, reveal > 0 ? index : -1, reveal);

      if (!reduced && t < 1) {
        const secondsLeft = Math.ceil((spinMs - elapsed) / 1000);
        const cue = secondsLeft > 2 ? 'Spinning the wheel…' : 'Slowing down…';
        if (el('spinResult').textContent !== cue) el('spinResult').textContent = cue;
      }

      if (reveal > 0 && stage.querySelector('.winner-label').hidden) {
        stage.classList.add('is-opening');
        stage.querySelector('.winner-label').hidden = false;
        el('spinResult').textContent = names[index];
        if (!reduced && activeGame === 'spin') {
          triggerConfettiBurst(canvas, 64);
          if (typeof triggerCelebrationShower === 'function') triggerCelebrationShower(0);
          playWinnerFanfare();
        }
      }

      if (reveal < 1) return requestAnimationFrame(frame);

      spinning = false;
      render(index, 1);
      stage.classList.remove('is-opening');
      if (activeGame === 'spin') {
        if (reduced) playWinnerFanfare();
        el('spinKeep').focus();
      }
    }
    requestAnimationFrame(frame);
  };

  function decide(action) {
    const last = draw.history.at(-1);
    if (spinning || last?.action !== 'pending') return;
    last.action = action;
    save();
    render();
    el(eligible().length ? 'spinTrigger' : 'spinReset').focus();
  }

  el('spinKeep').onclick = () => decide('kept');
  el('spinRemove').onclick = () => decide('removed');
  el('spinReset').onclick = async () => {
    const result = await VHAlert.fire({
      title: 'Start a new draw?',
      text: 'Restore all guests and clear winner history.',
      showCancelButton: true,
      confirmButtonText: 'Start new draw'
    });
    if (!result.isConfirmed) return;
    draw.history = [];
    save();
    render();
  };

  el('tabSpin').onclick = () => switchGame('spin');
  render();
})();
