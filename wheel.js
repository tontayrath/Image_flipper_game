(() => {
  const key = 'vanhong_guest_wheel_v1';
  const el = id => document.getElementById(id);
  const drum = el('raffleDrum');
  const stage = drum.closest('.wheel-stage');
  const cutaway = el('winnerCutaway');
  let draw = { names: [], history: [] };
  let spinning = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.names) && saved.names.every(n => typeof n === 'string') &&
        Array.isArray(saved.history) && saved.history.every(h => h && saved.names.includes(h.name) &&
          ['pending', 'removed', 'kept'].includes(h.action))) draw = saved;
  } catch { /* The wheel also works without browser storage. */ }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(draw)); }
    catch { el('wheelStorage').textContent = 'Browser storage unavailable. Keep this page open to keep the draw.'; }
  }
  function eligible() {
    const removed = new Set(draw.history.filter(h => h.action === 'removed').map(h => h.name));
    return draw.names.filter(n => !removed.has(n));
  }
  function paint(count, progress = 0, released = false) {
    const ctx = drum.getContext('2d');
    ctx.clearRect(0, 0, drum.width, drum.height);
    ctx.lineJoin = ctx.lineCap = 'round';
    function path(points, stroke, width, fill) {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function rail(points) {
      path(points, '#9c7892', 10);
      path(points, '#f9dfca', 4);
    }
    function ball(x, y, radius, gold) {
      const light = ctx.createRadialGradient(x-radius*.34, y-radius*.43, 1, x, y, radius);
      light.addColorStop(0, '#fff5ce');
      light.addColorStop(.34, gold ? '#ffda78' : '#ffbd67');
      light.addColorStop(.78, gold ? '#e09a36' : '#e98735');
      light.addColorStop(1, '#ad5729');
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI*2);
      ctx.fillStyle = light; ctx.fill();
    }
    const mixing = Math.min(1, progress / .70);
    const angle = .16 + Math.PI * 4 * (1 - (1 - mixing) ** 2);
    const end = (x, y, i) => [x + 51*Math.cos(angle+i*Math.PI/4), y + 116*Math.sin(angle+i*Math.PI/4)];
    const left = Array.from({length:8}, (_,i) => end(230,205,i));
    const right = Array.from({length:8}, (_,i) => end(651,164,i));
    // A lit plinth grounds the glass drum on the stage.
    const deck = ctx.createLinearGradient(0,388,0,471);
    deck.addColorStop(0,'#98718b');
    deck.addColorStop(.52,'#53374e');
    deck.addColorStop(.56,'#e4b88d');
    deck.addColorStop(1,'#352439');
    ctx.beginPath(); ctx.ellipse(450,422,373,48,0,0,2*Math.PI);
    ctx.fillStyle=deck; ctx.fill();
    ctx.beginPath(); ctx.ellipse(450,414,373,43,0,0,2*Math.PI);
    ctx.strokeStyle='#e2b996'; ctx.lineWidth=2; ctx.stroke();
    // The drum turns around a fixed horizontal axle; the stand stays grounded.
    rail([[158,385],[207,196],[248,393],[158,385],[616,435],[724,398],[672,158],[616,435]]);
    rail([[248,393],[724,398]]);
    path([...left,left[0]], '#ddc8d9', 3, '#fcf5ff18');
    const visible = Math.min(32,count);
    const dropping = released || progress >= .70;
    const shake = Math.sin(Math.PI*mixing);
    for (let i=0; i<visible - Number(dropping); i++) {
      const col = i % 12, row = Math.floor(i/12);
      const baseX = 250 + col*32 + (row%2)*13;
      const x = baseX + shake*17*Math.sin(mixing*16+i*3);
      const y = 294 - (baseX-230)*.098 - row*34 - 86*shake*Math.abs(Math.sin(mixing*10+i*1.8));
      const toExit = i === visible-1 ? Math.max(0,(progress-.52)/.18) : 0;
      ball(x+(611-x)*toExit,y+(245-y)*toExit,20,i===visible-1 || i%4===0);
    }
    for (let i=0; i<8; i++) {
      const j = (i+1)%8;
      if (Math.cos(angle+(i+.5)*Math.PI/4) < 0) continue;
      path([left[i],right[i],right[j],left[j]], '#ffe8db99', 2,
        i%2 ? '#fff5e71a' : '#fffaff0b');
    }
    path([...right,right[0]], '#fff2e5bb', 3, '#fcf5ff12');
    const glint = .5 + Math.sin(angle)*.15;
    path([[268,132],[591,101]], 'rgba(255,246,235,'+glint+')', 4);
    rail([[179,211],[206,207]]);
    rail([[680,161],[710,157],[712,195],[735,193]]);
    path([[622,279],[645,314],[729,346],[753,342]], '#efceab', 6);
    if (dropping && count) {
      const t = released ? 1 : Math.min(1,(progress-.70)/.30);
      const x = 611+147*t;
      const y = 245+113*t-22*Math.abs(Math.sin(t*2*Math.PI))*(1-t);
      ball(x,y,20+5*t,true);
    }
  }
  function list(id, values) {
    el(id).replaceChildren(...values.map(value => {
      const item = document.createElement('li');
      item.textContent = value;
      return item;
    }));
  }
  function render() {
    const names = eligible();
    const last = draw.history.at(-1);
    const pending = last?.action === 'pending';
    const locked = spinning || pending;
    const revealed = pending && !spinning;
    stage.classList.toggle('is-presenting', locked);
    stage.classList.toggle('has-winner', revealed);
    stage.querySelector('.winner-label').hidden = !revealed;
    el('drawRound').textContent = 'Draw ' + String(draw.history.length + (pending ? 0 : 1)).padStart(2,'0');
    el('stageGuests').textContent = names.length + (names.length === 1 ? ' guest' : ' guests');
    paint(names.length, 0, revealed);
    el('wheelResult').textContent = spinning ? 'Drawing in 3' : revealed ? last.name :
      names.length ? 'Ready to draw' : draw.names.length ? 'All guests have been drawn.' : 'Add guest names to start.';
    el('wheelDecision').hidden = !pending || spinning;
    el('wheelSpin').hidden = pending && !spinning;
    el('wheelSpin').disabled = locked || !names.length;
    el('wheelNames').disabled = el('wheelAdd').disabled = locked;
    el('wheelReset').disabled = spinning || !draw.history.length;
    el('wheelCount').textContent = names.length + (names.length === 1 ? ' eligible guest' : ' eligible guests');
    list('wheelPool', names);
    const labels = { removed: 'removed', kept: 'kept', pending: 'awaiting decision' };
    list('wheelHistory', draw.history.slice().reverse().slice(spinning ? 1 : 0)
      .map(h => h.name + ' · ' + labels[h.action]));
  }

  el('wheelForm').onsubmit = event => {
    event.preventDefault();
    const input = el('wheelNames');
    if (input.disabled) return;
    const names = input.value.split(/\r?\n/).map(n => n.trim().normalize('NFC')).filter(Boolean);
    const clean = n => n.replace(/\s+/g, ' ').toLowerCase();
    const known = new Set(draw.names.map(clean));
    const duplicates = new Set();
    for (const name of names) {
      if (known.has(clean(name))) duplicates.add(name);
      known.add(clean(name));
    }
    if (!names.length || duplicates.size) {
      el('wheelFeedback').textContent = names.length ? 'Repeated names: ' + [...duplicates].join(', ') +
        '. Remove the extra entry or add an initial.' : 'Enter one guest name per line.';
      input.focus();
      return;
    }
    draw.names = draw.names.concat(names);
    save();
    input.value = '';
    el('wheelFeedback').textContent = 'Added ' + names.length + (names.length === 1 ? ' guest.' : ' guests.');
    render();
  };
  el('wheelSpin').onclick = () => {
    const names = eligible();
    if (spinning || !names.length || draw.history.at(-1)?.action === 'pending') return;
    const index = Math.floor(Math.random() * names.length);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    draw.history.push({ name: names[index], action: 'pending' });
    save();
    spinning = true;
    render();
    if (!reduced && cutaway.currentTime > 0) cutaway.currentTime = 0;
    const began = performance.now();

    let lastTick = -Infinity;
    let cutawayStarted = false;
    function frame(now) {
      const elapsed = now - began;
      const t = reduced ? 1 : Math.min(1, elapsed / 4200);
      paint(names.length, t);
      if (!reduced && t < 1) {
        const cue = t < .70 ? 'Drawing in ' + Math.ceil(3*(1-t/.70)) : 'Here comes the winner…';
        if (el('wheelResult').textContent !== cue) el('wheelResult').textContent = cue;
      }
      if (activeGame === 'wheel' && t < .7 && now - lastTick > 140 && !reduced) {
        playTickSound(false);
        lastTick = now;
      }
      if (t < 1) return requestAnimationFrame(frame);
      if (!reduced && elapsed < 6350) {
        if (!cutawayStarted) {
          cutawayStarted = true;
          stage.classList.add('is-cutaway');
          if (activeGame === 'wheel') playTone(92, .8, 0, .09, 'sine', 48);
          cutaway.play().catch(() => {});
        }
        // Keep the animated drum visible until the browser actually plays the clip.
        cutaway.hidden = cutaway.currentTime === 0 || cutaway.readyState < 2;
        return requestAnimationFrame(frame);
      }
      cutaway.hidden = true;
      cutaway.pause();
      stage.classList.remove('is-cutaway');
      spinning = false;
      render();
      if (activeGame === 'wheel') {
        if (!reduced) triggerConfettiBurst(drum);
        playWinnerFanfare();
        el('wheelKeep').focus();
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
    el(eligible().length ? 'wheelSpin' : 'wheelReset').focus();
  }
  el('wheelKeep').onclick = () => decide('kept');
  el('wheelRemove').onclick = () => decide('removed');
  el('wheelReset').onclick = async () => {
    const result = await VHAlert.fire({ title: 'Start a new draw?', text: 'Restore all guests and clear winner history.',
      showCancelButton: true, confirmButtonText: 'Start new draw' });
    if (!result.isConfirmed) return;
    draw.history = [];
    save();
    render();
  };
  el('tabWheel').onclick = () => switchGame('wheel');
  render();
})();
