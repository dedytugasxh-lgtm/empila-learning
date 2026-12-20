/* =====================================================================
 * inti.js — Fondasi frontend Empila (pola gas-scale-turbo2)
 * API (POST text/plain tanpa preflight, ulang otomatis untuk baca),
 * lapisan data SWR + dedupe + batch per tik + prefetch + epoch tulis,
 * router instan (skeleton hanya bila > 90 ms), sesi, komponen UI.
 * ===================================================================== */
'use strict';
var CFG = window.CONFIG || {};
var DEMO = !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CFG.GAS_URL || '') || /[?&]demo=1/.test(location.search);
var VERSI_APP = '1.0.0';

/* ---------- Utilitas */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function e(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ikon(n, kelas) { return '<svg class="ik ' + (kelas || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function rp(n) { n = Math.round(Number(n) || 0); return 'Rp ' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tgl(s) { s = String(s || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '-'; return pad2(+s.slice(8, 10)) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); }
function tglJam(s) { s = String(s || ''); return s.length > 10 ? tgl(s) + ', ' + s.slice(11, 16) : tgl(s); }
function pad2(n) { return n < 10 ? '0' + n : String(n); }
function hariIni() { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }
function inisial(n) { return String(n || '?').replace(/[^A-Za-z\s]/g, '').split(/\s+/).filter(String).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?'; }
function avatar(nama, foto, kelas) { return '<span class="avatar ' + (kelas || '') + '">' + (foto ? '<img src="' + e(foto) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + e(inisial(nama)) + '</span>'; }
function hp08(v) { var s = String(v || '').replace(/[^\d+]/g, ''); if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.indexOf('8') === 0) s = '0' + s; return s; }
function hpValid(v) { return /^08[1-9]\d{7,11}$/.test(hp08(v)); }
function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }
var LABEL_STATUS = { pending_admin: 'Pending Admin', waiting_payment: 'Waiting Payment', active: 'Active', completed: 'Completed', cancelled: 'Cancelled' };
var LABEL_BAYAR = { belum_bayar: 'Belum Bayar', menunggu_verifikasi: 'Menunggu Verifikasi', lunas: 'Lunas', batal: 'Dibatalkan' };
var LABEL_MODE = { online: 'Online', home_visit: 'Home Visit', offline: 'Tatap Muka', keduanya: 'Online & Home Visit' };
function pill(st, label) { return '<span class="pill st-' + e(String(st).replace(/\s+/g, '-')) + '">' + e(label || LABEL_STATUS[st] || LABEL_BAYAR[st] || st) + '</span>'; }
var Lokal = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (x) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) { } },
  del: function (k) { try { localStorage.removeItem(k); } catch (x) { } }
};
var Sesiku = {
  get: function (k, d) { try { var v = sessionStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (x) { return d; } },
  set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (x) { } },
  del: function (k) { try { sessionStorage.removeItem(k); } catch (x) { } }
};
function muatSkrip(src) {
  muatSkrip.c = muatSkrip.c || {};
  if (!muatSkrip.c[src]) muatSkrip.c[src] = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = function () { delete muatSkrip.c[src]; gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); });
  return muatSkrip.c[src];
}
function salin(teks, label) {
  var ok = function () { toast((label || 'Teks') + ' disalin', 'ok'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(teks).then(ok, function () { cadangan(); }); else cadangan();
  function cadangan() { var t = document.createElement('textarea'); t.value = teks; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (x) { toast('Salin manual: ' + teks); } t.remove(); }
}

/* ---------- Toast & bilah progres */
function toast(pesan, jenis) {
  var w = $('.toast-wadah'); if (!w) { w = document.createElement('div'); w.className = 'toast-wadah'; w.setAttribute('role', 'status'); w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
  var t = document.createElement('div'); t.className = 'toast ' + (jenis || '');
  t.innerHTML = ikon(jenis === 'gagal' ? 'circle-alert' : jenis === 'ok' ? 'circle-check' : 'info', 'sm') + '<span>' + e(pesan) + '</span>';
  w.appendChild(t); setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 320); }, jenis === 'gagal' ? 4200 : 2600);
}
var Muat = {
  n: 0, el: null,
  mulai: function () { if (!this.el) { this.el = document.createElement('div'); this.el.className = 'progres'; document.body.appendChild(this.el); } this.n++; var el = this.el; el.classList.add('jalan'); el.style.width = '30%'; clearTimeout(this.t); this.t = setTimeout(function () { el.style.width = '75%'; }, 300); },
  selesai: function () { this.n = Math.max(0, this.n - 1); if (this.n) return; var el = this.el; if (!el) return; el.style.width = '100%'; setTimeout(function () { el.classList.remove('jalan'); el.style.width = '0'; }, 250); }
};

