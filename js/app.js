(function () {
  'use strict';

  var EPISODE_URL = 'data/episodes/miryang_1999.json';
  var THEME_KEY = 'korea1999_theme_v1';
  var TEXT_FX_KEY = 'korea1999_textfx_v1';
  var TEXT_FX_MODES = [
    { id: 'smoke', icon: '🌫️', label: '연기' },
    { id: 'dust', icon: '✨', label: '먼지' },
    { id: 'typewriter', icon: '⌨️', label: '타자기' },
    { id: 'instant', icon: '📖', label: '즉시' }
  ];

  var engine = null;
  var audio = new window.KoreaAudio('assets/audio/miryang_theme.ogg');
  var textFx = localStorage.getItem(TEXT_FX_KEY) || 'smoke';
  var revealTimers = [];
  var revealFinished = true;
  var currentParas = [];

  function $(id) {
    return document.getElementById(id);
  }

  function showDelta(elId, val, unit) {
    var el = $(elId);
    if (!el || !val) return;
    el.className = 'stat-delta ' + (val > 0 ? 'show-up' : 'show-down');
    el.textContent = (val > 0 ? '+' : '') + val.toLocaleString() + (unit || '');
    void el.offsetWidth;
  }

  function clearRevealTimers() {
    revealTimers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    revealTimers = [];
  }

  function updateTextFxButton() {
    var mode = TEXT_FX_MODES.find(function (m) { return m.id === textFx; }) || TEXT_FX_MODES[0];
    var btn = $('btnTextFx');
    if (btn) btn.innerHTML = mode.icon + ' <span class="hide-xs">' + mode.label + '</span>';
  }

  function finishRevealImmediately() {
    if (revealFinished) return;
    clearRevealTimers();
    revealFinished = true;
    var narrBox = $('narrativeBox');
    narrBox.innerHTML = '';
    currentParas.forEach(function (para) {
      var p = document.createElement('p');
      p.textContent = para;
      narrBox.appendChild(p);
    });
    var choicesEl = $('choicesSection');
    choicesEl.classList.remove('hidden');
    choicesEl.classList.add('choices-fade-in');
  }

  function renderNarrative(paras) {
    clearRevealTimers();
    currentParas = paras.slice();
    var narrBox = $('narrativeBox');
    var choicesEl = $('choicesSection');
    narrBox.innerHTML = '';

    if (textFx === 'instant') {
      revealFinished = true;
      paras.forEach(function (para) {
        var p = document.createElement('p');
        p.textContent = para;
        narrBox.appendChild(p);
      });
      choicesEl.classList.remove('hidden');
      return;
    }

    revealFinished = false;
    choicesEl.classList.add('hidden');

    if (textFx === 'typewriter') {
      var pIdx = 0;
      var charIdx = 0;
      var activeP = document.createElement('p');
      activeP.className = 'typewriter-cursor';
      narrBox.appendChild(activeP);

      var iv = setInterval(function () {
        if (pIdx >= paras.length) {
          clearInterval(iv);
          activeP.classList.remove('typewriter-cursor');
          revealFinished = true;
          choicesEl.classList.remove('hidden');
          choicesEl.classList.add('choices-fade-in');
          return;
        }
        var line = paras[pIdx];
        if (charIdx < line.length) {
          var ch = line.charAt(charIdx);
          activeP.textContent += ch;
          if (ch !== ' ') audio.playSfx('type', 0.65);
          charIdx++;
        } else {
          activeP.classList.remove('typewriter-cursor');
          pIdx++;
          charIdx = 0;
          if (pIdx < paras.length) {
            activeP = document.createElement('p');
            activeP.className = 'typewriter-cursor';
            narrBox.appendChild(activeP);
          }
        }
      }, 24);
      revealTimers.push(iv);
      return;
    }

    // 'smoke' or 'dust': line-by-line sequential reveal so eye follows along
    var cls = textFx === 'dust' ? 'reveal-dust' : 'reveal-smoke';
    var delayMs = 0;
    paras.forEach(function (para, idx) {
      var stepDelay = delayMs;
      var timer = setTimeout(function () {
        var p = document.createElement('p');
        p.className = cls;
        p.textContent = para;
        narrBox.appendChild(p);
        audio.playSfx('smoke', 0.75);
        if (idx === paras.length - 1) {
          var endTimer = setTimeout(function () {
            revealFinished = true;
            choicesEl.classList.remove('hidden');
            choicesEl.classList.add('choices-fade-in');
          }, 550);
          revealTimers.push(endTimer);
        }
      }, stepDelay);
      revealTimers.push(timer);
      delayMs += Math.min(1800, Math.max(700, para.length * 18));
    });
  }

  function render() {
    var st = engine.state;
    var data = engine.data;
    var node = engine.getCurrentNode();

    $('statHp').textContent = st.hp;
    $('statSanity').textContent = st.sanity;
    $('statMoney').textContent = st.money.toLocaleString() + '원';

    showDelta('deltaHp', engine.lastDeltas.hp, '');
    showDelta('deltaSanity', engine.lastDeltas.sanity, '');
    showDelta('deltaMoney', engine.lastDeltas.money, '원');
    engine.lastDeltas = { hp: 0, sanity: 0, money: 0 };

    $('chapterTitle').textContent = node.chapter;
    $('locationTitle').textContent = node.location;

    var imgPath = data.images[node.image] || data.images.bus_stop;
    var imgEl = $('sceneImage');
    if (imgEl.getAttribute('src') !== imgPath) {
      imgEl.setAttribute('src', imgPath);
    }
    $('imageCaption').textContent = data.era + ' · ' + node.location;

    var asciiProp = $('asciiProp');
    if (node.asciiProp) {
      asciiProp.classList.remove('hidden');
      $('asciiTitle').textContent = node.asciiProp.title;
      $('asciiBody').textContent = node.asciiProp.lines.join('\n');
    } else {
      asciiProp.classList.add('hidden');
    }

    var choicesEl = $('choicesSection');
    choicesEl.innerHTML = '';

    if (st.endingId && data.endings[st.endingId]) {
      var end = data.endings[st.endingId];
      var card = document.createElement('div');
      card.className = 'ending-card';
      card.innerHTML =
        '<span class="ending-badge">' + end.type + '</span>' +
        '<h3 class="ending-title">' + end.title + '</h3>' +
        '<p class="ending-sub">' + end.subtitle + '</p>' +
        '<p class="ending-summary">' + end.summary + '</p>' +
        '<div class="ending-next">' + end.nextHint + '</div>' +
        '<div class="ending-actions">' +
        '  <button class="primary-btn" id="btnEndingRestart">다른 선택으로 다시 여행하기</button>' +
        '</div>';
      choicesEl.appendChild(card);
      $('btnEndingRestart').addEventListener('click', function () {
        engine.restart();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } else if (node.choices) {
      node.choices.forEach(function (choice) {
        var avail = engine.checkChoiceAvailable(choice);
        var btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.disabled = !avail.ok;
        if (!avail.ok) {
          btn.innerHTML = '<span class="choice-req-tag">🔒 ' + avail.reason + '</span>' + choice.text;
        } else {
          btn.textContent = choice.text;
        }
        btn.addEventListener('click', function () {
          audio.unlock();
          var prevItemsLen = engine.state.items.length;
          engine.choose(choice.id);
          if (engine.state.endingId) {
            audio.playSfx('ending', 1.1);
          } else if (engine.state.items.length > prevItemsLen) {
            audio.playSfx('item', 1.1);
          } else {
            audio.playSfx('choice', 1.0);
          }
          render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        choicesEl.appendChild(btn);
      });
    }

    renderNarrative(node.text);
    renderModals();
  }

  function renderModals() {
    var st = engine.state;
    var data = engine.data;

    var abGrid = $('abilityGrid');
    abGrid.innerHTML = '';
    Object.keys(data.abilityDefs).forEach(function (key) {
      var def = data.abilityDefs[key];
      var val = st.abilities[key] || 0;
      var card = document.createElement('div');
      card.className = 'ability-card';
      card.innerHTML =
        '<div>' + def.icon + ' <strong>' + def.name + ' Lv.' + val + '</strong></div>' +
        '<div class="ability-desc">' + def.desc + '</div>';
      abGrid.appendChild(card);
    });

    var logUl = $('notebookLogs');
    logUl.innerHTML = '';
    st.notebookLogs.forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      logUl.appendChild(li);
    });

    var folk = data.folkloreNote;
    $('folkloreBox').innerHTML =
      '<strong>📚 설화 출처 및 각색 노트</strong><br/>' +
      '• 출처: ' + folk.source + '<br/>' +
      '• 원전: ' + folk.original + '<br/>' +
      '• 창작: ' + folk.adaptation;

    var invList = $('inventoryList');
    invList.innerHTML = '';
    if (st.items.length === 0) {
      invList.innerHTML = '<p style="font-size:13px;color:var(--ink-muted)">가방이 비어 있습니다.</p>';
    } else {
      st.items.forEach(function (itemId) {
        var def = data.itemDefs[itemId];
        if (!def) return;
        var el = document.createElement('div');
        el.className = 'inv-item';
        el.innerHTML =
          '<div>' + def.icon + ' <strong>' + def.name + '</strong></div>' +
          '<div class="inv-desc">' + def.desc + '</div>';
        invList.appendChild(el);
      });
    }
  }

  function bindUI() {
    window.addEventListener('pointerdown', function () { audio.unlock(); }, { once: true });
    updateTextFxButton();

    $('narrativeBox').addEventListener('click', function () {
      finishRevealImmediately();
    });

    $('btnTextFx').addEventListener('click', function () {
      var idx = TEXT_FX_MODES.findIndex(function (m) { return m.id === textFx; });
      var next = TEXT_FX_MODES[(idx + 1) % TEXT_FX_MODES.length];
      textFx = next.id;
      localStorage.setItem(TEXT_FX_KEY, textFx);
      updateTextFxButton();
      if (engine) renderNarrative(engine.getCurrentNode().text);
    });

    $('btnNotebook').addEventListener('click', function () {
      $('modalNotebook').classList.remove('hidden');
    });
    $('btnInventory').addEventListener('click', function () {
      $('modalInventory').classList.remove('hidden');
    });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $(btn.getAttribute('data-close')).classList.add('hidden');
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (bg) {
      bg.addEventListener('click', function (e) {
        if (e.target === bg) bg.classList.add('hidden');
      });
    });

    $('btnAudio').addEventListener('click', function () {
      audio.unlock();
      var muted = audio.toggleMute();
      $('btnAudio').textContent = muted ? '🔇' : '🔊';
    });

    $('volumeSlider').addEventListener('input', function (e) {
      audio.setVolume(Number(e.target.value) / 100);
    });

    if (localStorage.getItem(THEME_KEY) === 'night') {
      document.body.classList.add('night-mode');
      $('btnTheme').textContent = '☀️';
    }

    $('btnTheme').addEventListener('click', function () {
      var isNight = document.body.classList.toggle('night-mode');
      localStorage.setItem(THEME_KEY, isNight ? 'night' : 'day');
      $('btnTheme').textContent = isNight ? '☀️' : '🌙';
    });

    $('btnRestart').addEventListener('click', function () {
      if (confirm('처음부터 다시 시작할까요? 현재 진행 기록이 초기화됩니다.')) {
        engine.restart();
        render();
      }
    });
  }

  fetch(EPISODE_URL)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      engine = new window.StoryEngine(data);
      engine.loadOrStart();
      bindUI();
      render();
    })
    .catch(function (err) {
      $('narrativeBox').innerHTML = '<p>시나리오를 불러오지 못했습니다: ' + err.message + '</p>';
    });
})();
