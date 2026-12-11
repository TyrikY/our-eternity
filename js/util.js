/* Shared helpers. Everything hangs off window.Eternity so the scripts work
   from plain <script> tags (no build step, works on GitHub Pages and file://). */
(function (E) {
  'use strict';

  E.$ = function (sel, root) { return (root || document).querySelector(sel); };
  E.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  E.uid = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  E.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  };

  E.pad = function (n) { return String(n).padStart(2, '0'); };

  E.todayISO = function () {
    var d = new Date();
    return d.getFullYear() + '-' + E.pad(d.getMonth() + 1) + '-' + E.pad(d.getDate());
  };

  /* 'YYYY-MM-DD' -> 'March 3, 2025' (parsed as a local date, so no timezone drift) */
  E.formatDate = function (iso) {
    if (!iso) return '';
    var p = String(iso).split('-').map(Number);
    if (!p[0]) return '';
    var d = new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  var toastTimer = null;
  E.toast = function (msg, ms) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 3400);
  };

  E.download = function (blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  };

  E.readFileAs = function (file, mode) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error || new Error('Could not read file')); };
      if (mode === 'text') r.readAsText(file); else r.readAsDataURL(file);
    });
  };

  /* <dialog> helpers with a graceful fallback */
  E.openDialog = function (dlg) {
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open', '');
  };
  E.closeDialog = function (dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  };
  /* Close when the dark backdrop is clicked */
  E.wireDialog = function (dlg) {
    if (!dlg) return;
    dlg.addEventListener('click', function (e) { if (e.target === dlg) E.closeDialog(dlg); });
  };
  E.anyDialogOpen = function () {
    return E.$$('dialog').some(function (d) { return d.open; });
  };

})(window.Eternity = window.Eternity || {});