/* ---------- Modal lembar bawah (HP) / dialog (desktop) */
var Modal = {
  tumpuk: [],
  buka: function (o) {
    var lapis = document.createElement('div'); lapis.className = 'lapis';
    lapis.innerHTML = '<div class="lembar ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true" aria-labelledby="mjudul"><div class="lk"><div class="t">' +
      (o.eyebrow ? '<p>' + e(o.eyebrow) + '</p>' : '') + '<h2 id="mjudul">' + e(o.judul || '') + '</h2></div><button class="btn-ikon polos" type="button" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div>' +
      '<div class="lb">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="lf">' + o.kaki + '</div>' : '') + '</div>';
    document.body.appendChild(lapis); document.body.style.overflow = 'hidden';
    var m = { el: lapis, badan: $('.lb', lapis), tutup: function (hasil) { Modal.tutup(m, hasil); }, selesai: null };
    m.janji = new Promise(function (ok) { m.selesai = ok; });
    lapis.addEventListener('click', function (ev) { if (ev.target === lapis || ev.target.closest('[data-tutup]')) m.tutup(null); });
    m.esc = function (ev) { if (ev.key === 'Escape' && Modal.tumpuk[Modal.tumpuk.length - 1] === m) m.tutup(null); };
    document.addEventListener('keydown', m.esc);
    this.tumpuk.push(m);
    setTimeout(function () { var f = $('[autofocus], .lb input:not([type=hidden]):not([type=checkbox]), .lb textarea, .lb select', lapis); if (f && window.innerWidth > 600) f.focus(); }, 60);
    if (o.siap) o.siap(m);
    return m;
  },
  tutup: function (m, hasil) {
    if (!m || !m.el.parentNode) return;
    m.el.remove(); document.removeEventListener('keydown', m.esc);
    this.tumpuk = this.tumpuk.filter(function (x) { return x !== m; });
    if (!this.tumpuk.length) document.body.style.overflow = '';
    m.selesai(hasil);
  },
  tutupSemua: function () { this.tumpuk.slice().forEach(function (m) { m.tutup(null); }); }
};
function konfirmasi(judul, pesan, opsi) {
  opsi = opsi || {};
  var m = Modal.buka({ judul: judul, isi: '<p>' + pesan + '</p>' + (opsi.catatan ? '<div class="field"><label for="kCat">' + e(opsi.catatan) + '</label><textarea id="kCat" rows="3"></textarea><span class="err" hidden></span></div>' : ''),
    kaki: '<button class="btn btn-garis" data-tutup type="button">Batal</button><button class="btn ' + (opsi.bahaya ? 'btn-merah' : 'btn-navy') + '" type="button" data-ya>' + e(opsi.ya || 'Ya, lanjutkan') + '</button>' });
  $('[data-ya]', m.el).onclick = function () {
    var cat = $('#kCat', m.el);
    if (cat && opsi.wajib && cat.value.trim().length < 5) { var er = $('.err', m.el); er.hidden = false; er.textContent = 'Wajib diisi (minimal 5 karakter).'; cat.focus(); return; }
    m.tutup({ ya: true, catatan: cat ? cat.value.trim() : '' });
  };
  return m.janji;
}

