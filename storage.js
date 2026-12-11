/* Persistence layer.
   - Photos  -> IndexedDB (big data, survives refreshes and restarts)
   - Lists / settings / music link -> localStorage
   - Backup: export / import everything as one JSON file                    */
(function (E) {
  'use strict';

  /* ---------- Small key/value store (localStorage with memory fallback) ---------- */
  var PREFIX = 'eternity:';
  var memory = {};

  var Store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
      }
    },
    set: function (key, value) {
      memory[key] = value;
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; }
      catch (e) { return false; }
    }
  };

  /* ---------- Photos in IndexedDB ---------- */
  var DB_NAME = 'our-eternity';
  var STORE = 'photos';
  var dbPromise = null;
  var persistent = true;
  var mem = {}; // only used if IndexedDB is unavailable (e.g. some private modes)

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
    return dbPromise;
  }

  function run(mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode);
        var result;
        var req = fn(tx.objectStore(STORE));
        if (req) req.onsuccess = function () { result = req.result; };
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error || new Error('Transaction aborted')); };
      });
    });
  }

  var Photos = {
    isPersistent: function () { return persistent; },

    getAll: function () {
      return run('readonly', function (s) { return s.getAll(); })
        .then(function (rows) { return rows || []; })
        .catch(function () { persistent = false; return []; })
        .then(function (rows) {
          return rows.concat(Object.keys(mem).map(function (k) { return mem[k]; }));
        });
    },

    /* Resolves true if saved permanently, false if only held in memory. */
    put: function (photo) {
      return run('readwrite', function (s) { return s.put(photo); })
        .then(function () { delete mem[photo.id]; return true; })
        .catch(function () { persistent = false; mem[photo.id] = photo; return false; });
    },

    remove: function (id) {
      delete mem[id];
      return run('readwrite', function (s) { return s.delete(id); })
        .catch(function () { /* nothing to remove */ });
    }
  };

  /* Ask the browser not to evict our data when storage is tight. */
  function requestPersist() {
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) { /* optional */ }
  }

  /* ---------- Image processing ---------- */
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Could not read that image')); };
      img.src = src;
    });
  }

  /* Shrinks big phone photos (often 5-10 MB) to a web-friendly JPEG so a lot
     of them fit comfortably in the browser's storage. */
  function processImage(file, maxSize, quality) {
    maxSize = maxSize || 1600;
    quality = quality || 0.82;
    if (!file || !/^image\//.test(file.type || 'image/')) {
      return Promise.reject(new Error('Not an image'));
    }
    return E.readFileAs(file, 'dataurl').then(loadImage).then(function (img) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (!w || !h) throw new Error('Empty image');
      var scale = Math.min(1, maxSize / Math.max(w, h));
      var cw = Math.round(w * scale);
      var ch = Math.round(h * scale);
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // flatten transparent PNGs onto white
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      return canvas.toDataURL('image/jpeg', quality);
    });
  }

  /* ---------- Backup ---------- */
  var LIST_KEYS = ['movies', 'places', 'ideas'];

  function exportAll() {
    return Photos.getAll().then(function (photos) {
      var data = {
        app: 'our-eternity',
        version: 1,
        exported: new Date().toISOString(),
        settings: Store.get('settings', {}),
        music: Store.get('music', null),
        movies: Store.get('movies', []),
        places: Store.get('places', []),
        ideas: Store.get('ideas', []),
        photos: photos
      };
      var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      E.download(blob, 'our-eternity-backup-' + E.todayISO() + '.json');
    });
  }

  function mergeById(current, incoming) {
    var seen = {};
    var out = [];
    current.concat(incoming).forEach(function (item) {
      if (item && item.id && !seen[item.id]) { seen[item.id] = true; out.push(item); }
    });
    return out;
  }

  /* Merges a backup into what is already here. Nothing is overwritten or deleted. */
  function importAll(file) {
    return E.readFileAs(file, 'text').then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('That file is not a valid backup.'); }
      if (!data || data.app !== 'our-eternity') throw new Error('That file is not an Our Eternity backup.');

      LIST_KEYS.forEach(function (key) {
        if (Array.isArray(data[key])) Store.set(key, mergeById(Store.get(key, []), data[key]));
      });
      if (data.settings && typeof data.settings === 'object' && Object.keys(Store.get('settings', {})).length === 0) {
        Store.set('settings', data.settings);
      }
      if (typeof data.music === 'string' && Store.get('music', null) === null) Store.set('music', data.music);

      var photos = Array.isArray(data.photos) ? data.photos : [];
      var chain = Promise.resolve();
      photos.forEach(function (p) {
        if (p && p.id && p.data) chain = chain.then(function () { return Photos.put(p); });
      });
      return chain.then(function () { return photos.length; });
    });
  }

  E.storage = {
    Store: Store,
    Photos: Photos,
    processImage: processImage,
    requestPersist: requestPersist,
    exportAll: exportAll,
    importAll: importAll
  };

})(window.Eternity = window.Eternity || {});
