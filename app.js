/* Light Up prototype - vanilla JS. All data stays on this device. */
(function () {
  'use strict';

  var LS_KEY = 'lightup.progress.v1';

  /* ---------- progress state ----------
     practiced: station finished at least one saved reading (lantern lit).
     No automatic "mastery": self-marked readings are practice evidence only,
     until her objectives define teacher-approved criteria. */
  function blank() {
    return { practiced: {}, marked: {}, readings: {}, reflections: {}, personal: [], updated: 0 };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_KEY));
      if (s && typeof s === 'object') {
        if (s.lit && !s.practiced) { s.practiced = s.lit; delete s.lit; } // migrate v0
        if (!s.practiced) s.practiced = {};
        if (!s.personal) s.personal = [];
        return s;
      }
    } catch (e) {}
    return blank();
  }
  function save() {
    state.updated = Date.now();
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }
  var state = load();

  function readingsWord(n) {
    if (n === 1) return 'קריאה אחת';
    if (n === 2) return 'שתי קריאות';
    return n + ' קריאות';
  }

  function practicedCount() { return PATHWAY.filter(function (s) { return state.practiced['s' + s.n]; }).length; }
  function readingsCount() {
    var n = 0;
    Object.keys(state.readings).forEach(function (k) { n += state.readings[k].attempts || 0; });
    return n;
  }

  /* ---------- lantern + star svg ---------- */
  function lanternSVG(mode) {
    // mode: 'off' | 'practiced'
    var lit = mode !== 'off';
    var body = lit ? '#f6b73c' : '#3a4668',
        glass = lit ? '#ffe9b0' : '#242e4d',
        frame = lit ? '#8a5a1e' : '#56618a',
        glowOp = lit ? '0.22' : '0';
    return '<svg class="node-lantern" viewBox="0 0 64 96" width="44" height="66" aria-hidden="true">' +
      (lit ? '<ellipse cx="32" cy="52" rx="26" ry="30" fill="#f6b73c" opacity="' + glowOp + '"/>' : '') +
      '<line x1="32" y1="0" x2="32" y2="10" stroke="' + frame + '" stroke-width="3"/>' +
      '<circle cx="32" cy="13" r="4" fill="none" stroke="' + frame + '" stroke-width="3"/>' +
      '<path d="M18 22 h28 l-3 -6 h-22 z" fill="' + frame + '"/>' +
      '<path d="M16 24 h32 l4 34 -6 14 h-28 l-6 -14 z" fill="' + body + '" stroke="' + frame + '" stroke-width="2.5"/>' +
      '<path d="M24 30 h16 l2.5 24 -4 10 h-13 l-4 -10 z" fill="' + glass + '"/>' +
      (lit ? '<path d="M32 38 c4 5 5 9 0 15 c-5 -6 -4 -10 0 -15 z" fill="#e8842c"/>' : '<path d="M28 36 h8 v14 h-8 z" fill="#1b2340" opacity="0.5"/>') +
      '<path d="M22 72 h20 l3 8 h-26 z" fill="' + frame + '"/>' +
      '<rect x="28" y="80" width="8" height="6" rx="2" fill="' + frame + '"/>' +
      '<line x1="32" y1="86" x2="32" y2="93" stroke="' + frame + '" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  /* ---------- map screen ---------- */
  var POS = [
    { y: '2%',  x: '72%' }, { y: '9.5%', x: '26%' }, { y: '17%', x: '72%' }, { y: '24.5%', x: '26%' },
    { y: '32%', x: '72%' }, { y: '39.5%', x: '26%' }, { y: '47%', x: '72%' }, { y: '54.5%', x: '26%' },
    { y: '62%', x: '72%' }, { y: '69.5%', x: '26%' }, { y: '77%', x: '72%' }, { y: '84.5%', x: '26%' },
    { y: '92%', x: '72%' }
  ];

  function stationMode(s) {
    return state.practiced['s' + s.n] ? 'practiced' : 'off';
  }

  function renderMap() {
    var el = document.getElementById('stations');
    el.innerHTML = '<svg class="map-path" aria-hidden="true"><path id="map-path-line" fill="none" stroke="#f6b73c" stroke-width="2.5" stroke-dasharray="6 7" opacity="0.5"/></svg>';
    document.getElementById('lit-counter').textContent =
      'תרגלתי ' + practicedCount() + ' מתוך ' + PATHWAY.length + ' תחנות · סך הכל ' + readingsWord(readingsCount());
    PATHWAY.forEach(function (s, i) {
      var mode = stationMode(s);
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'station-node' + (mode !== 'off' ? ' is-' + mode : '');
      d.style.setProperty('--y', POS[i].y);
      d.style.setProperty('--x', POS[i].x);
      d.innerHTML = lanternSVG(mode) +
        '<span class="node-label">תחנה ' + s.n + ' · ' + s.grade + '</span><span class="node-name">' + s.he + '</span>';
      d.addEventListener('click', function () { openStation(s.n); });
      el.appendChild(d);
    });
    requestAnimationFrame(drawPath);
  }

  // serpentine path through the actual rendered station centers
  function drawPath() {
    var el = document.getElementById('stations');
    var svg = el.querySelector('.map-path');
    var line = document.getElementById('map-path-line');
    if (!svg || !line) return;
    var nodes = el.querySelectorAll('.station-node');
    if (!nodes.length) return;
    var W = el.clientWidth, H = el.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var pts = [];
    nodes.forEach(function (n) {
      pts.push([n.offsetLeft, n.offsetTop + n.offsetHeight / 2]); // offsetLeft = visual center (translateX(-50%))
    });
    var dAttr = 'M ' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      var p0 = pts[i - 1], p1 = pts[i];
      var midY = (p0[1] + p1[1]) / 2;
      dAttr += ' C ' + p0[0] + ' ' + midY + ', ' + p1[0] + ' ' + midY + ', ' + p1[0] + ' ' + p1[1];
    }
    line.setAttribute('d', dAttr);
  }
  var resizeT = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      if (!document.getElementById('screen-map').hidden) drawPath();
    }, 150);
  });

  /* ---------- practice screen ---------- */
  var current = null,
      timer = { t: 0, id: null, running: false },
      markedNow = {},
      pickingLast = false,
      listenMode = false;

  /* ---------- word pronunciation ----------
     Uses the device's own speech (speechSynthesis): the student hears how a word
     sounds. The STUDENT'S VOICE never leaves the device - no speech recognition,
     no audio upload. On some desktop browsers the speech voice itself may be a
     service voice, but only the app's own word text is sent, never recordings. */
  function speakWord(w) {
    if (!('speechSynthesis' in window)) {
      recStatuses('הדפדפן הזה לא תומך בהשמעת מילים');
      return;
    }
    var u = new SpeechSynthesisUtterance(w);
    u.lang = 'en-US'; u.rate = 0.85;
    // Use US-English only. If absent, report unavailable rather than substitute.
    var vs = window.speechSynthesis.getVoices(), v = null;
    for (var i = 0; i < vs.length; i++) { if (/^en([-_]US)/i.test(vs[i].lang) && vs[i].localService) { v = vs[i]; break; } }
    if (!v) for (i = 0; i < vs.length; i++) { if (/^en([-_]US)/i.test(vs[i].lang)) { v = vs[i]; break; } }
    if (!v) {
      recStatuses('אין במכשיר זה כרגע קול באנגלית אמריקאית. אפשר להקליט ולהאזין לקריאה שלכם.');
      return;
    }
    u.voice = v;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
  function recStatuses(msg) {
    ['rec-status-read', 'rec-status-text', 'rec-status-personal', 'tt-status'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = msg;
    });
  }
  function setListenMode(on) {
    listenMode = on;
    ['btn-listen-mode', 'btn-listen-mode-text', 'btn-listen-mode-personal'].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-on', on);
      b.textContent = on ? '🔊 שמיעת מילים: פועל - נוגעים במילה' : '🔊 שמיעת מילים: כבוי';
    });
    document.getElementById('reader-words').classList.toggle('listening', on);
    document.getElementById('passage-words').classList.toggle('listening', on);
    var pw = document.getElementById('personal-words');
    if (pw) pw.classList.toggle('listening', on);
  }

  /* ---------- text-reading stage ----------
     Original connected passages (three per station). Picker chooses the
     text; tap = hear the word (listen mode) or a session-only visual mark; each text
     has its own per-station recording slot. */
  var currentText = 0;
  function stationTexts() { return (current && current.texts) || []; }
  function renderPassage() {
    var box = document.getElementById('passage-words');
    var picker = document.getElementById('text-picker');
    box.innerHTML = ''; picker.innerHTML = '';
    box.classList.toggle('listening', listenMode);
    var texts = stationTexts();
    if (!texts.length) return;
    if (currentText >= texts.length) currentText = 0;
    texts.forEach(function (t, i) {
      var pb = document.createElement('button');
      pb.type = 'button';
      pb.className = 'pill ' + (i === currentText ? 'pill-amber' : 'pill-ghost-dark');
      pb.textContent = 'טקסט ' + (i + 1);
      pb.addEventListener('click', function () {
        stopAnyRecording();
        currentText = i;
        renderPassage();
        refreshTextRecUI();
      });
      picker.appendChild(pb);
    });
    texts[currentText].split(/\s+/).forEach(function (w) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'word'; b.textContent = w;
      b.addEventListener('click', function () {
        if (listenMode) { speakWord(w); return; }
        b.classList.toggle('is-marked');
      });
      box.appendChild(b);
      box.appendChild(document.createTextNode(' '));
    });
  }

  function stationWords(s) {
    // the words stage always shows the word list; a station's reading-rule text
    // (s.passage) lives in the separate text stage
    return s.words.slice();
  }
  function fmt(t) { return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }

  /* Rule explainer players appear as soon as a station opens.
     Colorful kid-friendly YouTube embeds on every rule station where a
     verified fit exists; self-hosted Hebrew explainer MP4 remains for
     station 11 (ough). Station 13 (fluency) has no video. */
  var RULE_VIDEOS = {
    /* 11 (ough): no video yet - the self-hosted explainer file was not in the backup */
  };
  var RULE_YT = {
    1: 'RUSCz41aDug',
    2: 'dkIdE9WQbM0',
    3: 'gp1UmVSlLJ4',
    4: 'RCCFqWV8S7E',
    5: 'Yudtz66-GPQ',
    6: '4pdmaKQauXc',
    7: 'M1eCU5yZOJk',
    8: 'DHC-GWFNSL0',
    9: '6TkCqtBMHR8',
    10: 'f1LzjZ209PU',
    12: 'psUPYR235O8'
  };
  function clearRuleVideo() {
    var vid = document.getElementById('rule-video');
    var yt = document.getElementById('rule-video-yt');
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    vid.hidden = true;
    yt.innerHTML = '';
    yt.hidden = true;
  }
  function setupRuleVideo(n) {
    var box = document.getElementById('rule-video-box');
    var vid = document.getElementById('rule-video');
    var yt = document.getElementById('rule-video-yt');
    clearRuleVideo();
    var src = RULE_VIDEOS[n];
    var ytid = RULE_YT[n];
    box.hidden = !src && !ytid;
    if (src) {
      box.dataset.kind = 'file';
      box.dataset.ytid = '';
      vid.src = src;
      vid.hidden = false;
    } else if (ytid) {
      box.dataset.kind = 'yt';
      box.dataset.ytid = ytid;
      yt.innerHTML = '<div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/' +
        ytid + '?autoplay=1&rel=0&playsinline=1" title="סרטון הסבר על הכלל" ' +
        'allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
      yt.hidden = false;
    }
  }

  /* ---------- letter buttons + letter popup (station 1, words stage) ----------
     26 letter buttons (a-z) sit at the top of the first CVC station's reading
     tab. Each opens a dialog with a short American-accent video about the
     letter (Jack Hartmann, YouTube, same embed style as the rule videos) and
     CVC words for that letter; tapping a word speaks it like listen mode.
     Nothing is stored - the popup keeps no progress or recordings. */
  function renderCvcLetters() {
    var wrap = document.getElementById('cvc-letters');
    var btns = document.getElementById('cvc-letter-btns');
    if (!wrap || !btns) return;
    var show = !!current && current.stage === 'cvc';
    wrap.hidden = !show;
    if (!show || btns.children.length) return;
    CVC_LETTERS.forEach(function (L) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cvc-letter-btn';
      b.innerHTML = '<span class="clb-big">' + L.label.charAt(0) + '</span><span class="clb-small">' + L.label.charAt(1) + '</span>';
      b.setAttribute('aria-label', 'האות ' + L.label);
      b.addEventListener('click', function () { openLetterDlg(L); });
      btns.appendChild(b);
    });
  }
  function openLetterDlg(L) {
    document.getElementById('dlg-letter-title').textContent = 'האות ' + L.label;
    document.getElementById('dlg-letter-yt').innerHTML = '<div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/' +
      L.yt + '?autoplay=1&rel=0&playsinline=1" title="סרטון האות ' + L.label + '" ' +
      'allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
    var box = document.getElementById('dlg-letter-words');
    box.innerHTML = '';
    L.words.forEach(function (w) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'word'; b.textContent = w;
      b.addEventListener('click', function () { speakWord(w); });
      box.appendChild(b);
      box.appendChild(document.createTextNode(' '));
    });
    document.getElementById('dlg-letter').showModal();
  }
  function closeLetterDlg() {
    var d = document.getElementById('dlg-letter');
    document.getElementById('dlg-letter-yt').innerHTML = '';
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (d.open) d.close();
  }

  function openStation(n) {
    stopAnyRecording();
    gameReset();
    current = PATHWAY.find(function (s) { return s.n === n; });
    currentText = 0;
    markedNow = {};
    setListenMode(false);
    exitPickMode();
    stopTimer(); timer.t = 0; timer.done = false; updateTimer();
    var rl1 = document.getElementById('wcpm-result'); if (rl1) rl1.hidden = true;
    document.getElementById('st-title').textContent = 'תחנה ' + n + ' · ' + current.he;
    document.getElementById('st-sub').textContent = current.grade + ' · ' + current.en + (current.note ? ' · ' + current.note : '');
    setupRuleVideo(n);
    renderCvcLetters();
    document.getElementById('btn-finish').hidden = true;
    renderWords();
    document.getElementById('tab-btn-text').hidden = !stationTexts().length;
    renderPassage();
    setStats(null, null, 0);
    document.getElementById('flash-hint').textContent = markedList().length ?
      'מתרגלים את המילים שסומנו בקריאה' + (current.sight ? ' + מילים לדעת בעל-פה' : '') + ':' :
      'עוד לא סומנו מילים - מתרגלים את כל מילי התחנה' + (current.sight ? ' ומילים בעל-פה' : '') + ':';
    document.getElementById('flash-card').textContent = '—';
    resetRecordUI();
    switchTab('read');
    document.getElementById('screen-map').hidden = true;
    document.getElementById('screen-practice').hidden = false;
    window.scrollTo(0, 0);
  }

  function renderWords() {
    var box = document.getElementById('reader-words');
    box.innerHTML = '';
    box.classList.toggle('picking', pickingLast);
    stationWords(current).forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'word'; b.textContent = w;
      if (markedNow[i]) b.classList.add('is-marked');
      b.addEventListener('click', function () { onWordTap(i, b); });
      box.appendChild(b);
      box.appendChild(document.createTextNode(' '));
    });

  }

  function onWordTap(i, b) {
    if (pickingLast) { finalizeReading(i); return; }
    if (listenMode) { speakWord(b.textContent); return; }
    markedNow[i] = !markedNow[i];
    b.classList.toggle('is-marked', !!markedNow[i]);
    setStats(null, null, markedCount());
  }

  function markedCount() {
    return Object.keys(markedNow).filter(function (k) { return markedNow[k]; }).length;
  }

  function markedList() {
    var saved = state.marked['s' + current.n] || [];
    var now = Object.keys(markedNow).filter(function (k) { return markedNow[k]; })
      .map(function (k) { return stationWords(current)[+k]; });
    var set = {};
    saved.concat(now).forEach(function (w) { if (w) set[w] = 1; });
    return Object.keys(set);
  }

  function setStats(wcpm, acc, marked) {
    if (marked !== null && marked !== undefined) document.getElementById('stat-marked').textContent = marked;
    document.getElementById('stat-wcpm').textContent = wcpm == null ? '—' : wcpm;
    document.getElementById('stat-acc').textContent = acc == null ? '—' : acc + '%';
  }

  function updateTimer() { document.getElementById('timer').textContent = fmt(timer.t); }
  function startTimer() {
    if (timer.done) { timer.t = 0; timer.done = false; markedNow = {}; renderWords(); setStats(null, null, 0); var r9 = document.getElementById('wcpm-result'); if (r9) r9.hidden = true; }
    timer.running = true;
    document.getElementById('btn-timer').textContent = 'עצירה';
    document.getElementById('btn-finish').hidden = false;
    timer.base = timer.t; timer.t0 = Date.now();
    timer.id = setInterval(function () { timer.t = timer.base + Math.round((Date.now() - timer.t0) / 1000); updateTimer(); }, 500);
  }
  function stopTimer() {
    if (timer.running && timer.t0) { timer.t = timer.base + Math.round((Date.now() - timer.t0) / 1000); updateTimer(); }
    timer.running = false;
    if (timer.id) clearInterval(timer.id); timer.id = null;
    document.getElementById('btn-timer').textContent = 'התחלה';
  }

  /* finish = enter "tap the last word you read" mode; only then compute + save.
     WCPM/accuracy are computed ONLY over words actually read (0..lastIdx). */
  function enterPickMode() {
    stopTimer();
    document.getElementById('btn-timer').textContent = 'המשך';
    pickingLast = true;
    document.getElementById('btn-finish').hidden = true;
    document.getElementById('lastword-bar').hidden = false;
    renderWords();
  }
  function exitPickMode() {
    pickingLast = false;
    document.getElementById('lastword-bar').hidden = true;
    var box = document.getElementById('reader-words');
    if (box) box.classList.remove('picking');
  }

  function finalizeReading(lastIdx) {
    var words = stationWords(current);
    var read = lastIdx + 1;
    // weak words only count if they are inside the actually-read range
    var weakIdx = Object.keys(markedNow).filter(function (k) { return markedNow[k] && +k <= lastIdx; });
    var correct = read - weakIdx.length;
    var acc = Math.round((correct / read) * 100);
    var secs = timer.t;
    var wcpm = secs >= 1 ? Math.round((correct / secs) * 60) : null;
    var wpmRaw = secs >= 1 ? Math.round((read / secs) * 60) : null;

    var key = 's' + current.n;
    var prev = state.readings[key] || { attempts: 0, bestWcpm: null, lastAcc: null };
    state.readings[key] = {
      attempts: prev.attempts + 1,
      bestWcpm: wcpm ? Math.max(prev.bestWcpm || 0, wcpm) : prev.bestWcpm,
      lastAcc: acc, lastWords: read, lastAt: Date.now()
    };
    state.marked[key] = weakIdx.map(function (k) { return words[+k]; });
    state.practiced[key] = true; // practice milestone only - no automatic mastery
    save();

    // visual: highlight the read range and the last word
    var box = document.getElementById('reader-words');
    Array.prototype.forEach.call(box.querySelectorAll('.word'), function (b, i) {
      if (i <= lastIdx) b.classList.add('is-read');
      if (i === lastIdx) b.classList.add('is-last');
    });
    exitPickMode();
    timer.done = true;
    document.getElementById('btn-timer').textContent = 'קריאה חדשה';
    setStats(wcpm, acc, weakIdx.length);
    var rl = document.getElementById('wcpm-result');
    if (rl) {
      rl.hidden = false;
      rl.textContent = wcpm == null
        ? 'לא נמדד זמן - מתחילים את הטיימר לפני הקריאה ועוצרים בסיום, כדי לחשב מילים לדקה.'
        : 'נקראו ' + read + ' מילים ב-' + fmt(secs) + ' · ' + correct + ' נכונות (' + weakIdx.length + ' סומנו כשגיאה) · WCPM: ' + wcpm +
          ' מילים נכונות לדקה · מילים לדקה בלי הורדת שגיאות: ' + wpmRaw +
          (secs < 20 ? ' · (זמן קצר מאוד - המספר פחות מייצג)' : '');
    }

    alert('הקריאה נשמרה. נקראו ' + read + ' מילים מתוך ' + words.length +
      ' · דיוק (סימון ידני): ' + acc + '%' +
      (wcpm != null ? ' · ' + wcpm + ' מילים נכונות לדקה' : ' · לא נמדד זמן') +
      ' · הפנס דולק - התחנה תורגלה');
  }

  /* ---------- flash words ---------- */
  var flashTimer = null;
  function flashRound() {
    // MoE BB2: sight words are reviewed often, so they join every flash round;
    // her phrase drills join too (word practice, not counted as texts)
    var list = markedList().concat(current.sight || [], current.phrases || []);
    list = list.filter(function (w, i) { return w && list.indexOf(w) === i; });
    if (!list.length) list = current.words.length ? current.words : stationWords(current);
    var i = 0, card = document.getElementById('flash-card');
    var speed = +document.getElementById('flash-speed').value;
    clearInterval(flashTimer);
    card.textContent = list[0];
    flashTimer = setInterval(function () {
      i = (i + 1) % list.length;
      card.textContent = list[i];
      if (i === list.length - 1) setTimeout(function () { clearInterval(flashTimer); card.textContent = 'סוף הסבב'; }, speed);
    }, speed);
  }

  /* ---------- record / playback / reflection ---------- */
  var mediaRec = null, recChunks = [];
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('lightup-audio', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('rec'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function recSaveKey(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('rec', 'readwrite');
        tx.objectStore('rec').put(blob, key);
        tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function recDeleteKey(key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('rec', 'readwrite');
        tx.objectStore('rec').delete(key);
        tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function recLoadKey(key) {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var q = db.transaction('rec', 'readonly').objectStore('rec').get(key);
        q.onsuccess = function () { res(q.result || null); };
        q.onerror = function () { res(null); };
      });
    });
  }
  /* recordings: the words stage shares one slot per station (read tab + record tab);
     the text stage has its own slot ('s3:text0'); each personal text has its own
     slot ('p<id>'). ctx: 'read' | 'tab' | 'text' | 'personal'. */
  function recEls(ctx) {
    if (ctx === 'text') return {
      btn: document.getElementById('btn-rec-text'),
      del: document.getElementById('btn-del-rec-text'),
      st: document.getElementById('rec-status-text'),
      audio: document.getElementById('playback-text'),
      note: document.getElementById('rec-text-note'),
      key: current ? 's' + current.n + ':text' + currentText : ''
    };
    if (ctx === 'read') return {
      btn: document.getElementById('btn-rec-read'),
      del: document.getElementById('btn-del-rec-read'),
      st: document.getElementById('rec-status-read'),
      audio: document.getElementById('playback-read'),
      note: document.getElementById('rec-read-note'),
      key: current ? 's' + current.n : ''
    };
    if (ctx === 'personal') return {
      btn: document.getElementById('btn-rec-personal'),
      del: document.getElementById('btn-del-rec-personal'),
      st: document.getElementById('rec-status-personal'),
      audio: document.getElementById('playback-personal'),
      note: document.getElementById('rec-personal-note'),
      key: 'p' + currentPersonalId
    };
    return {
      btn: document.getElementById('btn-rec'),
      del: document.getElementById('btn-del-rec'),
      st: document.getElementById('rec-status'),
      audio: document.getElementById('playback'),
      note: null,
      key: current ? 's' + current.n : ''
    };
  }
  function paintRec(ctx, blob, msg) {
    var ui = recEls(ctx);
    ui.st.textContent = msg || '';
    if (blob) {
      ui.audio.src = URL.createObjectURL(blob); ui.audio.hidden = false;
      ui.del.hidden = false;
      if (ui.note) ui.note.hidden = false;
    } else {
      ui.audio.hidden = true; ui.audio.removeAttribute('src');
      ui.del.hidden = true;
      if (ui.note) ui.note.hidden = true;
    }
  }
  function refreshRecCtx(ctx, blob, msg) {
    var ui = recEls(ctx);
    ui.btn.disabled = false;
    ui.btn.textContent = blob ? 'הקלטה חדשה' : (ctx === 'tab' ? 'התחלת הקלטה' : '🎙 הקלטת הקריאה שלי');
    paintRec(ctx, blob, msg);
  }
  function refreshTextRecUI() {
    recLoadKey('s' + current.n + ':text' + currentText).then(function (blob) {
      refreshRecCtx('text', blob, blob ? 'נמצאה הקלטה שמורה מהמכשיר הזה' : '');
    });
  }
  function refreshPersonalRecUI() {
    if (!currentPersonalId) return;
    recLoadKey('p' + currentPersonalId).then(function (blob) {
      refreshRecCtx('personal', blob, blob ? 'נמצאה הקלטה שמורה מהמכשיר הזה' : '');
    });
  }
  function refreshRecUI() {
    recLoadKey('s' + current.n).then(function (blob) {
      ['read', 'tab'].forEach(function (ctx) {
        refreshRecCtx(ctx, blob, blob ? 'נמצאה הקלטה שמורה מהמכשיר הזה' : '');
      });
      if (blob) showReflection();
      else document.getElementById('reflection').hidden = true;
    });
    refreshTextRecUI();
  }
  function setRecButtonsRecording(on) {
    ['read', 'tab', 'text', 'personal'].forEach(function (ctx) {
      var ui = recEls(ctx);
      ui.btn.textContent = on ? '⏹ עצירת הקלטה' : 'הקלטה חדשה';
      if (on) ui.st.textContent = 'מקליט...';
    });
  }
  function stopAnyRecording() {
    if (mediaRec && mediaRec.state === 'recording') mediaRec.stop();
    if (typeof avStopLoop === 'function') avStopLoop();
  }
  function resetRecordUI() {
    document.getElementById('btn-rec').disabled = false;
    document.getElementById('btn-rec-read').disabled = false;
    document.getElementById('btn-rec-text').disabled = false;
    document.getElementById('btn-rec-personal').disabled = false;
    refreshRecUI();
  }
  function deleteRecording(ctx) {
    var key = recEls(ctx).key;
    recDeleteKey(key).then(function () {
      if (ctx === 'read' || ctx === 'tab') {
        ['read', 'tab'].forEach(function (c) { refreshRecCtx(c, null, 'ההקלטה נמחקה מהמכשיר'); });
        document.getElementById('reflection').hidden = true;
      } else {
        refreshRecCtx(ctx, null, 'ההקלטה נמחקה מהמכשיר');
      }
    }).catch(function () {
      recEls(ctx).st.textContent = 'המחיקה לא הצליחה';
    });
  }
  function showReflection() {
    document.getElementById('reflection').hidden = false;
    var r = state.reflections['s' + current.n];
    if (r) {
      document.querySelectorAll('#reflection-faces button').forEach(function (b) {
        b.classList.toggle('is-picked', b.dataset.face === r.face);
      });
      document.getElementById('reflection-note').value = r.note || '';
    }
  }
  var recCtx = null, recKey = '';
  function toggleRecord(ctx) {
    if (mediaRec && mediaRec.state === 'recording') { mediaRec.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      recEls(ctx).st.textContent = 'הדפדפן הזה לא תומך בהקלטה';
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      mediaRec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recCtx = ctx;
      recKey = recEls(ctx).key;
      recChunks = [];
      mediaRec.ondataavailable = function (e) { if (e.data.size) recChunks.push(e.data); };
      mediaRec.onstop = function () {
        avStopLoop();
        stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(recChunks, { type: mediaRec.mimeType || 'audio/webm' });
        var ctx0 = recCtx, key = recKey;
        recSaveKey(key, blob).then(function () {
          if (ctx0 === 'read' || ctx0 === 'tab') {
            ['read', 'tab'].forEach(function (c) { refreshRecCtx(c, blob, 'נשמר במכשיר. מאזינים ומשווים למילים שעל המסך'); });
            showReflection();
          } else {
            refreshRecCtx(ctx0, blob, 'נשמר במכשיר. מאזינים ומשווים לטקסט שעל המסך');
          }
        }).catch(function () {
          setRecButtonsRecording(false);
          recEls(ctx0).st.textContent = 'ההקלטה לא נשמרה (אחסון חסום)';
        });
      };
      mediaRec.start();
      setRecButtonsRecording(true);
      if (currentAvatar()) avUseStream(stream);
    }).catch(function () {
      recEls(ctx).st.textContent = 'צריך לאשר מיקרופון כדי להקליט';
    });
  }

  /* ---------- personal text from a photographed book page ----------
     Photo -> on-device OCR (tesseract.js, English) -> student reviews and
     corrects the text -> saved on this device and practiced like the station
     texts, with its own local recording slot. The photo never leaves the
     device; only the OCR component itself is downloaded from a CDN. */
  var currentPersonalId = null;
  var lastPhoto = null; // { blob, url } - resized capture for preview + re-OCR

  function personalTexts() { return state.personal || []; }
  function getPersonal(id) {
    return personalTexts().filter(function (t) { return t.id === id; })[0] || null;
  }

  function renderPersonalList() {
    var box = document.getElementById('personal-list');
    if (!box) return;
    box.innerHTML = '';
    personalTexts().forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'personal-item';
      var name = document.createElement('span');
      name.textContent = '✏️ ' + t.title;
      var meta = document.createElement('span');
      meta.className = 'pi-words';
      meta.textContent = t.text.split(/\s+/).filter(Boolean).length + ' מילים · לתרגול';
      b.appendChild(name); b.appendChild(meta);
      b.addEventListener('click', function () { openPersonal(t.id); });
      box.appendChild(b);
    });
  }

  function openPersonal(id, forceEdit) {
    stopAnyRecording();
    currentPersonalId = id;
    setListenMode(false);
    document.getElementById('screen-map').hidden = true;
    document.getElementById('screen-practice').hidden = true;
    document.getElementById('screen-personal').hidden = false;
    var t = getPersonal(id);
    if (t && !forceEdit) showPersonalRead(t);
    else showPersonalEdit(t);
    window.scrollTo(0, 0);
  }

  function showPersonalEdit(t) {
    document.getElementById('personal-edit').hidden = false;
    document.getElementById('personal-read').hidden = true;
    document.getElementById('personal-text').value = t ? t.text : '';
    document.getElementById('personal-title').value = t ? t.title : '';
    document.getElementById('personal-img').hidden = !lastPhoto;
    document.getElementById('btn-personal-reclear').hidden = !lastPhoto;
    document.getElementById('ocr-status').textContent = '';
  }

  function showPersonalRead(t) {
    document.getElementById('personal-edit').hidden = true;
    document.getElementById('personal-read').hidden = false;
    document.getElementById('personal-read-title').textContent = t.title;
    renderPersonalWords(t.text);
    refreshPersonalRecUI();
  }

  function renderPersonalWords(text) {
    var box = document.getElementById('personal-words');
    box.innerHTML = '';
    box.classList.toggle('listening', listenMode);
    text.split(/\s+/).filter(Boolean).forEach(function (w) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'word'; b.textContent = w;
      b.addEventListener('click', function () {
        if (listenMode) { speakWord(w); return; }
        b.classList.toggle('is-marked');
      });
      box.appendChild(b);
      box.appendChild(document.createTextNode(' '));
    });
  }

  function savePersonalText() {
    var text = document.getElementById('personal-text').value.trim();
    var st = document.getElementById('ocr-status');
    if (!text) { st.textContent = 'כותבים או מזהים טקסט קודם'; return; }
    var title = document.getElementById('personal-title').value.trim() || 'הטקסט שלי';
    if (!state.personal) state.personal = [];
    var t = getPersonal(currentPersonalId);
    if (t) { t.title = title; t.text = text; t.at = Date.now(); }
    else {
      t = { id: 'p' + Date.now(), title: title, text: text, at: Date.now() };
      state.personal.push(t);
    }
    save();
    currentPersonalId = t.id;
    renderPersonalList();
    showPersonalRead(t);
  }

  function deletePersonalText() {
    var id = currentPersonalId;
    if (!id) return;
    if (!confirm('למחוק את הטקסט הזה ואת ההקלטה שלו מהמכשיר?')) return;
    state.personal = personalTexts().filter(function (t) { return t.id !== id; });
    save();
    recDeleteKey('p' + id).catch(function () {});
    currentPersonalId = null;
    renderPersonalList();
    document.getElementById('screen-personal').hidden = true;
    document.getElementById('screen-map').hidden = false;
    window.scrollTo(0, 0);
  }

  /* local OCR: tesseract.js is downloaded on first use; recognition runs fully
     in this browser tab and the image itself is never sent anywhere. */
  var tesseractReady = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    if (!tesseractReady) {
      tesseractReady = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        s.onload = res;
        s.onerror = function () { tesseractReady = null; rej(new Error('load')); };
        document.head.appendChild(s);
      });
    }
    return tesseractReady;
  }

  function prepareImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 2200, w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        var cx = c.getContext('2d');
        cx.fillStyle = '#ffffff';
        cx.fillRect(0, 0, c.width, c.height);
        cx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (b) res({ blob: b, url: c.toDataURL('image/jpeg', 0.85) });
          else rej(new Error('canvas'));
        }, 'image/jpeg', 0.9);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }

  function runOCR() {
    var st = document.getElementById('ocr-status');
    if (!lastPhoto) { st.textContent = 'בוחרים או מצלמים תמונה קודם'; return; }
    st.textContent = 'מכינים את רכיב הזיהוי...';
    loadTesseract().then(function () {
      return Tesseract.createWorker('eng', 1, {
        logger: function (m) {
          if (m.status === 'recognizing text') st.textContent = 'מזהים טקסט: ' + Math.round(m.progress * 100) + '%';
          else st.textContent = 'מכינים זיהוי...';
        }
      }).then(function (worker) {
        return worker.recognize(lastPhoto.blob).then(function (ret) {
          return worker.terminate().then(function () { return ret; });
        }, function (err) {
          return worker.terminate().then(function () { throw err; });
        });
      });
    }).then(function (ret) {
      var txt = (ret.data.text || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      document.getElementById('personal-text').value = txt;
      st.textContent = txt ? 'הזיהוי הסתיים - בודקים ומתקנים, ואז שומרים' :
        'לא זוהה טקסט - אפשר להקליד בעצמכם או לצלם שוב';
    }).catch(function () {
      st.textContent = 'הזיהוי לא הצליח - אפשר להקליד את הטקסט בעצמכם';
    });
  }

  function onPhotoChosen(input) {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    document.getElementById('ocr-status').textContent = 'מעבדים את התמונה...';
    prepareImage(f).then(function (r) {
      lastPhoto = r;
      var im = document.getElementById('personal-img');
      im.src = r.url; im.hidden = false;
      document.getElementById('btn-personal-reclear').hidden = false;
      runOCR();
    }).catch(function () {
      document.getElementById('ocr-status').textContent = 'התמונה לא נטענה - מנסים תמונה אחרת או מקלידים';
    });
  }

  /* ---------- funny challenge: tongue twisters ---------- */
  var ttIndex = -1;
  function pickTwister() {
    if (typeof TONGUE_TWISTERS === 'undefined' || !TONGUE_TWISTERS.length) return;
    var i;
    do { i = Math.floor(Math.random() * TONGUE_TWISTERS.length); } while (TONGUE_TWISTERS.length > 1 && i === ttIndex);
    ttIndex = i;
    document.getElementById('tt-text').textContent = TONGUE_TWISTERS[i];
    document.getElementById('tt-status').textContent = '';
  }

  /* ---------- progress code (export / import) ---------- */
  function encodeState() {
    return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  }
  function decodeState(txt) {
    var s = JSON.parse(decodeURIComponent(escape(atob(txt.trim()))));
    if (!s || typeof s !== 'object' || !s.practiced) throw new Error('bad');
    return s;
  }


  /* ---------- teacher code + teacher screen (all local) ---------- */
  var TM_KEY = 'lightup.teacher.v1';
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function makeTeacherCode(nick) {
    var r = {};
    PATHWAY.forEach(function (s) {
      var x = state.readings['s' + s.n];
      if (x || state.practiced['s' + s.n]) r[s.n] = [x ? x.attempts || 0 : 0, x ? x.lastAcc : null, x ? x.bestWcpm : null];
    });
    var o = { v: 1, n: String(nick || '').slice(0, 20), d: Date.now(), r: r };
    return 'LU1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  }
  function parseTeacherCode(txt) {
    txt = String(txt).trim();
    if (txt.indexOf('LU1.') !== 0) throw new Error('bad');
    var o = JSON.parse(decodeURIComponent(escape(atob(txt.slice(4)))));
    if (!o || o.v !== 1 || !o.r || typeof o.r !== 'object') throw new Error('bad');
    var clean = { v: 1, n: String(o.n == null ? '' : o.n).slice(0, 20), d: Number(o.d) || 0, r: {} };
    Object.keys(o.r).forEach(function (k) {
      var n = parseInt(k, 10), x = o.r[k];
      if (!(n >= 1 && n <= PATHWAY.length) || !Array.isArray(x)) return;
      function num(v) { v = Number(v); return isFinite(v) ? v : null; }
      clean.r[n] = [num(x[0]) || 0, num(x[1]), num(x[2])];
    });
    return clean;
  }
  function tmLoad() { try { return JSON.parse(localStorage.getItem(TM_KEY)) || []; } catch (e) { return []; } }
  function tmSave(l) { try { localStorage.setItem(TM_KEY, JSON.stringify(l)); } catch (e) {} }
  function tmRender() {
    var list = tmLoad(), box = document.getElementById('tm-table');
    if (!list.length) { box.innerHTML = '<p class="fine">עוד לא הודבקו קודים.</p>'; return; }
    var head = '<tr><th>תלמיד/ה</th><th>תחנות</th><th>קריאות</th><th>דיוק אחרון</th><th>עדכון</th></tr>';
    var rows = list.map(function (o) {
      var ks = Object.keys(o.r), att = 0, acc = [];
      ks.forEach(function (k) { att += o.r[k][0] || 0; if (o.r[k][1] != null) acc.push(o.r[k][1]); });
      var avg = acc.length ? Math.round(acc.reduce(function (a, b) { return a + b; }, 0) / acc.length) + '%' : '-';
      return '<tr><td>' + esc(o.n || '-') + '</td><td>' + ks.length + '/' + PATHWAY.length + '</td><td>' + att + '</td><td>' + avg + '</td><td>' + (o.d ? new Date(o.d).toLocaleDateString('he-IL') : '-') + '</td></tr>';
    });
    box.innerHTML = '<table class="tm-t">' + head + rows.join('') + '</table>';
  }

  /* ---------- report ---------- */
  function buildReport() {
    var lines = ['דוח התקדמות - Light Up', 'תאריך: ' + new Date().toLocaleDateString('he-IL'),
      '(הדיוק ו-WCPM מבוססים על סימון ידני של התלמיד/ה, לא על בדיקה אוטומטית)', ''];
    PATHWAY.forEach(function (s) {
      var r = state.readings['s' + s.n];
      var ref = state.reflections['s' + s.n];
      if (!r && !ref) return;
      var line = 'תחנה ' + s.n + ' (' + s.he + '): ';
      if (r) {
        line += readingsWord(r.attempts) + ', דיוק אחרון ' + r.lastAcc + '%' +
          (r.bestWcpm ? ', שיא ' + r.bestWcpm + ' מילים לדקה' : '') + ' · תורגל';
      }
      if (ref && ref.note) line += ' · רפלקציה: "' + ref.note + '"';
      var m = state.marked['s' + s.n];
      if (m && m.length) line += ' · מילים לתרגול: ' + m.join(', ');
      lines.push(line);
    });
    lines.push('', 'תחנות שתורגלו: ' + practicedCount() + ' מתוך ' + PATHWAY.length +
      ' · סך הכל: ' + readingsWord(readingsCount()));
    if (state.feedback && state.feedback.length) {
      lines.push('', 'משוב על האתר (נאסף במכשיר הזה, ' + state.feedback.length + '):');
      state.feedback.slice(-10).forEach(function (f) {
        var line = '· ' + (f.joy ? fbJoyLabel(f.joy) : 'ללא סימון');
        if (f.likes && f.likes.length) {
          line += ' · אהב/ה: ' + f.likes.map(function (id) {
            for (var i2 = 0; i2 < FB_LIKES.length; i2++) if (FB_LIKES[i2].id === id) return FB_LIKES[i2].he;
            return id;
          }).join(', ');
        }
        if (f.note) line += ' · "' + f.note + '"';
        lines.push(line);
      });
    }
    return lines.join('\n');
  }

  /* ---------- one-minute word game ----------
     Self-tapped count of words read aloud in 60 seconds. NOT an accuracy check and
     not a measured WCPM - the UI says so. Best count per station saved on device. */
  var game = { id: null, left: 0, count: 0, words: [], idx: 0 };
  function gameReset() {
    clearInterval(game.id); game.id = null;
    document.getElementById('btn-game-start').hidden = false;
    document.getElementById('btn-game-start').textContent = 'התחלת משחק';
    document.getElementById('btn-game-read').hidden = true;
    document.getElementById('game-card').hidden = true;
    document.getElementById('game-result').textContent = '';
    document.getElementById('game-timer').textContent = '1:00';
  }
  function gameStart() {
    var list = stationWords(current).slice();
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t;
    }
    game.words = list; game.idx = 0; game.count = 0; game.left = 60;
    document.getElementById('btn-game-start').hidden = true;
    document.getElementById('btn-game-read').hidden = false;
    var card = document.getElementById('game-card');
    card.hidden = false;
    card.textContent = game.words[0];
    document.getElementById('game-result').textContent = '';
    document.getElementById('game-timer').textContent = '1:00';
    clearInterval(game.id);
    game.id = setInterval(function () {
      game.left--;
      document.getElementById('game-timer').textContent = fmt(game.left);
      if (game.left <= 0) gameEnd();
    }, 1000);
  }
  function gameRead() {
    game.count++;
    game.idx = (game.idx + 1) % game.words.length;
    document.getElementById('game-card').textContent = game.words[game.idx];
  }
  function gameEnd() {
    clearInterval(game.id); game.id = null;
    document.getElementById('btn-game-start').hidden = false;
    document.getElementById('btn-game-start').textContent = 'עוד סיבוב';
    document.getElementById('btn-game-read').hidden = true;
    document.getElementById('game-card').hidden = true;
    if (!state.gameBest) state.gameBest = {};
    var key = 's' + current.n;
    var best = Math.max(state.gameBest[key] || 0, game.count);
    state.gameBest[key] = best;
    save();
    document.getElementById('game-result').textContent =
      'הספקת לקרוא ' + game.count + ' מילים בדקה (ספירה עצמית - לא נבדקה נכונות) · השיא בתחנה: ' + best;
  }

  /* ---------- הקורא במסכה (The Masked Reader) ----------
     A child-picked avatar that "reads along": its mouth moves with the child's
     voice while recording, and with the recording during playback. Purely
     visual companionship - it does not listen, judge or check accuracy.
     The choice is saved on this device only. */
  var AVATARS = [
    { id:'naruto',name:'נארוטו',face:'#ffdab8',mask:'#28344c',group:'אנימה'},
    { id:'kpopgirl',name:'כוכבת קיי־פופ',face:'#f4d3c3',mask:'#7755aa',group:'קיי־פופ'},
    { id:'kpopboy',name:'כוכב קיי־פופ',face:'#efd0bc',mask:'#bd6a90',group:'קיי־פופ'},
    { id:'stitch',name:'סטיץ׳',face:'#4aa5df',mask:'#275383',group:'דיסני'},
    { id:'elsa',name:'אלזה',face:'#ffe5d7',mask:'#35a9da',group:'דיסני'},
    { id:'mickey',name:'מיקי מאוס',face:'#ffe0bd',mask:'#242738',group:'דיסני'},

    { id: 'hero',  name: 'כוכב האור', face: '#ffd9a8', mask: '#e0512e' },
    { id: 'fox',   name: 'שועלון',   face: '#f0a35e', mask: '#4a3220' },
    { id: 'robo',  name: 'רובו-רדי', face: '#cfd8dc', mask: '#37474f' },
    { id: 'panda', name: 'פנדוני',   face: '#f7f4ee', mask: '#2f2a26' },
    { id: 'alien', name: 'חייזרון',  face: '#b5dfae', mask: '#673ab7' },
    { id: 'uni',   name: 'חד-קרן',   face: '#f8c8dc', mask: '#8e24aa' }
  ];
  /* distinguishing traits per character (pure CSS/SVG - no emoji fonts) */
  var AV_EXTRAS = {
    hero:  '<svg class="av-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14.9 8.6 L22 9.3 L16.7 14 L18.2 21 L12 17.3 L5.8 21 L7.3 14 L2 9.3 L9.1 8.6 Z" fill="#f6b73c" stroke="#8a5a1e" stroke-width="1.4"/></svg>',
    fox:   '<i class="ear l"></i><i class="ear r"></i>',
    robo:  '<i class="ant"></i>',
    panda: '<i class="ear l"></i><i class="ear r"></i>',
    alien: '<i class="ant l"></i><i class="ant r"></i>',
    uni:   '<i class="horn"></i><i class="ear l"></i><i class="ear r"></i>'
  };
  var CHARACTER_ART = {"naruto": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M14 100q2-25 36-25t36 25\" fill=\"#f38b27\"/><path d=\"M39 79h22v21H39z\" fill=\"#242d4d\"/><path d=\"M48 82v18M53 82v18\" stroke=\"#eae9e5\" stroke-width=\"1.4\"/><path d=\"M19 45L11 29l15 2-4-17 14 7L42 5l10 13L65 5l1 16 17-9-4 19 13 0-13 19\" fill=\"#ffd541\" stroke=\"#e5ad25\" stroke-width=\"1.6\"/><ellipse cx=\"50\" cy=\"50\" rx=\"25\" ry=\"29\" fill=\"#ffdab8\"/><ellipse cx=\"35\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><ellipse cx=\"65\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><path d=\"M22 29q27-10 56 0v13q-30-8-56 0z\" fill=\"#28344c\"/><rect x=\"34\" y=\"27\" width=\"33\" height=\"13\" rx=\"3\" fill=\"#b4c5cd\" stroke=\"#5d7388\"/><path d=\"M44 35q-3-7 5-7q8 1 4 6q-6 6-10 1l-4 2m15-8 4-2\" fill=\"none\" stroke=\"#526c80\" stroke-width=\"1.5\"/><ellipse cx=\"39\" cy=\"49\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"39.6\" cy=\"50\" rx=\"3.3\" ry=\"5\" fill=\"#4788c6\"/><circle cx=\"40.6\" cy=\"47.7\" r=\"1.6\" fill=\"white\"/><path d=\"M33 45q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><ellipse cx=\"61\" cy=\"49\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"61.6\" cy=\"50\" rx=\"3.3\" ry=\"5\" fill=\"#4788c6\"/><circle cx=\"62.6\" cy=\"47.7\" r=\"1.6\" fill=\"white\"/><path d=\"M55 45q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M27 57l9 3m-10 3 9 1m29-4 9-3m-8 7 9-1\" stroke=\"#a66249\" stroke-width=\"1.2\" stroke-linecap=\"round\"/><path d=\"M48 60q2 2 4 0\" fill=\"none\" stroke=\"#d59676\"/></svg>", "elsa": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M22 50Q16 13 43 9q36-8 39 28L71 86H23z\" fill=\"#f1dd99\"/><path d=\"M14 100q5-25 36-25t36 25\" fill=\"url(#ice)\"/><path d=\"M20 86l-9 14h18l10-19m21 0 13 19h17L78 85\" fill=\"#a0e9ef\" opacity=\".7\"/><ellipse cx=\"50\" cy=\"50\" rx=\"25\" ry=\"29\" fill=\"#ffe5d7\"/><ellipse cx=\"35\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><ellipse cx=\"65\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><path d=\"M25 42q-4-33 29-28 21-1 23 19-23-18-35-1-10 9-17 10\" fill=\"#fff0b8\"/><path d=\"M27 33q18-15 36-12m-35 8q12-15 29-12\" stroke=\"#e6d28d\" fill=\"none\" stroke-width=\"2\"/><path d=\"M75 47q16 17-2 31 18 13-1 20\" stroke=\"#d7c080\" stroke-width=\"12\" fill=\"none\"/><path d=\"M74 48q10 15-2 27 12 12 0 21\" stroke=\"#f9eab3\" stroke-width=\"8\" fill=\"none\"/><ellipse cx=\"39\" cy=\"49\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"39.6\" cy=\"50\" rx=\"3.3\" ry=\"5\" fill=\"#3c9abb\"/><circle cx=\"40.6\" cy=\"47.7\" r=\"1.6\" fill=\"white\"/><path d=\"M33 45q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><ellipse cx=\"61\" cy=\"49\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"61.6\" cy=\"50\" rx=\"3.3\" ry=\"5\" fill=\"#3c9abb\"/><circle cx=\"62.6\" cy=\"47.7\" r=\"1.6\" fill=\"white\"/><path d=\"M55 45q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M31 38q7-4 13-1m12 0q8-3 13 1\" fill=\"none\" stroke=\"#c1a375\" stroke-width=\"2\"/><path d=\"M49 60q1 2 3 0\" fill=\"none\" stroke=\"#d4a08e\"/><path d=\"M33 86l17 9 17-9M50 83v17\" stroke=\"white\" opacity=\".8\" fill=\"none\"/><path d=\"M77 81v9m-4-4h8m-7-3 6 6m-6 0 6-6\" stroke=\"#d0f8ff\" stroke-width=\"1.8\"/></svg>", "stitch": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M29 84q-12-20-14-8Q0 83 7 99h86q7-16-8-23-2-12-14 8\" fill=\"#3f92cc\"/><path d=\"M23 49Q-4 48 2 10q24 3 32 29m32 0q8-26 32-29 6 38-21 39\" fill=\"#479ed6\" stroke=\"#2e73b3\" stroke-width=\"2\"/><path d=\"M20 39Q6 32 8 18q15 8 19 22m46 0q4-14 19-22 2 14-12 21\" fill=\"#c48dbc\"/><path d=\"M19 47Q23 21 50 23q27-2 31 24 8 32-31 34-39-2-31-34\" fill=\"#4aa5df\"/><path d=\"M30 72q20-12 40 0v17H30\" fill=\"#a2d5eb\"/><ellipse cx=\"33\" cy=\"50\" rx=\"11\" ry=\"15\" fill=\"#d1eaf4\"/><ellipse cx=\"67\" cy=\"50\" rx=\"11\" ry=\"15\" fill=\"#d1eaf4\"/><ellipse cx=\"35\" cy=\"51\" rx=\"7\" ry=\"10\" fill=\"#162f4e\"/><ellipse cx=\"65\" cy=\"51\" rx=\"7\" ry=\"10\" fill=\"#162f4e\"/><circle cx=\"37\" cy=\"46\" r=\"2.5\" fill=\"white\"/><circle cx=\"67\" cy=\"46\" r=\"2.5\" fill=\"white\"/><path d=\"M39 58q11-9 22 0-1 11-11 10-10 1-11-10\" fill=\"#275383\"/><path d=\"M40 28l-1-9 10 6 7-7 3 9\" fill=\"#3b92ce\"/></svg>", "mickey": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M24 100V84q0-13 26-13t26 13v16\" fill=\"#e8514c\"/><ellipse cx=\"42\" cy=\"92\" rx=\"3\" ry=\"5\" fill=\"#ffe594\"/><ellipse cx=\"58\" cy=\"92\" rx=\"3\" ry=\"5\" fill=\"#ffe594\"/><circle cx=\"20\" cy=\"22\" r=\"18\" fill=\"#242738\"/><circle cx=\"80\" cy=\"22\" r=\"18\" fill=\"#242738\"/><ellipse cx=\"50\" cy=\"48\" rx=\"33\" ry=\"32\" fill=\"#242738\"/><path d=\"M25 55q-4-28 14-27 9 0 11 7 2-7 11-7 18-1 14 27 12 16-25 24-37-8-25-24\" fill=\"#ffe0bd\"/><ellipse cx=\"41\" cy=\"48\" rx=\"5\" ry=\"10\" fill=\"white\"/><ellipse cx=\"59\" cy=\"48\" rx=\"5\" ry=\"10\" fill=\"white\"/><ellipse cx=\"43\" cy=\"50\" rx=\"2.7\" ry=\"6\" fill=\"#242738\"/><ellipse cx=\"57\" cy=\"50\" rx=\"2.7\" ry=\"6\" fill=\"#242738\"/><ellipse cx=\"50\" cy=\"61\" rx=\"10\" ry=\"6\" fill=\"#242738\"/><ellipse cx=\"47\" cy=\"59\" rx=\"3\" ry=\"1.3\" fill=\"#84909b\"/></svg>", "kpopgirl": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M22 99Q9 60 24 26 37 2 61 12q31 8 20 87\" fill=\"#352d63\"/><path d=\"M11 100q6-24 39-24t39 24\" fill=\"url(#jacket)\"/><path d=\"M35 80l15 10 15-10-3 20H38z\" fill=\"#fbe4f0\"/><ellipse cx=\"50\" cy=\"50\" rx=\"25\" ry=\"29\" fill=\"#f4d3c3\"/><ellipse cx=\"35\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><ellipse cx=\"65\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><path d=\"M24 45q-4-29 24-29 31-2 29 29-7-1-11-17-5 14-19 15l5-12q-14 17-28 14\" fill=\"#3c315f\"/><path d=\"M27 34q4-13 20-13m19 8 6 12\" stroke=\"#8471b8\" stroke-width=\"2.5\" fill=\"none\"/><ellipse cx=\"39\" cy=\"51\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"39.6\" cy=\"52\" rx=\"3.3\" ry=\"5\" fill=\"#7755aa\"/><circle cx=\"40.6\" cy=\"49.7\" r=\"1.6\" fill=\"white\"/><path d=\"M33 47q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><ellipse cx=\"61\" cy=\"51\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"61.6\" cy=\"52\" rx=\"3.3\" ry=\"5\" fill=\"#7755aa\"/><circle cx=\"62.6\" cy=\"49.7\" r=\"1.6\" fill=\"white\"/><path d=\"M55 47q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M23 34l6-5m-3 10 6-5\" stroke=\"#ed9dca\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M24 64l-3 8 6-2zm52 0 3 8-6-2z\" fill=\"#f8d176\"/><path d=\"M31 86l-6 14m44-14 6 14\" stroke=\"#ddc6ff\" stroke-width=\"2\"/><path d=\"M49 62h3\" stroke=\"#c38c83\"/></svg>", "kpopboy": "<svg class=\"character-art\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><defs><linearGradient id=\"jacket\" x2=\"0\" y2=\"1\"><stop stop-color=\"#a38cfa\"/><stop offset=\"1\" stop-color=\"#4b3fa9\"/></linearGradient><linearGradient id=\"ice\" x2=\"0\" y2=\"1\"><stop stop-color=\"#aef4ff\"/><stop offset=\"1\" stop-color=\"#35a9da\"/></linearGradient></defs><path d=\"M12 100q4-24 38-24t38 24\" fill=\"#38455f\"/><path d=\"M37 78l13 10 13-10 2 22H35z\" fill=\"#f3e7ec\"/><path d=\"M31 80l-5 10 11 10m32-20 5 10-11 10\" stroke=\"#8c9fbe\" stroke-width=\"2\" fill=\"none\"/><ellipse cx=\"50\" cy=\"50\" rx=\"25\" ry=\"29\" fill=\"#efd0bc\"/><ellipse cx=\"35\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><ellipse cx=\"65\" cy=\"61\" rx=\"5\" ry=\"2.4\" fill=\"#eea39f\" opacity=\".5\"/><path d=\"M24 45Q9 14 43 10q38-9 37 31L65 31l-6 12-6-14-8 14-2-15-19 17\" fill=\"#bd6a90\"/><path d=\"M27 28Q44 10 65 19M39 28l9-10m10 8 7 6\" stroke=\"#edacc8\" stroke-width=\"3\" fill=\"none\"/><ellipse cx=\"39\" cy=\"50\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"39.6\" cy=\"51\" rx=\"3.3\" ry=\"5\" fill=\"#66577d\"/><circle cx=\"40.6\" cy=\"48.7\" r=\"1.6\" fill=\"white\"/><path d=\"M33 46q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><ellipse cx=\"61\" cy=\"50\" rx=\"5.6\" ry=\"7\" fill=\"white\"/><ellipse cx=\"61.6\" cy=\"51\" rx=\"3.3\" ry=\"5\" fill=\"#66577d\"/><circle cx=\"62.6\" cy=\"48.7\" r=\"1.6\" fill=\"white\"/><path d=\"M55 46q5 -5 11 -1\" fill=\"none\" stroke=\"#2e263e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M22 43q-8 2-4 15l6 2m54-17q8 2 4 15l-6 2\" fill=\"#252f49\"/><path d=\"M79 58q-3 11-18 11\" stroke=\"#252f49\" fill=\"none\" stroke-width=\"2.5\"/><rect x=\"57\" y=\"66\" width=\"8\" height=\"5\" rx=\"2.5\" fill=\"#252f49\"/><path d=\"M49 61h3\" stroke=\"#be8b78\"/></svg>"};
  var AV_STAGE_IDS = ['avatar-stage-read', 'avatar-stage-text', 'avatar-stage-tab', 'avatar-stage-personal'];

  function currentAvatar() {
    var id = state.avatar;
    for (var i = 0; i < AVATARS.length; i++) if (AVATARS[i].id === id) return AVATARS[i];
    return null;
  }
  function buildAvatarEl(av, size) {
    var d = document.createElement('div');
    d.className = 'avatar av-kind-' + av.id;
    d.style.setProperty('--av-size', (size || 64) + 'px');
    d.style.setProperty('--av-face', av.face);
    d.style.setProperty('--av-mask', av.mask);
    if(CHARACTER_ART[av.id]) {
      d.classList.add('illustrated');
      d.innerHTML=CHARACTER_ART[av.id];
      var mouth=document.createElement('div');mouth.className='av-mouth';
      d.appendChild(mouth);return d;
    }
    var ex = document.createElement('div');
    ex.className = 'av-ex';
    ex.innerHTML = AV_EXTRAS[av.id] || '';
    var face = document.createElement('div');
    face.className = 'av-face';
    var mask = document.createElement('div');
    mask.className = 'av-mask';
    mask.appendChild(Object.assign(document.createElement('i'), { className: 'av-eye' }));
    mask.appendChild(Object.assign(document.createElement('i'), { className: 'av-eye' }));
    var mouth = document.createElement('div');
    mouth.className = 'av-mouth';
    face.appendChild(mask); face.appendChild(mouth);
    d.appendChild(ex); d.appendChild(face);
    return d;
  }
  function renderAvatarHome() {
    var home = document.getElementById('avatar-home');
    if (!home) return;
    home.innerHTML = '';
    var av = currentAvatar();
    if (av) {
      home.appendChild(buildAvatarEl(av, 68));
      var nm = document.createElement('span');
      nm.className = 'avatar-home-name';
      nm.textContent = av.name;
      home.appendChild(nm);
      document.getElementById('btn-avatar-pick').textContent = 'החלפת דמות';
    } else {
      document.getElementById('btn-avatar-pick').textContent = 'בחירת קורא במסכה';
    }
  }
  function renderAvatarStages() {
    var av = currentAvatar();
    AV_STAGE_IDS.forEach(function (sid) {
      var st = document.getElementById(sid);
      if (!st) return;
      st.innerHTML = '';
      if (!av) { st.hidden = true; return; }
      st.hidden = false;
      var slot = document.createElement('div');
      slot.className = 'avatar-slot';
      slot.appendChild(buildAvatarEl(av, 60));
      var bub = document.createElement('div');
      bub.className = 'avatar-bubble';
      var strong = document.createElement('strong');
      strong.textContent = av.name + ' · הקורא במסכה';
      var say = document.createElement('span');
      say.className = 'avatar-say';
      say.textContent = 'מחכה שתקליטו או תאזינו...';
      bub.appendChild(strong); bub.appendChild(say);
      st.appendChild(slot); st.appendChild(bub);
    });
  }
  function renderAvatarGrid() {
    var grid = document.getElementById('avatar-grid');
    grid.innerHTML = '';
    var cur = currentAvatar();
    AVATARS.forEach(function (av) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = (cur && cur.id === av.id) ? 'is-picked' : '';
      b.appendChild(buildAvatarEl(av, 64));
      var nm = document.createElement('span');
      nm.className = 'an'; nm.textContent = av.name;
      b.appendChild(nm);
      if(av.group){var tag=document.createElement('small');tag.className='avatar-tag';tag.textContent=av.group;b.appendChild(tag);}
      b.addEventListener('click', function () {
        state.avatar = av.id;
        save();
        renderAvatarHome();
        renderAvatarStages();
        renderAvatarGrid();
      });
      grid.appendChild(b);
    });
  }

  /* mouth driven by live loudness (Web Audio analyser); sine fallback when the
     Web Audio path is unavailable. */
  var avTalk = { ctx: null, analyser: null, raf: null, active: false, elNodes: (typeof WeakMap !== 'undefined' ? new WeakMap() : null), smooth: 0 };
  function avCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!avTalk.ctx) { try { avTalk.ctx = new AC(); } catch (e) { return null; } }
    if (avTalk.ctx.state === 'suspended') { avTalk.ctx.resume().catch(function () {}); }
    return avTalk.ctx;
  }
  function avUseStream(stream) {
    var c = avCtx();
    if (!c) { avStartLoop(null); return; }
    try {
      var src = c.createMediaStreamSource(stream);
      var an = c.createAnalyser();
      an.fftSize = 512;
      src.connect(an); // meter only - never routed to speakers (no feedback)
      avStartLoop(an);
    } catch (e) { avStartLoop(null); }
  }
  function avUseElement(el) {
    var c = avCtx();
    if (!c) { avStartLoop(null); return; }
    try {
      var nodes = avTalk.elNodes && avTalk.elNodes.get(el);
      if (!nodes) {
        var src = c.createMediaElementSource(el);
        var an = c.createAnalyser();
        an.fftSize = 512;
        src.connect(an); an.connect(c.destination);
        nodes = { an: an };
        if (avTalk.elNodes) avTalk.elNodes.set(el, nodes);
      }
      avStartLoop(nodes.an);
    } catch (e) { avStartLoop(null); }
  }
  function avStartLoop(analyser) {
    avStopLoop();
    avTalk.analyser = analyser || null;
    avTalk.active = true;
    avTalk.smooth = 0;
    var buf = analyser ? new Uint8Array(analyser.fftSize) : null;
    var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    setAvatarTalking(true);
    var frame = function () {
      if (!avTalk.active) return;
      var level;
      if (avTalk.analyser) {
        avTalk.analyser.getByteTimeDomainData(buf);
        var sum = 0;
        for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
        var rms = Math.sqrt(sum / buf.length);
        level = Math.max(0, Math.min(1, (rms - 0.015) * 9));
      } else {
        var tsec = ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) / 1000;
        level = 0.35 + 0.35 * Math.abs(Math.sin(tsec * 7)) * Math.abs(Math.sin(tsec * 3.1));
      }
      avTalk.smooth = Math.max(level, avTalk.smooth * 0.82);
      if (avTalk.smooth < 0.02) avTalk.smooth = 0;
      setMouthLevel(avTalk.smooth);
      avTalk.raf = requestAnimationFrame(frame);
    };
    avTalk.raf = requestAnimationFrame(frame);
  }
  function avStopLoop() {
    avTalk.active = false;
    if (avTalk.raf) cancelAnimationFrame(avTalk.raf);
    avTalk.raf = null;
    avTalk.analyser = null;
    setAvatarTalking(false);
    setMouthLevel(0);
  }
  function setMouthLevel(level) {
    document.querySelectorAll('.avatar .av-mouth').forEach(function (m) {
      m.style.height = (m.parentNode.classList.contains('illustrated') ? Math.max(3,Math.round(3+level*12)) : Math.max(5, Math.round(5+level*26))) + '%';
      m.style.borderRadius = level > 0.12 ? '45%' : '999px';
    });
  }
  function setAvatarTalking(on) {
    document.querySelectorAll('.avatar').forEach(function (a) { a.classList.toggle('is-talking', on); });
    document.querySelectorAll('.avatar-say').forEach(function (s) {
      s.textContent = on ? 'קורא איתך...' : 'מחכה שתקליטו או תאזינו...';
    });
  }

  /* ---------- inline SVG icons (no emoji fonts in new controls) ---------- */
  function ic(paths, vb) {
    return '<svg class="ic" viewBox="' + (vb || '0 0 24 24') + '" aria-hidden="true">' + paths + '</svg>';
  }
  var IC = {
    bubble: ic('<path d="M4 4 h16 a1 1 0 0 1 1 1 v10 a1 1 0 0 1 -1 1 h-8.5 L7 20.5 V16 H4 a1 1 0 0 1 -1 -1 V5 a1 1 0 0 1 1 -1 z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
    mask: ic('<path d="M2 9 Q12 4 22 9 Q22 17 12 18 Q2 17 2 9 Z M6.5 10.5 a2.4 2.2 0 1 0 4.8 0 a2.4 2.2 0 1 0 -4.8 0 Z M12.7 10.5 a2.4 2.2 0 1 0 4.8 0 a2.4 2.2 0 1 0 -4.8 0 Z" fill="currentColor" fill-rule="evenodd"/>'),
    clapper: ic('<path d="M3 9 h18 v10 a1.5 1.5 0 0 1 -1.5 1.5 h-15 A1.5 1.5 0 0 1 3 19 z M3.4 4.2 l16.8 0 l0.4 3.4 L3 8.4 z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 4 L9.8 7.8 M11.5 4 L14.8 7.8 M16.5 4 L19.8 7.8" stroke="currentColor" stroke-width="1.8"/>'),
    book: ic('<path d="M4 5.5 q4 -2.2 8 0 q4 -2.2 8 0 V18 q-4 -2.2 -8 0 q-4 -2.2 -8 0 z M12 5.5 V18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
    game: ic('<rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/><circle cx="15" cy="15" r="1.6" fill="currentColor"/><circle cx="15" cy="9" r="1.6" fill="currentColor"/><circle cx="9" cy="15" r="1.6" fill="currentColor"/>'),
    mic: ic('<rect x="9" y="3" width="6" height="10" rx="3" fill="currentColor"/><path d="M5.5 10.5 a6.5 6.5 0 0 0 13 0 M12 17.5 V21 M8.5 21 h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
    camera: ic('<path d="M3 8 h4 l2 -3 h6 l2 3 h4 v11 H3 z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/>'),
    video: ic('<rect x="3" y="6" width="13" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 10.5 L21.5 7 V17 L16 13.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
    recdot: ic('<circle cx="12" cy="12" r="7" fill="#c0392b"/>'),
    stopsq: ic('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="#fff"/>'),
    playtri: ic('<path d="M8 5.5 L18 12 L8 18.5 Z" fill="currentColor"/>'),
    trash: ic('<path d="M5 6.5 h14 M9.5 6 V4.5 h5 V6 M7 6.5 l1 13 h8 l1 -13 M10.2 9.5 v7 M13.8 9.5 v7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>')
  };

  /* feedback faces: five distinct expressions, drawn like the reflection faces */
  function fbFaceSVG(v) {
    var head = '<circle cx="16" cy="16" r="13" fill="#fff3d6" stroke="#8a5a1e" stroke-width="2"/>';
    var ink = '#33281a';
    var dots = '<circle cx="11" cy="13" r="1.8" fill="' + ink + '"/><circle cx="21" cy="13" r="1.8" fill="' + ink + '"/>';
    var body;
    if (v === 1) body =
      '<path d="M8.5 11.5 l4.5 3 m0 -3 l-4.5 3 M19 11.5 l4.5 3 m0 -3 l-4.5 3" stroke="' + ink + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M10.5 24 c2 -3.4 9 -3.4 11 0" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>';
    else if (v === 2) body = dots +
      '<path d="M11 23 c2.5 -2.6 7.5 -2.6 10 0" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>';
    else if (v === 3) body = dots +
      '<path d="M10.5 20.5 c2.5 3 8.5 3 11 0" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>';
    else if (v === 4) body =
      '<path d="M8.5 13.5 q2.5 -3.2 5 0 M18.5 13.5 q2.5 -3.2 5 0" fill="none" stroke="' + ink + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M9.5 19.5 c3 4.8 10 4.8 13 0 c-3 1.6 -10 1.6 -13 0 z" fill="' + ink + '"/>';
    else body =
      '<path d="M11 9.8 l1 2.1 l2.3 0.1 l-1.8 1.5 l0.6 2.2 l-2.1 -1.3 l-2.1 1.3 l0.6 -2.2 l-1.8 -1.5 l2.3 -0.1 z" fill="#e8842c"/>' +
      '<path d="M21 9.8 l1 2.1 l2.3 0.1 l-1.8 1.5 l0.6 2.2 l-2.1 -1.3 l-2.1 1.3 l0.6 -2.2 l-1.8 -1.5 l2.3 -0.1 z" fill="#e8842c"/>' +
      '<path d="M9 19 c3.5 5.8 10.5 5.8 14 0 c-3.5 2 -10.5 2 -14 0 z" fill="' + ink + '"/>';
    return '<svg class="fe" viewBox="0 0 32 32" aria-hidden="true">' + head + body + '</svg>';
  }

  /* ---------- video studio: film yourself reading ----------
     The camera runs only in this tab. Clips are saved to this device's
     IndexedDB under 'video:<id>' keys - same store and same rules as the
     audio recordings: they never leave the device by themselves. */
  var FILTERS = [
    { id: 'none',  he: 'רגיל',     css: 'none' },
    { id: 'bw',    he: 'שחור-לבן', css: 'grayscale(1)' },
    { id: 'sepia', he: 'ספיה',     css: 'sepia(0.9)' },
    { id: 'dream', he: 'חלומי',    css: 'hue-rotate(115deg) saturate(1.5)' },
    { id: 'pop',   he: 'צבעוני',   css: 'contrast(1.25) saturate(1.7)' },
    { id: 'cool',  he: 'כחלחל',    css: 'hue-rotate(180deg) brightness(1.05)' }
  ];
  var STICKERS = [
    { id: '',        he: 'בלי',     pos: '' },
    { id: 'hat',     he: 'כובע',    pos: 'top' },
    { id: 'crown',   he: 'כתר',     pos: 'top' },
    { id: 'uni',     he: 'חד-קרן',  pos: 'top' },
    { id: 'glasses', he: 'משקפיים', pos: 'eyes' },
    { id: 'mask',    he: 'מסכה',    pos: 'side' },
    { id: 'star',    he: 'כוכב',    pos: 'side' }
  ];
  /* sticker artwork as path parts - rendered identically as inline SVG in the
     preview and as Path2D when baked into the recorded video (no emoji font). */
  var STICKER_ART = {
    hat: { vb: '0 0 64 64', parts: [
      { d: 'M18 44 V16 h28 V44 z', fill: '#455a64' },
      { d: 'M6 44 h52 v8 H6 z', fill: '#37474f' },
      { d: 'M18 34 h28 v6 H18 z', fill: '#e0512e' }] },
    crown: { vb: '0 0 64 64', parts: [
      { d: 'M8 46 L6 20 L20 32 L32 13 L44 32 L58 20 L56 46 Z', fill: '#f6b73c', stroke: '#8a5a1e', w: 2 },
      { d: 'M6 20 m-3.4 0 a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0', fill: '#e0512e' },
      { d: 'M32 13 m-3.4 0 a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0', fill: '#e0512e' },
      { d: 'M58 20 m-3.4 0 a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0', fill: '#e0512e' },
      { d: 'M14 39 h36 v5 H14 z', fill: '#e0512e' }] },
    uni: { vb: '0 0 64 64', parts: [
      { d: 'M20 40 L14 22 L28 32 Z', fill: '#f1a7c8', stroke: '#8e24aa', w: 2 },
      { d: 'M44 40 L50 22 L36 32 Z', fill: '#f1a7c8', stroke: '#8e24aa', w: 2 },
      { d: 'M32 3 L23 40 L41 40 Z', fill: '#ffe9b0', stroke: '#8a5a1e', w: 2 },
      { d: 'M26.5 20 h11 M24.8 29 h14', stroke: '#e0512e', w: 2.6 }] },
    glasses: { vb: '0 0 64 64', parts: [
      { d: 'M17 34 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', fill: 'rgba(140,180,230,0.55)', stroke: '#26201a', w: 3.5 },
      { d: 'M47 34 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', fill: 'rgba(140,180,230,0.55)', stroke: '#26201a', w: 3.5 },
      { d: 'M28 32 q4 -3.4 8 0 M6 32 L1 27 M58 32 L63 27', stroke: '#26201a', w: 3.5, fill: 'none' }] },
    mask: { vb: '0 0 64 64', parts: [
      { d: 'M4 26 Q32 13 60 26 Q60 43 32 45 Q4 43 4 26 Z M19 30 a6.5 5.5 0 1 0 13 0 a6.5 5.5 0 1 0 -13 0 Z M38.5 30 a6.5 5.5 0 1 0 13 0 a6.5 5.5 0 1 0 -13 0 Z', fill: '#673ab7', fillRule: 'evenodd' }] },
    star: { vb: '0 0 64 64', parts: [
      { d: 'M32 6 L39.8 23.5 L58.4 24.9 L44 37.2 L48.2 55.1 L32 45.5 L15.8 55.1 L20 37.2 L5.6 24.9 L24.2 23.5 Z', fill: '#f6b73c', stroke: '#8a5a1e', w: 2 }] }
  };
  function stickerSVG(id) {
    var art = STICKER_ART[id];
    if (!art) return '';
    var s = art.parts.map(function (p) {
      return '<path d="' + p.d + '"' +
        (p.fill ? ' fill="' + p.fill + '"' : '') +
        (p.fillRule ? ' fill-rule="' + p.fillRule + '"' : '') +
        (p.stroke ? ' stroke="' + p.stroke + '" stroke-width="' + (p.w || 2) + '" stroke-linejoin="round"' : '') +
        '></path>';
    }).join('');
    return '<svg viewBox="' + art.vb + '" aria-hidden="true">' + s + '</svg>';
  }
  function drawSticker(ctx, id, cx, topY, w) {
    var art = STICKER_ART[id];
    if (!art) return;
    var scale = w / 64;
    ctx.save();
    ctx.translate(cx - w / 2, topY);
    ctx.scale(scale, scale);
    art.parts.forEach(function (p) {
      try {
        var path = new Path2D(p.d);
        if (p.fill && p.fill !== 'none') { ctx.fillStyle = p.fill; if (p.fillRule) ctx.fill(path, p.fillRule); else ctx.fill(path); }
        if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.w || 2; ctx.lineJoin = 'round'; ctx.stroke(path); }
      } catch (e) {}
    });
    ctx.restore();
  }
  var cam = { stream: null, rec: null, chunks: [], cctx: null, raf: null,
    filter: 'none', sticker: '', stickerPos: '', timer: null, secs: 0, worker: null, ready: false, busy: false, face: null, faceAt: 0, detectAt: 0, session: 0 };

  function camStatus(msg) { document.getElementById('cam-status').textContent = msg; }

  function pickVideoMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    var cands = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'];
    for (var i = 0; i < cands.length; i++) if (MediaRecorder.isTypeSupported(cands[i])) return cands[i];
    return '';
  }

  function buildStudioChips() {
    var fc = document.getElementById('filter-chips');
    fc.innerHTML = '';
    FILTERS.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (f.id === cam.filter ? ' is-picked' : '');
      b.textContent = f.he;
      b.addEventListener('click', function () { camSetFilter(f.id); });
      fc.appendChild(b);
    });
    var sc = document.getElementById('sticker-chips');
    sc.innerHTML = '';
    STICKERS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip chip-ic' + (s.id === cam.sticker ? ' is-picked' : '');
      b.innerHTML = s.id ? (stickerSVG(s.id) + '<span>' + s.he + '</span>') : s.he;
      b.addEventListener('click', function () { camSetSticker(s); });
      sc.appendChild(b);
    });
  }

  function filterCss(id) {
    for (var i = 0; i < FILTERS.length; i++) if (FILTERS[i].id === id) return FILTERS[i].css;
    return 'none';
  }
  function camSetFilter(id) {
    cam.filter = id;
    document.getElementById('cam-preview').style.filter = filterCss(id);
    var canvas=document.getElementById('cam-canvas');
    if(canvas)canvas.style.filter=('filter' in cam.cctx)?'none':filterCss(id);
    buildStudioChips();
  }
  function camSetSticker(s) {
    cam.sticker = s.id; cam.stickerPos = s.pos;
    document.getElementById('cam-sticker').hidden = true;
    buildStudioChips();
  }
  function faceStatus(text) {
    var el = document.getElementById('face-status');
    if(el && el.textContent !== text) el.textContent = text;
  }
  function startFaceFit() {
    if (!window.Worker || !window.createImageBitmap) {
      faceStatus('התאמה אוטומטית לא זמינה בדפדפן הזה. המדבקות מוסתרות, ואפשר לצלם בלי מדבקה.'); return;
    }
    var session=++cam.session;
    faceStatus('מכינים התאמת פנים במכשיר... בפעם הראשונה זה יכול לקחת רגע.');
    try {
      cam.worker=new Worker('face/worker.js');
      cam.worker.onmessage=function(e) {
        if(session!==cam.session)return;
        if(e.data.type==='ready'){cam.ready=true;faceStatus('מציגים פנים למצלמה כדי להתאים את המדבקה.');}
        else if(e.data.type==='face') {
          cam.busy=false;
          var f=e.data.face;
          if(f) {
            cam.face=f;cam.faceAt=performance.now();
            faceStatus('זוהו פנים. המדבקה שתבחרו תתאים אוטומטית. אם יש כמה פנים, נבחרות הגדולות ביותר.');
          } else {cam.face=null;faceStatus('לא זוהו פנים. מסתכלים למצלמה בתאורה טובה. המדבקה מוסתרת בינתיים.');}
        } else {faceFitFailed();}
      };
      cam.worker.onerror=faceFitFailed;
      cam.worker.postMessage({type:'init'});
    } catch(e) {faceFitFailed();}
  }
  function faceFitFailed() {
    cam.ready=false;cam.busy=false;cam.face=null;
    if(cam.worker){cam.worker.terminate();cam.worker=null;}
    faceStatus('התאמת הפנים לא זמינה כרגע. אפשר לצלם בלי מדבקה. נסו דפדפן עדכני.');
  }
  function detectCamFace(v) {
    if(!cam.ready || cam.busy || v.readyState<2 || performance.now()-cam.detectAt<120)return;
    cam.busy=true;cam.detectAt=performance.now();
    var worker=cam.worker,session=cam.session;
    createImageBitmap(v).then(function(bitmap){
      if(session!==cam.session || !worker || worker!==cam.worker){bitmap.close();return;}
      worker.postMessage({type:'frame',bitmap:bitmap,time:performance.now()},[bitmap]);
    }).catch(function(){if(session===cam.session)faceFitFailed();});
  }
  function drawFittedSticker(x,w,h,v) {
    if(!cam.sticker || !cam.face || performance.now()-cam.faceAt>700)return;
    var f=cam.face,b=f.boundingBox,k=f.keypoints;
    if(!b || !k || k.length<2)return;
    var scale=w/v.videoWidth, fw=b.width*scale, cx=w-(b.originX+b.width/2)*scale;
    var ey=(k[0].y+k[1].y)/2*h;
    var ex=w-(k[0].x+k[1].x)/2*w;
    var dx=(k[1].x-k[0].x)*w,dy=(k[1].y-k[0].y)*h;
    var angle=-Math.atan2(dy,Math.abs(dx));
    var size=fw*1.28,top=(b.originY*scale)-size*0.60, px=cx,py=top+size/2;
    if(cam.sticker==='glasses' || cam.sticker==='mask') {
      size=Math.max(fw*1.08,Math.hypot(dx,dy)*2.12);
      px=ex;py=ey+(cam.sticker==='glasses'?-2:2)*size/64;
    } else if(cam.sticker==='star') {size=fw*0.36;px=cx+fw*0.45;py=ey+fw*0.40;}
    else if(cam.sticker==='uni'){size=fw*1.12;py=b.originY*scale-size*0.12;}
    else if(cam.sticker==='hat'){size=fw*1.40;py=b.originY*scale-size*0.20;}
    x.save();x.translate(px,py);x.rotate(angle);drawSticker(x,cam.sticker,0,-size/2,size);x.restore();
  }

  function camDrawLoop() {
    if (!cam.stream) return;
    var v = document.getElementById('cam-preview');
    var c = document.getElementById('cam-canvas');
    if (!c || !cam.cctx) return;
    if(v.readyState<2){cam.raf=requestAnimationFrame(camDrawLoop);return;}
    if (v.videoWidth && (c.width !== Math.min(960, v.videoWidth))) {
      var scale = Math.min(1, 960 / v.videoWidth);
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
    }
    var x = cam.cctx, w = c.width, h = c.height;
    if (w && h) {
      x.save();
      try { x.filter = filterCss(cam.filter); } catch (e) {}
      x.translate(w, 0); x.scale(-1, 1); // selfie mirror, like the preview
      x.drawImage(v, 0, 0, w, h);
      x.restore();
      detectCamFace(v);
      drawFittedSticker(x,w,h,v);
    }
    cam.raf = requestAnimationFrame(camDrawLoop);
  }

  function camStart() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      camStatus('הדפדפן הזה לא תומך במצלמה');
      return;
    }
    camStatus('מדליקים את המצלמה...');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true }).then(function (stream) {
      cam.stream = stream;
      var v = document.getElementById('cam-preview');
      v.srcObject = stream;
      v.style.filter = filterCss(cam.filter);
      var c = document.createElement('canvas');
      c.id = 'cam-canvas'; c.hidden = false;
      document.getElementById('cam-frame').appendChild(c);
      cam.cctx = c.getContext('2d');
      c.style.filter=('filter' in cam.cctx)?'none':filterCss(cam.filter);
      startFaceFit();
      v.addEventListener('loadedmetadata', function once() {
        v.removeEventListener('loadedmetadata', once);
        var scale = v.videoWidth ? Math.min(1, 960 / v.videoWidth) : 1;
        c.width = Math.round((v.videoWidth || 640) * scale);
        c.height = Math.round((v.videoHeight || 480) * scale);
        document.getElementById('cam-frame').style.aspectRatio=c.width+'/'+c.height;
        cam.raf = requestAnimationFrame(camDrawLoop);
      });
      document.getElementById('cam-off').hidden = true;
      document.getElementById('btn-cam-on').hidden = true;
      document.getElementById('btn-cam-rec').hidden = false;
      camStatus(pickVideoMime() ? 'המצלמה דולקת - אפשר לצלם' :
        'המצלמה דולקת, אבל הדפדפן הזה לא יודע לשמור וידאו - אפשר לשחק עם הפילטרים במראה בלי שמירה');
    }).catch(function (err) {
      camStatus(err && err.name === 'NotFoundError' ?
        'לא נמצאה מצלמה במכשיר הזה' :
        'צריך לאשר מצלמה ומיקרופון כדי לצלם');
    });
  }

  function camStopAll() {
    cam.session++;
    if(cam.worker)cam.worker.terminate();
    cam.worker=null;cam.ready=false;cam.busy=false;cam.face=null;
    faceStatus('התאמת גודל ומיקום אוטומטית, רק במכשיר. לא נשמרים נתוני פנים.');
    if (cam.rec && cam.rec.state === 'recording') { camRecStop(); }
    if (cam.raf) cancelAnimationFrame(cam.raf);
    cam.raf = null;
    if (cam.stream) { cam.stream.getTracks().forEach(function (t) { t.stop(); }); cam.stream = null; }
    var v = document.getElementById('cam-preview');
    if (v) v.srcObject = null;
    var c = document.getElementById('cam-canvas');
    if (c) c.remove();
    cam.cctx = null;
    document.getElementById('cam-off').hidden = false;
    document.getElementById('btn-cam-on').hidden = false;
    document.getElementById('btn-cam-rec').hidden = true;
    document.getElementById('btn-cam-stop').hidden = true;
  }

  function camRecStart() {
    if (!cam.stream) return;
    var mime = pickVideoMime();
    if (!mime) { camStatus('הדפדפן הזה לא יודע לשמור וידאו - אפשר לשחק עם הפילטרים במראה בלי שמירה'); return; }
    var recStream, baked = false;
    var c = document.getElementById('cam-canvas');
    if (c && c.captureStream) {
      try {
        var vs = c.captureStream(24);
        var tracks = vs.getVideoTracks().concat(cam.stream.getAudioTracks());
        if (tracks.length) { recStream = new MediaStream(tracks); baked = true; }
      } catch (e) {}
    }
    if (!recStream) recStream = cam.stream;
    var ctxFilterOk = typeof CanvasRenderingContext2D !== 'undefined' && ('filter' in CanvasRenderingContext2D.prototype);
    try { cam.rec = new MediaRecorder(recStream, { mimeType: mime }); }
    catch (e) { try { cam.rec = new MediaRecorder(recStream); } catch (e2) { camStatus('הצילום לא התחיל בדפדפן הזה'); return; } }
    cam.chunks = [];
    cam.rec.ondataavailable = function (e) { if (e.data && e.data.size) cam.chunks.push(e.data); };
    cam.rec.onstop = function () {
      clearInterval(cam.timer); cam.timer = null;
      var blob = new Blob(cam.chunks, { type: cam.rec.mimeType || 'video/webm' });
      cam.chunks = [];
      if (!blob.size) { camStatus('לא נשמר כלום - מנסים שוב'); return; }
      var id = 'v' + Date.now();
      recSaveKey('video:' + id, blob).then(function () {
        if (!state.videos) state.videos = [];
        state.videos.push({ id: id, at: Date.now(), secs: cam.secs });
        save();
        renderClips();
        camStatus('הסרטון נשמר במכשיר');
      }).catch(function () { camStatus('הסרטון לא נשמר (אחסון חסום או מלא)'); });
    };
    cam.rec.start(250);
    cam.secs = 0;
    cam.timer = setInterval(function () {
      cam.secs++;
      if (cam.secs >= 180) { camRecStop(); }
    }, 1000);
    document.getElementById('btn-cam-rec').hidden = true;
    document.getElementById('btn-cam-stop').hidden = false;
    camStatus(baked ?
      (ctxFilterOk || cam.filter === 'none' ?
        'מצלמים... (עד 3 דקות) הפילטר והמדבקה נשמרים בסרטון' :
        'מצלמים... שימו לב: בדפדפן הזה הפילטר נראה על המסך אבל לא יישמר בסרטון') :
      'מצלמים... שימו לב: בדפדפן הזה הפילטר והמדבקה נראים על המסך אבל לא יישמרו בסרטון');
  }

  function camRecStop() {
    if (cam.rec && cam.rec.state === 'recording') cam.rec.stop();
    clearInterval(cam.timer); cam.timer = null;
    document.getElementById('btn-cam-rec').hidden = !cam.stream;
    document.getElementById('btn-cam-stop').hidden = true;
  }

  function renderClips() {
    var box = document.getElementById('clip-list');
    box.innerHTML = '';
    (state.videos || []).slice().reverse().forEach(function (clip) {
      var d = document.createElement('div');
      d.className = 'clip-item';
      var name = document.createElement('span');
      name.className = 'ci-name';
      name.innerHTML = IC.clapper + '<span>' + new Date(clip.at).toLocaleDateString('he-IL') + ' ' +
        new Date(clip.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) +
        (clip.secs ? ' · ' + clip.secs + ' שנ׳' : '') + '</span>';
      var play = document.createElement('button');
      play.type = 'button'; play.className = 'pill pill-amber pill-ic'; play.innerHTML = IC.playtri + '<span>צפייה</span>';
      play.addEventListener('click', function () { playClip(clip.id); });
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'pill pill-ghost-dark'; del.textContent = 'מחיקה';
      del.addEventListener('click', function () {
        if (!confirm('למחוק את הסרטון מהמכשיר?')) return;
        state.videos = (state.videos || []).filter(function (x) { return x.id !== clip.id; });
        save();
        recDeleteKey('video:' + clip.id).catch(function () {});
        renderClips();
        var p = document.getElementById('clip-play');
        p.hidden = true; p.removeAttribute('src');
      });
      d.appendChild(name); d.appendChild(play); d.appendChild(del);
      box.appendChild(d);
    });
  }

  function playClip(id) {
    recLoadKey('video:' + id).then(function (blob) {
      if (!blob) { camStatus('הסרטון לא נמצא במכשיר'); return; }
      var p = document.getElementById('clip-play');
      p.src = URL.createObjectURL(blob);
      p.hidden = false;
      p.play().catch(function () {});
    });
  }

  /* ---------- user-experience feedback (icons + text) ----------
     Saved on this device only, like everything else; the child can copy the
     collected feedback and hand it to the teacher - nothing is sent anywhere. */
  var FB_JOY = [
    { v: 1, he: 'לא' }, { v: 2, he: 'קצת' }, { v: 3, he: 'כן' },
    { v: 4, he: 'מאוד' }, { v: 5, he: 'וואו!' }
  ];
  var FB_LIKES = [
    { id: 'texts',  he: 'הטקסטים',      icn: 'book' },
    { id: 'games',  he: 'המשחקים',      icn: 'game' },
    { id: 'record', he: 'ההקלטות',      icn: 'mic' },
    { id: 'photo',  he: 'צילום מהספר',  icn: 'camera' },
    { id: 'avatar', he: 'הקורא במסכה',  icn: 'mask' },
    { id: 'video',  he: 'אולפן הווידאו', icn: 'clapper' }
  ];
  var fbPick = { joy: 0, likes: {} };

  function fbCount() {
    var n = (state.feedback || []).length;
    document.getElementById('fb-count').textContent = n ? 'עד כה נשמרו ' + n + ' משובים במכשיר.' : '';
  }
  function fbBuildFaceButtons() {
    var box = document.getElementById('fb-faces');
    box.innerHTML = '';
    FB_JOY.forEach(function (j) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = fbPick.joy === j.v ? 'is-picked' : '';
      var e = document.createElement('span');
      e.className = 'fe-wrap';
      e.innerHTML = fbFaceSVG(j.v);
      var t = document.createElement('span');
      t.textContent = j.he;
      b.appendChild(e); b.appendChild(t);
      b.addEventListener('click', function () { fbPick.joy = j.v; fbBuildFaceButtons(); });
      box.appendChild(b);
    });
    var lc = document.getElementById('fb-likes');
    lc.innerHTML = '';
    FB_LIKES.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chip-ic' + (fbPick.likes[l.id] ? ' is-picked' : '');
      b.innerHTML = IC[l.icn] + '<span>' + l.he + '</span>';
      b.addEventListener('click', function () {
        fbPick.likes[l.id] = !fbPick.likes[l.id];
        fbBuildFaceButtons();
      });
      lc.appendChild(b);
    });
  }
  function fbJoyLabel(v) {
    for (var i = 0; i < FB_JOY.length; i++) if (FB_JOY[i].v === v) return FB_JOY[i].he;
    return '';
  }
  function fbSave() {
    var note = document.getElementById('fb-note').value.trim();
    var likes = Object.keys(fbPick.likes).filter(function (k) { return fbPick.likes[k]; });
    if (!fbPick.joy && !likes.length && !note) {
      document.getElementById('fb-status').textContent = 'מסמנים קודם משהו קטן - אייקון או מילה';
      return;
    }
    if (!state.feedback) state.feedback = [];
    state.feedback.push({ at: Date.now(), joy: fbPick.joy, likes: likes, note: note });
    save();
    fbPick = { joy: 0, likes: {} };
    fbBuildFaceButtons();
    document.getElementById('fb-note').value = '';
    document.getElementById('fb-status').textContent = 'נשמר במכשיר - תודה!';
    fbCount();
  }
  function fbCopyAll() {
    var list = state.feedback || [];
    var st = document.getElementById('fb-status');
    if (!list.length) { st.textContent = 'עוד לא נשמר משוב במכשיר הזה'; return; }
    var lines = ['משוב תלמידים על אתר Light Up - נאסף במכשיר הזה', ''];
    list.forEach(function (f, i) {
      var d = new Date(f.at);
      var line = (i + 1) + ') ' + d.toLocaleDateString('he-IL') + ' · ' +
        (f.joy ? fbJoyLabel(f.joy) : 'ללא סימון');
      if (f.likes && f.likes.length) {
        line += ' · אהב/ה: ' + f.likes.map(function (id) {
          for (var i2 = 0; i2 < FB_LIKES.length; i2++) if (FB_LIKES[i2].id === id) return FB_LIKES[i2].he;
          return id;
        }).join(', ');
      }
      if (f.note) line += ' · "' + f.note + '"';
      lines.push(line);
    });
    var txt = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        st.textContent = 'הועתק - אפשר להדביק ולשלוח למורה';
      }, function () { st.textContent = 'ההעתקה לא הצליחה'; });
    } else { st.textContent = 'בדפדפן הזה אין העתקה אוטומטית'; }
  }

  /* ---------- tabs ---------- */
  function switchTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
    ['read', 'flash', 'record', 'text'].forEach(function (n) {
      document.getElementById('tab-' + n).hidden = n !== name;
    });
  }

  /* ---------- wiring ---------- */
  function init() {
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices(); // warm the voice list
    renderMap();
    document.getElementById('btn-back').addEventListener('click', function () {
      stopAnyRecording();
      avStopLoop();
      gameReset();
      stopTimer(); exitPickMode(); renderMap();
      clearRuleVideo();
      document.getElementById('screen-practice').hidden = true;
      document.getElementById('screen-map').hidden = false;
    });
    document.getElementById('btn-timer').addEventListener('click', function () {
      if (timer.running) { enterPickMode(); } else { startTimer(); }
    });
    document.getElementById('btn-reset').addEventListener('click', function () {
      stopTimer(); exitPickMode(); timer.t = 0; updateTimer(); markedNow = {}; renderWords();
      setStats(null, null, 0);
      var rl0 = document.getElementById('wcpm-result'); if (rl0) rl0.hidden = true;
      document.getElementById('btn-finish').hidden = true;
    });
    document.getElementById('btn-finish').addEventListener('click', enterPickMode);
    document.getElementById('btn-lastword-cancel').addEventListener('click', function () {
      exitPickMode(); renderWords();
      document.getElementById('btn-finish').hidden = false;
    });
    document.getElementById('btn-flash-start').addEventListener('click', flashRound);
    document.getElementById('btn-rec').addEventListener('click', function () { toggleRecord('tab'); });
    document.getElementById('btn-rec-read').addEventListener('click', function () { toggleRecord('read'); });
    document.getElementById('btn-rec-text').addEventListener('click', function () { toggleRecord('text'); });
    document.getElementById('btn-del-rec').addEventListener('click', function () { deleteRecording('tab'); });
    document.getElementById('btn-del-rec-read').addEventListener('click', function () { deleteRecording('read'); });
    document.getElementById('btn-del-rec-text').addEventListener('click', function () { deleteRecording('text'); });
    document.getElementById('btn-listen-mode').addEventListener('click', function () { setListenMode(!listenMode); });
    document.getElementById('btn-listen-mode-text').addEventListener('click', function () { setListenMode(!listenMode); });
    document.getElementById('btn-game-start').addEventListener('click', gameStart);
    document.getElementById('btn-game-read').addEventListener('click', gameRead);

    renderPersonalList();
    document.getElementById('btn-open-personal').addEventListener('click', function () {
      openPersonal(null, true);
      document.getElementById('file-photo').click();
    });
    document.getElementById('btn-open-personal-type').addEventListener('click', function () {
      openPersonal(null, true);
    });
    document.getElementById('btn-back-personal').addEventListener('click', function () {
      stopAnyRecording();
      avStopLoop();
      document.getElementById('screen-personal').hidden = true;
      document.getElementById('screen-map').hidden = false;
      window.scrollTo(0, 0);
    });
    document.getElementById('btn-pers-photo').addEventListener('click', function () {
      document.getElementById('file-photo').click();
    });
    document.getElementById('file-photo').addEventListener('change', function () { onPhotoChosen(this); });
    document.getElementById('btn-personal-reclear').addEventListener('click', runOCR);
    document.getElementById('btn-personal-save').addEventListener('click', savePersonalText);
    document.getElementById('btn-personal-delete').addEventListener('click', deletePersonalText);
    document.getElementById('btn-personal-edit2').addEventListener('click', function () {
      showPersonalEdit(getPersonal(currentPersonalId));
    });
    document.getElementById('btn-rec-personal').addEventListener('click', function () { toggleRecord('personal'); });
    document.getElementById('btn-del-rec-personal').addEventListener('click', function () { deleteRecording('personal'); });
    document.getElementById('btn-listen-mode-personal').addEventListener('click', function () { setListenMode(!listenMode); });

    var dlgTt = document.getElementById('dlg-tt');
    document.getElementById('btn-open-tt').addEventListener('click', function () {
      pickTwister();
      dlgTt.showModal();
    });
    document.getElementById('btn-tt-next').addEventListener('click', pickTwister);
    document.getElementById('btn-tt-hear').addEventListener('click', function () {
      var t = document.getElementById('tt-text').textContent;
      if (t) speakWord(t);
    });
    document.getElementById('btn-tt-close').addEventListener('click', function () {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      dlgTt.close();
    });

    var dlgLetter = document.getElementById('dlg-letter');
    document.getElementById('btn-letter-close').addEventListener('click', closeLetterDlg);
    dlgLetter.addEventListener('cancel', closeLetterDlg);
    dlgLetter.addEventListener('close', function () {
      document.getElementById('dlg-letter-yt').innerHTML = '';
    });

    var dlgWipe = document.getElementById('dlg-wipe');
    document.getElementById('btn-wipe-open').addEventListener('click', function () {
      document.getElementById('wipe-status').textContent = '';
      dlgWipe.showModal();
    });
    document.getElementById('btn-wipe-cancel').addEventListener('click', function () { dlgWipe.close(); });
    document.getElementById('btn-wipe-confirm').addEventListener('click', function () {
      try { localStorage.removeItem(LS_KEY); } catch (e) {}
      var del = indexedDB.deleteDatabase('lightup-audio');
      del.onsuccess = del.onerror = del.onblocked = function () {
        state = blank();
        markedNow = {};
        renderMap();
        renderPersonalList();
        document.getElementById('wipe-status').textContent = 'כל הנתונים נמחקו מהמכשיר';
        setTimeout(function () { dlgWipe.close(); }, 900);
      };
    });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () { switchTab(t.dataset.tab); });
    });
    document.querySelectorAll('#reflection-faces button').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('#reflection-faces button').forEach(function (x) { x.classList.remove('is-picked'); });
        b.classList.add('is-picked');
      });
    });
    document.getElementById('btn-save-reflection').addEventListener('click', function () {
      var face = (document.querySelector('#reflection-faces button.is-picked') || {}).dataset || {};
      state.reflections['s' + current.n] = { face: face.face || null, note: document.getElementById('reflection-note').value, at: Date.now() };
      save();
      document.getElementById('reflection-saved').textContent = 'נשמר';
    });

    var dlgCode = document.getElementById('dlg-code'), dlgReport = document.getElementById('dlg-report');
    document.getElementById('btn-progress-code').addEventListener('click', function () {
      document.getElementById('code-text').value = encodeState();
      document.getElementById('code-status').textContent = '';
      dlgCode.showModal();
    });
    document.getElementById('btn-code-copy').addEventListener('click', function () {
      document.getElementById('code-text').select();
      navigator.clipboard && navigator.clipboard.writeText(document.getElementById('code-text').value);
      document.getElementById('code-status').textContent = 'הועתק';
    });
    document.getElementById('btn-code-load').addEventListener('click', function () {
      try {
        state = decodeState(document.getElementById('code-text').value);
        save(); renderMap();
        document.getElementById('code-status').textContent = 'הקוד נטען - הפנסים חזרו';
      } catch (e) {
        document.getElementById('code-status').textContent = 'הקוד לא תקין - בודקים שוב';
      }
    });

    var dlgTm = document.getElementById('dlg-teacher');
    document.getElementById('btn-tc-make').addEventListener('click', function () {
      var nick = document.getElementById('tc-nick').value.trim();
      if (!nick) { document.getElementById('code-status').textContent = 'כותבים כינוי או שם פרטי'; return; }
      var c = makeTeacherCode(nick);
      var t = document.getElementById('tc-text'); t.value = c; t.select();
      navigator.clipboard && navigator.clipboard.writeText(c);
      document.getElementById('code-status').textContent = 'הקוד למורה הועתק';
    });
    document.getElementById('btn-teacher').addEventListener('click', function () { tmRender(); document.getElementById('tm-status').textContent = ''; dlgTm.showModal(); });
    document.getElementById('btn-tm-close').addEventListener('click', function () { dlgTm.close(); });
    document.getElementById('btn-tm-clear').addEventListener('click', function () {
      if (confirm('למחוק את כל הרשימה במכשיר הזה?')) { tmSave([]); tmRender(); }
    });
    document.getElementById('btn-tm-add').addEventListener('click', function () {
      var lines = document.getElementById('tm-paste').value.split(/\s+/).filter(Boolean), list = tmLoad(), ok = 0, bad = 0, skipped = 0;
      lines.forEach(function (l) {
        try {
          var o = parseTeacherCode(l), i = -1;
          list.forEach(function (x, j) { if (x.n === o.n) i = j; });
          if (i >= 0) {
            if (confirm('כבר יש בטבלה תלמיד/ה בשם "' + o.n + '". להחליף את השורה הקיימת בקוד החדש? (אם אלה שני תלמידים שונים, בקשי כינוי שונה.)')) { list[i] = o; ok++; } else { skipped++; }
          } else { list.push(o); ok++; }
        } catch (e) { bad++; }
      });
      tmSave(list); tmRender(); document.getElementById('tm-paste').value = '';
      document.getElementById('tm-status').textContent = 'נוספו ' + ok + (bad ? ', לא תקינים: ' + bad : '') + (skipped ? ', לא הוחלפו: ' + skipped : '');
    });
    document.getElementById('btn-code-close').addEventListener('click', function () { dlgCode.close(); });
    document.getElementById('btn-report').addEventListener('click', function () {
      document.getElementById('report-text').value = buildReport();
      dlgReport.showModal();
    });
    document.getElementById('btn-report-copy').addEventListener('click', function () {
      var t = document.getElementById('report-text'); t.select();
      navigator.clipboard && navigator.clipboard.writeText(t.value);
    });
    document.getElementById('btn-report-close').addEventListener('click', function () { dlgReport.close(); });

    /* הקורא במסכה: picker + voice-linked stages */
    renderAvatarHome(); renderAvatarStages(); renderAvatarGrid();
    document.getElementById('btn-avatar-pick').addEventListener('click', function () {
      renderAvatarGrid();
      document.getElementById('dlg-avatar').showModal();
    });
    document.getElementById('btn-avatar-close').addEventListener('click', function () {
      document.getElementById('dlg-avatar').close();
    });
    ['playback', 'playback-read', 'playback-text', 'playback-personal'].forEach(function (pid) {
      var el = document.getElementById(pid);
      if (!el) return;
      el.addEventListener('play', function () { if (currentAvatar()) avUseElement(el); });
      el.addEventListener('pause', avStopLoop);
      el.addEventListener('ended', avStopLoop);
    });

    /* video studio */
    buildStudioChips();
    document.getElementById('btn-open-video').addEventListener('click', function () {
      document.getElementById('screen-map').hidden = true;
      document.getElementById('screen-video').hidden = false;
      renderClips();
      window.scrollTo(0, 0);
    });
    document.getElementById('btn-back-video').addEventListener('click', function () {
      camStopAll();
      document.getElementById('screen-video').hidden = true;
      document.getElementById('screen-map').hidden = false;
      window.scrollTo(0, 0);
    });
    document.getElementById('btn-cam-on').addEventListener('click', camStart);
    document.getElementById('btn-cam-rec').addEventListener('click', camRecStart);
    document.getElementById('btn-cam-stop').addEventListener('click', camRecStop);

    /* feedback */
    fbBuildFaceButtons(); fbCount();
    document.getElementById('btn-open-feedback').addEventListener('click', function () {
      document.getElementById('fb-status').textContent = '';
      document.getElementById('dlg-feedback').showModal();
    });
    document.getElementById('btn-fb-save').addEventListener('click', fbSave);
    document.getElementById('btn-fb-copy').addEventListener('click', fbCopyAll);
    document.getElementById('btn-fb-close').addEventListener('click', function () {
      document.getElementById('dlg-feedback').close();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* ---------- self test (?selftest=1) ---------- */
  if (/selftest=1/.test(location.search)) {
    window.addEventListener('load', function () {
      var out = {};
      var pre = document.getElementById('selftest');
      pre.hidden = false;
      pre.textContent = 'SELFTEST RUNNING';
      (async function () {
        try { localStorage.setItem('st', '1'); out.localStorage = localStorage.getItem('st') === '1'; } catch (e) { out.localStorage = 'ERR:' + e.name; }
        try {
          var db = await idb();
          await new Promise(function (res, rej) {
            var tx = db.transaction('rec', 'readwrite');
            tx.objectStore('rec').put(new Blob(['x'], { type: 'audio/webm' }), 'probe');
            tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
          });
          var got = await new Promise(function (res) {
            var q = db.transaction('rec', 'readonly').objectStore('rec').get('probe');
            q.onsuccess = function () { res(q.result); };
          });
          out.indexedDB = got && got.size === 1 ? 'ok' : 'bad';
        } catch (e) { out.indexedDB = 'ERR:' + e.name; }
        out.mediaRecorder = typeof MediaRecorder;
        out.getUserMedia = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
        out.canvasCaptureStream = typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
        out.ctxFilter = typeof CanvasRenderingContext2D !== 'undefined' && ('filter' in CanvasRenderingContext2D.prototype);
        out.videoMime = pickVideoMime() || null;
        try {
          var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          var mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
          var rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
          var chunks = [];
          rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
          var stopped = new Promise(function (res) { rec.onstop = res; });
          rec.start();
          await new Promise(function (res) { setTimeout(res, 900); });
          rec.stop();
          await stopped;
          stream.getTracks().forEach(function (t) { t.stop(); });
          var blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          out.recordedBytes = blob.size;
          var audio = document.createElement('audio');
          audio.src = URL.createObjectURL(blob);
          out.objectUrl = audio.src.slice(0, 5) === 'blob:';
        } catch (e) { out.record = 'ERR:' + e.name; }
        pre.textContent = 'SELFTEST ' + JSON.stringify(out);
        console.log('SELFTEST-RESULT ' + JSON.stringify(out));
        document.title = 'SELFTEST DONE';
      })();
    });
  }
})();