/* ---------- Formulir */
function bacaForm(form) {
  var o = {};
  $$('input, select, textarea', form).forEach(function (el) {
    if (!el.name || el.disabled) return;
    if (el.type === 'checkbox') o[el.name] = el.checked; else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else if (el.type !== 'file') o[el.name] = el.value.trim();
  });
  return o;
}
function bersihGalat(form) { $$('.field.salah', form).forEach(function (f) { f.classList.remove('salah'); var er = $('.err', f); if (er) er.remove(); }); }
function tampilGalat(form, fields, pesan) {
  bersihGalat(form);
  var pertama = null;
  Object.keys(fields || {}).forEach(function (k) {
    var el = $('[name="' + k + '"]', form), f = el ? el.closest('.field') : $('[data-f="' + k + '"]', form);
    if (!f) return;
    f.classList.add('salah');
    var er = document.createElement('span'); er.className = 'err'; er.innerHTML = ikon('circle-alert', 'xs') + '<span>' + e(fields[k]) + '</span>'; f.appendChild(er);
    if (!pertama) pertama = el || f;
  });
  if (pertama) { pertama.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (pertama.focus) setTimeout(function () { pertama.focus({ preventScroll: true }); }, 300); }
  else if (pesan) toast(pesan, 'gagal');
}
/* Pesan galat suatu isian hilang begitu pengguna memperbaikinya */
['input', 'change'].forEach(function (ev) { document.addEventListener(ev, function (x) { var f = x.target.closest && x.target.closest('.field.salah'); if (!f) return; f.classList.remove('salah'); var er = $('.err', f); if (er) er.remove(); }); });
function tombolMemuat(btn, aktif) { if (!btn) return; btn.classList.toggle('memuat', !!aktif); btn.disabled = !!aktif; }
/* Kompres foto sebelum unggah (maks 1600 px, JPEG) — hemat kuota & cepat di HP */
function bacaBerkas(file, maks) {
  return new Promise(function (ok, gagal) {
    if (!file) return ok(null);
    if (file.type === 'application/pdf') {
      if (file.size > 2.5 * 1024 * 1024) return gagal(new Error('PDF maksimal 2,5 MB.'));
      var fr = new FileReader(); fr.onload = function () { ok({ mime: 'application/pdf', data: fr.result, nama: file.name }); }; fr.onerror = gagal; fr.readAsDataURL(file); return;
    }
    if (!/^image\//.test(file.type)) return gagal(new Error('Pilih foto (JPG/PNG) atau PDF.'));
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var s = Math.min(1, (maks || 1600) / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok({ mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82), nama: file.name });
    };
    img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak dapat dibaca.')); };
    img.src = url;
  });
}

/* =====================================================================
 * API — kontrak {action, token, payload} → {ok, data, error, ms, v, ...}
 * ===================================================================== */
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('katalog.boot pengajuan.lacak auth.config auth.boot dash.data pengajuan.list pengajuan.detail invoice.list bayar.antrean bayar.bukti tutor.list tutor.berkas ' +
  'master.list akun.list log.list laporan.data setelan.get crm.list crm.interaksi blast.list blast.pratinjau notif.antrean kwitansi.data kwitansi.verify notif.kuras');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && Sesi.ada() && !/^auth\./.test(action)) Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
    var jalan = DEMO ? Demo.kirim(req) : this._fetch(req, o);
    return jalan.then(function (res) {
      self.putus = false; Jaringan.ok();
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      return res;
    }, function (err) {
      if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      self.putus = true; Jaringan.putus();                          // TULIS tidak pernah diulang otomatis
      throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet Anda.');
    });
  },
  _fetch: function (req, o) {
    var ctrl = window.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (x) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan akses "Siapa saja".'); } }, function (x) { clearTimeout(batas); throw x; });
  },
  hangatkan: function (lingkup) {
    if (DEMO) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (x) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);
var Jaringan = {
  el: null,
  putus: function () { if (navigator.onLine === false || API.putus) this.tampil('Koneksi terputus — data tersimpan tetap ditampilkan'); },
  ok: function () { if (this.el) { this.el.remove(); this.el = null; } },
  tampil: function (t) { if (!this.el) { this.el = document.createElement('div'); this.el.className = 'pita-offline'; document.body.appendChild(this.el); } this.el.innerHTML = ikon('wifi-off', 'sm') + e(t); }
};
window.addEventListener('offline', function () { Jaringan.tampil('Anda sedang offline'); });
window.addEventListener('online', function () { Jaringan.ok(); });

