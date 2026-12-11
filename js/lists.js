/* Movies we've watched, places we've been, and ideas for what's next. */
(function (E) {
  'use strict';

  var $ = E.$;
  var $$ = E.$$;
  var esc = E.esc;
  var Store = E.storage.Store;

  var TRASH = '<svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg>';
  var CHECK = '<svg class="ico" aria-hidden="true"><use href="#i-check"/></svg>';
  var EXT = '<svg class="ico" aria-hidden="true"><use href="#i-external"/></svg>';

  /* Loads a saved list; on first run, fills it from the seeds in config.js. */
  function loadList(key, seeds) {
    var stored = Store.get(key, null);
    if (Array.isArray(stored)) return stored;
    var init = (seeds || []).map(function (s, i) {
      return Object.assign({ id: 'seed-' + key + '-' + i, added: i }, s);
    });
    Store.set(key, init);
    return init;
  }

  function byDateDesc(a, b) {
    var da = a.date || '';
    var db = b.date || '';
    if (da !== db) return da < db ? 1 : -1;
    return (b.added || 0) - (a.added || 0);
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ====================== MOVIES ====================== */
  var movies = (function () {
    var items = [];
    var filter = '';
    var el = {};

    function save() { Store.set('movies', items); }

    function starsHTML(r) {
      r = Math.max(0, Math.min(5, Number(r) || 0));
      if (!r) return '';
      return '<div class="stars" role="img" aria-label="' + r + ' out of 5 stars">' +
        '★'.repeat(r) + '<span class="off">' + '★'.repeat(5 - r) + '</span></div>';
    }

    function cardHTML(m) {
      return '<article class="card item ticket" data-id="' + esc(m.id) + '">' +
        '<button class="item-del" type="button" data-action="delete" aria-label="Remove ' + esc(m.title) + '">' + TRASH + '</button>' +
        '<h3>' + esc(m.title) + '</h3>' +
        (m.date ? '<p class="meta">' + esc(E.formatDate(m.date)) + '</p>' : '') +
        starsHTML(m.rating) +
        (m.note ? '<p class="note">' + esc(m.note) + '</p>' : '') +
        '</article>';
    }

    function render() {
      var q = filter.trim().toLowerCase();
      var list = items.slice().sort(byDateDesc).filter(function (m) {
        return !q || (m.title + ' ' + (m.note || '')).toLowerCase().indexOf(q) !== -1;
      });
      el.list.innerHTML = list.map(cardHTML).join('');
      el.count.textContent = items.length ? plural(items.length, 'movie', 'movies') + ' together' : '';
      el.empty.hidden = list.length > 0;
      el.empty.textContent = items.length ? 'No movies match that search.' : 'No movies yet. Add the first one you watched together.';
    }

    function add(entry) {
      items.push({
        id: E.uid(),
        title: entry.title,
        date: entry.date || '',
        rating: entry.rating || 0,
        note: entry.note || '',
        added: Date.now()
      });
      save();
      render();
    }

    function setStars(v) {
      el.rating.value = String(v);
      $$('button', el.stars).forEach(function (b) {
        var n = Number(b.dataset.v);
        b.classList.toggle('on', n <= v);
        b.setAttribute('aria-checked', String(n === v));
      });
    }

    function init() {
      el.form = $('#movieForm');
      el.title = $('#movieTitle');
      el.date = $('#movieDate');
      el.note = $('#movieNote');
      el.rating = $('#movieRating');
      el.stars = $('#movieStars');
      el.search = $('#movieSearch');
      el.list = $('#movieList');
      el.count = $('#movieCount');
      el.empty = $('#movieEmpty');

      items = loadList('movies', E.config.seedMovies);

      for (var n = 1; n <= 5; n++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', 'false');
        b.setAttribute('aria-label', n + (n === 1 ? ' star' : ' stars'));
        b.dataset.v = String(n);
        b.textContent = '★';
        el.stars.appendChild(b);
      }
      el.stars.addEventListener('click', function (e) {
        var b2 = e.target.closest('button[data-v]');
        if (!b2) return;
        var v = Number(b2.dataset.v);
        setStars(Number(el.rating.value) === v ? 0 : v); // click again to clear
      });

      el.date.value = E.todayISO();

      el.form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = el.title.value.trim();
        if (!title) return;
        add({ title: title, date: el.date.value, rating: Number(el.rating.value) || 0, note: el.note.value.trim() });
        el.form.reset();
        el.date.value = E.todayISO();
        setStars(0);
        el.title.focus();
        E.toast('Added to our movies.');
      });

      el.search.addEventListener('input', function () { filter = el.search.value; render(); });

      el.list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action="delete"]');
        if (!btn) return;
        var id = btn.closest('.item').dataset.id;
        var m = items.filter(function (x) { return x.id === id; })[0];
        if (!m || !window.confirm('Remove "' + m.title + '" from our movies?')) return;
        items = items.filter(function (x) { return x.id !== id; });
        save();
        render();
      });

      render();
    }

    return { init: init, add: add, render: render };
  })();

  /* ====================== PLACES ====================== */
  var places = (function () {
    var items = [];
    var filter = '';
    var el = {};

    function save() { Store.set('places', items); }

    function cardHTML(p) {
      var url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name);
      return '<article class="card item place" data-id="' + esc(p.id) + '">' +
        '<button class="item-del" type="button" data-action="delete" aria-label="Remove ' + esc(p.name) + '">' + TRASH + '</button>' +
        '<h3>' + esc(p.name) + '</h3>' +
        (p.date ? '<p class="meta">' + esc(E.formatDate(p.date)) + '</p>' : '') +
        (p.note ? '<p class="note">' + esc(p.note) + '</p>' : '') +
        '<a class="map-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + EXT + 'View on map</a>' +
        '</article>';
    }

    function render() {
      var q = filter.trim().toLowerCase();
      var list = items.slice().sort(byDateDesc).filter(function (p) {
        return !q || (p.name + ' ' + (p.note || '')).toLowerCase().indexOf(q) !== -1;
      });
      el.list.innerHTML = list.map(cardHTML).join('');
      el.count.textContent = items.length ? plural(items.length, 'place', 'places') + ' together' : '';
      el.empty.hidden = list.length > 0;
      el.empty.textContent = items.length ? 'No places match that search.' : 'No places yet. Add the first spot you visited together.';
    }

    function init() {
      el.form = $('#placeForm');
      el.name = $('#placeName');
      el.date = $('#placeDate');
      el.note = $('#placeNote');
      el.search = $('#placeSearch');
      el.list = $('#placeList');
      el.count = $('#placeCount');
      el.empty = $('#placeEmpty');

      items = loadList('places', E.config.seedPlaces);
      el.date.value = E.todayISO();

      el.form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = el.name.value.trim();
        if (!name) return;
        items.push({ id: E.uid(), name: name, date: el.date.value, note: el.note.value.trim(), added: Date.now() });
        save();
        render();
        el.form.reset();
        el.date.value = E.todayISO();
        el.name.focus();
        E.toast('Added to our places.');
      });

      el.search.addEventListener('input', function () { filter = el.search.value; render(); });

      el.list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action="delete"]');
        if (!btn) return;
        var id = btn.closest('.item').dataset.id;
        var p = items.filter(function (x) { return x.id === id; })[0];
        if (!p || !window.confirm('Remove "' + p.name + '" from our places?')) return;
        items = items.filter(function (x) { return x.id !== id; });
        save();
        render();
      });

      render();
    }

    return { init: init, render: render };
  })();

  /* ====================== IDEAS (next up) ====================== */
  var ideas = (function () {
    var items = [];
    var el = {};
    var lastPick = null;

    function save() { Store.set('ideas', items); }

    function rowHTML(it) {
      var isMovie = it.kind === 'movie';
      var label = isMovie ? 'We watched it: move to our movies' : (it.done ? 'Mark as not done' : 'We did it');
      return '<li class="card idea' + (it.done ? ' is-done' : '') + '" data-id="' + esc(it.id) + '">' +
        '<button class="idea-check" type="button" data-action="done" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + CHECK + '</button>' +
        '<span class="idea-text">' + esc(it.text) + '</span>' +
        '<button class="item-del" type="button" data-action="delete" aria-label="Remove ' + esc(it.text) + '">' + TRASH + '</button>' +
        '</li>';
    }

    function renderKind(kind, listEl, countEl, emptyEl) {
      var list = items.filter(function (i) { return i.kind === kind; })
        .sort(function (a, b) { return (a.done - b.done) || ((a.added || 0) - (b.added || 0)); });
      listEl.innerHTML = list.map(rowHTML).join('');
      var open = list.filter(function (i) { return !i.done; }).length;
      countEl.textContent = list.length ? open + ' to go' : '';
      emptyEl.hidden = list.length > 0;
    }

    function render() {
      renderKind('date', el.dates, el.dateCount, el.dateEmpty);
      renderKind('movie', el.movies, el.movieCount, el.movieEmpty);
    }

    function surprise() {
      var open = items.filter(function (i) { return !i.done; });
      el.result.textContent = '';
      if (!open.length) {
        el.result.textContent = 'Nothing left on the list. Time to dream up something new!';
        return;
      }
      var pool = open.length > 1 ? open.filter(function (i) { return i.id !== lastPick; }) : open;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      lastPick = pick.id;
      var strong = document.createElement('strong');
      strong.textContent = pick.text;
      el.result.appendChild(document.createTextNode(pick.kind === 'movie' ? 'Movie night: ' : 'Date night: '));
      el.result.appendChild(strong);
      el.surprise.classList.remove('pop');
      void el.surprise.offsetWidth;
      el.surprise.classList.add('pop');
    }

    function onClick(e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var row = btn.closest('.idea');
      var id = row && row.dataset.id;
      var it = items.filter(function (x) { return x.id === id; })[0];
      if (!it) return;

      if (btn.dataset.action === 'delete') {
        if (!window.confirm('Remove "' + it.text + '" from our ideas?')) return;
        items = items.filter(function (x) { return x.id !== id; });
        save();
        render();
      } else if (btn.dataset.action === 'done') {
        if (it.kind === 'movie') {
          // Watched it: it graduates to the Movies tab
          movies.add({ title: it.text, date: E.todayISO(), rating: 0, note: '' });
          items = items.filter(function (x) { return x.id !== id; });
          save();
          render();
          E.toast('Moved to Movies we’ve watched. Add a rating there!', 4500);
        } else {
          it.done = !it.done;
          save();
          render();
          if (it.done) E.toast('Another one for the memory books.');
        }
      }
    }

    function init() {
      el.form = $('#ideaForm');
      el.kind = $('#ideaKind');
      el.text = $('#ideaText');
      el.dates = $('#ideaDates');
      el.movies = $('#ideaMovies');
      el.dateCount = $('#dateCount');
      el.movieCount = $('#movieIdeaCount');
      el.dateEmpty = $('#dateEmpty');
      el.movieEmpty = $('#movieIdeaEmpty');
      el.surprise = $('.surprise');
      el.surpriseBtn = $('#ideaSurprise');
      el.result = $('#surpriseResult');

      items = loadList('ideas', E.config.seedIdeas);

      el.form.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = el.text.value.trim();
        if (!text) return;
        items.push({ id: E.uid(), kind: el.kind.value === 'movie' ? 'movie' : 'date', text: text, done: false, added: Date.now() });
        save();
        render();
        el.text.value = '';
        el.text.focus();
        E.toast('Saved for later.');
      });

      el.dates.addEventListener('click', onClick);
      el.movies.addEventListener('click', onClick);
      el.surpriseBtn.addEventListener('click', surprise);

      render();
    }

    return { init: init, render: render };
  })();

  E.lists = {
    movies: movies,
    places: places,
    ideas: ideas,
    init: function () { movies.init(); places.init(); ideas.init(); }
  };

})(window.Eternity = window.Eternity || {});
