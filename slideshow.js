/* The "doorway" slideshow: crossfading photos, captions, thumbnails,
   add / edit / delete, swipe + keyboard navigation. */
(function (E) {
  'use strict';

  var $ = E.$;
  var Photos = E.storage.Photos;

  var INTERVAL = 6000;

  var els = {};
  var slides = [];
  var index = 0;
  var playing = true;
  var timer = null;
  var active = 0;          // which crossfade layer is visible (0 or 1)
  var token = 0;           // guards against out-of-order async transitions
  var tabActive = true;    // is the Moments tab showing?
  var pending = [];        // files chosen in the "add photos" dialog
  var previewUrls = [];
  var warnedSrc = {};

  /* ---------- Data ---------- */
  function sortSlides(list) {
    return list.sort(function (a, b) {
      var da = a.date || '';
      var db = b.date || '';
      if (da && db && da !== db) return da < db ? -1 : 1;
      if (da && !db) return -1;
      if (!da && db) return 1;
      return (a.added || 0) - (b.added || 0);
    });
  }

  function load() {
    var seeds = (E.config.seedPhotos || []).map(function (p, i) {
      return { id: 'seed-' + i, src: p.src, caption: p.caption || '', date: p.date || '', added: i, readonly: true };
    });
    return Photos.getAll().then(function (rows) {
      var mine = rows.map(function (p) {
        return { id: p.id, src: p.data, caption: p.caption || '', date: p.date || '', added: p.added || 0, readonly: false };
      });
      slides = sortSlides(seeds.concat(mine));
    });
  }

  /* ---------- Rendering ---------- */
  function renderThumbs() {
    els.thumbs.innerHTML = '';
    var frag = document.createDocumentFragment();
    slides.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'thumb';
      b.dataset.i = String(i);
      b.setAttribute('aria-label', 'Show photo ' + (i + 1) + (s.caption ? ': ' + s.caption : ''));
      var im = new Image();
      im.alt = '';
      im.loading = 'lazy';
      im.decoding = 'async';
      im.src = s.src;
      b.appendChild(im);
      frag.appendChild(b);
    });
    els.thumbs.appendChild(frag);
  }

  function paintEmpty() {
    els.root.classList.add('is-empty');
    els.caption.textContent = 'Our story starts here';
    els.date.textContent = 'Add your first photo to begin';
    els.count.textContent = '';
    els.edit.hidden = true;
    els.del.hidden = true;
    clearTimeout(timer);
    restartProgress();
  }

  function paint() {
    var s = slides[index];
    els.root.classList.remove('is-empty');
    els.caption.textContent = s.caption || 'A moment we kept';
    els.date.textContent = E.formatDate(s.date);
    els.count.textContent = E.pad(index + 1) + ' / ' + E.pad(slides.length);
    els.edit.hidden = s.readonly;
    els.del.hidden = s.readonly;

    var thumbs = els.thumbs.children;
    for (var i = 0; i < thumbs.length; i++) {
      var on = i === index;
      thumbs[i].classList.toggle('is-current', on);
      if (on) thumbs[i].setAttribute('aria-current', 'true'); else thumbs[i].removeAttribute('aria-current');
    }
    var t = thumbs[index];
    if (t) {
      // Scroll only the strip itself, never the page
      var left = t.offsetLeft - (els.thumbs.clientWidth - t.clientWidth) / 2;
      if (els.thumbs.scrollTo) els.thumbs.scrollTo({ left: left, behavior: 'smooth' }); else els.thumbs.scrollLeft = left;
    }
  }

  function show(i) {
    if (!slides.length) { paintEmpty(); return Promise.resolve(); }
    index = ((i % slides.length) + slides.length) % slides.length;
    var s = slides[index];
    var mine = ++token;

    var incoming = els.layers[1 - active];
    var fg = incoming.querySelector('.ss-fg');
    var bg = incoming.querySelector('.ss-bg');
    fg.alt = s.caption || 'A photo of us';
    fg.src = s.src;
    bg.src = s.src;

    var ready = (fg.decode ? fg.decode() : Promise.resolve()).catch(function () { /* show anyway */ });
    return ready.then(function () {
      if (mine !== token) return; // a newer request replaced this one
      els.layers[active].classList.remove('is-active');
      incoming.classList.add('is-active');
      active = 1 - active;
      paint();
      restartProgress();
      schedule();
    });
  }

  /* ---------- Autoplay ---------- */
  function canRun() { return playing && slides.length > 1 && tabActive && !document.hidden; }

  function schedule() {
    clearTimeout(timer);
    if (!canRun()) return;
    timer = setTimeout(function () { show(index + 1); }, INTERVAL);
  }

  function restartProgress() {
    var bar = els.progress;
    if (!bar) return;
    bar.classList.remove('run');
    void bar.offsetWidth; // restart the CSS animation
    if (canRun()) bar.classList.add('run');
  }

  function setPlaying(flag) {
    playing = flag;
    els.playIcon.setAttribute('href', playing ? '#i-pause' : '#i-play');
    els.play.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    schedule();
    restartProgress();
  }

  function setActive(flag) {
    tabActive = !!flag;
    if (tabActive) { schedule(); } else { clearTimeout(timer); }
    restartProgress();
  }

  /* ---------- Add photos dialog ---------- */
  function setStatus(msg) { els.photoStatus.textContent = msg || ''; }

  function renderPreview() {
    previewUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    previewUrls = [];
    els.photoPreview.innerHTML = '';
    pending.forEach(function (f, i) {
      var url = URL.createObjectURL(f);
      previewUrls.push(url);
      var box = document.createElement('div');
      box.className = 'pv';
      var im = new Image();
      im.alt = f.name;
      im.src = url;
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'pv-remove';
      rm.dataset.i = String(i);
      rm.setAttribute('aria-label', 'Remove ' + f.name);
      rm.textContent = '×';
      box.appendChild(im);
      box.appendChild(rm);
      els.photoPreview.appendChild(box);
    });
    els.photoSubmit.disabled = pending.length === 0;
    els.photoSubmit.textContent = pending.length > 1 ? 'Add ' + pending.length + ' photos' : 'Add to our story';
  }

  function addFiles(fileList) {
    Array.prototype.slice.call(fileList || []).forEach(function (f) {
      if (/^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|avif|heic|heif)$/i.test(f.name)) pending.push(f);
    });
    renderPreview();
  }

  function openAdd() {
    pending = [];
    els.photoForm.reset();
    els.photoDate.value = E.todayISO();
    setStatus('');
    renderPreview();
    E.openDialog(els.photoDialog);
  }

  function closeAdd() {
    E.closeDialog(els.photoDialog);
    pending = [];
    renderPreview();
  }

  function submitPhotos(e) {
    e.preventDefault();
    if (!pending.length) return;
    var caption = els.photoCaption.value.trim();
    var date = els.photoDate.value;
    var files = pending.slice();
    var saved = 0;
    var failed = 0;
    var memoryOnly = false;
    var lastId = null;
    var chain = Promise.resolve();

    els.photoSubmit.disabled = true;

    files.forEach(function (file, i) {
      chain = chain.then(function () {
        setStatus('Saving ' + (i + 1) + ' of ' + files.length + '…');
        return E.storage.processImage(file).then(function (data) {
          var id = E.uid();
          return Photos.put({ id: id, data: data, caption: caption, date: date, added: Date.now() + i }).then(function (ok) {
            if (!ok) memoryOnly = true;
            saved++;
            lastId = id;
          });
        }).catch(function () { failed++; });
      });
    });

    chain.then(function () { return load(); }).then(function () {
      renderThumbs();
      var at = slides.findIndex(function (s) { return s.id === lastId; });
      closeAdd();
      show(at >= 0 ? at : index);
      if (saved) E.storage.requestPersist();

      if (memoryOnly) {
        E.toast("Added, but this browser can't store photos permanently (private mode or full storage). Download a backup to keep them.", 7000);
      } else if (failed && saved) {
        E.toast('Added ' + saved + '. ' + failed + ' could not be read (try JPG or PNG).', 5000);
      } else if (failed) {
        E.toast("That photo couldn't be read. Try a JPG or PNG.", 5000);
      } else {
        E.toast(saved > 1 ? saved + ' photos added to our story.' : 'Added to our story.');
      }
    });
  }

  /* ---------- Edit / delete ---------- */
  function openEdit() {
    var s = slides[index];
    if (!s || s.readonly) return;
    els.editCaption.value = s.caption || '';
    els.editDate.value = s.date || '';
    E.openDialog(els.editDialog);
  }

  function submitEdit(e) {
    e.preventDefault();
    var s = slides[index];
    if (!s || s.readonly) { E.closeDialog(els.editDialog); return; }
    var id = s.id;
    Photos.put({ id: id, data: s.src, caption: els.editCaption.value.trim(), date: els.editDate.value, added: s.added })
      .then(load)
      .then(function () {
        renderThumbs();
        var at = slides.findIndex(function (x) { return x.id === id; });
        E.closeDialog(els.editDialog);
        show(at >= 0 ? at : 0);
        E.toast('Saved.');
      });
  }

  function removeCurrent() {
    var s = slides[index];
    if (!s || s.readonly) return;
    if (!window.confirm('Remove this photo from our story? This can’t be undone.')) return;
    Photos.remove(s.id).then(load).then(function () {
      renderThumbs();
      show(Math.min(index, slides.length - 1));
      E.toast('Photo removed.');
    });
  }

  /* ---------- Wiring ---------- */
  function wire() {
    els.prev.addEventListener('click', function () { show(index - 1); });
    els.next.addEventListener('click', function () { show(index + 1); });
    els.play.addEventListener('click', function () { setPlaying(!playing); });
    els.add.addEventListener('click', openAdd);
    els.edit.addEventListener('click', openEdit);
    els.del.addEventListener('click', removeCurrent);

    els.thumbs.addEventListener('click', function (e) {
      var b = e.target.closest('.thumb');
      if (b) show(Number(b.dataset.i));
    });

    // Swipe left / right on the doorway
    var startX = null;
    els.stage.addEventListener('pointerdown', function (e) { startX = e.clientX; });
    els.stage.addEventListener('pointerup', function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 45) show(index + (dx < 0 ? 1 : -1));
    });
    els.stage.addEventListener('pointercancel', function () { startX = null; });

    // Arrow keys (only while the Moments tab is showing and no dialog is open)
    document.addEventListener('keydown', function (e) {
      if (!tabActive || E.anyDialogOpen()) return;
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      if (e.key === 'ArrowLeft') { show(index - 1); }
      else if (e.key === 'ArrowRight') { show(index + 1); }
    });

    document.addEventListener('visibilitychange', function () { schedule(); restartProgress(); });

    // Photo dialog
    els.photoFiles.addEventListener('change', function () { addFiles(els.photoFiles.files); els.photoFiles.value = ''; });
    els.photoPreview.addEventListener('click', function (e) {
      var b = e.target.closest('.pv-remove');
      if (!b) return;
      pending.splice(Number(b.dataset.i), 1);
      renderPreview();
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      els.photoDrop.addEventListener(ev, function (e) { e.preventDefault(); els.photoDrop.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      els.photoDrop.addEventListener(ev, function (e) { e.preventDefault(); els.photoDrop.classList.remove('is-over'); });
    });
    els.photoDrop.addEventListener('drop', function (e) { addFiles(e.dataTransfer && e.dataTransfer.files); });
    els.photoForm.addEventListener('submit', submitPhotos);
    els.photoCancel.addEventListener('click', closeAdd);
    els.photoClose.addEventListener('click', closeAdd);
    els.photoDialog.addEventListener('close', function () { renderPreview(); });

    // Edit dialog
    els.editForm.addEventListener('submit', submitEdit);
    els.editCancel.addEventListener('click', function () { E.closeDialog(els.editDialog); });
    els.editClose.addEventListener('click', function () { E.closeDialog(els.editDialog); });

    E.wireDialog(els.photoDialog);
    E.wireDialog(els.editDialog);

    // Helpful hint if a photo listed in config.js can't be found
    els.layers.forEach(function (layer) {
      layer.querySelector('.ss-fg').addEventListener('error', function (e) {
        var src = e.target.getAttribute('src') || '';
        if (src && src.indexOf('data:') !== 0 && !warnedSrc[src]) {
          warnedSrc[src] = true;
          E.toast('Couldn’t find ' + src + '. Check the path in js/config.js.', 6000);
        }
      });
    });
  }

  function init() {
    els.root = $('#ss');
    els.stage = $('#ssStage');
    els.layers = [$('#ssLayerA'), $('#ssLayerB')];
    els.caption = $('#ssCaption');
    els.date = $('#ssDate');
    els.count = $('#ssCount');
    els.progress = $('#ssProgress');
    els.prev = $('#ssPrev');
    els.next = $('#ssNext');
    els.play = $('#ssPlay');
    els.playIcon = $('#ssPlayIcon');
    els.add = $('#ssAdd');
    els.edit = $('#ssEdit');
    els.del = $('#ssDelete');
    els.thumbs = $('#ssThumbs');

    els.photoDialog = $('#photoDialog');
    els.photoForm = $('#photoForm');
    els.photoFiles = $('#photoFiles');
    els.photoDrop = $('#photoDrop');
    els.photoPreview = $('#photoPreview');
    els.photoCaption = $('#photoCaption');
    els.photoDate = $('#photoDate');
    els.photoStatus = $('#photoStatus');
    els.photoSubmit = $('#photoSubmit');
    els.photoCancel = $('#photoCancel');
    els.photoClose = $('#photoClose');

    els.editDialog = $('#editDialog');
    els.editForm = $('#editForm');
    els.editCaption = $('#editCaption');
    els.editDate = $('#editDate');
    els.editCancel = $('#editCancel');
    els.editClose = $('#editClose');

    els.progress.style.setProperty('--interval', INTERVAL + 'ms');
    wire();

    return load().then(function () {
      renderThumbs();
      return show(0);
    });
  }

  E.slideshow = { init: init, setActive: setActive, reload: function () { return load().then(function () { renderThumbs(); return show(index); }); } };

})(window.Eternity = window.Eternity || {});