/* =====================================================================
 * Data — SWR 30 dtk, dedupe, batch per tik (≤10), epoch tulis, prefetch,
 * simpan per tab (sessionStorage) + katalog publik di localStorage.
 * ===================================================================== */
var PERSIST_LOKAL = { 'katalog.boot': 1 };
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), en = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (en && !o.paksa && !en.tulis) {
      if (en.basi || Date.now() - en.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(en.d);
    }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  ada: function (a, p) { var en = this.c[this.kunci(a, p)]; return !!(en && !en.tulis); },
  _jaringan: function (a, p, k, latar, segarkanServer) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pp = segarkanServer ? Object.assign({ _fresh: true }, p || {}) : p;
    var pr = this._antre(a, pp, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      if (PERSIST_LOKAL[a]) Lokal.set('empila_c_' + a, { d: d, t: Date.now() });
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED' && Sesi.ada()) Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message, (r.error || {}).fields)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  basiSemua: function () { var c = this.c; Object.keys(c).forEach(function (k) { c[k].basi = true; }); },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; Sesiku.del('swr_' + Sesi.uid()); this.pulihkanLokal(); },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () {
    try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { if (!PERSIST_LOKAL[k.split('|')[0]]) o[k] = Data.c[k]; }); Sesiku.set('swr_' + Sesi.uid(), o); } catch (x) { }
  }, 1200),
  pulihkanSesi: function () { var o = Sesiku.get('swr_' + Sesi.uid(), {}); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); },
  pulihkanLokal: function () { Object.keys(PERSIST_LOKAL).forEach(function (a) { var v = Lokal.get('empila_c_' + a); if (v && v.d && v.d.versi) Data.c[Data.kunci(a, {})] = { d: v.d, t: v.t, h: hashData(v.d), basi: true }; }); }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* =====================================================================
 * Sesi admin (token HMAC dari server) + perangkat klien (tanpa login)
 * ===================================================================== */
var Sesi = {
  token: '', me: null, boot: null,
  uid: function () { return this.me ? this.me.email : 'publik'; },
  ada: function () { return !!this.token; },
  muat: function () { var s = Lokal.get('empila_sesi'); if (s && s.token && s.exp > Date.now()) { this.token = s.token; this.me = s.me; API.token = s.token; this.boot = Sesiku.get('boot_' + s.me.email, null); } else if (s) Lokal.del('empila_sesi'); },
  simpan: function (token, me) { this.token = token; this.me = me; API.token = token; Lokal.set('empila_sesi', { token: token, me: me, exp: Date.now() + 11.5 * 3600e3 }); },
  simpanToken: function (t) { this.token = t; var s = Lokal.get('empila_sesi'); if (s) { s.token = t; s.exp = Date.now() + 11.5 * 3600e3; Lokal.set('empila_sesi', s); } },
  terapkanBoot: function (b) { this.boot = b; if (b && b.me) { this.me = Object.assign(this.me || {}, b.me); Sesiku.set('boot_' + b.me.email, b); } },
  boleh: function (izin) { return !!(this.boot && this.boot.izin.indexOf(izin) > -1); },
  hapus: function () { if (window.ShellAdmin) ShellAdmin._prefetch = 0; if (this.me) Sesiku.del('boot_' + this.me.email); Lokal.del('empila_sesi'); Data.hapusSemua(); this.token = ''; this.me = null; this.boot = null; API.token = ''; },
  berakhir: function (pesan) { if (!this.token) return; this.hapus(); toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'gagal'); location.hash = '#/masuk'; },
  keluar: function () { var t = this.token; if (t) API.panggil('auth.keluar', {}, { diam: true }).catch(function () { }); this.hapus(); location.hash = '#/'; toast('Anda telah keluar dari panel admin.', 'ok'); }
};
/* Pengajuan milik perangkat ini (kode + nomor WA) — klien tidak perlu login */
var Klien = {
  daftar: function () { return Lokal.get('empila_milik', []); },
  tambah: function (it) { var d = this.daftar().filter(function (x) { return x.kode !== it.kode; }); d.unshift(it); Lokal.set('empila_milik', d.slice(0, 30)); },
  hapus: function (kode) { Lokal.set('empila_milik', this.daftar().filter(function (x) { return x.kode !== kode; })); },
  profil: function () { return Lokal.get('empila_klien', null); },
  simpanProfil: function (p) { Lokal.set('empila_klien', { nama: p.nama_klien, wa: hp08(p.kontak_klien), email: p.email_klien }); },
  items: function () { return this.daftar().map(function (x) { return { kode: x.kode, wa: x.wa }; }); },
  lacak: function (o) { var it = this.items(); return it.length ? Q('pengajuan.lacak', { items: it }, o) : Promise.resolve([]); },
  bersihkan: function () { Lokal.del('empila_milik'); Lokal.del('empila_klien'); Lokal.del('empila_dibaca'); }
};

