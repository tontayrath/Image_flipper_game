(() => {
  const key = 'vanhong_guest_wheel_v1';
  const el = id => document.getElementById(id);
  const disc = el('wheelDisc');
  const colors = ['#582c5f', '#edc3a5', '#77496e', '#f7dec2'];
  let draw = { names: [], history: [] };
  let spinning = false;
  let angle = 0;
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
  function rotate(degrees) {
    angle = degrees;
    disc.style.transform = 'rotate(' + degrees + 'deg)';
  }
  function paint(names) {
    const ctx = disc.getContext('2d');
    const count = names.length || 8;
    const step = 2 * Math.PI / count;
    ctx.clearRect(0, 0, 800, 800);
    ctx.save();
    ctx.translate(400, 400);
    ctx.rotate(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 400, i * step, (i + 1) * step);
      ctx.fill();
      if (!names.length || count > 90) continue;
      ctx.save();
      ctx.clip();
      ctx.rotate((i + 0.5) * step);
      ctx.fillStyle = i % 2 ? '#431f49' : '#fff8f2';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + Math.min(38, Math.floor(900 / count)) + 'px ' +
        getComputedStyle(disc).fontFamily;
      ctx.fillText(names[i], 367, 0, 184);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, 2 * Math.PI);
    ctx.fillStyle = '#e8b78a';
    ctx.fill();
    ctx.fillStyle = '#582c5f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.rotate(Math.PI / 2);
    ctx.font = 'bold 50px Georgia';
    ctx.fillText('✦', 0, 0);
    ctx.restore();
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
    paint(names);
    if (pending && !spinning) rotate(360 - (names.indexOf(last.name) + 0.5) * 360 / names.length);
    el('wheelResult').textContent = spinning ? 'Round and round…' : pending ? 'Winner — ' + last.name :
      names.length ? 'Ready to spin' : draw.names.length ? 'All guests have been drawn.' : 'Add guest names to start.';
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
    const step = 360 / names.length;
    const start = angle % 360;
    const target = 360 - (index + 0.5) * step;
    const distance = 360 * 5 + (target - start + 360) % 360;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    draw.history.push({ name: names[index], action: 'pending' });
    save();
    spinning = true;
    render();
    const began = performance.now();
    let previousSlice = Math.floor(start / step);
    let lastTick = -Infinity;
    function frame(now) {
      const t = reduced ? 1 : Math.min(1, (now - began) / 4200);
      rotate(start + distance * (1 - (1 - t) ** 3));
      const slice = Math.floor(angle / step);
      if (activeGame === 'wheel' && slice !== previousSlice && now - lastTick > 65 && !reduced) {
        playTickSound(false);
        lastTick = now;
      }
      previousSlice = slice;
      if (t < 1) return requestAnimationFrame(frame);
      spinning = false;
      render();
      if (activeGame === 'wheel') {
        if (!reduced) triggerConfettiBurst(disc);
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
    rotate(0);
    save();
    render();
  };
  el('tabWheel').onclick = () => switchGame('wheel');
  render();
})();
