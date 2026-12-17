/* App shell: tabs, hero + day counter, settings, backup. Starts everything. */
(function (E) {
  'use strict';

  var $ = E.$;
  var $$ = E.$$;
  var Store = E.storage.Store;

  var TABS = ['moments', 'movies', 'places', 'next'];

  /* ---------- Profile (config.js defaults, overridden by settings) ---------- */
  function profile() {
    var c = E.config || {};
    var s = Store.get('settings', {}) || {};
    var names = c.names || [];

    var name1 = String(names[0] || '').trim();
    var name2 = String(names[1] || '').trim();
    
    return {
      name1: name1 || String(s.name1 || 'Your Name').trim(),
      name2: name2 || String(s.name2 || 'Her Name').trim(),
      startDate: c.startDate || s.startDate || '',
      tagline: c.tagline || s.tagline || ''
    };
  }

  function utcDays(y, m, d) { return Date.UTC(y, m, d) / 86400000; }

  function parseISO(iso) {
    var p = String(iso || '').split('-').map(Number);
    if (p.length < 3 || !p[0] || !p[1] || !p[2]) return null;
    return { y: p[0], m: p[1] - 1, d: p[2] };
  }

  function renderHero() {
    var p = profile();

    var title = $('#heroTitle');
    title.textContent = '';
    title.appendChild(document.createTextNode(p.name1));
    var amp = document.createElement('span');
    amp.className = 'amp';
    amp.textContent = '&';
    title.appendChild(amp);
    title.appendChild(document.createTextNode(p.name2));
    document.title = p.name1 + ' & ' + p.name2 + ' · Our Eternity';

    $('#heroTagline').textContent = p.tagline;
    $('#heroTagline').hidden = !p.tagline;

    var counter = $('#counter');
    var note = $('#counterNote');
    var start = parseISO(p.startDate);

    if (!start) {
      counter.innerHTML = '';
      note.innerHTML = '<button type="button" id="setDateLink">Set the day you became a couple</button> to start the counter.';
      $('#setDateLink').addEventListener('click', openSettings);
      return;
    }

    var now = new Date();
    var total = Math.max(0, utcDays(now.getFullYear(), now.getMonth(), now.getDate()) - utcDays(start.y, start.m, start.d));

    var y = now.getFullYear() - start.y;
    var m = now.getMonth() - start.m;
    var d = now.getDate() - start.d;
    if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    if (total === 0) { y = 0; m = 0; d = 0; }

    function item(n, one, many) {
      return '<div class="c-item"><strong>' + n + '</strong><span>' + (n === 1 ? one : many) + '</span></div>';
    }
    counter.innerHTML = item(y, 'year', 'years') + item(m, 'month', 'months') + item(d, 'day', 'days');

    // Days until the next anniversary
    var next = utcDays(now.getFullYear(), start.m, start.d);
    var today = utcDays(now.getFullYear(), now.getMonth(), now.getDate());
    if (next < today) next = utcDays(now.getFullYear() + 1, start.m, start.d);
    var until = next - today;
    var line = total.toLocaleString() + (total === 1 ? ' day' : ' days') + ' of us, and counting. ';
    if (total > 0 && until === 0) line = 'Happy anniversary! ' + line;
    else if (until > 0) line += until + (until === 1 ? ' day' : ' days') + ' until our next anniversary.';
    note.textContent = line;
  }

  /* ---------- Tabs ---------- */
  function activate(tab) {
    if (TABS.indexOf(tab) === -1) tab = 'moments';
    TABS.forEach(function (t) {
      var on = t === tab;
      var panel = $('#panel-' + t);
      var btn = $('#tab-' + t);
      panel.hidden = !on;
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    E.slideshow.setActive(tab === 'moments');
  }

  function tabFromHash() {
    var h = (location.hash || '').replace('#', '');
    return TABS.indexOf(h) !== -1 ? h : null;
  }

  function wireTabs() {
    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      var tab = b.dataset.tab;
      if (location.hash !== '#' + tab) location.hash = tab; else activate(tab);
      window.scrollTo(0, 0);
    });

    // Arrow keys move between tabs
    $('#tabs').addEventListener('keydown', function (e) {
      var i = TABS.indexOf(document.activeElement && document.activeElement.dataset.tab);
      if (i === -1) return;
      var j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = TABS.length - 1;
      if (j === null) return;
      e.preventDefault();
      location.hash = TABS[j];
      $('#tab-' + TABS[j]).focus();
    });

    window.addEventListener('hashchange', function () {
      var t = tabFromHash();
      if (t) { activate(t); window.scrollTo(0, 0); }
    });
  }

  /* ---------- Settings + backup ---------- */
  var settingsDialog;

  function openSettings() {
    var p = profile();
    $('#setName1').value = p.name1;
    $('#setName2').value = p.name2;
    $('#setStart').value = p.startDate || '';
    $('#setTagline').value = p.tagline || '';
    E.openDialog(settingsDialog);
  }

  function wireSettings() {
    settingsDialog = $('#settingsDialog');
    E.wireDialog(settingsDialog);

    $('#settingsBtn').addEventListener('click', openSettings);
    $('#settingsCancel').addEventListener('click', function () { E.closeDialog(settingsDialog); });
    $('#settingsClose').addEventListener('click', function () { E.closeDialog(settingsDialog); });

    $('#settingsForm').addEventListener('submit', function (e) {
      e.preventDefault();
      Store.set('settings', {
        name1: $('#setName1').value.trim(),
        name2: $('#setName2').value.trim(),
        startDate: $('#setStart').value,
        tagline: $('#setTagline').value.trim()
      });
      renderHero();
      E.closeDialog(settingsDialog);
      E.toast('Saved.');
    });

    $('#exportBtn').addEventListener('click', function () {
      E.storage.exportAll().then(function () {
        E.toast('Backup downloaded. Keep it somewhere safe.');
      }).catch(function () {
        E.toast("Couldn't create the backup. Please try again.", 5000);
      });
    });

    $('#importBtn').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      E.storage.importAll(file).then(function (count) {
        E.toast('Backup restored (' + count + ' photos). Reloading…', 2500);
        setTimeout(function () { location.reload(); }, 1200);
      }).catch(function (err) {
        E.toast(err && err.message ? err.message : "Couldn't restore that file.", 5000);
      });
    });
  }

  /* ---------- Start ---------- */
  function start() {
    E.lists.init();
    E.music.init();
    wireTabs();
    wireSettings();
    renderHero();

    // Slideshow first (it caches its elements synchronously), then pick the tab
    var ready = E.slideshow.init();
    activate(tabFromHash() || 'moments');

    ready.then(function () {
      if (!E.storage.Photos.isPersistent()) {
        E.toast("Heads up: this browser can't save photos permanently (private browsing?). Use a normal window so they stay.", 8000);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

})(window.Eternity = window.Eternity || {});