/* =====================================================================
 * Router instan — skeleton hanya bila render > 90 ms, penjaga seq,
 * segarkan diam (gulir tetap), prefetch berdasarkan niat.
 * ===================================================================== */
var Halaman = {}, HST = {};
var Router = {
  rute: [], seq: 0, sekarang: null, tata: null, _diam: false,
  daftar: function (pola, def) { def.pola = pola; def.seg = pola.split('/'); def.id = def.id || pola; Halaman[def.id] = def; this.rute.push(def); },
  urai: function (hash) {
    var h = String(hash || location.hash || '').replace(/^#\/?/, ''), q = {}, i = h.indexOf('?');
    if (i > -1) { h.slice(i + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); }); h = h.slice(0, i); }
    var seg = h.split('/').filter(String).map(decodeURIComponent);
    for (var r = 0; r < this.rute.length; r++) {
      var d = this.rute[r], ps = d.pola ? d.seg : [], p = {};
      if (ps.length !== seg.length && !(d.pola === '' && seg.length === 0)) continue;
      var cocok = true;
      for (var j = 0; j < ps.length; j++) { if (ps[j].charAt(0) === ':') p[ps[j].slice(1)] = seg[j]; else if (ps[j] !== seg[j]) { cocok = false; break; } }
      if (cocok) return { def: d, p: p, q: q, path: h };
    }
    return { def: Halaman['404'], p: {}, q: q, path: h };
  },
  pergi: function (hash, ganti) { if (ganti) { history.replaceState(null, '', hash); this.tampilkan(); } else location.hash = hash; },
  kembali: function (cadangan) { if (history.length > 1 && document.referrer !== undefined && this._riwayat > 1) history.back(); else location.hash = cadangan || '#/'; },
  _riwayat: 0,
  tampilkan: function (opsi) {
    opsi = opsi || {};
    var self = this, seq = ++this.seq, u = this.urai(), d = u.def;
    if (d.layout === 'admin') {
      if (!Sesi.ada()) { location.replace('#/masuk?ke=' + encodeURIComponent(u.path)); return; }
      if (d.izin && Sesi.boot && !Sesi.boleh(d.izin)) { this.galat($('#isi'), new ApiError('FORBIDDEN', 'Peran Anda tidak memiliki akses ke halaman ini.')); return; }
    }
    Modal.tutupSemua();
    Shell.siapkan(d.layout || 'publik', u, d);
    var host = $('#isi'); if (!host) return;
    var el = document.createElement('div'); el.className = 'isi-hal';
    var nanti = [], gulir = window.scrollY;
    var ctx = { el: el, p: u.p, q: u.q, path: u.path, def: d, seq: seq,
      basi: function () { return seq !== self.seq; },
      on: function (tipe, sel, fn) { el.addEventListener(tipe, function (ev) { var t = ev.target.closest && ev.target.closest(sel); if (t && el.contains(t)) fn(ev, t); }); },
      nanti: function (fn) { nanti.push(fn); },
      judul: function (j, s) { Shell.judul(j, s); },
      st: HST[d.id] = HST[d.id] || {} };
    this.sekarang = ctx;
    var selesai = false, kerangka = null;
    if (!opsi.diam) kerangka = setTimeout(function () { if (!selesai && seq === self.seq) host.innerHTML = Shell.kerangka(d.kerangka); }, 90);
    else { var lama = host.firstElementChild; if (lama) lama.classList.add('memuat-ulang'); }
    Promise.resolve().then(function () { return d.render(ctx); }).then(function () {
      selesai = true; clearTimeout(kerangka);
      if (ctx.basi()) return;
      if (opsi.diam) el.classList.add('diam');
      host.innerHTML = ''; host.appendChild(el); host.setAttribute('data-seq', seq);
      if (opsi.diam || d.jagaGulir) window.scrollTo(0, gulir); else window.scrollTo(0, 0);
      nanti.forEach(function (fn) { try { fn(); } catch (x) { console.error(x); } });
      Shell.setelahRender(d, u);
    }, function (err) {
      selesai = true; clearTimeout(kerangka);
      if (ctx.basi()) return;
      self.galat(host, err);
    });
  },
  galat: function (host, err) {
    console.error(err);
    var izin = err && err.code === 'FORBIDDEN', jar = err && err.code === 'JARINGAN';
    host.innerHTML = '<div class="kosong isi-hal">' + ikon(izin ? 'lock' : jar ? 'wifi-off' : 'circle-alert') + '<h3>' + (izin ? 'Akses dibatasi' : jar ? 'Tidak dapat terhubung' : 'Terjadi kendala') + '</h3><p>' + e(err && err.message || 'Coba lagi.') + '</p>' +
      (izin ? '<a class="btn btn-garis" href="#/admin">Ke Dashboard</a>' : '<button class="btn btn-navy" type="button" id="cobaLagi">' + ikon('rotate-cw', 'sm') + 'Coba lagi</button>') + '</div>';
    var b = $('#cobaLagi'); if (b) b.onclick = function () { Data.basiSemua(); Router.tampilkan(); };
  },
  segarkanDiam: debounce(function () { if (!Modal.tumpuk.length) Router.tampilkan({ diam: true }); }, 120),
  muatUlang: function () { Router.tampilkan({ diam: true }); },
  mulai: function () {
    var self = this;
    window.addEventListener('hashchange', function () { self._riwayat++; self.tampilkan(); });
    this._riwayat = 1; this.tampilkan();
    // Prefetch berdasarkan niat: kursor mendekat / jari menyentuh / fokus keyboard
    var niat = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (x) {
        var a = x.target.closest && x.target.closest('a[href^="#/"]'); if (!a) return;
        var u = self.urai(a.getAttribute('href')), d = u.def, k = u.path;
        if (!d || !d.muat || Date.now() - (niat[k] || 0) < 30000) return;
        if (d.layout === 'admin' && !Sesi.ada()) return;
        niat[k] = Date.now(); Data.prefetch(d.muat(u.q, u.p) || [], true);
      }, { passive: true });
    });
  }
};

