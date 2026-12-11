/* Music: paste a link from Spotify, YouTube, Apple Music or SoundCloud and it
   plays in an embedded player. The player lives outside the tabs, so the
   music keeps going while you browse. */
(function (E) {
  'use strict';

  var $ = E.$;
  var Store = E.storage.Store;
  var el = {};

  var SPOTIFY_TYPES = ['track', 'album', 'playlist', 'artist', 'episode', 'show'];
  var ALLOW = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';

  function spotify(type, id) {
    return {
      provider: 'Spotify',
      src: 'https://open.spotify.com/embed/' + type + '/' + id + '?utm_source=generator&theme=0',
      height: (type === 'track' || type === 'episode') ? 152 : 352
    };
  }

  /* Turns a pasted link into { src, height | ratio } or { error }. */
  function parse(raw) {
    var input = String(raw || '').trim();
    if (!input) return null;

    var uri = input.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)/i);
    if (uri) return spotify(uri[1].toLowerCase(), uri[2]);

    var url;
    try { url = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input); }
    catch (e) { return { error: "That doesn't look like a link. Paste the full address." }; }

    var host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');

    // ---- Spotify ----
    if (host === 'spotify.link' || host === 'spoti.fi') {
      return { error: "Short Spotify links can't be embedded. Open the song or playlist at open.spotify.com in a browser and copy that address instead." };
    }
    if (host === 'open.spotify.com') {
      var parts = url.pathname.split('/').filter(Boolean);
      for (var i = 0; i < parts.length - 1; i++) {
        if (SPOTIFY_TYPES.indexOf(parts[i]) !== -1 && /^[A-Za-z0-9]+$/.test(parts[i + 1])) {
          return spotify(parts[i], parts[i + 1]);
        }
      }
      return { error: "I couldn't find a song, album or playlist in that Spotify link." };
    }

    // ---- YouTube / YouTube Music ----
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
      var id = '';
      var list = url.searchParams.get('list') || '';
      if (host === 'youtu.be') {
        id = url.pathname.split('/')[1] || '';
      } else {
        id = url.searchParams.get('v') || '';
        var m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{6,})/);
        if (!id && m) id = m[1];
      }
      var idOk = /^[A-Za-z0-9_-]{6,}$/.test(id);
      var listOk = /^[A-Za-z0-9_-]{6,}$/.test(list);
      if (idOk) {
        return {
          provider: 'YouTube',
          src: 'https://www.youtube-nocookie.com/embed/' + id + (listOk ? '?list=' + list : ''),
          ratio: '16 / 9'
        };
      }
      if (listOk) {
        return {
          provider: 'YouTube',
          src: 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list,
          ratio: '16 / 9'
        };
      }
      return { error: "I couldn't find a video or playlist in that YouTube link." };
    }

    // ---- Apple Music ----
    if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
      return {
        provider: 'Apple Music',
        src: 'https://embed.music.apple.com' + url.pathname + url.search,
        height: url.searchParams.has('i') ? 175 : 450
      };
    }

    // ---- SoundCloud ----
    if (host === 'soundcloud.com') {
      return {
        provider: 'SoundCloud',
        src: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url.origin + url.pathname) +
          '&color=%23c99a54&auto_play=false&hide_related=true&show_comments=false&visual=false',
        height: 300
      };
    }

    return { error: "I can't play that link yet. Try Spotify, YouTube, Apple Music or SoundCloud." };
  }

  function say(msg, isError) {
    el.hint.textContent = msg;
    el.hint.classList.toggle('error', !!isError);
  }

  function removeFrame() {
    var f = el.wrap.querySelector('iframe');
    if (f) f.remove();
  }

  function mount(info) {
    removeFrame();
    var f = document.createElement('iframe');
    f.src = info.src;
    f.title = (info.provider || 'Music') + ' player';
    f.setAttribute('allow', ALLOW);
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    if (info.ratio) { f.style.aspectRatio = info.ratio; f.style.height = 'auto'; }
    else { f.style.height = info.height + 'px'; }
    el.wrap.appendChild(f);
    el.empty.hidden = true;
  }

  function setOpen(open) {
    el.panel.classList.toggle('is-collapsed', !open);
    if (open) el.panel.removeAttribute('inert'); else el.panel.setAttribute('inert', '');
    el.toggle.setAttribute('aria-expanded', String(open));
    if (open) { setTimeout(function () { el.url.focus(); }, 60); }
  }

  function isOpen() { return !el.panel.classList.contains('is-collapsed'); }

  /* fromUser=true: save the choice and announce it. fromUser=false: silent startup load. */
  function load(raw, fromUser) {
    var info = parse(raw);
    if (!info) return false;
    if (info.error) { if (fromUser) say(info.error, true); return false; }
    mount(info);
    if (fromUser) {
      Store.set('music', String(raw).trim());
      el.url.value = '';
      say('Loaded from ' + info.provider + '. Press play in the player. Log in to ' + info.provider + ' in this browser for full songs.');
      E.toast('Music loaded. Press play!');
    }
    return true;
  }

  function init() {
    el.panel = $('#musicPanel');
    el.toggle = $('#musicToggle');
    el.close = $('#musicClose');
    el.wrap = $('#musicFrameWrap');
    el.empty = $('#musicEmpty');
    el.form = $('#musicForm');
    el.url = $('#musicUrl');
    el.hint = $('#musicHint');
    el.clear = $('#musicClear');

    el.toggle.addEventListener('click', function () { setOpen(!isOpen()); });
    el.close.addEventListener('click', function () { setOpen(false); el.toggle.focus(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen() && !E.anyDialogOpen()) { setOpen(false); el.toggle.focus(); }
    });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!el.url.value.trim()) { say('Paste a link first.', true); return; }
      load(el.url.value, true);
    });

    el.clear.addEventListener('click', function () {
      removeFrame();
      el.empty.hidden = false;
      Store.set('music', '');
      say('Music removed. Paste another link whenever you like.');
    });

    // Saved choice wins; otherwise fall back to the default in config.js
    var saved = Store.get('music', null);
    var link = saved === null ? (E.config.playlistUrl || '') : saved;
    if (link) load(link, false);
  }

  E.music = { init: init, parse: parse };

})(window.Eternity = window.Eternity || {});
