// Run: node tests/price-game.cjs (requires locally installed Chrome or Edge).
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const deadline = setTimeout(() => { console.error('FAIL: browser test timed out'); process.exit(1); }, 45000);

(async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'vh-price-test-'));
  const candidates = [process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean);
  let executable;
  for (const candidate of candidates) {
    try { await fs.access(candidate); executable = candidate; break; } catch {}
  }
  assert.ok(executable, 'Install Chrome / Edge or set CHROME_PATH');
  const browser = spawn(executable, ['--headless', '--disable-gpu', '--no-first-run',
    '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    pathToFileURL(path.resolve(__dirname, '../index.html')).href], { stdio: 'ignore' });
  let socket;
  try {
    let port;
    for (let i = 0; i < 100; i++) {
      try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
      catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    assert.ok(port, 'Browser did not start');
    console.log('Browser started');
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    console.log('Browser connected');
    let id = 0;
    const pending = new Map();
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') console.error('Browser exception:', message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      if (pending.has(message.id)) {
        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    await send('Runtime.enable');
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`Boolean(document.getElementById('pcStatus')) && !document.getElementById('pcManageBtn').disabled`)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    console.log('Price script loaded');
    await evaluate(`(async () => {
      const $ = id => document.getElementById(id);
      const check = (ok, message) => { if (!ok) throw new Error(message); };
      document.querySelector('[data-play="wheel"]').click();
      check(!$('viewWheel').hidden && $('wheelSpin').disabled, 'Empty wheel');
      $('wheelNames').value = 'Dara\\ndara';
      $('wheelAdd').click();
      check($('wheelFeedback').textContent.includes('Repeated') && !$('wheelPool').children.length, 'Reject duplicates');
      $('wheelNames').value = 'Dara S.\\nសុខា';
      $('wheelAdd').click();
      $('wheelSpin').click();
      $('wheelSpin').click();
      for (let i = 0; i < 150 && $('wheelDecision').hidden; i++) await new Promise(r => setTimeout(r, 50));
      check(!$('wheelDecision').hidden && $('wheelHistory').children.length === 1, 'One winner per spin');
      const names = [...$('wheelPool').children].map(li => li.textContent);
      const angle = parseFloat($('wheelDisc').style.transform.slice(7));
      const pointed = names[Math.floor(((360 - angle % 360) % 360) / (360 / names.length))];
      check($('wheelResult').textContent.endsWith(pointed), 'Pointer matches winner');
    })()`);
    await evaluate(`localStorage.setItem('vanhong_price_game_v1', JSON.stringify(DEFAULT_BLIND_JEWELRY.slice(0, 3).map(p => ({...p, price: 2500, low: 2000, high: 2600}))));`);
    await send('Page.reload');
    await new Promise(r => setTimeout(r, 200));
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`Boolean(document.getElementById('pcStatus')) && !document.getElementById('pcManageBtn').disabled`)) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const result = await evaluate(`(async () => {
      const $ = id => document.getElementById(id);
      const checks = [];
      const check = (value, label) => { if (!value) throw new Error(label); checks.push(label); };
      const click = id => $(id).click();
      const wait = async fn => { for (let i = 0; i < 150; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error('Timed out waiting for browser state'); };
      const edit = (selector, value) => { const el = document.querySelector(selector); el.value = value; el.dispatchEvent(new Event('input', {bubbles: true})); };
      check(!$('welcome').hidden && $('gameShell').hidden, 'Welcome is the first screen');
      for (const [game, view] of [['memory', 'viewMemory'], ['blind', 'viewBlind'], ['price', 'viewPrice'], ['wheel', 'viewWheel']]) {
        const choice = document.querySelector('[data-play="' + game + '"]');
        choice.click();
        check($('welcome').hidden && !$('gameShell').hidden && !$(view).hidden, 'Welcome opens ' + game);
        click('gameHome');
        check(!$('welcome').hidden && document.activeElement === choice, 'Welcome restores focus for ' + game);
      }
      document.querySelector('[data-play="wheel"]').click();
      check(!$('wheelDecision').hidden && $('wheelHistory').children.length === 1, 'Winner decision survives refresh');
      click('wheelRemove');
      check($('wheelPool').children.length === 1, 'Removed winner leaves draw');
      click('wheelSpin');
      for (let i = 0; i < 150 && $('wheelDecision').hidden; i++) await new Promise(r => setTimeout(r, 50));
      click('wheelKeep');
      check($('wheelPool').children.length === 1 && $('wheelHistory').children.length === 2 && !$('wheelSpin').disabled, 'Kept winner stays eligible');
      click('wheelReset'); Swal.clickConfirm();
      await wait(() => $('wheelHistory').children.length === 0 && !Swal.isVisible());
      check($('wheelPool').children.length === 2, 'New draw restores all guests');
      click('gameHome');
      document.querySelector('[data-play="price"]').click();
      check(!$('viewPrice').hidden && $('viewMemory').hidden && $('viewBlind').hidden, 'Price tab opens exclusively');
      check(document.querySelector('.pc-demo-note').textContent.startsWith('3 / 3'), 'Existing Game 3 library migrated');
      const played = [];
      for (let i = 0; i < 4; i++) { played.push($('pcFrontTag').textContent); click('pcSkipBtn'); }
      check(new Set(played.slice(0, 3)).size === 3 && played[2] !== played[3], 'Random draw has no repeats through deck or across reshuffle boundary');
      const firstPicks = new Set();
      for (let i = 0; i < 20; i++) { click('pcResetBtn'); firstPicks.add($('pcFrontTag').textContent); }
      check(firstPicks.size > 1, 'New matches randomize the first piece');
      check($('pcGuess0').disabled && $('pcPriceValue').textContent.includes('?'), 'Guesses and answer initially hidden');
      click('pcActionBtn');
      check($('pcHintRange').textContent === '$2,000 – $2,600', 'Example range appears after flip');
      check(!document.querySelector('#pcCard .card-caption') && !$('pcPhoto').alt.includes('$'), 'Game 3 photo has no caption strip or price in alt text');
      await new Promise(r => { if ($('pcPhoto').complete) r(); else { $('pcPhoto').onload = r; $('pcPhoto').onerror = r; } });
      check($('pcPhoto').naturalWidth > 0, 'Product image loads');
      click('pcActionBtn');
      check($('pcScore0').textContent === '0' && $('pcPriceValue').textContent.includes('?'), 'Empty guesses cannot reveal or score');
      $('pcGuess0').value = '24,00'; $('pcGuess1').value = '2400'; click('pcActionBtn');
      check($('pcPriceValue').textContent.includes('?'), 'Malformed prices rejected');
      $('pcGuess0').value = '2,500'; $('pcGuess1').value = '2400'; click('pcActionBtn');
      check($('pcPriceValue').textContent === '$2,500' && $('pcScore0').textContent === '1' && $('pcScore1').textContent === '0', 'Exact guess wins and actual price revealed');
      check(Swal.isVisible() && Swal.getTitle().textContent === 'Team 1 wins this round!' && document.querySelector('.pc-result-team.is-miss').textContent.includes('Team 2') && document.querySelector('.pc-result-price').textContent.includes('$2,500'), 'Round announcement shows winner, losing team and actual price');
      click('pcCard');
      check($('pcScore0').textContent === '1', 'Clicking revealed card cannot rescore');
      click('pcActionBtn');
      check($('pcRoundPill').textContent === 'ROUND 1', 'Round cannot advance behind announcement');
      Swal.clickConfirm(); await wait(() => !Swal.isVisible());
      click('pcActionBtn');
      $('pcGuess0').value = '2400'; $('pcGuess1').value = '2600'; click('pcActionBtn');
      check($('pcScore0').textContent === '2' && $('pcScore1').textContent === '1', 'Equal distance awards both teams');
      check(Swal.getTitle().textContent === 'Round tied!' && document.querySelectorAll('.pc-result-team.is-winner').length === 2 && !document.querySelector('.pc-result-team.is-miss'), 'Tie announcement awards both teams without a losing team');
      Swal.clickConfirm(); await wait(() => !Swal.isVisible());
      click('pcActionBtn');
      $('pcGuess0').value = '2500.01'; $('pcGuess1').value = '2500.02'; click('pcActionBtn');
      check($('pcActionLabel').textContent === 'New Match' && $('pcStatus').textContent.includes('wins the match'), 'Cent precision and match win');
      check(document.querySelector('.vh-winner-swal .winner-headline').textContent.includes('Team 1 Wins!') && document.querySelector('.winner-sub').textContent.includes('Price Guess') && document.querySelectorAll('.winner-team-box').length === 2 && !document.querySelector('.pc-result-details') && !document.querySelector('.pc-winner-swal'), 'Price Guess uses the exact Game 2 champion layout without extra price details');
      Swal.clickConfirm(); await wait(() => !Swal.isVisible() && $('pcScore0').textContent === '0');
      check($('pcScore0').textContent === '0' && $('pcRoundPill').textContent === 'ROUND 1', 'New match resets scores and round');
      $('pcWinTarget').value = '2';
      for (let i = 0; i < 2; i++) {
        click('pcActionBtn'); $('pcGuess0').value = '2400'; $('pcGuess1').value = '2600'; click('pcActionBtn');
        if (i === 0) { Swal.clickConfirm(); await wait(() => !Swal.isVisible()); }
      }
      check(document.querySelector('.winner-headline').textContent.includes('Tie') && $('pcScore0').textContent === '2' && $('pcScore1').textContent === '2', 'Tied match uses shared draw celebration');
      Swal.clickCancel(); await wait(() => !Swal.isVisible()); click('pcResetBtn');
      click('pcManageBtn');
      await wait(() => document.querySelectorAll('.pc-library-item').length === 3);
      check(document.querySelectorAll('.pc-library-item').length === 3, 'Independent library opens as thumbnail grid');
      for (const caption of ['No price', 'Bracelet | $24,00', 'Bracelet | $-50', 'Bracelet | $0', 'Bracelet | $2500.001', 'Bracelet $20 | $2500']) {
        edit('[data-caption="0"]', caption);
        check(document.querySelector('.pc-library-item[data-index="0"]').classList.contains('is-invalid'), 'Reject caption: ' + caption + ' ' + document.querySelector('[data-price="0"]').textContent);
      }
      edit('[data-caption="0"]', 'កងដៃ 18K | $2,550.50');
      check(document.querySelector('[data-price="0"]').textContent.includes('$2,550.50') && !document.querySelector('.pc-library-item[data-index="0"]').classList.contains('is-invalid'), 'Khmer caption and decimal price extracted');
      const suggestedLow = Number(document.querySelector('[data-low="0"]').value);
      const suggestedHigh = Number(document.querySelector('[data-high="0"]').value);
      check(suggestedLow <= 2550.5 && suggestedHigh >= 2550.5, 'Automatic hint contains extracted price');
      edit('[data-low="0"]', '3000');
      check(document.querySelector('.pc-library-item[data-index="0"]').classList.contains('is-invalid'), 'Hint outside actual price excludes piece');
      document.querySelector('[data-auto="0"]').click();
      check(!document.querySelector('.pc-library-item[data-index="0"]').classList.contains('is-invalid'), 'Auto hint repairs invalid range');
      edit('[data-low="0"]', '2000'); edit('[data-high="0"]', '2600');
      edit('[data-caption="1"]', 'Missing price');
      const transfer = new DataTransfer();
      for (let i = 0; i < 12; i++) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="rgb(' + (i * 20) + ',60,100)"/></svg>';
        transfer.items.add(new File([svg], 'Piece ' + (i + 1) + '.svg', {type: 'image/svg+xml'}));
      }
      transfer.items.add(transfer.files[0]);
      transfer.items.add(new File(['broken image'], 'broken.jpg', {type: 'image/jpeg'}));
      const replacementFile = transfer.files[2];
      $('pcLibraryUpload').files = transfer.files;
      $('pcLibraryUpload').dispatchEvent(new Event('change', {bubbles: true}));
      await wait(() => !$('pcUploadBtn').disabled);
      check(document.querySelectorAll('.pc-library-item').length === 15, 'Bulk upload appends more than 10 photos');
      check($('pcLibrarySummary').textContent.includes('1 duplicates skipped, 1 failed'), 'Duplicate and unreadable uploads handled');
      check(document.querySelectorAll('.pc-library-item.is-invalid').length === 13, 'Uploaded images without caption prices excluded');
      const replacement = new DataTransfer(); replacement.items.add(replacementFile);
      document.querySelector('[data-replace="0"]').click();
      $('pcLibraryReplace').files = replacement.files;
      // Allow replacing with an existing photo when duplicate prevention is off.
      $('pcDedupe').checked = false;
      $('pcLibraryReplace').dispatchEvent(new Event('change', {bubbles: true}));
      await wait(() => !$('pcUploadBtn').disabled);
      check(document.querySelector('.pc-library-item[data-index="0"] img').src.startsWith('data:image/jpeg'), 'Individual image replacement works');
      Swal.clickConfirm();
      await wait(() => !Swal.isVisible());
      const saved = await idbGet('vanhong_price_library_v2');
      check(saved.length === 15 && saved[0].price === 2550.5 && saved[0].low === 2000 && saved[0].high === 2600, 'Captions, images, prices and manual hints persist in IndexedDB');
      const eligible = new Set();
      for (let i = 0; i < 8; i++) { eligible.add($('pcFrontTag').textContent); click('pcSkipBtn'); }
      check(eligible.size === 2 && !eligible.has('#02'), 'Random draw excludes missing and invalid prices');
      click('pcManageBtn'); await wait(() => document.querySelector('.pc-library-item'));
      edit('[data-caption="0"]', 'Unsaved change | $999');
      Swal.clickCancel(); await wait(() => !Swal.isVisible());
      check((await idbGet('vanhong_price_library_v2'))[0].price === 2550.5, 'Cancel discards draft edits');
      click('pcManageBtn'); await wait(() => document.querySelector('.pc-library-item'));
      while (document.querySelector('[data-remove]')) document.querySelector('[data-remove]').click();
      Swal.clickConfirm(); await wait(() => !Swal.isVisible());
      check($('pcActionBtn').disabled && $('pcSkipBtn').disabled && $('pcStatus').textContent.includes('No playable'), 'Empty library handled without crash');
      check((await idbGet('vanhong_price_library_v2')).length === 0, 'Empty library persists');
      await idbSet('vanhong_price_library_v2', saved);
      click('tabBlind'); check(!$('viewBlind').hidden, 'Blind game still opens');
      click('tabMemory'); check(!$('viewMemory').hidden, 'Memory game still opens');
      click('tabPrice');
      return checks;
    })()`);
    console.log(`PASS: ${result.length} browser checks\n` + result.map((s) => `  ${s}`).join('\n'));
    await send('Page.reload');
    await new Promise(r => setTimeout(r, 200));
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`Boolean(document.getElementById('pcStatus')) && !document.getElementById('pcManageBtn').disabled`)) break;
      await new Promise(r => setTimeout(r, 100));
    }
    assert.ok(await evaluate(`document.querySelector('.pc-demo-note').textContent.startsWith('2 / 15')`), 'Library survives page reload');
    await evaluate(`idbSet('vanhong_price_library_v2', DEFAULT_BLIND_JEWELRY.map((p, i) => ({
      ...p, caption: ['23,996.53$', '6,594.9$', '9,295.16$', '9,905.24$', '12,799.68$',
        '23,432.54$', '28,575.37$', '35,815.1$', '898.58$', '6,101.94$'][i],
      name: '', price: null, low: null, high: null, demo: false
    })))`);
    await send('Page.reload');
    await new Promise(r => setTimeout(r, 200));
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`Boolean(document.getElementById('pcStatus')) && !document.getElementById('pcManageBtn').disabled`)) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const regression = await evaluate(`(async () => {
      const $ = id => document.getElementById(id);
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const wait = async fn => { for (let i = 0; i < 100; i++) { if (fn()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error('Dialog timeout'); };
      $('tabPrice').click();
      check(document.querySelector('.pc-demo-note').textContent.startsWith('10 / 10'), 'Previously excluded price-only captions automatically recover on reload');
      const price = [23996.53, 6594.9, 9295.16, 9905.24, 12799.68, 23432.54, 28575.37, 35815.1, 898.58, 6101.94][Number($('pcFrontTag').textContent.slice(1)) - 1];
      $('pcCard').click();
      check($('pcCard').classList.contains('is-flipped') && !$('pcGuess0').disabled, 'Card click flips recovered saved image');
      check(!document.querySelector('#pcCard .card-caption') && !$('pcPhoto').alt.includes('$'), 'Price-only caption does not expose answer in image name');
      $('pcGuess0').value = String(price); $('pcGuess1').value = '0'; $('pcActionBtn').click();
      check($('pcScore0').textContent === '1' && $('pcPriceValue').textContent === new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'}).format(price), 'Recovered decimal prices reveal and score correctly');
      Swal.clickConfirm(); await wait(() => !Swal.isVisible());
      $('pcManageBtn').click(); await wait(() => document.querySelector('.pc-library-item'));
      for (const caption of ['23,996.53$', '$23,996.53', '23996.53', 'Bracelet | 23,996.53$']) {
        const field = document.querySelector('[data-caption="0"]');
        field.value = caption; field.dispatchEvent(new Event('input', {bubbles:true}));
        check(!document.querySelector('.pc-library-item[data-index="0"]').classList.contains('is-invalid'), 'Accepted price format: ' + caption);
      }
      Swal.clickConfirm(); await wait(() => !Swal.isVisible());
      const saved = await idbGet('vanhong_price_library_v2');
      check(saved.length === 10 && saved.every(p => p.price > 0 && p.low <= p.price && p.high >= p.price), 'Recovered hints and prices can be saved without replacing photos');
      return 'PASS: saved price-only caption recovery, 4 input formats, card flip, hidden answer, scoring and saved hints';
    })()`);
    console.log(regression);
    await evaluate(`(async () => {
      const $ = id => document.getElementById(id);
      $('pcResetBtn').click(); $('pcWinTarget').value = '2';
      for (let i = 0; i < 2; i++) {
        $('pcActionBtn').click(); $('pcGuess0').value = '0'; $('pcGuess1').value = '1000000000'; $('pcActionBtn').click();
        if (i === 0) { Swal.clickConfirm(); while (Swal.isVisible()) await new Promise(r => setTimeout(r, 20)); $('pcActionBtn').click(); }
      }
    })()`);
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await new Promise(r => setTimeout(r, 400));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(os.tmpdir(), 'vh-price-desktop.png'), Buffer.from(shot.data, 'base64'));
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await new Promise(r => setTimeout(r, 100));
    const mobile = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    await fs.writeFile(path.join(os.tmpdir(), 'vh-price-mobile.png'), Buffer.from(mobile.data, 'base64'));
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Mobile horizontal overflow');
    assert.ok(await evaluate(`[...document.querySelectorAll('#viewPrice .team-card, #pcCard, .game-tabs, #pcActionBtn, .pc-library-grid')].every(el => el.getBoundingClientRect().right <= innerWidth)`), 'Mobile controls clipped');
    console.log('PASS: mobile width fits; screenshots saved in ' + os.tmpdir());
    await evaluate("(async () => { Swal.close(); while (document.querySelector('.swal2-container')) await new Promise(r => setTimeout(r, 20)); document.getElementById('gameHome').click(); })()");
    for (const width of [390, 1440]) {
      await send('Emulation.setDeviceMetricsOverride', {width, height: 900, deviceScaleFactor: 1, mobile: width < 700});
      await evaluate("Promise.all([...document.querySelectorAll('.welcome img')].map(img => img.decode()))");
      const welcomeShot = await send('Page.captureScreenshot', {format: 'png'});
      await fs.writeFile(path.join(os.tmpdir(), 'vh-welcome-' + width + '.png'), Buffer.from(welcomeShot.data, 'base64'));
    }
    await evaluate(`(() => {
      document.querySelector('[data-play="wheel"]').click();
      const field = document.getElementById('wheelNames');
      field.value = Array.from({length: 29}, (_, i) => (i + 3) + '. សុខ សុភា').join('\\n');
      document.getElementById('wheelAdd').click();
      const canvas = document.getElementById('wheelDisc');
      const pixels = canvas.getContext('2d').getImageData(0, 0, 800, 800).data;
      const ink = Array(31).fill(0);
      for (let y = 0; y < 800; y++) {
        for (let x = 0; x < 800; x++) {
          const dx = x - 400, dy = y - 400;
          const r = Math.hypot(dx, dy);
          if (r < 180 || r > 372) continue;
          const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
          const sector = Math.floor(turn * 31);
          const p = (y * 800 + x) * 4;
          const red = pixels[p], green = pixels[p + 1];
          if (sector % 2 ? red === 67 && green === 31 : red === 255 && green === 248) ink[sector]++;
        }
      }
      if (ink.some(n => n < 12)) throw new Error('Missing guest label in 31-slice wheel: ' + ink);
    })()`);
    console.log('PASS: guest label pixels in all 31 slices with Khmer names');
  } finally {
    if (socket) socket.close();
    browser.kill();
    await new Promise(r => setTimeout(r, 500));
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  }
})().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => clearTimeout(deadline));