/* =====================================================================
 * Kerangka tampilan (publik: header + nav bawah; admin: sisi + atas)
 * ===================================================================== */
var Shell = {
  tata: null,
  siapkan: function (layout, u, d) {
    var app = $('#app');
    if (this.tata !== layout) {
      this.tata = layout;
      app.className = layout === 'admin' ? 'app-admin' : 'app-publik';
      app.innerHTML = layout === 'admin' ? ShellAdmin.html() : this.htmlPublik();
      if (layout === 'admin') ShellAdmin.pasang(); else this.pasangPublik();
    }
    if (layout === 'admin') ShellAdmin.perbarui(u, d); else this.perbaruiPublik(u, d);
  },
  htmlPublik: function () {
    return (DEMO ? '<div class="pita-demo">Mode Demo · data contoh tersimpan di browser ini · <a href="#/tentang-demo">info</a></div>' : '') +
      '<header class="topbar" id="topbar"></header><main id="isi" class="isi" tabindex="-1"></main>' +
      '<nav class="navbawah" aria-label="Navigasi utama">' + this.navItem('', 'house', 'Beranda') + this.navItem('pembelajaran', 'book-open', 'Pembelajaran') + this.navItem('notifikasi', 'bell', 'Notifikasi') + this.navItem('profil', 'user-round', 'Profil') + '</nav>';
  },
  navItem: function (h, ik, label) { return '<a href="#/' + h + '" data-tab="' + (h || 'beranda') + '">' + ikon(ik) + '<span>' + label + '</span></a>'; },
  pasangPublik: function () {
    var tb = $('#topbar');
    window.addEventListener('scroll', function () { if (tb) tb.classList.toggle('bergulir', window.scrollY > 4); }, { passive: true });
  },
  perbaruiPublik: function (u, d) {
    var tb = $('#topbar'), tab = d.tab || '';
    var nav = '<nav class="navatas">' + [['', 'house', 'Beranda', 'beranda'], ['pembelajaran', 'book-open', 'Pembelajaran', 'pembelajaran'], ['guru', 'graduation-cap', 'Guru & Trainer', 'guru'], ['notifikasi', 'bell', 'Notifikasi', 'notifikasi'], ['profil', 'user-round', 'Profil', 'profil']]
      .map(function (x) { return '<a href="#/' + x[0] + '" class="' + (tab === x[3] ? 'aktif' : '') + '">' + ikon(x[1], 'sm') + x[2] + (x[3] === 'notifikasi' ? '<span class="titik" data-badge-notif hidden></span>' : '') + '</a>'; }).join('') + '</nav>';
    if (d.kepala === 'logo') {
      tb.innerHTML = '<a class="logo" href="#/" aria-label="Beranda Empila Institute"><img src="img/logo.svg" alt="" width="38" height="38"><span><b>EMPILA</b><small>INSTITUTE</small></span></a>' + nav +
        '<a class="btn-ikon" href="#/notifikasi" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik" data-badge-notif hidden></span></a>';
    } else {
      var kembali = d.kembali === false ? '' : '<a class="btn-ikon" href="' + (typeof d.kembali === 'string' ? d.kembali : '#/') + '" data-kembali aria-label="Kembali">' + ikon('arrow-left') + '</a>';
      tb.innerHTML = kembali + '<div class="judul"><h1 id="jHal">' + e(typeof d.judul === 'function' ? d.judul(u) : d.judul || '') + '</h1><p id="jSub">' + e(d.sub || '') + '</p></div>' + nav;
      var kb = $('[data-kembali]', tb);
      if (kb && d.kembali !== false) kb.onclick = function (ev) { if (Router._riwayat > 1) { ev.preventDefault(); history.back(); } };
    }
    $$('.navbawah a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-tab') === tab); });
    Lencana.perbarui();
    document.title = (typeof d.judul === 'function' ? d.judul(u) : d.judul || 'Beranda') + ' — Empila Learning Network';
  },
  judul: function (j, s) { var a = $('#jHal'), b = $('#jSub'); if (a && j !== undefined) a.textContent = j; if (b && s !== undefined) b.textContent = s; if (j) document.title = j + ' — Empila'; if (this.tata === 'admin') ShellAdmin.judul(j); },
  kerangka: function (jenis) {
    var b = function (h, w) { return '<i style="height:' + h + 'px;' + (w ? 'width:' + w : '') + '"></i>'; };
    if (jenis === 'tabel') return '<div class="kerangka">' + b(46) + b(380) + '</div>';
    if (jenis === 'kartu') return '<div class="kerangka">' + b(120) + b(120) + b(120) + '</div>';
    if (jenis === 'dash') return '<div class="kerangka"><div class="stat-grid">' + b(96) + b(96) + b(96) + b(96) + '</div>' + b(240) + '</div>';
    return '<div class="kerangka">' + b(160) + b(90) + b(90) + '</div>';
  },
  setelahRender: function (d, u) { var h = $('#isi'); if (h && !d.tanpaFokus && document.activeElement === document.body) h.focus({ preventScroll: true }); }
};

