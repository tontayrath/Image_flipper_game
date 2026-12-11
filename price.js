// Demo prices are game examples, not a verified VANHONG price list.
(() => {
  const key = "vanhong_price_library_v2";
  const $ = (id) => document.getElementById(id);
  const money = (n) => new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
  }).format(n);
  const demoPrices = [
    [2500, 2000, 2600], [4800, 4000, 5200], [1800, 1500, 2200],
    [3200, 2800, 3800], [2900, 2400, 3400], [4100, 3500, 4500],
    [6500, 5500, 7000], [8200, 7000, 9000], [2100, 1600, 2500],
    [5600, 4800, 6200],
  ];
  const defaults = DEFAULT_BLIND_JEWELRY.map((item, i) => ({
    ...item, caption: `${item.name} | $${demoPrices[i][0]}`,
    price: demoPrices[i][0], low: demoPrices[i][1], high: demoPrices[i][2], demo: true,
  }));
  const amountPattern = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
  function parseCaption(caption) {
    const text = caption.trim();
    const pipe = text.lastIndexOf('|');
    const dollar = text.indexOf('$');
    // Price-only captions can put the currency before or after the amount.
    const split = pipe >= 0 ? pipe : dollar > 0 && text.slice(dollar + 1).trim() ? dollar : -1;
    const name = split < 0 ? '' : text.slice(0, split).trim();
    const priceText = pipe >= 0 ? text.slice(pipe + 1).trim() : split < 0 ? text : text.slice(split);
    if ((priceText.match(/\$/g) || []).length > 1 || name.includes('$')) return null;
    const amount = priceText.replace(/^\$\s*|\s*\$$/g, '').trim();
    if (!amountPattern.test(amount)) return null;
    const price = Number(amount.replaceAll(',', ''));
    return price > 0 && price <= 1e9 ? { name: name || 'Jewelry piece', price } : null;
  }
  function suggestHint(price) {
    const step = 10 ** Math.max(-2, Math.floor(Math.log10(price)) - 1);
    return {
      low: Math.max(0, Math.round(Math.floor(price * 0.8 / step) * step * 100) / 100),
      high: Math.min(1e9, Math.round(Math.ceil(price * 1.2 / step) * step * 100) / 100),
    };
  }
  function normalize(item) {
    if (!item || typeof item.caption !== 'string' || typeof item.src !== 'string' ||
      !/^(\.\/images\/|data:image\/)/.test(item.src)) return null;
    const parsed = parseCaption(item.caption);
    // Recover captions the old parser excluded before it could create hints.
    const missingHints = item.price == null &&
      ((!Number.isFinite(item.low) && !Number.isFinite(item.high)) || (item.low === 0 && item.high === 0));
    return { ...item, ...(parsed && missingHints ? suggestHint(parsed.price) : {}),
      name: parsed?.name || '', price: parsed?.price ?? null };
  }
  function playable(item) {
    return item.price > 0 && [item.low, item.high].every(Number.isFinite) &&
      item.low >= 0 && item.low <= item.price && item.price <= item.high && item.high <= 1e9;
  }
  async function persist(list) {
    if (await idbSet(key, list)) return;
    // A failed save must keep the editor open rather than lose uploaded photos.
    localStorage.setItem(key, JSON.stringify(list));
  }
  let items = [];
  let ready = false;

  let deck = [];
  let current;
  let round = 0;
  let phase = "closed";
  let scores = [0, 0];
  let finished = false;
  let lastId = null;
  const guesses = [$('pcGuess0'), $('pcGuess1')];
  const names = [$('pcTeamName0'), $('pcTeamName1')];
  const status = document.createElement("p");
  status.className = "pc-status";
  status.id = "pcStatus";
  status.hidden = true;
  status.setAttribute("role", "status");
  $('pcActionBtn').after(status);
  const note = document.createElement("p");
  note.className = "pc-demo-note";
  note.hidden = true;
  note.textContent = "Loading price library…";
  status.after(note);

  function renderScores() {
    scores.forEach((score, i) => { $('pcScore' + i).textContent = score; });
  }

  function nextRound() {
    const pool = items.filter(playable);
    if (!deck.length) {
      deck = shuffledCopy(pool);
      if (deck.length > 1 && deck.at(-1).id === lastId) [deck[0], deck[deck.length - 1]] = [deck.at(-1), deck[0]];
    }
    current = deck.pop() || null;
    if (current) lastId = current.id;
    round += 1;
    phase = "closed";
    $('pcCard').classList.remove("is-flipped");
    $('pcCard').setAttribute("aria-pressed", "false");
    // Remove the previous image until the host flips this round's card.
    $('pcPhoto').removeAttribute("src");
    $('pcPhotoBg').removeAttribute("src");
    $('pcPhoto').alt = "Jewelry piece";
    $('pcRoundPill').textContent = `ROUND ${round}`;
    $('pcBackTag').textContent = `R${String(round).padStart(2, '0')}`;
    $('pcFrontTag').textContent = current ? `#${String(current.id).padStart(2, '0')}` : '';
    $('pcHint').classList.add("is-locked");
    $('pcHintRange').textContent = "Flip card to see";
    $('pcPricePanel').classList.remove("is-revealed");
    $('pcPriceValue').textContent = "$ ? ? ?";
    $('pcActionLabel').textContent = "Flip Card";
    $('pcActionBtn').disabled = !current;
    $('pcSkipBtn').disabled = !current;
    $('pcWinTarget').disabled = false;
    guesses.forEach((input, i) => {
      input.value = "";
      input.disabled = true;
      input.removeAttribute("aria-invalid");
      $('pcDiff' + i).textContent = "";
      $('pcTeamCard' + i).classList.remove("is-active");
    });
    status.textContent = current ? `Random piece · ${deck.length} remaining before reshuffle. Flip, then both teams guess.`
      : 'No playable images. Open Prices / Photos and add captions such as Gold bracelet | $2,500.';
    status.hidden = Boolean(current);
    note.textContent = `${pool.length} / ${items.length} images ready${items.some(p => p.demo) ? ' · Demo prices included' : ''} · Closest guess earns 1 point; ties earn 1 each.`;
    renderScores();
  }

  function reset() {
    scores = [0, 0];
    round = 0;
    deck = [];
    finished = false;
    nextRound();
  }

  function action() {
    if (!ready || !current || Swal.isVisible()) return;
    if (phase === "closed") {
      $('pcPhoto').src = current.src;
      $('pcPhotoBg').src = current.src;
      $('pcPhoto').alt = current.name;
      $('pcCard').classList.add("is-flipped");
      $('pcCard').setAttribute("aria-pressed", "true");
      $('pcHint').classList.remove("is-locked");
      $('pcHintRange').textContent = `${money(current.low)} – ${money(current.high)}`;
      guesses.forEach((input) => { input.disabled = false; });
      $('pcActionLabel').textContent = "Reveal Price & Score";
      status.textContent = "Both teams: enter your guess. Closest price wins, above or below.";
      status.hidden = true;
      phase = "guessing";
      playFlipSound(true);
      return;
    }
    if (phase === "revealed") {
      if (finished) reset();
      else nextRound();
      return;
    }
    const values = guesses.map((input) => {
      const raw = input.value.trim();
      // Accept plain amounts or correctly grouped thousands, with up to two decimals.
      return amountPattern.test(raw)
        ? Number(raw.replaceAll(",", "")) : NaN;
    });
    const invalid = values.findIndex((n) => !Number.isFinite(n) || n < 0 || n > 1e9);
    if (invalid !== -1) {
      guesses[invalid].setAttribute("aria-invalid", "true");
      guesses[invalid].focus();
      status.textContent = "Enter a valid price for both teams (for example 2500 or 2,500.50).";
      status.hidden = false;
      return;
    }
    const diffs = values.map((n) => Math.abs(Math.round(n * 100) - Math.round(current.price * 100)));
    const best = Math.min(...diffs);
    const winners = [];
    guesses.forEach((input, i) => {
      input.disabled = true;
      input.removeAttribute("aria-invalid");
      const won = diffs[i] === best;
      if (won) { scores[i] += 1; winners.push(names[i].value.trim() || `Team ${i + 1}`); }
      $('pcTeamCard' + i).classList.toggle("is-active", won);
      $('pcDiff' + i).textContent = `${diffs[i] === 0 ? "Exact!" : money(diffs[i] / 100) + " away"}${won ? " · +1 point" : ""}`;
    });
    phase = "revealed"; // A round can only be scored once.
    status.hidden = true;
    $('pcWinTarget').disabled = true;
    $('pcPriceValue').textContent = money(current.price);
    $('pcPricePanel').classList.add("is-revealed");
    renderScores();
    finished = Math.max(...scores) >= Number($('pcWinTarget').value);
    const champion = scores[0] === scores[1] ? "Match tied!" : `${names[scores[0] > scores[1] ? 0 : 1].value.trim() || 'Team ' + (scores[0] > scores[1] ? 1 : 2)} wins the match!`;
    status.textContent = `${winners.join(" & ")}${winners.length === 2 ? " tie this round" : " wins this round"}!${finished ? " " + champion : ""}`;
    $('pcActionLabel').textContent = finished ? "New Match" : "Next Round";
    const teamNames = names.map((input, i) => input.value.trim() || `Team ${i + 1}`);
    if (finished) {
      showWinnerModal(scores.slice(), teamNames, 'Price Guess', reset);
      return;
    }

    const tied = winners.length === 2;
    const headline = tied ? 'Round tied!' : `${winners[0]} wins this round!`;
    const outcome = best === 0 ? 'Bullseye!' : `Only ${money(best / 100)} away`;
    playCorrectSound();
    VHAlert.fire({
      width: 'min(1080px, 94vw)',
      backdrop: 'rgba(24, 11, 32, .78)',
      titleText: headline,
      customClass: { popup: 'pc-round-show' },
      html: `<div class="pc-reveal-hero">
        <img class="pc-reveal-photo" alt="">
        <div class="pc-result-price"><small>Round ${round} · Actual price</small>
          <strong>${money(current.price)}</strong><span>${outcome}</span></div>
      </div>
      <div class="pc-result-teams">${values.map((value, i) => `
        <div class="pc-result-team ${diffs[i] === best ? 'is-winner' : 'is-miss'}">
          <span class="pc-result-outcome">${diffs[i] === best ? '★ +1 point' : 'Missed this round'}</span>
          <b>${escapeHtml(teamNames[i])}</b><strong>${money(value)}</strong>
          <span>${diffs[i] === 0 ? 'Exact guess' : money(diffs[i] / 100) + (value > current.price ? ' over' : ' under')}</span>
        </div>`).join('')}</div>`,
      willOpen: popup => { popup.querySelector('.pc-reveal-photo').src = current.src; },
      didOpen: popup => {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          triggerConfettiBurst(popup.querySelector('.pc-result-price'), 32);
        }
      },
      confirmButtonText: 'Next round →', allowOutsideClick: false,
    }).then(result => { if (result.isConfirmed) nextRound(); });
  }

  async function manage() {
    if (!ready) return;
    let draft = items.map(p => ({ ...p }));
    let busy = false;
    const cardHtml = (p, i) => `<article class="photo-slot-card pc-library-item" data-index="${i}">
      <div class="photo-slot">
        <button type="button" class="pc-photo-replace" data-replace="${i}" aria-label="Replace photo ${i + 1}">
          <img src="${escapeHtml(p.src)}" alt="Photo ${i + 1}" loading="lazy">
          <span class="photo-slot-overlay">Replace</span>
        </button>
        <span class="photo-slot-num">${pad(i + 1)}</span>
        <button type="button" class="photo-slot-del" data-remove="${i}" aria-label="Remove photo ${i + 1}">×</button>
      </div>
      <label class="pc-caption-label">Caption · price or name | price
        <input class="photo-name-input" data-caption="${i}" value="${escapeHtml(p.caption)}" placeholder="Gold bracelet | $2,500" aria-label="Caption for photo ${i + 1}">
      </label>
      <span class="pc-library-price" data-price="${i}"></span>
      <div class="pc-hint-editor">
        <label>Hint from ($)<input type="number" min="0" max="1000000000" step="0.01" data-low="${i}" value="${Number.isFinite(p.low) ? p.low : ''}"></label>
        <label>to ($)<input type="number" min="0" max="1000000000" step="0.01" data-high="${i}" value="${Number.isFinite(p.high) ? p.high : ''}"></label>
      </div>
      <button type="button" class="pm-btn pc-auto-hint" data-auto="${i}">Auto hint</button>
    </article>`;
    const result = await VHAlert.fire({
      title: "Price Guess Image Library", width: 840,
      customClass: { popup: 'vh-swal pc-library-popup' },
      html: `<div class="photo-manager pc-library">
        <p class="pc-library-help">Enter <b>23,996.53$</b>, <b>$2,500</b>, or <b>Gold bracelet | $2,500</b>. The price is extracted automatically and hidden during play. Suggested hints can be edited.</p>
        <div class="photo-manager-bar">
          <button type="button" class="pm-btn" id="pcUploadBtn">+ Upload photos</button>
          <label class="pm-toggle"><input type="checkbox" id="pcDedupe" checked> Prevent duplicates</label>
        </div>
        <input type="file" id="pcLibraryUpload" accept="image/*" multiple hidden>
        <input type="file" id="pcLibraryReplace" accept="image/*" hidden>
        <p id="pcLibrarySummary" role="status"></p>
        <div class="photo-slots pc-library-grid" id="pcLibraryGrid"></div>
        <p class="pc-library-help">Missing prices or invalid hints stay in the library but are excluded from the draw. Save restarts the match. Set up privately before presenting.</p>
      </div>`,
      showCancelButton: true, confirmButtonText: "Save & restart", showLoaderOnConfirm: true,
      allowOutsideClick: false, allowEscapeKey: () => !busy && !Swal.isLoading(),
      didOpen: (popup) => {
        const grid = $('pcLibraryGrid');
        let replaceIndex = null;
        function updateSummary(message = '') {
          const count = draft.filter(playable).length;
          $('pcLibrarySummary').textContent = `${draft.length} images · ${count} ready · ${draft.length - count} excluded${message ? ' · ' + message : ''}`;
        }
        function refreshItem(i, updateHints = false) {
          const p = draft[i];
          const valid = playable(p);
          const entry = grid.querySelector(`[data-index="${i}"]`);
          entry.classList.toggle('is-invalid', !valid);
          entry.querySelector('[data-price]').textContent = p.price === null
            ? 'Excluded: add one price, e.g. Name | $2,500'
            : `${money(p.price)}${p.demo ? ' · DEMO' : ''}${valid ? ' · Ready' : ' · Excluded: fix hint range'}`;
          entry.querySelector('[data-caption]').setAttribute('aria-invalid', String(p.price === null));
          for (const part of ['low', 'high']) {
            const field = entry.querySelector(`[data-${part}]`);
            field.disabled = p.price === null;
            field.setAttribute('aria-invalid', String(p.price !== null && !valid));
            if (updateHints) field.value = Number.isFinite(p[part]) ? p[part] : '';
          }
          entry.querySelector('[data-auto]').disabled = p.price === null;
          updateSummary();
        }
        function render() {
          grid.innerHTML = draft.map(cardHtml).join('');
          draft.forEach((_, i) => refreshItem(i));
          updateSummary();
        }
        function setBusy(value) {
          busy = value;
          Swal.getConfirmButton().disabled = value;
          Swal.getCancelButton().disabled = value;
          $('pcUploadBtn').disabled = value;
          grid.inert = value;
        }
        async function upload(input, replace = null) {
          const files = Array.from(input.files || []);
          if (!files.length || busy) return;
          setBusy(true);
          let added = 0, skipped = 0, failed = 0;
          const seen = new Set(draft.filter((_, i) => i !== replace).map(p => p.src));
          try {
            for (const file of files) {
              try {
                if (!file.type.startsWith('image/')) throw new Error('Not an image');
                const src = await fileToDataUrl(file);
                const image = new Image(); image.src = src;
                await image.decode();
                if ($('pcDedupe').checked && seen.has(src)) { skipped++; continue; }
                seen.add(src);
                if (replace !== null) draft[replace] = { ...draft[replace], src };
                else draft.push({ id: nextPoolId(draft), src,
                  caption: `${cleanFileName(file.name)} | $`, name: '', price: null, low: null, high: null, demo: false });
                added++;
              } catch { failed++; }
              updateSummary(`Processing ${added + skipped + failed} / ${files.length}`);
            }
            render();
            updateSummary(`${added} ${replace === null ? 'added' : 'replaced'}, ${skipped} duplicates skipped, ${failed} failed. Save to keep changes.`);
          } finally { input.value = ''; setBusy(false); }
        }
        $('pcUploadBtn').onclick = () => $('pcLibraryUpload').click();
        $('pcLibraryUpload').onchange = (e) => upload(e.target);
        $('pcLibraryReplace').onchange = (e) => upload(e.target, replaceIndex);
        grid.addEventListener('input', (e) => {
          const input = e.target;
          if (input.dataset.caption !== undefined) {
            const i = Number(input.dataset.caption);
            const oldPrice = draft[i].price;
            const parsed = parseCaption(input.value);
            Object.assign(draft[i], { caption: input.value, name: parsed?.name || '', price: parsed?.price ?? null, demo: false });
            if (parsed && oldPrice !== parsed.price) Object.assign(draft[i], suggestHint(parsed.price));
            refreshItem(i, oldPrice !== draft[i].price);
          } else {
            const part = input.dataset.low !== undefined ? 'low' : 'high';
            const i = Number(input.dataset[part]);
            if (!Number.isInteger(i)) return;
            draft[i][part] = input.validity.valid && Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
            refreshItem(i);
          }
        });
        grid.addEventListener('click', (e) => {
          const button = e.target.closest('button');
          if (!button || busy) return;
          if (button.dataset.remove !== undefined) {
            draft.splice(Number(button.dataset.remove), 1); render();
          } else if (button.dataset.replace !== undefined) {
            replaceIndex = Number(button.dataset.replace); $('pcLibraryReplace').click();
          } else if (button.dataset.auto !== undefined) {
            const i = Number(button.dataset.auto);
            Object.assign(draft[i], suggestHint(draft[i].price)); refreshItem(i, true);
          }
        });
        render();
      },
      preConfirm: async () => {
        if (busy) return false;
        try {
          await persist(draft);
          return draft;
        } catch {
          Swal.showValidationMessage("Could not save. Browser storage may be full or unavailable; try a smaller image.");
          return false;
        }
      },
    });
    if (result.isConfirmed) { items = result.value; reset(); }
  }

  $('tabPrice').addEventListener("click", () => switchGame("price"));
  $('pcActionBtn').addEventListener("click", action);
  $('pcCard').addEventListener("click", () => { if (phase === "closed") action(); });
  $('pcCard').addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.code === "Space") {
      e.preventDefault(); e.stopPropagation();
      if (phase === "closed") action();
    }
  });
  $('pcSkipBtn').addEventListener("click", () => { if (!finished) nextRound(); });
  $('pcResetBtn').addEventListener("click", () => { if (ready) reset(); });
  $('pcManageBtn').addEventListener("click", manage);
  document.querySelectorAll('.pc-adj').forEach((button) => button.addEventListener('click', () => {
    if (finished) return;
    const i = Number(button.dataset.team);
    scores[i] = Math.max(0, scores[i] + Number(button.dataset.delta));
    renderScores();
  }));
  document.addEventListener("keydown", (e) => {
    if (!ready || activeGame !== "price" || Swal.isVisible() || e.repeat || e.metaKey || e.ctrlKey || e.altKey ||
      e.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
    if (e.code === "Space") { e.preventDefault(); action(); }
    else if (e.key.toLowerCase() === "n") $('pcSkipBtn').click();
    else if (e.key.toLowerCase() === "r") reset();
    else if (e.key.toLowerCase() === "p") manage();
  });
  async function bootLibrary() {
    $('pcManageBtn').disabled = true;
    $('pcActionBtn').disabled = true;
    $('pcSkipBtn').disabled = true;
    let saved = await idbGet(key);
    try {
      if (!Array.isArray(saved)) saved = JSON.parse(localStorage.getItem(key));
      if (!Array.isArray(saved)) {
        const legacy = JSON.parse(localStorage.getItem('vanhong_price_game_v1'));
        if (Array.isArray(legacy)) saved = legacy.map(p => ({
          ...p, caption: `${p.name} | $${p.price}`,
          demo: defaults.some(d => d.name === p.name && d.src === p.src && d.price === p.price),
        }));
      }
    } catch { /* Keep defaults if old storage cannot be read. */ }
    items = Array.isArray(saved) ? saved.map(normalize).filter(Boolean) : defaults.map(p => ({ ...p }));
    ready = true;
    $('pcManageBtn').disabled = false;
    reset();
  }
  Promise.all([mainGamesReady, bootLibrary()]).then(() => {
    $('gameLoadStatus').hidden = true;
    document.querySelector('.welcome-games').hidden = false;
  }).catch(() => {
    $('gameLoadStatus').textContent = 'Games could not load. Refresh this page to try again.';
  });
})();