/* Lencana notifikasi klien (belum dibaca) */
var Lencana = {
  n: 0,
  hitung: function (data) {
    var dibaca = Lokal.get('empila_dibaca', ''), n = 0;
    (data || []).forEach(function (p) { (p.notifikasi || []).forEach(function (x) { if (x.waktu > dibaca) n++; }); });
    this.n = n; this.perbarui();
  },
  perbarui: function () { var n = this.n; $$('[data-badge-notif]').forEach(function (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }); $$('.navbawah a[data-tab=notifikasi]').forEach(function (a) { var t = $('.titik', a); if (!t) { t = document.createElement('span'); t.className = 'titik'; a.appendChild(t); } t.hidden = !n; t.textContent = n > 9 ? '9+' : n; }); }
};

/* Polling adaptif status klien: hanya bila tab terlihat (60 dtk aktif, 180 dtk diam) */
var Polling = {
  aktifTerakhir: Date.now(),
  mulai: function () {
    var self = this;
    ['click', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { self.aktifTerakhir = Date.now(); }, { passive: true }); });
    var tik = function () {
      var jarak = Date.now() - self.aktifTerakhir > 120000 ? 180000 : 60000;
      setTimeout(function () {
        if (document.visibilityState === 'visible' && Klien.daftar().length && Shell.tata !== 'admin') Klien.lacak({ ttl: 0 }).then(function (d) { Lencana.hitung(d); }).catch(function () { });
        tik();
      }, jarak);
    };
    tik();
  }
};

/* =====================================================================
 * PWA: service worker + tombol pasang
 * ===================================================================== */
var PWA = {
  prompt: null,
  daftar: function () {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
    }
    window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); PWA.prompt = ev; $$('[data-pasang]').forEach(function (b) { b.hidden = false; }); });
  },
  pasang: function () {
    if (!this.prompt) { toast('Buka menu browser → "Tambahkan ke layar utama".'); return; }
    this.prompt.prompt(); this.prompt.userChoice.then(function (c) { if (c.outcome === 'accepted') toast('Aplikasi Empila terpasang di perangkat Anda.', 'ok'); PWA.prompt = null; $$('[data-pasang]').forEach(function (b) { b.hidden = true; }); });
  }
};

/* =====================================================================
 * Mode demo (backend berjalan di browser lewat simulator GAS)
 * ===================================================================== */
var Demo = {
  siap: null,
  muat: function () {
    if (!this.siap) this.siap = muatSkrip('demo/sim.js?v=' + VERSI_APP).then(function () { return muatSkrip('demo/backend.js?v=' + VERSI_APP); }).then(function () { return muatSkrip('demo/demo.js?v=' + VERSI_APP); }).then(function () { return window.DemoServer.mulai(); });
    return this.siap;
  },
  kirim: function (req) { return this.muat().then(function () { return window.DemoServer.kirim(req); }); }
};

/* =====================================================================
 * Mulai aplikasi
 * ===================================================================== */
function mulaiApp() {
  if (DEMO && !Lokal.get('empila_demo_v1', null) && !mulaiApp.siap) { mulaiApp.siap = 1; Demo.muat().then(mulaiApp, mulaiApp); return; }   // demo pertama kali: siapkan data contoh dulu
  Sesi.muat(); Data.pulihkanLokal(); Data.pulihkanSesi();
  PWA.daftar();
  if (!DEMO) API.hangatkan('publik');
  Router.mulai();
  Polling.mulai();
  // Prefetch katalog publik saat idle (beranda → pembelajaran = 0 menunggu)
  Data.prefetch([['katalog.boot', {}]]);
  if (Klien.daftar().length) setTimeout(function () { Klien.lacak().then(function (d) { Lencana.hitung(d); }).catch(function () { }); }, 400);
  // Sesi admin: perbarui boot diam-diam (F5 tanpa menunggu)
  if (Sesi.ada()) {
    var lama = Sesi.boot;
    Q('auth.boot', {}, { paksa: true }).then(function (b) {                  // ikut batch yang sama dengan revalidasi halaman
      if (!lama || hashData(b) !== hashData(lama)) { Sesi.terapkanBoot(b); if (Shell.tata === 'admin') ShellAdmin.gambarMenu(); }
    }).catch(function (er) { if (er.code === 'AUTH_REQUIRED' || er.code === 'FORBIDDEN') Sesi.berakhir(er.message); });
  }
}
document.addEventListener('DOMContentLoaded', mulaiApp);
