/* =====================================================================
 * admin.js — Panel internal sesuai peran (PRD 3.2). Menu & tombol hanya
 * tampil sesuai izin; pembatasan sebenarnya tetap dijalankan di server.
 * ===================================================================== */
'use strict';

/* ---------- Kerangka panel */
var ShellAdmin = {
  html: function () {
    return '<aside class="sisi" id="sisi" aria-label="Menu panel admin"><a class="merek" href="#/admin"><img src="img/logo.svg" alt="" width="36" height="36"><span><b>EMPILA</b><small>Admin Panel</small></span></a><nav id="menuAdmin"></nav>' +
      '<div class="bawah"><a href="#/">' + ikon('globe', 'sm') + 'Lihat Situs Publik</a><button type="button" data-keluar-admin>' + ikon('log-out', 'sm') + 'Keluar</button></div></aside><div class="tirai" hidden></div>' +
      '<div class="admin-utama">' + (DEMO ? '<div class="pita-demo">Mode Demo · data contoh di browser ini · <a href="#/tentang-demo">info</a></div>' : '') +
      '<header class="admin-atas"><button class="btn-ikon polos btn-menu" type="button" aria-label="Buka menu">' + ikon('menu') + '</button><div class="judul"><h1 id="aJudul">Dashboard</h1><span class="peran" id="aPeran"></span></div>' +
      '<button class="btn-ikon" type="button" id="aSegar" aria-label="Segarkan data" title="Segarkan data">' + ikon('rotate-cw', 'sm') + '</button></header><main id="isi" class="admin-isi" tabindex="-1"></main></div>';
  },
  pasang: function () {
    var sisi = $('#sisi'), tirai = $('.tirai');
    var tutup = function () { sisi.classList.remove('buka'); tirai.hidden = true; };
    $('.btn-menu').onclick = function () { sisi.classList.add('buka'); tirai.hidden = false; };
    tirai.onclick = tutup;
    sisi.addEventListener('click', function (ev) { if (ev.target.closest('a')) tutup(); });
    $('[data-keluar-admin]').onclick = function () { konfirmasi('Keluar dari panel admin?', 'Sesi di perangkat ini akan diakhiri.', { ya: 'Keluar' }).then(function (r) { if (r) Sesi.keluar(); }); };
    $('#aSegar').onclick = function () { var b = this; b.classList.add('memuat'); Data.segarSampai = Date.now() + 3000; Data.basiSemua(); Promise.resolve(Router.tampilkan({ diam: true })).then(function () { setTimeout(function () { b.classList.remove('memuat'); }, 600); }); };
    this.gambarMenu();
  },
  gambarMenu: function () {
    var b = Sesi.boot, nav = $('#menuAdmin'); if (!nav) return;
    if (!b) { nav.innerHTML = '<p class="small" style="color:#C7D0E2;padding:12px">Memuat menu…</p>'; return; }
    nav.innerHTML = b.menu.map(function (m) { var n = b.badge && b.badge[m.id]; return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon, 'sm') + '<span>' + e(m.label) + '</span>' + (n ? '<span class="jml">' + n + '</span>' : '') + '</a>'; }).join('');
    var p = $('#aPeran'); if (p) p.textContent = (b.me.nama || b.me.email) + ' · ' + b.me.peran;
    this.tandai();
    // [turbo2 §4.4] ambil lebih dulu data 5 menu teratas milik peran ini saat idle
    if (!this._prefetch) { this._prefetch = 1; Data.prefetch(b.menu.slice(0, 5).reduce(function (acc, m) { var d = Router.urai('#/' + m.id).def; return d && d.muat ? acc.concat(d.muat({}, {}) || []) : acc; }, [])); }
  },
  tandai: function () {
    var h = location.hash.replace(/^#\//, '').split('?')[0], terbaik = '';
    $$('#menuAdmin a').forEach(function (a) { var id = a.getAttribute('data-menu'); if ((h === id || h.indexOf(id + '/') === 0) && id.length > terbaik.length) terbaik = id; });
    $$('#menuAdmin a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === terbaik); });
  },
  perbarui: function (u, d) { this.judul(typeof d.judul === 'function' ? d.judul(u) : d.judul); this.tandai(); if (!Sesi.boot) this.gambarMenu(); },
  judul: function (j) { var h = $('#aJudul'); if (h && j) h.textContent = j; if (j) document.title = j + ' — Admin Empila'; }
};
var _ambilAsli = Data.ambil;
Data.ambil = function (a, p, o) { o = o || {}; if (Data.segarSampai > Date.now() && !BACA_PUBLIK[a]) o.paksa = true; return _ambilAsli.call(Data, a, p, o); };
var BACA_PUBLIK = { 'katalog.boot': 1, 'auth.config': 1 };
function pastikanBoot() {
  if (Sesi.boot) return Promise.resolve(Sesi.boot);
  return Q('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); ShellAdmin.gambarMenu(); return b; });
}
function adminHal(pola, def) {
  def.layout = 'admin';
  var asli = def.render;
  def.render = function (ctx) { return pastikanBoot().then(function () { if (def.izin && !Sesi.boleh(def.izin)) throw new ApiError('FORBIDDEN', 'Peran Anda tidak memiliki akses ke halaman ini.'); return asli(ctx); }); };
  Router.daftar(pola, def);
}
function boleh(izin) { return Sesi.boleh(izin); }
function lebar() { return window.matchMedia('(min-width: 768px)').matches; }

/* ---------- Tabel: urut, cari, paginasi 25, kartu di HP */
function tabel(ctx, o) {
  var st = o.st, per = o.per || 25, baris = o.baris.slice();
  if (st.urut) { var k = st.urut, arah = st.arah === 'turun' ? -1 : 1; baris.sort(function (a, b) { var x = a[k], y = b[k]; if (typeof x === 'number' && typeof y === 'number') return (x - y) * arah; return String(x || '').localeCompare(String(y || ''), 'id', { numeric: true }) * arah; }); }
  var total = baris.length, hal = Math.min(st.hal || 1, Math.max(1, Math.ceil(total / per))); st.hal = hal;
  var potong = baris.slice((hal - 1) * per, hal * per), id = o.id || 'tb';
  var th = o.kolom.map(function (c) { return '<th' + (c.urut === false ? '' : ' data-urut="' + c.k + '" data-tb="' + id + '"') + ' class="' + (st.urut === c.k ? 'urut' : '') + '">' + e(c.label) + (c.urut === false ? '' : ' <span class="arah">' + (st.urut === c.k && st.arah === 'turun' ? '▼' : '▲') + '</span>') + '</th>'; }).join('');
  var tr = potong.map(function (r, i) { return '<tr data-baris="' + ((hal - 1) * per + i) + '" data-tb="' + id + '" class="' + (o.klik ? '' : 'tanpa-klik') + '">' + o.kolom.map(function (c) { return '<td class="' + (c.kelas || '') + '">' + (c.render ? c.render(r) : e(r[c.k])) + '</td>'; }).join('') + '</tr>'; }).join('');
  var kartu = o.kartu ? potong.map(function (r, i) { return '<div class="kb" data-baris="' + ((hal - 1) * per + i) + '" data-tb="' + id + '">' + o.kartu(r) + '</div>'; }).join('') : '';
  var nHal = Math.ceil(total / per), nomor = '';
  for (var n = Math.max(1, hal - 2); n <= Math.min(nHal, hal + 2); n++) nomor += '<button type="button" data-hal="' + n + '" data-tb="' + id + '" class="' + (n === hal ? 'aktif' : '') + '">' + n + '</button>';
  var html = '<div class="tabel-wadah ' + (o.kartu && !lebar() ? 'mode-kartu' : 'mode-tabel') + '">' +
    (total ? '<div class="tabel-gulir"><table class="tabel"><thead><tr>' + th + '</tr></thead><tbody>' + tr + '</tbody></table></div>' + (o.kartu ? '<div class="kartu-baris" style="padding:10px">' + kartu + '</div>' : '')
      : '<div class="kosong">' + ikon('inbox') + '<h3>' + e(o.kosong || 'Tidak ada data') + '</h3></div>') +
    (total > per || o.selaluKaki ? '<div class="halaman"><span>Menampilkan ' + (total ? (hal - 1) * per + 1 : 0) + '–' + Math.min(hal * per, total) + ' dari ' + total + ' · ' + per + ' baris per halaman</span><div class="nomor"><button type="button" data-hal="' + (hal - 1) + '" data-tb="' + id + '" ' + (hal <= 1 ? 'disabled' : '') + ' aria-label="Sebelumnya">‹</button>' + nomor + '<button type="button" data-hal="' + (hal + 1) + '" data-tb="' + id + '" ' + (hal >= nHal ? 'disabled' : '') + ' aria-label="Berikutnya">›</button></div></div>' : '') + '</div>';
  ctx._tabel = ctx._tabel || {};
  if (!ctx._tabel[id]) {
    ctx._tabel[id] = true;
    ctx.on('click', '[data-urut][data-tb="' + id + '"]', function (ev, b) { var k = b.getAttribute('data-urut'); st.arah = st.urut === k && st.arah !== 'turun' ? 'turun' : 'naik'; st.urut = k; Router.tampilkan({ diam: true }); });
    ctx.on('click', '[data-hal][data-tb="' + id + '"]', function (ev, b) { st.hal = +b.getAttribute('data-hal'); Router.tampilkan({ diam: true }); });
    if (o.klik) ctx.on('click', '[data-baris][data-tb="' + id + '"]', function (ev, b) { if (ev.target.closest('a,button,input,label')) return; o.klik(baris[+b.getAttribute('data-baris')]); });
    if (o.niat) ['mouseover', 'touchstart'].forEach(function (tp) { ctx.on(tp, '[data-baris][data-tb="' + id + '"]', function (ev, b) { var r = baris[+b.getAttribute('data-baris')]; if (r) Data.prefetch(o.niat(r), true); }); });   // prefetch saat kursor/jari mendekat
  }
  return html;
}
function cariTeks(r, q, kolom) { if (!q) return true; q = q.toLowerCase(); return kolom.some(function (k) { return String(r[k] || '').toLowerCase().indexOf(q) > -1; }); }
function pilihan(nama, label, opsi, nilai) { return '<select data-saring-admin="' + nama + '" aria-label="' + e(label) + '"><option value="">' + e(label) + '</option>' + opsi.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<option value="' + e(v) + '"' + (v === nilai ? ' selected' : '') + '>' + e(l) + '</option>'; }).join('') + '</select>'; }
function pasangSaring(ctx, st) {
  ctx.on('change', '[data-saring-admin]', function (ev, s) { st[s.getAttribute('data-saring-admin')] = s.value; st.hal = 1; Router.tampilkan({ diam: true }); });
  ctx.on('input', '[data-cari-admin]', debounce(function (ev) { st.cari = ev.target.value; st.hal = 1; Router.tampilkan({ diam: true }); }, 220));
}
function kotakCari(st, ph) { return '<div class="cari">' + ikon('search', 'sm') + '<input type="search" data-cari-admin placeholder="' + e(ph) + '" value="' + e(st.cari || '') + '" aria-label="' + e(ph) + '"></div>'; }
function fokusCari(ctx, st) { ctx.nanti(function () { var c = $('[data-cari-admin]', ctx.el); if (c && st.cari && document.activeElement === document.body) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } }); }
function unduh(ctx, judul, kolom, baris, info) {
  ctx.on('click', '[data-unduh]', function (ev, b) {
    var jenis = b.getAttribute('data-unduh'); tombolMemuat(b, true);
    muatSkrip('js/ekspor.js').then(function () { var data = typeof baris === 'function' ? baris() : baris; return jenis === 'xlsx' ? Ekspor.xlsx(judul, kolom, data) : Ekspor.pdf(judul, kolom, data, info); })
      .then(function () { toast('Berkas ' + (jenis === 'xlsx' ? 'Excel' : 'PDF') + ' diunduh.', 'ok'); }, function (x) { toast(x.message, 'gagal'); }).then(function () { tombolMemuat(b, false); });
  });
}
var tombolUnduh = function () { return boleh('laporan.unduh') ? '<button class="btn btn-garis kecil" type="button" data-unduh="xlsx">' + ikon('sheet', 'xs') + 'Unduh Excel</button><button class="btn btn-garis kecil" type="button" data-unduh="pdf">' + ikon('file-down', 'xs') + 'Unduh PDF</button>' : ''; };
/* Tulis + baca dalam 1 panggilan, lalu render ulang tanpa kedip */
function tulis(aksi, payload, sesudah, pesan) {
  return T(aksi, payload, { sesudah: sesudah }).then(function (r) { if (pesan) toast(pesan, 'ok'); Router.muatUlang(); return r; });
}
function formModal(o) {
  var m = Modal.buka({ judul: o.judul, eyebrow: o.eyebrow, lebar: o.lebar, isi: '<form class="form" id="fModal" novalidate>' + o.isi + '</form>',
    kaki: '<button class="btn btn-garis" type="button" data-tutup>Batal</button>' + (o.tanpaSimpan ? '' : '<button class="btn btn-navy" type="submit" form="fModal" id="bModal">' + ikon('check', 'sm') + e(o.simpan || 'Simpan') + '</button>'), siap: o.siap });
  var f = $('#fModal', m.el);
  f.addEventListener('submit', function (ev) {
    ev.preventDefault(); var b = $('#bModal', m.el), d = bacaForm(f);
    var er = o.validasi ? o.validasi(d, f) : null; if (er && Object.keys(er).length) return tampilGalat(f, er);
    tombolMemuat(b, true);
    Promise.resolve(o.kirim(d, f)).then(function (r) { m.tutup(r || true); }, function (x) { tombolMemuat(b, false); if (x.fields) tampilGalat(f, x.fields, x.message); else toast(x.message, 'gagal'); });
  });
  return m;
}

/* ---------- Grafik SVG buatan sendiri (tanpa pustaka) */
function grafikMinggu(data) {
  var W = 560, H = 200, pad = 28, maks = Math.max(1, Math.max.apply(null, data.map(function (d) { return d.n; }))), bw = (W - pad * 2) / data.length;
  var garis = [0, .5, 1].map(function (f) { var y = H - pad - f * (H - pad * 2); return '<line x1="' + pad + '" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '" stroke="#E2E8F0"/><text x="' + (pad - 6) + '" y="' + (y + 4) + '" font-size="11" fill="#5B6270" text-anchor="end">' + Math.round(maks * f) + '</text>'; }).join('');
  var bar = data.map(function (d, i) {
    var h = (d.n / maks) * (H - pad * 2), x = pad + i * bw + bw * .2, y = H - pad - h, akhir = i === data.length - 1;
    return '<g><title>Minggu ' + tgl(d.mulai) + ': ' + d.n + ' pengajuan</title><rect x="' + x + '" y="' + y + '" width="' + bw * .6 + '" height="' + Math.max(h, 1) + '" rx="6" fill="' + (akhir ? '#F2B233' : '#0E2A5C') + '"/>' +
      (d.n ? '<text x="' + (x + bw * .3) + '" y="' + (y - 6) + '" font-size="11" font-weight="600" fill="#0E2A5C" text-anchor="middle">' + d.n + '</text>' : '') +
      '<text x="' + (x + bw * .3) + '" y="' + (H - 8) + '" font-size="10.5" fill="#5B6270" text-anchor="middle">' + d.mulai.slice(8, 10) + '/' + d.mulai.slice(5, 7) + '</text></g>';
  }).join('');
  return '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik pengajuan per minggu">' + garis + bar + '</svg>';
}
function barH(data) {
  var maks = Math.max(1, Math.max.apply(null, data.map(function (d) { return d.n; })));
  return '<div class="bar-h">' + data.map(function (d) { return '<div class="b"><div class="l"><span>' + e(d.label) + '</span><b>' + d.n + '</b></div><div class="tr"><i style="width:' + Math.max(2, d.n / maks * 100) + '%"></i></div></div>'; }).join('') + '</div>';
}

/* =====================================================================
 * DASHBOARD
 * ===================================================================== */
adminHal('admin', { id: 'dashboard', izin: 'dash.lihat', judul: 'Dashboard Ringkasan', kerangka: 'dash',
  muat: function () { return [['dash.data', {}]]; },
  render: function (ctx) {
    return Q('dash.data', {}).then(function (d) {
      var s = d.status, me = Sesi.boot.me;
      var stat = function (kelas, label, ik, n, href) { return '<a class="stat ' + kelas + '" href="' + href + '"><span class="k">' + label + ikon(ik, 'sm') + '</span><b>' + n + '</b></a>'; };
      ctx.el.innerHTML = (me.darurat ? '<div class="pemberitahuan peringatan" style="margin-bottom:16px">' + ikon('triangle-alert', 'sm') + '<span>Anda masuk dengan <b>akses darurat</b>. Tambahkan akun Super Admin (email Google) di menu <a href="#/admin/akun">Akun Admin</a>, isi Google Client ID di <a href="#/admin/setelan">Pengaturan</a>, lalu ganti sandi darurat.</span></div>' : '') +
        '<div class="stat-grid">' + stat('emas', 'Pengajuan Baru', 'inbox', s.pending_admin || 0, '#/admin/pengajuan?status=pending_admin') + stat('biru', 'Menunggu Pembayaran', 'wallet', s.waiting_payment || 0, '#/admin/pengajuan?status=waiting_payment') +
        stat('hijau', 'Aktif', 'graduation-cap', s.active || 0, '#/admin/pengajuan?status=active') + stat('abu', 'Selesai', 'circle-check-big', s.completed || 0, '#/admin/pengajuan?status=completed') + '</div>' +
        (d.qcBelum ? '<div class="pemberitahuan info" style="margin-top:12px">' + ikon('shield-check', 'sm') + '<span><b>' + d.qcBelum + '</b> pengajuan menunggu Validasi QC. <a href="#/admin/pengajuan?status=pending_admin&qc=belum">Tinjau sekarang</a></span></div>' : '') +
        (d.keuangan ? '<div class="stat-grid" style="margin-top:12px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">' + stat('hijau', 'Lunas bulan ini', 'banknote', rp(d.keuangan.lunasBulanIni), '#/admin/tagihan?tab=semua') + stat('emas', 'Belum dibayar', 'clock', rp(d.keuangan.belumBayar), '#/admin/tagihan?tab=semua') + stat('biru', 'Bukti menunggu verifikasi', 'file-check', d.keuangan.buktiMenunggu, '#/admin/tagihan') + '</div>' : '') +
        '<div class="dua-kolom bagian"><section class="kartu"><div class="bagian-h"><h2 style="font-size:16px">Pengajuan per Minggu</h2><span class="tiny muted">8 minggu terakhir</span></div>' + grafikMinggu(d.minggu) + '</section>' +
        '<section class="kartu"><div class="bagian-h"><h2 style="font-size:16px">Pengajuan per Layanan</h2><span class="tiny muted">Total: ' + d.total + '</span></div>' + (d.kategori.length ? barH(d.kategori) : '<p class="muted small">Belum ada data.</p>') + '</section></div>' +
        '<section class="kartu bagian"><div class="bagian-h"><h2 style="font-size:16px">Pengajuan Terbaru</h2><a href="#/admin/pengajuan">Lihat semua ' + ikon('arrow-right', 'xs') + '</a></div><div class="daftar">' +
        (d.terbaru.length ? d.terbaru.map(function (r) { return '<a class="item-riwayat" href="#/admin/pengajuan/' + e(r.kode) + '" style="box-shadow:none;border:1px solid var(--outline)"><div class="t"><b class="mono" style="font-size:13px">' + e(r.kode) + '</b><p class="meta">' + e(r.klien + ' · ' + r.layanan) + '</p><p class="meta">' + tglJam(r.tanggal) + '</p></div>' + pill(r.status) + '</a>'; }).join('') : '<p class="muted small">Belum ada pengajuan.</p>') + '</div></section>';
    });
  }
});

/* =====================================================================
 * PENGAJUAN — daftar
 * ===================================================================== */
adminHal('admin/pengajuan', { id: 'adminPengajuan', izin: 'pengajuan.lihat', judul: 'Daftar Pengajuan', kerangka: 'tabel',
  muat: function () { return [['pengajuan.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st;
    if (ctx.q.status !== undefined && st._q !== location.hash) { st.status = ctx.q.status; st.qc = ctx.q.qc || ''; st.hal = 1; st._q = location.hash; }
    return Q('pengajuan.list', {}).then(function (rows) {
      var kota = {}, kat = {}; rows.forEach(function (r) { if (r.kota) kota[r.kota] = 1; if (r.kategori) kat[r.kategori] = 1; });
      var f = rows.filter(function (r) {
        return (!st.status || r.status === st.status) && (!st.kota || r.kota === st.kota) && (!st.kategori || r.kategori === st.kategori) && (!st.qc || r.qc === st.qc) &&
          (!st.dari || r.tanggal.slice(0, 10) >= st.dari) && (!st.sampai || r.tanggal.slice(0, 10) <= st.sampai) && cariTeks(r, st.cari, ['kode', 'klien', 'instansi', 'murid', 'layanan', 'tutor', 'kontak']);
      });
      ctx.el.innerHTML = '<div class="alat">' + kotakCari(st, 'Cari kode booking, klien, layanan…') +
        pilihan('status', 'Semua Status', Object.keys(LABEL_STATUS).map(function (k) { return [k, LABEL_STATUS[k]]; }), st.status) +
        pilihan('kota', 'Semua Kota', Object.keys(kota).sort(), st.kota) +
        pilihan('kategori', 'Semua Kategori', Object.keys(kat).map(function (k) { return [k, { basic: 'Mapel', extra: 'Mapel Extra', profesional: 'Profesional', kewirausahaan: 'Kewirausahaan', ventura: 'Ventura', internal: 'Mitra Tutor' }[k] || k]; }), st.kategori) +
        '<input type="date" data-saring-admin="dari" value="' + e(st.dari || '') + '" aria-label="Dari tanggal"><input type="date" data-saring-admin="sampai" value="' + e(st.sampai || '') + '" aria-label="Sampai tanggal">' + tombolUnduh() + '</div>' +
        '<p class="small muted" style="margin:12px 0 8px">' + f.length + ' pengajuan' + (st.qc === 'belum' ? ' · belum validasi QC' : '') + '</p>' +
        tabel(ctx, { st: st, baris: f, klik: function (r) { location.hash = '#/admin/pengajuan/' + r.kode; }, niat: function (r) { return [['pengajuan.detail', { kode: r.kode }]]; },
          kolom: [{ k: 'kode', label: 'Kode Booking', kelas: 'kode' }, { k: 'klien', label: 'Klien', render: function (r) { return e(r.klien) + (r.instansi ? '<span class="sub">' + e(r.instansi) + '</span>' : r.murid ? '<span class="sub">' + e(r.murid + (r.jenjang ? ' · ' + r.jenjang : '')) + '</span>' : ''); } },
            { k: 'layanan', label: 'Layanan' }, { k: 'mode', label: 'Mode', render: function (r) { return e(LABEL_MODE[r.mode] || r.mode); } }, { k: 'kota', label: 'Kota' },
            { k: 'tutor', label: 'Tutor', render: function (r) { return r.tutor ? e(r.tutor) : '<span class="muted small">Belum ditugaskan</span>'; } },
            { k: 'status', label: 'Status', render: function (r) { return pill(r.status) + (r.status === 'pending_admin' ? '<span class="sub">QC: ' + (r.qc === 'valid' ? '✓ valid' : r.qc === 'tolak' ? '✗ tidak lolos' : 'belum') + '</span>' : ''); } },
            { k: 'tanggal', label: 'Tanggal', render: function (r) { return tgl(r.tanggal); } }],
          kartu: function (r) { return '<div class="a"><b class="mono" style="color:var(--primary);font-size:13.5px">' + e(r.kode) + '</b>' + pill(r.status) + '</div><b style="color:var(--primary)">' + e(r.klien) + '</b><div class="b2">' + e(r.layanan + ' · ' + (LABEL_MODE[r.mode] || r.mode) + (r.kota ? ' · ' + r.kota : '')) + '</div><div class="b2">' + (r.tutor ? 'Tutor: ' + e(r.tutor) : 'Tutor belum ditugaskan') + ' · ' + tgl(r.tanggal) + '</div>'; } });
      pasangSaring(ctx, st); fokusCari(ctx, st);
      unduh(ctx, 'Daftar Pengajuan', [['kode', 'Kode Booking'], ['tanggal', 'Tanggal'], ['klien', 'Klien'], ['kontak', 'WhatsApp'], ['email', 'Email'], ['instansi', 'Instansi'], ['murid', 'Murid'], ['jenjang', 'Jenjang'], ['layanan', 'Layanan'], ['mode', 'Mode'], ['kota', 'Kota'], ['tutor', 'Tutor'], ['status', 'Status'], ['qc', 'QC']],
        function () { return f.map(function (r) { return Object.assign({}, r, { status: LABEL_STATUS[r.status], mode: LABEL_MODE[r.mode] || r.mode }); }); }, Sesi.boot.me.peran);
    });
  }
});

/* =====================================================================
 * PENGAJUAN — detail & tindakan
 * ===================================================================== */
adminHal('admin/pengajuan/:kode', { id: 'adminDetail', izin: 'pengajuan.lihat', judul: 'Detail Pengajuan',
  muat: function (q, p) { return [['pengajuan.detail', { kode: p.kode }]]; },
  render: function (ctx) {
    var kode = ctx.p.kode, sesudah = [['pengajuan.detail', { kode: kode }]];
    return Q('pengajuan.detail', { kode: kode }).then(function (d) {
      var p = d.p, det = p.detail || {};
      ctx.judul('Detail ' + kode);
      var dd = function (k, v, mono) { return v ? '<div class="d"><span class="k">' + k + '</span><span class="v' + (mono ? ' mono' : '') + '">' + v + '</span></div>' : ''; };
      var waLink = /^08/.test(p.kontak_klien) ? ' <a href="https://wa.me/62' + e(p.kontak_klien.slice(1)) + '" target="_blank" rel="noopener" class="lencana navy" style="text-decoration:none">' + ikon('message-circle', 'xs') + 'WA</a>' : '';
      var tindakan = [];
      if (boleh('pengajuan.qc') && p.status === 'pending_admin') tindakan.push('<button class="btn btn-navy" type="button" data-t="qc">' + ikon('shield-check', 'sm') + 'Validasi QC</button>');
      if (boleh('pengajuan.tugaskan') && ['cancelled', 'completed'].indexOf(p.status) < 0) tindakan.push('<button class="btn btn-lembut" type="button" data-t="tutor">' + ikon('user-plus', 'sm') + (p.id_tutor ? 'Ganti Tutor' : 'Tugaskan Tutor') + '</button>');
      if (boleh('invoice.terbit') && ['pending_admin', 'waiting_payment', 'active'].indexOf(p.status) > -1) tindakan.push('<button class="btn btn-emas" type="button" data-t="invoice"' + (p.status === 'pending_admin' && p.qc_status !== 'valid' ? ' disabled title="Perlu Validasi QC"' : '') + '>' + ikon('receipt', 'sm') + 'Terbitkan Invoice</button>');
      var alurBiasa = d.alur.filter(function (s) { return s !== 'cancelled'; });
      if (alurBiasa.length) tindakan.push('<div class="field"><label for="ubahStatus">Ubah Status Pengajuan</label><select id="ubahStatus"><option value="">' + e(LABEL_STATUS[p.status]) + ' (sekarang)</option>' + alurBiasa.map(function (s) { return '<option value="' + s + '">→ ' + LABEL_STATUS[s] + '</option>'; }).join('') + '</select></div>');
      if (d.alur.indexOf('cancelled') > -1) tindakan.push('<button class="btn btn-merah" type="button" data-t="batal">' + ikon('circle-x', 'sm') + 'Batalkan Pengajuan</button>');
      ctx.el.innerHTML = '<div class="detail-grid"><div style="display:grid;gap:16px;min-width:0">' +
        '<section class="kartu"><div class="bagian-h"><h2 style="font-size:16px">Data Klien & Murid</h2>' + pill(p.status) + '</div><div class="data-grid">' +
        dd('Nama Klien', e(p.nama_klien)) + dd('Kontak WhatsApp', e(p.kontak_klien) + waLink) + dd('Email', e(p.email_klien)) + dd('Instansi / Usaha', e(p.instansi)) +
        dd('Nama Murid & Jenjang', e([p.nama_murid, [p.kelas ? 'Kelas ' + p.kelas : '', p.jenjang].filter(String).join(' ')].filter(String).join(' — '))) +
        dd('Layanan Dipilih', e(d.layanan.judul + ' (' + ({ basic: 'Basic', extra: 'Mapel Extra', profesional: 'Profesional', kewirausahaan: 'Kewirausahaan', ventura: 'Ventura', internal: 'Mitra' }[d.layanan.kategori] || '') + ')')) +
        dd('Mode Belajar', e([LABEL_MODE[p.mode_belajar] || p.mode_belajar, p.kota ? 'Kota ' + p.kota : ''].filter(String).join(' • '))) + dd('Preferensi Jadwal', e(p.preferensi_jadwal)) +
        dd('Alamat Kunjungan', e(p.alamat_kunjungan)) + dd('Jadwal Uji', det.jadwal_uji ? tgl(det.jadwal_uji) : '') + dd('Jumlah Peserta', det.jumlah_peserta ? e(det.jumlah_peserta) + ' orang' : '') +
        dd('Pendidikan', e(det.pendidikan)) + dd('Bidang', e(det.bidang)) + dd('Pengalaman', e(det.pengalaman)) + dd('Diajukan', tglJam(p.dibuat_pada)) +
        dd('Validasi QC', p.qc_status === 'valid' ? pill('valid', 'Valid') + ' <span class="tiny muted">' + e(p.qc_oleh) + '</span>' : p.qc_status === 'tolak' ? pill('tolak', 'Tidak lolos') + ' <span class="tiny muted">' + e(p.qc_catatan) + '</span>' : pill('belum', 'Belum divalidasi')) +
        '</div>' + (p.catatan_klien ? '<div class="pemberitahuan info" style="margin-top:12px">' + ikon('message-square', 'sm') + '<span><b>Catatan klien:</b> ' + e(p.catatan_klien) + '</span></div>' : '') + '</section>' +
        (d.invoice.length ? '<section class="kartu"><div class="bagian-h"><h2 style="font-size:16px">Invoice</h2></div><div class="daftar">' + d.invoice.map(function (i) {
          return '<div class="kb" style="box-shadow:none;border:1px solid var(--outline);cursor:default"><div class="a"><b class="mono" style="color:var(--primary)">' + e(i.nomor) + '</b>' + pill(i.status) + '</div><div class="b2">' + e(i.rincian) + ' · terbit ' + tgl(i.diterbitkan_pada) + ' · jatuh tempo ' + tgl(i.jatuh_tempo) + '</div><div class="a"><b style="color:var(--primary)">' + rp(i.total) + '</b>' + (i.no_kwitansi ? '<a class="btn btn-teks kecil" href="#/kwitansi/' + e(i.no_kwitansi) + '">' + ikon('printer', 'xs') + e(i.no_kwitansi) + '</a>' : '') + '</div></div>';
        }).join('') + '</div></section>' : '') +
        '<section class="kartu"><div class="bagian-h"><h2 style="font-size:16px">Riwayat Aktivitas (Log)</h2></div><div class="log-list">' + (d.log.length ? d.log.map(function (l) {
          var baru = {}; try { baru = JSON.parse(l.nilai_baru || '{}'); } catch (x) { }
          return '<div class="lg"><i></i><div><b>' + e(labelAksi(l.aksi, baru)) + '</b><span>' + tglJam(l.waktu) + ' WIB • ' + e(l.email_pelaku) + (baru.catatan ? ' • "' + e(baru.catatan) + '"' : '') + '</span></div></div>';
        }).join('') : '<p class="muted small">Belum ada aktivitas.</p>') + '</div></section></div>' +
        '<aside style="display:grid;gap:16px"><section class="kartu"><h2 style="font-size:16px;margin-bottom:12px">Tindakan Admin</h2><div class="tindakan">' + (tindakan.length ? tindakan.join('') : '<p class="small muted">Peran Anda hanya dapat melihat pengajuan ini.</p>') + '</div></section>' +
        (d.tutor ? '<section class="kartu"><h2 style="font-size:16px;margin-bottom:12px">Tutor Ditugaskan</h2><div style="display:flex;gap:12px;align-items:center">' + avatar(d.tutor.nama, d.tutor.foto, 'sm') + '<div><b style="color:var(--primary)">' + e(d.tutor.nama + (d.tutor.gelar ? ', ' + d.tutor.gelar : '')) + '</b><p class="tiny muted">' + e(d.tutor.kota) + '</p></div></div>' +
          (d.tutor.telepon ? '<a class="btn btn-lembut kecil penuh" style="margin-top:12px" target="_blank" rel="noopener" href="https://wa.me/62' + e(d.tutor.telepon.slice(1)) + '">' + ikon('message-circle', 'xs') + 'Koordinasi tutor (internal)</a>' : '') + '</section>' : '') + '</aside></div>';

      ctx.on('click', '[data-t="qc"]', function () {
        formModal({ judul: 'Validasi QC ' + kode, simpan: 'Simpan Validasi', isi: '<div class="pilih2"><button type="button" class="opsi-btn aktif" data-qc="valid">' + ikon('circle-check', 'sm') + 'Lolos QC</button><button type="button" class="opsi-btn" data-qc="tolak">' + ikon('circle-x', 'sm') + 'Tidak lolos</button></div><input type="hidden" name="hasil" value="valid">' +
          '<div class="field"><label for="qcCat">Catatan <span class="opsi">(wajib bila tidak lolos)</span></label><textarea id="qcCat" name="catatan" rows="3" placeholder="Data sudah dicek: nomor aktif, alamat jelas…"></textarea></div>',
          siap: function (m) { m.el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-qc]'); if (!b) return; $$('[data-qc]', m.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('[name=hasil]', m.el).value = b.getAttribute('data-qc'); }); },
          validasi: function (x) { return x.hasil === 'tolak' && x.catatan.length < 5 ? { catatan: 'Tuliskan alasan (minimal 5 karakter).' } : null; },
          kirim: function (x) { return tulis('pengajuan.qc', { kode: kode, hasil: x.hasil, catatan: x.catatan }, sesudah, 'Validasi QC tersimpan.'); } });
      });
      ctx.on('click', '[data-t="tutor"]', function () {
        var k = d.kandidat || [];
        formModal({ judul: 'Tugaskan Tutor', eyebrow: kode + ' · ' + d.layanan.judul, simpan: 'Tugaskan', lebar: true,
          isi: '<p class="small muted">Diurutkan menurut keahlian (Keahlian_Tutor), kota jangkauan, dan mode belajar.</p><div class="daftar">' + (k.length ? k.map(function (t, i) {
            return '<label class="cek kartu tepi" style="padding:12px;align-items:center"><input type="radio" name="id_tutor" value="' + e(t.id) + '"' + (t.id === p.id_tutor || (!p.id_tutor && i === 0) ? ' checked' : '') + '>' + avatar(t.nama, t.foto, 'sm') + '<span style="flex:1;min-width:0"><b style="color:var(--primary)">' + e(t.nama + (t.gelar ? ', ' + t.gelar : '')) + '</b><span class="tiny muted" style="display:block">' + e(t.kota) + ' · ' + e(LABEL_MODE[t.mode] || t.mode) + ' · ' + t.aktif + ' kelas aktif</span>' +
              '<span style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">' + (t.keahlian ? '<span class="pill st-active">' + (t.terverifikasi ? 'Keahlian ✓ terverifikasi' : 'Keahlian ✓') + '</span>' : '<span class="pill st-completed">Keahlian lain</span>') + (t.kotaCocok ? '<span class="pill st-active">Kota cocok</span>' : '') + (!t.modeCocok ? '<span class="pill st-cancelled">Tidak Home Visit</span>' : '') + '</span></span></label>';
          }).join('') + (p.id_tutor ? '<label class="cek kartu tepi" style="padding:12px"><input type="radio" name="id_tutor" value=""><span>Lepas penugasan tutor</span></label>' : '') : '<div class="kosong">' + ikon('user-search') + '<h3>Belum ada tutor yang cocok</h3><p>Tambahkan keahlian tutor di menu Tutor & Trainer.</p></div>') + '</div>',
          kirim: function (x) { return tulis('pengajuan.tugaskan', { kode: kode, id_tutor: x.id_tutor || '' }, sesudah, 'Penugasan tutor tersimpan.'); } });
      });
      ctx.on('click', '[data-t="invoice"]', function () {
        formModal({ judul: 'Terbitkan Invoice', eyebrow: kode + ' · ' + p.nama_klien, simpan: 'Terbitkan',
          isi: '<div class="grid2">' + fldA('subtotal', 'Subtotal (Rp)', d.layanan.harga || '', 'number', d.layanan.satuan ? 'Harga katalog per ' + d.layanan.satuan + '. Kalikan jumlah sesi/peserta bila perlu.' : '') + fldA('biaya_admin', 'Biaya Admin (Rp)', (Sesi.boot.setelan.BIAYA_ADMIN_DEFAULT || 5000), 'number') +
            fldA('potongan', 'Potongan / Beasiswa (Rp)', 0, 'number') + fldA('alasan_potongan', 'Alasan Potongan', '', 'text', 'Wajib bila ada potongan') + fldA('jatuh_tempo', 'Jatuh Tempo', '', 'date', 'Kosong = otomatis sesuai Pengaturan') + fldA('rincian', 'Rincian', d.layanan.judul + (d.layanan.satuan ? ' (' + d.layanan.satuan + ')' : ''), 'text') + '</div>' +
            '<div class="baris-info"><div><span class="k">Total</span><b class="v" id="invTotal" style="font-size:20px"></b></div></div><div class="pemberitahuan info">' + ikon('info', 'sm') + '<span>Status berubah otomatis ke <b>Waiting Payment</b> dan klien menerima notifikasi. Total Rp 0 dianggap gratis (langsung aktif).</span></div>',
          siap: function (m) { var f = $('#fModal', m.el), h = function () { var t = Math.max(0, (+f.subtotal.value || 0) + (+f.biaya_admin.value || 0) - (+f.potongan.value || 0)); $('#invTotal', m.el).textContent = rp(t); }; f.addEventListener('input', h); h(); },
          validasi: function (x) { var er = {}; if (+x.potongan > 0 && x.alasan_potongan.length < 3) er.alasan_potongan = 'Tuliskan alasan potongan.'; if (x.subtotal === '') er.subtotal = 'Isi subtotal.'; return er; },
          kirim: function (x) { return tulis('invoice.terbit', { kode: kode, subtotal: +x.subtotal, biaya_admin: +x.biaya_admin, potongan: +x.potongan, alasan_potongan: x.alasan_potongan, jatuh_tempo: x.jatuh_tempo, rincian: x.rincian }, sesudah, 'Invoice diterbitkan.'); } });
      });
      ctx.on('change', '#ubahStatus', function (ev, s) {
        var baru = s.value; if (!baru) return;
        var perluCatatan = baru === 'active' || baru === 'pending_admin';
        konfirmasi('Ubah status ke ' + LABEL_STATUS[baru] + '?', 'Klien menerima notifikasi perubahan status.', { catatan: perluCatatan ? 'Catatan / alasan' + (baru === 'active' ? ' (wajib bila invoice belum lunas)' : '') : 'Catatan untuk klien (opsional)', ya: 'Ubah Status' })
          .then(function (r) { if (!r) { s.value = ''; return; } return tulis('pengajuan.status', { kode: kode, status: baru, catatan: r.catatan }, sesudah, 'Status diubah ke ' + LABEL_STATUS[baru] + '.'); })
          .catch(function (x) { s.value = ''; toast(x.message, 'gagal'); });
      });
      ctx.on('click', '[data-t="batal"]', function () {
        konfirmasi('Batalkan pengajuan ' + kode + '?', 'Invoice yang belum dibayar ikut dibatalkan. Klien menerima notifikasi.', { catatan: 'Alasan pembatalan', wajib: true, ya: 'Batalkan Pengajuan', bahaya: true })
          .then(function (r) { if (r) return tulis('pengajuan.status', { kode: kode, status: 'cancelled', catatan: r.catatan }, sesudah, 'Pengajuan dibatalkan.'); }).catch(function (x) { toast(x.message, 'gagal'); });
      });
    });
  }
});
function fldA(nama, label, nilai, tipe, bantu, extra) {
  var id = 'a_' + nama, v = nilai === undefined || nilai === null ? '' : nilai;
  var input = tipe === 'textarea' ? '<textarea id="' + id + '" name="' + nama + '" rows="' + (extra || 3) + '">' + e(v) + '</textarea>' : tipe === 'select' ? '<select id="' + id + '" name="' + nama + '">' + extra.map(function (o) { var a = Array.isArray(o) ? o[0] : o, b = Array.isArray(o) ? o[1] : o; return '<option value="' + e(a) + '"' + (String(a) === String(v) ? ' selected' : '') + '>' + e(b) + '</option>'; }).join('') + '</select>'
    : '<input id="' + id + '" name="' + nama + '" type="' + (tipe || 'text') + '" value="' + e(v) + '"' + (tipe === 'number' ? ' inputmode="numeric" min="0"' : '') + '>';
  return '<div class="field"><label for="' + id + '">' + e(label) + '</label>' + input + (bantu ? '<span class="bantu">' + e(bantu) + '</span>' : '') + '</div>';
}
function labelAksi(a, baru) {
  var m = { pengajuan_dibuat: 'Pengajuan dibuat oleh Klien (Publik)', qc_valid: 'Validasi QC: lolos', qc_tolak: 'Validasi QC: tidak lolos', tugaskan_tutor: 'Tutor ditugaskan' + (baru.nama ? ': ' + baru.nama : ''),
    invoice_terbit: 'Invoice diterbitkan' + (baru.nomor ? ' ' + baru.nomor + ' (' + rp(baru.total) + ')' : ''), ubah_status: 'Status → ' + (LABEL_STATUS[baru.status] || baru.status), bukti_bayar: 'Klien mengunggah bukti transfer',
    bayar_terverifikasi: 'Pembayaran diverifikasi' + (baru.kwitansi ? ' · ' + baru.kwitansi : ''), bayar_ditolak: 'Bukti pembayaran ditolak', invoice_batal: 'Invoice dibatalkan', invoice_koreksi: 'Invoice dikoreksi' };
  return m[a] || a.replace(/_/g, ' ');
}

/* =====================================================================
 * TAGIHAN & PEMBAYARAN
 * ===================================================================== */
function lihatBukti(grup) {
  Q('bayar.bukti', { grup: grup }, { ttl: 600000 }).then(function (b) {
    var w = document.createElement('div'); w.className = 'bukti-lihat';
    w.innerHTML = '<button class="btn-ikon tutup" type="button" aria-label="Tutup">' + ikon('x') + '</button>' + (b.mime === 'application/pdf' ? '<iframe src="' + b.data + '" title="Bukti transfer"></iframe>' : '<img src="' + b.data + '" alt="Bukti transfer">');
    w.onclick = function (ev) { if (ev.target === w || ev.target.closest('.tutup')) w.remove(); };
    document.body.appendChild(w);                                      // di <body>, bukan di dalam modal (hindari jebakan backdrop-filter)
  }).catch(function (x) { toast(x.message, 'gagal'); });
}
adminHal('admin/tagihan', { id: 'adminTagihan', izin: 'invoice.lihat', judul: 'Tagihan & Pembayaran', kerangka: 'tabel',
  muat: function () { return [['bayar.antrean', {}], ['invoice.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st; st.tab = ctx.q.tab || st.tab || 'verifikasi';
    var sesudah = [['bayar.antrean', {}], ['invoice.list', {}]];
    return Promise.all([Q('bayar.antrean', {}), Q('invoice.list', {})]).then(function (h) {
      var an = h[0], inv = h[1];
      var tabs = '<div class="tab-bar">' + [['verifikasi', 'Verifikasi Bukti (' + an.menunggu.length + ')'], ['semua', 'Semua Invoice (' + inv.length + ')'], ['riwayat', 'Riwayat Verifikasi']].map(function (t) { return '<button type="button" data-tab-adm="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
      var isi = '';
      if (st.tab === 'verifikasi' || st.tab === 'riwayat') {
        var daftar = st.tab === 'verifikasi' ? an.menunggu : an.riwayat;
        isi = daftar.length ? '<div class="kartu-baris" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">' + daftar.map(function (g) {
          var selisih = g.transfer - g.total;
          return '<div class="kb" style="cursor:default"><div class="a"><b style="color:var(--primary)">' + e(g.pengirim) + '</b>' + pill(g.status === 'menunggu' ? 'menunggu' : g.status, { menunggu: 'Menunggu', terverifikasi: 'Terverifikasi', ditolak: 'Ditolak' }[g.status]) + '</div>' +
            '<div class="b2">' + e(g.metode) + ' · ' + tglJam(g.tanggal) + '</div>' + g.item.map(function (i) { return '<div class="b2" style="display:flex;justify-content:space-between;gap:8px"><a href="#/admin/pengajuan/' + e(i.kode) + '" class="mono" style="font-size:12px">' + e(i.invoice) + '</a><span>' + e(i.klien) + '</span><b>' + rp(i.jumlah) + '</b></div>'; }).join('') +
            '<div class="baris-info"><div><span class="k">Total tagihan</span><b class="v">' + rp(g.total) + '</b></div><div><span class="k">Ditransfer</span><b class="v">' + rp(g.transfer) + (selisih ? ' <span class="pill ' + (selisih > 0 ? 'st-waiting_payment' : 'st-cancelled') + '">' + (selisih > 0 ? '+' : '−') + rp(Math.abs(selisih)) + '</span>' : '') + '</b></div></div>' +
            (g.catatan ? '<div class="b2">Catatan: ' + e(g.catatan) + '</div>' : '') + (g.kwitansi ? '<a class="btn btn-teks kecil" href="#/kwitansi/' + e(g.kwitansi) + '">' + ikon('printer', 'xs') + e(g.kwitansi) + '</a>' : '') +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">' + (g.ada_bukti ? '<button class="btn btn-garis kecil" type="button" data-bukti="' + e(g.grup) + '">' + ikon('image', 'xs') + 'Lihat Bukti</button>' : '') +
            (g.status === 'menunggu' && boleh('bayar.verifikasi') ? '<button class="btn btn-navy kecil" type="button" data-terima="' + e(g.grup) + '">' + ikon('check', 'xs') + 'Terima</button><button class="btn btn-merah kecil" type="button" data-tolak="' + e(g.grup) + '">' + ikon('x', 'xs') + 'Tolak</button>' : '') + '</div></div>';
        }).join('') + '</div>' : '<div class="kosong">' + ikon('inbox') + '<h3>' + (st.tab === 'verifikasi' ? 'Tidak ada bukti yang menunggu' : 'Belum ada riwayat') + '</h3></div>';
      } else {
        var f = inv.filter(function (i) { return (!st.status || (st.status === 'terlambat' ? i.terlambat : i.status === st.status)) && cariTeks(i, st.cari, ['nomor', 'kode', 'klien', 'layanan', 'kwitansi']); });
        isi = '<div class="alat">' + kotakCari(st, 'Cari invoice, kode booking, klien…') + pilihan('status', 'Semua Status', [['belum_bayar', 'Belum Bayar'], ['terlambat', 'Terlambat'], ['menunggu_verifikasi', 'Menunggu Verifikasi'], ['lunas', 'Lunas'], ['batal', 'Dibatalkan']], st.status) + tombolUnduh() + '</div><div style="height:12px"></div>' +
          tabel(ctx, { st: st, baris: f, id: 'inv', klik: function (i) { aksiInvoice(i, sesudah); },
            kolom: [{ k: 'nomor', label: 'No. Invoice', kelas: 'kode' }, { k: 'kode', label: 'Kode Booking', kelas: 'kode' }, { k: 'klien', label: 'Klien', render: function (i) { return e(i.klien) + '<span class="sub">' + e(i.layanan) + '</span>'; } },
              { k: 'total', label: 'Total', render: function (i) { return '<b>' + rp(i.total) + '</b>'; } }, { k: 'status', label: 'Status', render: function (i) { return pill(i.terlambat ? 'terlambat' : i.status, i.terlambat ? 'Terlambat' : null); } },
              { k: 'jatuh_tempo', label: 'Jatuh Tempo', render: function (i) { return tgl(i.jatuh_tempo); } }, { k: 'terbit', label: 'Terbit', render: function (i) { return tgl(i.terbit); } }],
            kartu: function (i) { return '<div class="a"><b class="mono" style="color:var(--primary);font-size:13px">' + e(i.nomor) + '</b>' + pill(i.terlambat ? 'terlambat' : i.status, i.terlambat ? 'Terlambat' : null) + '</div><b style="color:var(--primary)">' + e(i.klien) + ' · ' + rp(i.total) + '</b><div class="b2">' + e(i.kode + ' · ' + i.layanan) + ' · jatuh tempo ' + tgl(i.jatuh_tempo) + '</div>'; } });
        unduh(ctx, 'Daftar Invoice', [['nomor', 'No. Invoice'], ['kode', 'Kode Booking'], ['klien', 'Klien'], ['layanan', 'Layanan'], ['subtotal', 'Subtotal'], ['biaya_admin', 'Biaya Admin'], ['potongan', 'Potongan'], ['total', 'Total'], ['status', 'Status'], ['jatuh_tempo', 'Jatuh Tempo'], ['lunas', 'Tanggal Lunas'], ['kwitansi', 'Kwitansi']],
          function () { return f.map(function (i) { return Object.assign({}, i, { status: LABEL_BAYAR[i.status] }); }); }, Sesi.boot.me.peran);
      }
      ctx.el.innerHTML = tabs + isi;
      pasangSaring(ctx, st); fokusCari(ctx, st);
      ctx.on('click', '[data-tab-adm]', function (ev, b) { st.tab = b.getAttribute('data-tab-adm'); st.hal = 1; history.replaceState(null, '', '#/admin/tagihan?tab=' + st.tab); Router.tampilkan({ diam: true }); });
      ctx.on('click', '[data-bukti]', function (ev, b) { lihatBukti(b.getAttribute('data-bukti')); });
      ctx.on('click', '[data-terima]', function (ev, b) {
        konfirmasi('Terima pembayaran?', 'Semua invoice dalam bukti ini menjadi <b>Lunas</b>, nomor kwitansi diterbitkan, dan pengajuan otomatis <b>Active</b>.', { ya: 'Terima & Terbitkan Kwitansi' })
          .then(function (r) { if (r) return tulis('bayar.verifikasi', { grup: b.getAttribute('data-terima'), terima: true }, sesudah).then(function (x) { toast('Pembayaran diterima · ' + x.kwitansi, 'ok'); }); }).catch(function (x) { toast(x.message, 'gagal'); });
      });
      ctx.on('click', '[data-tolak]', function (ev, b) {
        konfirmasi('Tolak bukti pembayaran?', 'Invoice kembali berstatus Belum Bayar dan klien diminta mengunggah ulang.', { catatan: 'Alasan penolakan (dikirim ke klien)', wajib: true, ya: 'Tolak Bukti', bahaya: true })
          .then(function (r) { if (r) return tulis('bayar.verifikasi', { grup: b.getAttribute('data-tolak'), terima: false, catatan: r.catatan }, sesudah, 'Bukti ditolak, klien diberi tahu.'); }).catch(function (x) { toast(x.message, 'gagal'); });
      });
    });
  }
});
function aksiInvoice(i, sesudah) {
  var bisa = boleh('invoice.terbit') && i.status === 'belum_bayar';
  var m = Modal.buka({ judul: i.nomor, eyebrow: i.kode + ' · ' + i.klien,
    isi: '<dl class="baris-info"><div><dt>Layanan</dt><dd>' + e(i.rincian || i.layanan) + '</dd></div><div><dt>Subtotal</dt><dd>' + rp(i.subtotal) + '</dd></div><div><dt>Biaya admin</dt><dd>' + rp(i.biaya_admin) + '</dd></div><div><dt>Potongan</dt><dd>' + rp(i.potongan) + '</dd></div><div><dt>Total</dt><dd style="font-size:18px">' + rp(i.total) + '</dd></div><div><dt>Status</dt><dd>' + pill(i.status) + '</dd></div><div><dt>Jatuh tempo</dt><dd>' + tgl(i.jatuh_tempo) + '</dd></div>' + (i.kwitansi ? '<div><dt>Kwitansi</dt><dd><a href="#/kwitansi/' + e(i.kwitansi) + '">' + e(i.kwitansi) + '</a></dd></div>' : '') + '</dl>',
    kaki: '<a class="btn btn-garis" href="#/admin/pengajuan/' + e(i.kode) + '">Buka Pengajuan</a>' + (bisa ? '<button class="btn btn-lembut" type="button" data-koreksi>Koreksi</button><button class="btn btn-merah" type="button" data-batal-inv>Batalkan</button>' : '') });
  $$('a', m.el).forEach(function (a) { a.addEventListener('click', function () { m.tutup(); }); });
  if (!bisa) return;
  $('[data-koreksi]', m.el).onclick = function () {
    m.tutup();
    formModal({ judul: 'Koreksi ' + i.nomor, isi: '<div class="grid2">' + fldA('subtotal', 'Subtotal', i.subtotal, 'number') + fldA('biaya_admin', 'Biaya Admin', i.biaya_admin, 'number') + fldA('potongan', 'Potongan', i.potongan, 'number') + fldA('alasan_potongan', 'Alasan Potongan', '', 'text') + fldA('jatuh_tempo', 'Jatuh Tempo', i.jatuh_tempo, 'date') + fldA('rincian', 'Rincian', i.rincian, 'text') + '</div>',
      kirim: function (x) { return tulis('invoice.ubah', { nomor: i.nomor, subtotal: +x.subtotal, biaya_admin: +x.biaya_admin, potongan: +x.potongan, alasan_potongan: x.alasan_potongan, jatuh_tempo: x.jatuh_tempo, rincian: x.rincian }, sesudah, 'Invoice dikoreksi.'); } });
  };
  $('[data-batal-inv]', m.el).onclick = function () {
    m.tutup();
    konfirmasi('Batalkan ' + i.nomor + '?', 'Hanya invoice Belum Bayar tanpa bukti masuk yang bisa dibatalkan.', { catatan: 'Alasan', wajib: true, ya: 'Batalkan Invoice', bahaya: true })
      .then(function (r) { if (r) return tulis('invoice.batal', { nomor: i.nomor, alasan: r.catatan }, sesudah, 'Invoice dibatalkan.'); }).catch(function (x) { toast(x.message, 'gagal'); });
  };
}

/* =====================================================================
 * TUTOR & TRAINER
 * ===================================================================== */
adminHal('admin/tutor', { id: 'adminTutor', izin: 'tutor.lihat', judul: 'Tutor & Trainer', kerangka: 'tabel',
  muat: function () { return [['tutor.list', {}], ['katalog.boot', {}]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Promise.all([Q('tutor.list', {}), katalog()]).then(function (h) {
      var rows = h[0], k = h[1];
      var f = rows.filter(function (t) { return (!st.status || t.status === st.status) && (!st.layanan || t.keahlian.some(function (x) { return x.kode === st.layanan; })) && cariTeks(t, st.cari, ['nama', 'pendidikan', 'kota_jangkauan', 'id', 'bio']); });
      ctx.el.innerHTML = '<div class="alat">' + kotakCari(st, 'Cari nama, kota, pendidikan…') + pilihan('status', 'Semua Status', [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']], st.status) +
        pilihan('layanan', 'Semua Keahlian', k.layanan.filter(function (l) { return l.kategori !== 'internal'; }).map(function (l) { return [l.kode, l.judul]; }), st.layanan) +
        (boleh('tutor.kelola') ? '<button class="btn btn-emas kecil" type="button" data-tutor-baru>' + ikon('user-plus', 'xs') + 'Tambah Tutor</button>' : '') + tombolUnduh() + '</div>' +
        (!boleh('tutor.kelola') ? '<p class="small muted" style="margin-top:10px">' + ikon('eye', 'xs') + ' Mode lihat saja untuk peran Anda.</p>' : '') + '<div style="height:12px"></div>' +
        tabel(ctx, { st: st, baris: f, klik: function (t) { formTutor(t, k); },
          kolom: [{ k: 'nama', label: 'Nama', render: function (t) { return '<span style="display:flex;gap:10px;align-items:center">' + avatar(t.nama, t.foto_url, 'sm') + '<span><b style="color:var(--primary)">' + e(t.nama + (t.gelar ? ', ' + t.gelar : '')) + '</b><span class="sub mono">' + e(t.id) + (t.id_mitra === 'CONTOH' ? ' · contoh' : '') + '</span></span></span>'; } },
            { k: 'pendidikan', label: 'Pendidikan' }, { k: 'kota_jangkauan', label: 'Kota Jangkauan' }, { k: 'mode_belajar', label: 'Mode', render: function (t) { return e(LABEL_MODE[t.mode_belajar] || t.mode_belajar); } },
            { k: 'keahlian', label: 'Keahlian', urut: false, render: function (t) { return t.keahlian.map(function (x) { return '<span class="pill ' + (x.v ? 'st-active' : 'st-completed') + '" style="margin:1px">' + e((k._peta[x.kode] || {}).judul || x.kode) + (x.v ? ' ✓' : '') + '</span>'; }).join(''); } },
            { k: 'aktif_mengajar', label: 'Kelas Aktif' }, { k: 'status', label: 'Status', render: function (t) { return pill(t.status, t.status === 'aktif' ? 'Aktif' : 'Nonaktif'); } }].concat(boleh('tutor.kontak') ? [{ k: 'telepon_privat', label: 'Telepon (privat)', render: function (t) { return t.telepon_privat ? '<span class="mono small">' + e(t.telepon_privat) + '</span>' : '<span class="muted small">-</span>'; } }] : []),
          kartu: function (t) { return '<div class="a"><span style="display:flex;gap:10px;align-items:center">' + avatar(t.nama, t.foto_url, 'sm') + '<b style="color:var(--primary)">' + e(t.nama) + '</b></span>' + pill(t.status, t.status === 'aktif' ? 'Aktif' : 'Nonaktif') + '</div><div class="b2">' + e(t.pendidikan) + ' · ' + e(t.kota_jangkauan) + '</div><div class="b2">' + t.keahlian.length + ' keahlian · ' + t.aktif_mengajar + ' kelas aktif</div>'; } });
      pasangSaring(ctx, st); fokusCari(ctx, st);
      ctx.on('click', '[data-tutor-baru]', function () { formTutor(null, k); });
      unduh(ctx, 'Data Tutor & Trainer', [['id', 'ID'], ['nama', 'Nama'], ['gelar', 'Gelar'], ['pendidikan', 'Pendidikan'], ['kota_jangkauan', 'Kota Jangkauan'], ['jenjang', 'Jenjang'], ['mode_belajar', 'Mode'], ['keahlian_teks', 'Keahlian'], ['status', 'Status']],
        function () { return f.map(function (t) { return Object.assign({}, t, { keahlian_teks: t.keahlian.map(function (x) { return x.kode + (x.v ? ' ✓' : ''); }).join(', ') }); }); }, Sesi.boot.me.peran);
    });
  }
});
function formTutor(t, k) {
  var kelola = boleh('tutor.kelola'), kontak = boleh('tutor.kontak'), baru = !t; t = t || { status: 'aktif', mode_belajar: 'keduanya', keahlian: [] };
  var ke = {}; (t.keahlian || []).forEach(function (x) { ke[x.kode] = x; });
  var berkas = { foto: null, cv: null, sertifikat: null };
  var dis = kelola ? '' : ' disabled';
  var m = formModal({ judul: baru ? 'Tambah Tutor' : t.nama, eyebrow: baru ? 'Tutor & Trainer' : t.id, lebar: true, tanpaSimpan: !kelola, simpan: 'Simpan Tutor',
    isi: '<fieldset style="border:0;padding:0;margin:0;display:grid;gap:14px"' + dis + '><div style="display:flex;gap:14px;align-items:center">' + avatar(t.nama || 'Tutor', t.foto_url) + (kelola ? '<label class="btn btn-garis kecil">' + ikon('camera', 'xs') + 'Ganti Foto<input type="file" accept="image/*" data-berkas="foto" hidden></label>' : '') + '</div>' +
      '<div class="grid2">' + fldA('nama', 'Nama Lengkap', t.nama) + fldA('gelar', 'Gelar', t.gelar) + fldA('pendidikan', 'Pendidikan', t.pendidikan) + fldA('pengalaman', 'Pengalaman', t.pengalaman, 'text', 'mis. 5 tahun') +
      fldA('kota_jangkauan', 'Kota Jangkauan', t.kota_jangkauan, 'text', 'Pisahkan dengan koma') + fldA('jenjang', 'Jenjang', t.jenjang, 'text', 'TK, SD, SMP, SMA/MA, Umum') +
      fldA('mode_belajar', 'Mode Belajar', t.mode_belajar, 'select', '', [['online', 'Online'], ['home_visit', 'Home Visit'], ['keduanya', 'Online & Home Visit']]) + fldA('status', 'Status', t.status, 'select', '', [['aktif', 'Aktif (tampil di direktori)'], ['nonaktif', 'Nonaktif']]) +
      fldA('sertifikasi', 'Sertifikasi', t.sertifikasi) + fldA('id_mitra', 'ID Mitra', t.id_mitra) + '</div>' + fldA('bio', 'Bio Singkat (tampil publik)', t.bio, 'textarea', 'Maks. 280 karakter tampil di direktori', 3) +
      (kontak ? '<div class="kartu tepi" style="display:grid;gap:12px"><p class="small" style="font-weight:600;color:var(--primary)">' + ikon('lock', 'xs') + ' Kontak privat — tidak pernah tampil di halaman publik</p><div class="grid2">' + fldA('telepon_privat', 'Telepon / WhatsApp', t.telepon_privat, 'tel') + fldA('email_privat', 'Email', t.email_privat, 'email') + '</div></div>' : '') +
      '<div class="field"><span class="label">Keahlian (Keahlian_Tutor)</span><div class="kartu tepi" style="display:grid;gap:4px;max-height:260px;overflow:auto">' + k.layanan.filter(function (l) { return l.kategori !== 'internal'; }).map(function (l) {
        var x = ke[l.kode];
        return '<div class="baris-saklar" style="padding:6px 0"><label class="cek" style="flex:1"><input type="checkbox" name="k_' + l.kode + '"' + (x ? ' checked' : '') + '><span>' + e(l.judul) + ' <span class="tiny muted">' + e(l.kode) + '</span></span></label><label class="cek tiny"><input type="checkbox" name="v_' + l.kode + '"' + (x && x.v ? ' checked' : '') + '>Terverifikasi</label></div>';
      }).join('') + '</div></div>' +
      (kelola ? '<div class="grid2"><label class="unggah" style="padding:12px">' + ikon('file-text', 'sm') + '<span>CV (privat)' + (t.ada_cv ? ' · sudah ada' : '') + '</span><input type="file" accept="application/pdf,image/*" data-berkas="cv" hidden></label><label class="unggah" style="padding:12px">' + ikon('award', 'sm') + '<span>Sertifikat (privat)' + (t.ada_sertifikat ? ' · sudah ada' : '') + '</span><input type="file" accept="application/pdf,image/*" data-berkas="sertifikat" hidden></label></div>' : '') +
      (!baru && kontak && (t.ada_cv || t.ada_sertifikat) ? '<div style="display:flex;gap:8px">' + (t.ada_cv ? '<button type="button" class="btn btn-teks kecil" data-buka-berkas="cv">' + ikon('external-link', 'xs') + 'Buka CV</button>' : '') + (t.ada_sertifikat ? '<button type="button" class="btn btn-teks kecil" data-buka-berkas="sertifikat">' + ikon('external-link', 'xs') + 'Buka Sertifikat</button>' : '') + '</div>' : '') + '</fieldset>',
    siap: function (mm) {
      mm.el.addEventListener('change', function (ev) {
        var inp = ev.target.closest('[data-berkas]'); if (!inp) return;
        var jenis = inp.getAttribute('data-berkas');
        bacaBerkas(inp.files[0], jenis === 'foto' ? 600 : 1600).then(function (b) { berkas[jenis] = b; if (jenis === 'foto') { var av = $('.avatar', mm.el); av.innerHTML = '<img src="' + b.data + '" alt="">'; } else inp.parentNode.querySelector('span').textContent = '✓ ' + b.nama; }).catch(function (x) { toast(x.message, 'gagal'); });
      });
      mm.el.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-buka-berkas]'); if (!b) return;
        Q('tutor.berkas', { id: t.id, jenis: b.getAttribute('data-buka-berkas') }, { ttl: 600000 }).then(function (x) { var w = window.open(); if (w) w.document.write('<title>' + e(x.nama) + '</title><iframe src="' + x.data + '" style="border:0;width:100%;height:100vh"></iframe>'); }).catch(function (x) { toast(x.message, 'gagal'); });
      });
    },
    validasi: function (d) { var er = {}; if (d.nama.length < 3) er.nama = 'Nama wajib diisi.'; if (d.telepon_privat && !hpValid(d.telepon_privat)) er.telepon_privat = 'Nomor tidak valid.'; return er; },
    kirim: function (d) {
      var keahlian = k.layanan.filter(function (l) { return d['k_' + l.kode]; }).map(function (l) { return { kode: l.kode, terverifikasi: !!d['v_' + l.kode] }; });
      var tutor = { id: t.id || '' }; ['nama', 'gelar', 'pendidikan', 'pengalaman', 'kota_jangkauan', 'jenjang', 'mode_belajar', 'status', 'sertifikasi', 'id_mitra', 'bio', 'telepon_privat', 'email_privat'].forEach(function (x) { if (d[x] !== undefined) tutor[x] = d[x]; });
      return T('tutor.simpan', { tutor: tutor, keahlian: keahlian, foto: berkas.foto, cv: berkas.cv, sertifikat: berkas.sertifikat }, { sesudah: [['tutor.list', {}]], batasMs: 90000 })
        .then(function () { toast('Data tutor tersimpan.', 'ok'); Data.c[Data.kunci('katalog.boot', {})] && (Data.c[Data.kunci('katalog.boot', {})].basi = true); Router.muatUlang(); });
    } });
  return m;
}

/* =====================================================================
 * CRM & BLAST WA & ANTREAN NOTIFIKASI
 * ===================================================================== */
adminHal('admin/crm', { id: 'adminCrm', izin: 'crm.lihat', judul: 'CRM & Blast WhatsApp', kerangka: 'tabel',
  muat: function () { return [['crm.list', {}], ['blast.list', {}], ['notif.antrean', {}]]; },
  render: function (ctx) {
    var st = ctx.st; st.tab = st.tab || 'kontak';
    return Promise.all([Q('crm.list', {}), Q('blast.list', {}), Q('notif.antrean', {})]).then(function (h) {
      var c = h[0], bl = h[1], an = h[2], kel = boleh('crm.kelola');
      var tabs = '<div class="tab-bar">' + [['kontak', 'Kontak (' + c.kontak.length + ')'], ['blast', 'Blast WA (' + bl.length + ')'], ['antrean', 'Antrean Notifikasi' + (an.hitung.Gagal ? ' · ' + an.hitung.Gagal + ' gagal' : '')]].map(function (t) { return '<button type="button" data-tab-crm="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
      var status = '<div class="pemberitahuan ' + (an.waAktif ? 'sukses-b' : 'peringatan') + '" style="margin-bottom:14px">' + ikon(an.waAktif ? 'circle-check' : 'info', 'sm') + '<span>WhatsApp (Fonnte): <b>' + (an.waAktif ? 'aktif' : 'nonaktif') + '</b>' + (an.adaToken ? '' : ' — token belum diisi') + ' · Email: <b>' + (an.emailAktif ? 'aktif' : 'nonaktif') + '</b>' + (boleh('notif.setelan') ? ' · <a href="#/admin/setelan?tab=notif">Atur</a>' : '') + '</span></div>';
      var isi = '';
      if (st.tab === 'kontak') {
        var f = c.kontak.filter(function (x) { return (!st.segmen || String(x.segmen).indexOf(st.segmen) > -1) && (!st.tag || String(x.tag).split(/\s*,\s*/).indexOf(st.tag) > -1) && (!st.wa || (st.wa === 'opt' ? x.opt_out : x.status_wa === st.wa)) && cariTeks(x, st.cari, ['nama', 'email', 'no_wa', 'tag', 'ref']); });
        isi = '<div class="alat">' + kotakCari(st, 'Cari nama, nomor, email, tag…') + pilihan('segmen', 'Semua Segmen', Object.keys(c.segmen), st.segmen) + pilihan('tag', 'Semua Tag', Object.keys(c.tag), st.tag) + pilihan('wa', 'Status WA', [['Terdaftar', 'WA terdaftar'], ['Tidak Terdaftar', 'Tidak terdaftar'], ['opt', 'Opt-out']], st.wa) +
          (kel ? '<button class="btn btn-lembut kecil" type="button" data-crm="sync">' + ikon('refresh-cw', 'xs') + 'Sinkronkan dari Pengajuan</button><button class="btn btn-lembut kecil" type="button" data-crm="cek">' + ikon('phone', 'xs') + 'Cek Nomor WA</button><button class="btn btn-emas kecil" type="button" data-crm="tambah">' + ikon('plus', 'xs') + 'Kontak</button>' : '') + '</div><div style="height:12px"></div>' +
          tabel(ctx, { st: st, baris: f, id: 'crm', klik: function (x) { formKontak(x); },
            kolom: [{ k: 'nama', label: 'Nama', render: function (x) { return '<b style="color:var(--primary)">' + e(x.nama) + '</b><span class="sub">' + e(x.email) + '</span>'; } }, { k: 'no_wa', label: 'WhatsApp', kelas: 'mono' },
              { k: 'segmen', label: 'Segmen' }, { k: 'tag', label: 'Tag', render: function (x) { return String(x.tag || '').split(/\s*,\s*/).filter(String).map(function (t) { return '<span class="lencana" style="margin:1px">' + e(t) + '</span>'; }).join(''); } },
              { k: 'status_wa', label: 'Status WA', render: function (x) { return (x.opt_out ? pill('Batal', 'Opt-out') + ' ' : '') + (x.status_wa ? pill(x.status_wa.replace(' ', '-'), x.status_wa) : '<span class="muted small">belum dicek</span>'); } },
              { k: 'pesan', label: 'Pesan' }, { k: 'terakhir', label: 'Terakhir Dihubungi', render: function (x) { return x.terakhir ? tglJam(x.terakhir) : '-'; } }],
            kartu: function (x) { return '<div class="a"><b style="color:var(--primary)">' + e(x.nama) + '</b>' + (x.opt_out ? pill('Batal', 'Opt-out') : x.status_wa ? pill(x.status_wa.replace(' ', '-'), x.status_wa) : '') + '</div><div class="b2 mono">' + e(x.no_wa) + '</div><div class="b2">' + e(x.segmen) + (x.tag ? ' · ' + e(x.tag) : '') + '</div>'; } });
      } else if (st.tab === 'blast') {
        isi = (kel ? '<form class="kelompok" id="fBlast" novalidate><h3>' + ikon('megaphone', 'sm') + 'Blast WhatsApp Baru</h3><div class="grid2">' + fldA('judul', 'Judul (internal)', '') + '<div class="grid2" style="grid-template-columns:1fr 1fr">' + fldA('ukuran_batch', 'Ukuran Batch', '20', 'select', '', [['10', '10 / menit'], ['20', '20 / menit'], ['50', '50 / menit']]) + fldA('jeda_detik', 'Jeda (detik)', '5', 'number') + '</div></div>' +
          fldA('pesan', 'Pesan', '', 'textarea', 'Gunakan {nama} untuk nama kontak. Kalimat berhenti langganan ditambahkan otomatis.', 4) +
          '<div class="grid2">' + fldA('segmen', 'Sasaran Segmen', '', 'select', '', [['', 'Semua kontak']].concat(Object.keys(c.segmen).map(function (s) { return [s, s + ' (' + c.segmen[s] + ')']; }))) + fldA('tag', 'Sasaran Tag', '', 'select', '', [['', 'Semua tag']].concat(Object.keys(c.tag).map(function (s) { return [s, s]; }))) + '</div>' +
          '<p class="small" id="blastPratinjau">' + ikon('users', 'xs') + ' Menghitung penerima…</p><div class="pemberitahuan info">' + ikon('shield', 'sm') + '<span>Kontak <b>opt-out</b> dan nomor <b>tidak terdaftar WA</b> otomatis dikecualikan. Pesan dikirim bertahap per batch dengan jeda acak agar nomor tidak diblokir.</span></div>' +
          '<button class="btn btn-emas" type="submit" id="bBlast"' + (c.waAktif ? '' : ' disabled') + '>' + ikon('send', 'sm') + 'Mulai Blast</button>' + (c.waAktif ? '' : '<p class="tiny muted">Aktifkan WhatsApp di Pengaturan terlebih dahulu.</p>') + '</form>' : '') +
          '<section class="bagian"><div class="bagian-h"><h2 style="font-size:16px">Riwayat Blast</h2></div>' + (bl.length ? '<div class="kartu-baris">' + bl.map(function (b) {
            var pr = b.total ? Math.round((+b.terkirim + +b.gagal) / b.total * 100) : 0;
            return '<div class="kb" style="cursor:default"><div class="a"><b style="color:var(--primary)">' + e(b.judul) + '</b>' + pill(b.status) + '</div><div class="b2">' + tglJam(b.dibuat_pada) + ' · ' + e(b.dibuat_oleh) + ' · batch ' + b.ukuran_batch + ', jeda ' + b.jeda_detik + ' dtk</div><div class="progres-batang"><i style="width:' + pr + '%"></i></div><div class="b2">' + b.terkirim + ' terkirim · ' + b.gagal + ' gagal · dari ' + b.total + '</div>' +
              (b.status === 'Berjalan' && kel ? '<button class="btn btn-merah kecil" type="button" data-henti="' + e(b.id) + '">' + ikon('square', 'xs') + 'Hentikan</button>' : '') + '</div>';
          }).join('') + '</div>' : '<p class="muted small">Belum ada blast.</p>') + '</section>';
      } else {
        isi = '<div class="stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin-bottom:14px">' + ['Antri', 'Proses', 'Terkirim', 'Gagal', 'Batal'].map(function (s) { return '<div class="stat ' + { Antri: 'emas', Proses: 'biru', Terkirim: 'hijau', Gagal: '', Batal: 'abu' }[s] + '"><span class="k">' + s + '</span><b>' + (an.hitung[s] || 0) + '</b></div>'; }).join('') + '</div>' +
          (an.hitung.Gagal && kel ? '<button class="btn btn-lembut kecil" type="button" data-ulang-gagal style="margin-bottom:12px">' + ikon('rotate-cw', 'xs') + 'Kirim ulang semua yang gagal</button>' : '') +
          tabel(ctx, { st: st, baris: an.baris, id: 'ant', kolom: [{ k: 'dibuat', label: 'Waktu', render: function (r) { return tglJam(r.dibuat); } }, { k: 'kanal', label: 'Kanal' }, { k: 'tujuan', label: 'Tujuan', kelas: 'mono' }, { k: 'event', label: 'Kejadian' },
            { k: 'pesan', label: 'Pesan', render: function (r) { return '<span class="small">' + e((r.subjek ? r.subjek + ' — ' : '') + r.pesan) + '</span>'; } }, { k: 'status', label: 'Status', render: function (r) { return pill(r.status) + (r.respon && r.status !== 'Terkirim' ? '<span class="sub">' + e(r.respon) + '</span>' : ''); } }],
            kartu: function (r) { return '<div class="a"><b style="color:var(--primary)">' + e(r.kanal + ' · ' + r.event) + '</b>' + pill(r.status) + '</div><div class="b2">' + e(r.tujuan) + ' · ' + tglJam(r.dibuat) + '</div><div class="b2">' + e(r.pesan) + '</div>'; } });
      }
      ctx.el.innerHTML = status + tabs + isi;
      pasangSaring(ctx, st); fokusCari(ctx, st);
      ctx.on('click', '[data-tab-crm]', function (ev, b) { st.tab = b.getAttribute('data-tab-crm'); st.hal = 1; Router.tampilkan({ diam: true }); });
      var segar = [['crm.list', {}], ['blast.list', {}], ['notif.antrean', {}]];
      ctx.on('click', '[data-crm]', function (ev, b) {
        var a = b.getAttribute('data-crm');
        if (a === 'tambah') return formKontak(null);
        tombolMemuat(b, true);
        tulis(a === 'sync' ? 'crm.sync' : 'crm.cekWA', {}, segar).then(function (r) { toast(a === 'sync' ? r.baru + ' kontak baru, ' + r.diperbarui + ' diperbarui.' : r.dicek ? r.dicek + ' nomor dicek, ' + r.terdaftar + ' terdaftar WA.' : 'Semua nomor sudah dicek.', 'ok'); }).catch(function (x) { tombolMemuat(b, false); toast(x.message, 'gagal'); });
      });
      ctx.on('click', '[data-henti]', function (ev, b) { konfirmasi('Hentikan blast?', 'Pesan yang belum terkirim dibatalkan.', { ya: 'Hentikan', bahaya: true }).then(function (r) { if (r) return tulis('blast.hentikan', { id: b.getAttribute('data-henti') }, segar, 'Blast dihentikan.'); }).catch(function (x) { toast(x.message, 'gagal'); }); });
      ctx.on('click', '[data-ulang-gagal]', function () { tulis('notif.ulang', {}, segar).then(function (r) { toast(r.diulang + ' pesan dijadwalkan ulang.', 'ok'); }).catch(function (x) { toast(x.message, 'gagal'); }); });
      var fb = $('#fBlast', ctx.el);
      if (fb) {
        var pratinjau = debounce(function () { var d = bacaForm(fb); Q('blast.pratinjau', { filter: { segmen: d.segmen, tag: d.tag } }, { ttl: 5000 }).then(function (p) { var el = $('#blastPratinjau'); if (el) el.innerHTML = ikon('users', 'xs') + ' <b>' + p.total + '</b> penerima' + (p.contoh.length ? ' · mis. ' + e(p.contoh.map(function (x) { return x.nama; }).join(', ')) : ''); }).catch(function () { }); }, 250);
        fb.addEventListener('change', pratinjau); pratinjau();
        fb.addEventListener('submit', function (ev) {
          ev.preventDefault(); var d = bacaForm(fb), er = {};
          if (d.judul.length < 3) er.judul = 'Judul wajib diisi.'; if (d.pesan.length < 10) er.pesan = 'Pesan minimal 10 karakter.';
          if (Object.keys(er).length) return tampilGalat(fb, er);
          konfirmasi('Mulai blast WhatsApp?', $('#blastPratinjau').textContent + '. Pengiriman berjalan bertahap di server walau halaman ditutup.', { ya: 'Mulai Blast' }).then(function (r) {
            if (!r) return; var b = $('#bBlast', fb); tombolMemuat(b, true);
            return tulis('blast.buat', { judul: d.judul, pesan: d.pesan, ukuran_batch: +d.ukuran_batch, jeda_detik: +d.jeda_detik, filter: { segmen: d.segmen, tag: d.tag } }, segar).then(function (x) { toast('Blast dimulai untuk ' + x.total + ' kontak.', 'ok'); });
          }).catch(function (x) { tombolMemuat($('#bBlast', fb), false); if (x.fields) tampilGalat(fb, x.fields, x.message); else toast(x.message, 'gagal'); });
        });
      }
    });
  }
});
function formKontak(x) {
  var kel = boleh('crm.kelola'), baru = !x; x = x || {};
  var m = formModal({ judul: baru ? 'Tambah Kontak' : x.nama, eyebrow: baru ? 'CRM' : x.no_wa, tanpaSimpan: !kel,
    isi: '<fieldset style="border:0;padding:0;margin:0;display:grid;gap:14px"' + (kel ? '' : ' disabled') + '><div class="grid2">' + fldA('nama', 'Nama', x.nama) + (baru ? fldA('no_wa', 'WhatsApp', '', 'tel') + fldA('email', 'Email', '', 'email') + fldA('segmen', 'Segmen', 'Manual') : fldA('segmen', 'Segmen', x.segmen)) + fldA('tag', 'Tag', x.tag, 'text', 'Pisahkan dengan koma, mis. VIP, Alumni') + '</div>' +
      fldA('catatan', 'Catatan', x.catatan, 'textarea', '', 2) + (baru ? '' : '<label class="cek"><input type="checkbox" name="opt_out"' + (x.opt_out ? ' checked' : '') + '><span><b>Opt-out</b> — jangan kirim blast/promosi ke kontak ini</span></label>') + '</fieldset>' +
      (baru ? '' : '<div class="kartu tepi"><div class="bagian-h"><h3 style="font-size:14.5px">Riwayat Interaksi</h3>' + (kel ? '<button type="button" class="btn btn-teks kecil" data-int-baru>' + ikon('plus', 'xs') + 'Catat</button>' : '') + '</div><div class="log-list" id="intList"><p class="small muted">Memuat…</p></div></div>'),
    siap: function (mm) {
      if (baru) return;
      var muat = function () { Q('crm.interaksi', { id: x.id }, { ttl: 0 }).then(function (rows) { var el = $('#intList', mm.el); if (el) el.innerHTML = rows.length ? rows.map(function (i) { return '<div class="lg"><i></i><div><b>' + e(i.kanal + ' · ' + i.arah) + '</b><span>' + e(i.ringkasan) + '</span><br><span>' + tglJam(i.tanggal) + ' · ' + e(i.oleh) + '</span></div></div>'; }).join('') : '<p class="small muted">Belum ada interaksi.</p>'; }); };
      muat();
      mm.el.addEventListener('click', function (ev) {
        if (!ev.target.closest('[data-int-baru]')) return;
        konfirmasi('Catat interaksi', 'Mis. telepon, kunjungan, atau balasan WA dari kontak ini.', { catatan: 'Ringkasan', wajib: true, ya: 'Simpan' }).then(function (r) { if (r) return T('crm.catat', { id_kontak: x.id, kanal: 'Manual', ringkasan: r.catatan }).then(function () { toast('Interaksi dicatat.', 'ok'); muat(); }); }).catch(function (er) { toast(er.message, 'gagal'); });
      });
    },
    kirim: function (d) { var k = baru ? d : { id: x.id, nama: d.nama, segmen: d.segmen, tag: d.tag, catatan: d.catatan, opt_out: d.opt_out }; return tulis('crm.simpan', { kontak: k }, [['crm.list', {}]], 'Kontak tersimpan.'); } });
  return m;
}

/* =====================================================================
 * MASTER LAYANAN & SKEMA BNSP (super_admin)
 * ===================================================================== */
var PILIHAN_IKON = ['book-open', 'calculator', 'flask-conical', 'globe', 'languages', 'mic', 'pen-line', 'code-xml', 'users', 'palette', 'presentation', 'megaphone', 'handshake', 'file-text', 'chef-hat', 'tree-palm', 'trending-up', 'sprout', 'messages-square', 'scale', 'settings', 'users-round', 'compass', 'tent-tree', 'music', 'brain', 'atom', 'landmark', 'camera', 'dumbbell', 'heart-pulse', 'briefcase', 'graduation-cap', 'lightbulb', 'rocket', 'store'];
adminHal('admin/master', { id: 'adminMaster', izin: 'master.kelola', judul: 'Master Data Layanan', kerangka: 'tabel',
  muat: function () { return [['master.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('master.list', {}).then(function (d) {
      var namaKat = {}; d.kategori.forEach(function (k) { namaKat[k.kode] = k.judul; });
      var f = d.layanan.filter(function (l) { return (!st.kat || l.kategori === st.kat) && cariTeks(l, st.cari, ['kode', 'judul', 'sub_kategori']); });
      ctx.el.innerHTML = '<section class="kartu"><div class="bagian-h"><div><h2 style="font-size:16px">Layanan & Skema BNSP</h2><p class="small muted">Kelola tarif dan status aktif layanan tanpa mengubah kode</p></div><button class="btn btn-emas kecil" type="button" data-layanan-baru>' + ikon('plus', 'xs') + 'Tambah Layanan</button></div>' +
        '<div class="alat">' + kotakCari(st, 'Cari kode atau judul…') + pilihan('kat', 'Semua Kategori', d.kategori.map(function (k) { return [k.kode, k.judul]; }), st.kat) + '</div></section><div style="height:12px"></div>' +
        tabel(ctx, { st: st, baris: f, id: 'lay', klik: function (l) { formLayanan(l, d); },
          kolom: [{ k: 'kode', label: 'Kode', kelas: 'kode' }, { k: 'kategori', label: 'Kategori', render: function (l) { return e(namaKat[l.kategori] || l.kategori) + (l.sub_kategori ? '<span class="sub">' + e(l.sub_kategori) + '</span>' : ''); } },
            { k: 'judul', label: 'Judul Program', render: function (l) { return '<span style="display:flex;gap:8px;align-items:center">' + ikon(l.ikon || 'book-open', 'sm') + e(l.judul) + '</span>'; } }, { k: 'jenis_aksi', label: 'Aksi' },
            { k: 'harga', label: 'Harga', render: function (l) { return +l.harga ? rp(l.harga) + (l.satuan_harga ? ' / ' + e(l.satuan_harga) : '') : '<span class="muted">' + e(l.satuan_harga || '-') + '</span>'; } },
            { k: 'aktif', label: 'Aktif', render: function (l) { return /^(YA|TRUE|1)$/i.test(l.aktif) ? pill('aktif', 'Aktif') : pill('nonaktif', 'Nonaktif'); } }],
          kartu: function (l) { return '<div class="a"><b class="mono" style="color:var(--primary);font-size:13px">' + e(l.kode) + '</b>' + (/^(YA|TRUE|1)$/i.test(l.aktif) ? pill('aktif', 'Aktif') : pill('nonaktif', 'Nonaktif')) + '</div><b style="color:var(--primary)">' + e(l.judul) + '</b><div class="b2">' + e(namaKat[l.kategori] || l.kategori) + ' · ' + (+l.harga ? rp(l.harga) + ' / ' + e(l.satuan_harga) : e(l.satuan_harga)) + '</div>'; } }) +
        '<section class="kartu bagian"><div class="bagian-h"><div><h2 style="font-size:16px">Skema Sertikom BNSP RI</h2><p class="small muted">Unit kompetensi, syarat, dan jadwal uji yang tampil di modal skema</p></div><button class="btn btn-emas kecil" type="button" data-skema-baru>' + ikon('plus', 'xs') + 'Tambah Skema</button></div><div class="daftar">' +
        d.skema.map(function (s, i) { return '<div class="kb" data-skema="' + i + '" style="box-shadow:none;border:1px solid var(--outline)"><div class="a"><b style="color:var(--primary)">' + e(s.nama_skema) + (s.level ? ' · ' + e(s.level) : '') + '</b>' + (/^(YA|TRUE|1)$/i.test(s.aktif) ? pill('aktif', 'Aktif') : pill('nonaktif', 'Nonaktif')) + '</div><div class="b2 mono">' + e(s.kode) + '</div><div class="b2">Jadwal uji: ' + (String(s.jadwal_uji || '').split(/\s*,\s*/).filter(String).map(tgl).join(', ') || '-') + ' · ' + rp(s.biaya) + '</div></div>'; }).join('') + '</div></section>';
      pasangSaring(ctx, st); fokusCari(ctx, st);
      ctx.on('click', '[data-layanan-baru]', function () { formLayanan(null, d); });
      ctx.on('click', '[data-skema-baru]', function () { formSkema(null); });
      ctx.on('click', '[data-skema]', function (ev, b) { formSkema(d.skema[+b.getAttribute('data-skema')]); });
    });
  }
});
function formLayanan(l, d) {
  var baru = !l; l = l || { aktif: 'YA', kategori: 'basic', jenis_aksi: 'booking_form', ikon: 'book-open' };
  formModal({ judul: baru ? 'Tambah Layanan' : l.judul, eyebrow: baru ? 'Master Layanan' : l.kode, lebar: true,
    isi: '<div class="grid2">' + (baru ? fldA('kode', 'Kode (unik)', '', 'text', 'mis. MPL-FIS') : '<input type="hidden" name="kode" value="' + e(l.kode) + '">') + fldA('judul', 'Judul Program', l.judul) +
      fldA('kategori', 'Kategori', l.kategori, 'select', '', d.kategori.map(function (k) { return [k.kode, k.judul]; })) + fldA('sub_kategori', 'Sub-kategori', l.sub_kategori, 'text', 'mis. Sertikom BNSP RI') +
      fldA('jenis_aksi', 'Jenis Aksi / Formulir', l.jenis_aksi, 'select', '', [['booking_form', 'Booking (direktori + jadwal)'], ['scheme_modal', 'Modal skema BNSP'], ['event_form', 'Pendaftaran seminar/workshop'], ['consult_form', 'Permintaan konsultasi'], ['proposal_request', 'Custom Proposal Request'], ['mitra_form', 'Pendaftaran mitra']]) +
      fldA('label_cta', 'Label Tombol', l.label_cta) + fldA('harga', 'Harga (Rp)', l.harga, 'number', '0 = sesuai kebutuhan/proposal') + fldA('satuan_harga', 'Satuan Harga', l.satuan_harga, 'text', 'sesi / peserta / bulan') +
      fldA('subjudul', 'Subjudul', l.subjudul) + fldA('urutan', 'Urutan Tampil', l.urutan, 'number') + '</div>' + fldA('deskripsi', 'Deskripsi', l.deskripsi, 'textarea', '', 3) +
      '<div class="field"><span class="label">Ikon</span><div class="ubin-grid" style="grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:6px">' + PILIHAN_IKON.map(function (n) { return '<button type="button" class="ubin" style="min-height:52px;padding:8px;' + (n === l.ikon ? 'border-color:var(--accent);background:var(--unread)' : '') + '" data-ikon="' + n + '" title="' + n + '" aria-label="' + n + '">' + ikon(n) + '</button>'; }).join('') + '</div><input type="hidden" name="ikon" value="' + e(l.ikon) + '"></div>' +
      '<label class="cek"><input type="checkbox" name="aktif"' + (/^(YA|TRUE|1)$/i.test(l.aktif) ? ' checked' : '') + '><span>Aktif — tampil di katalog publik</span></label>',
    siap: function (m) { m.el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-ikon]'); if (!b) return; $$('[data-ikon]', m.el).forEach(function (x) { x.style.borderColor = x === b ? 'var(--accent)' : ''; x.style.background = x === b ? 'var(--unread)' : ''; }); $('[name=ikon]', m.el).value = b.getAttribute('data-ikon'); }); },
    kirim: function (x) { return tulis('layanan.simpan', { layanan: x, baru: baru }, [['master.list', {}]], 'Layanan tersimpan.').then(function () { Data.basiSemua(); }); } });
}
function formSkema(s) {
  var baru = !s; s = s || { aktif: 'YA' };
  formModal({ judul: baru ? 'Tambah Skema BNSP' : s.nama_skema, eyebrow: 'Skema Sertikom BNSP RI', lebar: true,
    isi: '<div class="grid2">' + (baru ? fldA('kode', 'Kode (sama dengan kode layanan)', '', 'text', 'mis. BNSP-TOT') : '<input type="hidden" name="kode" value="' + e(s.kode) + '">') + fldA('nama_skema', 'Nama Skema', s.nama_skema) + fldA('level', 'Level', s.level) + fldA('biaya', 'Biaya (Rp)', s.biaya, 'number') + '</div>' +
      fldA('unit_kompetensi', 'Unit Kompetensi', s.unit_kompetensi, 'textarea', 'Satu unit per baris', 4) + fldA('syarat_peserta', 'Syarat Peserta', s.syarat_peserta, 'textarea', '', 3) +
      fldA('jadwal_uji', 'Jadwal Uji', s.jadwal_uji, 'text', 'Format yyyy-mm-dd, pisahkan koma. Tanggal lewat otomatis disembunyikan.') + '<label class="cek"><input type="checkbox" name="aktif"' + (/^(YA|TRUE|1)$/i.test(s.aktif) ? ' checked' : '') + '><span>Aktif</span></label>' +
      (baru ? '<div class="pemberitahuan info">' + ikon('info', 'sm') + '<span>Agar tampil sebagai tile, buat juga Layanan dengan kode yang sama, kategori Profesional, dan jenis aksi "Modal skema BNSP".</span></div>' : ''),
    kirim: function (x) { return tulis('skema.simpan', { skema: x }, [['master.list', {}]], 'Skema tersimpan.').then(function () { Data.basiSemua(); }); } });
}

/* =====================================================================
 * AKUN ADMIN (super_admin)
 * ===================================================================== */
adminHal('admin/akun', { id: 'adminAkun', izin: 'akun.kelola', judul: 'Akun Admin', kerangka: 'tabel',
  muat: function () { return [['akun.list', {}]]; },
  render: function (ctx) {
    return Q('akun.list', {}).then(function (rows) {
      var peran = Sesi.boot.peran;
      ctx.el.innerHTML = '<section class="kartu"><div class="bagian-h"><div><h2 style="font-size:16px">Akun Admin (Role-Based Access)</h2><p class="small muted">Akses ditentukan kolom role & status di sheet Admin. Perubahan peran langsung mengakhiri sesi lama.</p></div><button class="btn btn-emas kecil" type="button" data-akun-baru>' + ikon('user-plus', 'xs') + 'Tambah Admin</button></div></section><div style="height:12px"></div>' +
        tabel(ctx, { st: ctx.st, baris: rows, klik: function (a) { formAkun(a); },
          kolom: [{ k: 'nama', label: 'Nama', render: function (a) { return '<b style="color:var(--primary)">' + e(a.nama) + '</b>' + (a.email === Sesi.me.email ? ' <span class="lencana navy">Anda</span>' : ''); } }, { k: 'email', label: 'Email Google' },
            { k: 'role', label: 'Role', render: function (a) { return '<span class="lencana ' + (a.role === 'super_admin' ? '' : 'navy') + '">' + e(peran[a.role] || a.role) + '</span>'; } }, { k: 'status', label: 'Status', render: function (a) { return pill(String(a.status).toLowerCase(), String(a.status).toLowerCase() === 'aktif' ? 'Aktif' : 'Nonaktif'); } },
            { k: 'login_terakhir', label: 'Login Terakhir', render: function (a) { return a.login_terakhir ? tglJam(a.login_terakhir) : '<span class="muted small">belum pernah</span>'; } }],
          kartu: function (a) { return '<div class="a"><b style="color:var(--primary)">' + e(a.nama) + '</b>' + pill(String(a.status).toLowerCase(), String(a.status).toLowerCase() === 'aktif' ? 'Aktif' : 'Nonaktif') + '</div><div class="b2">' + e(a.email) + '</div><div class="b2">' + e(peran[a.role] || a.role) + '</div>'; } });
      ctx.on('click', '[data-akun-baru]', function () { formAkun(null); });
    });
  }
});
function formAkun(a) {
  var baru = !a; a = a || { role: 'admin', status: 'aktif' };
  var peran = Sesi.boot.peran;
  formModal({ judul: baru ? 'Tambah Admin' : a.nama, eyebrow: 'Akun Admin',
    isi: (baru ? fldA('email', 'Email Google', '', 'email', 'Akun Google yang dipakai untuk login') : '<input type="hidden" name="email" value="' + e(a.email) + '"><p class="small muted">' + e(a.email) + '</p>') + fldA('nama', 'Nama', a.nama) +
      fldA('role', 'Role', a.role, 'select', '', Object.keys(peran).map(function (k) { return [k, peran[k]]; })) + fldA('status', 'Status', String(a.status).toLowerCase(), 'select', '', [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif (ditolak walau email terdaftar)']]) +
      '<div class="pemberitahuan info">' + ikon('info', 'sm') + '<span><b>Super Admin</b>: semua hak · <b>Admin</b>: proses pengajuan, tutor, invoice · <b>Admin QC</b>: validasi pengajuan · <b>Marketing</b>: lihat & unduh laporan (kontak disamarkan), CRM.</span></div>',
    validasi: function (d) { return baru && !emailValid(d.email) ? { email: 'Email tidak valid.' } : (d.nama.length < 2 ? { nama: 'Nama wajib diisi.' } : null); },
    kirim: function (d) { return tulis('akun.simpan', d, [['akun.list', {}]], 'Akun tersimpan.'); } });
}

/* =====================================================================
 * LOG PERUBAHAN
 * ===================================================================== */
adminHal('admin/log', { id: 'adminLog', izin: 'log.lihat', judul: 'Log Perubahan', kerangka: 'tabel',
  muat: function () { return [['log.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('log.list', {}).then(function (rows) {
      var aksi = {}; rows.forEach(function (r) { aksi[r.aksi] = 1; });
      var f = rows.filter(function (r) { return (!st.aksi || r.aksi === st.aksi) && cariTeks(r, st.cari, ['email_pelaku', 'id_objek', 'aksi', 'nilai_baru']); });
      ctx.el.innerHTML = '<div class="alat">' + kotakCari(st, 'Cari pelaku, objek, nilai…') + pilihan('aksi', 'Semua Aksi', Object.keys(aksi).sort(), st.aksi) + (boleh('log.ekspor') ? tombolUnduh() : '<span class="small muted">' + ikon('eye', 'xs') + ' Lihat saja</span>') + '</div><div style="height:12px"></div>' +
        tabel(ctx, { st: st, baris: f, kolom: [{ k: 'waktu', label: 'Waktu', render: function (r) { return '<span class="small">' + tglJam(r.waktu) + '</span>'; } }, { k: 'email_pelaku', label: 'Pelaku', render: function (r) { return e(r.email_pelaku) + '<span class="sub">' + e(r.role_pelaku) + '</span>'; } },
          { k: 'aksi', label: 'Aksi', render: function (r) { return '<span class="lencana navy">' + e(r.aksi) + '</span>'; } }, { k: 'id_objek', label: 'Objek', render: function (r) { return /^EMP-/.test(r.id_objek) ? '<a class="mono small" href="#/admin/pengajuan/' + e(r.id_objek) + '">' + e(r.id_objek) + '</a>' : '<span class="mono small">' + e(r.id_objek) + '</span>'; } },
          { k: 'nilai_lama', label: 'Nilai Lama', render: function (r) { return '<code class="tiny" style="word-break:break-all">' + e(r.nilai_lama) + '</code>'; } }, { k: 'nilai_baru', label: 'Nilai Baru', render: function (r) { return '<code class="tiny" style="word-break:break-all">' + e(r.nilai_baru) + '</code>'; } }],
          kartu: function (r) { return '<div class="a"><span class="lencana navy">' + e(r.aksi) + '</span><span class="tiny muted">' + tglJam(r.waktu) + '</span></div><div class="b2">' + e(r.email_pelaku) + ' · <span class="mono">' + e(r.id_objek) + '</span></div><div class="b2"><code class="tiny" style="word-break:break-all">' + e(r.nilai_baru) + '</code></div>'; } });
      pasangSaring(ctx, st); fokusCari(ctx, st);
      if (boleh('log.ekspor')) unduh(ctx, 'Log Perubahan', [['waktu', 'Waktu'], ['email_pelaku', 'Pelaku'], ['role_pelaku', 'Peran'], ['aksi', 'Aksi'], ['id_objek', 'Objek'], ['nilai_lama', 'Nilai Lama'], ['nilai_baru', 'Nilai Baru']], function () { return f; }, Sesi.boot.me.peran);
    });
  }
});

/* =====================================================================
 * LAPORAN (kolom sesuai hak peran — disiapkan server)
 * ===================================================================== */
adminHal('admin/laporan', { id: 'adminLaporan', izin: 'laporan.unduh', judul: 'Laporan', kerangka: 'tabel',
  render: function (ctx) {
    var st = ctx.st, jenis = [['pengajuan', 'Pengajuan', 'pengajuan.lihat'], ['invoice', 'Invoice & Pembayaran', 'invoice.lihat'], ['tutor', 'Data Tutor', 'tutor.lihat'], ['log', 'Log Perubahan', 'log.ekspor']].filter(function (j) { return boleh(j[2]); });
    st.jenis = st.jenis || jenis[0][0];
    var p = { jenis: st.jenis, dari: st.dari || '', sampai: st.sampai || '' };
    return Q('laporan.data', p).then(function (d) {
      ctx.el.innerHTML = '<section class="kartu"><h2 style="font-size:16px;margin-bottom:12px">Unduh Laporan</h2><div class="alat">' + pilihan('jenis', 'Jenis laporan', jenis.map(function (j) { return [j[0], j[1]]; }), st.jenis).replace('<option value="">Jenis laporan</option>', '') +
        '<input type="date" data-saring-admin="dari" value="' + e(st.dari || '') + '" aria-label="Dari tanggal"><input type="date" data-saring-admin="sampai" value="' + e(st.sampai || '') + '" aria-label="Sampai tanggal">' + tombolUnduh() + '</div>' +
        '<p class="small muted" style="margin-top:10px">' + d.baris.length + ' baris · kolom disesuaikan dengan hak peran ' + e(Sesi.boot.me.peran) + (Sesi.boot.me.role === 'marketing' ? ' (kontak klien disamarkan)' : '') + '</p></section><div style="height:12px"></div>' +
        tabel(ctx, { st: st, baris: d.baris, per: 10, kolom: d.kolom.map(function (c) { return { k: c[0], label: c[1], render: typeof d.baris[0] === 'object' && typeof (d.baris[0] || {})[c[0]] === 'number' ? function (r) { return rp(r[c[0]]); } : null }; }) });
      pasangSaring(ctx, st);
      unduh(ctx, d.judul, d.kolom, d.baris, Sesi.boot.me.peran + (st.dari || st.sampai ? ' · periode ' + (st.dari ? tgl(st.dari) : '…') + ' – ' + (st.sampai ? tgl(st.sampai) : '…') : ''));
    });
  }
});

/* =====================================================================
 * PENGATURAN (super_admin): umum, login Google, WA & email, keamanan,
 * migrasi data, info sistem
 * ===================================================================== */
adminHal('admin/setelan', { id: 'adminSetelan', izin: 'setelan.kelola', judul: 'Pengaturan',
  muat: function () { return [['setelan.get', {}]]; },
  render: function (ctx) {
    var st = ctx.st; st.tab = ctx.q.tab || st.tab || 'umum';
    return Q('setelan.get', {}).then(function (s) {
      var tabs = [['umum', 'Umum'], ['google', 'Login Google'], ['notif', 'WhatsApp & Email'], ['keamanan', 'Keamanan'], ['migrasi', 'Migrasi Data'], ['sistem', 'Info Sistem']];
      var isi = '';
      if (st.tab === 'umum') {
        isi = '<form class="kelompok" id="fUmum" novalidate>' + ['NAMA_INSTITUSI', 'HERO_JUDUL', 'HERO_SUB', 'TAGLINE', 'WA_HEAD_OFFICE', 'EMAIL_HEAD_OFFICE', 'EMAIL_ADMIN_NOTIF', 'JAM_LAYANAN', 'KOTA_LAYANAN', 'REKENING_BAYAR', 'BIAYA_ADMIN_DEFAULT', 'JATUH_TEMPO_HARI', 'APP_URL'].map(function (k) {
          return fldA(k, k.replace(/_/g, ' ').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }), s.nilai[k].nilai, /HARI|BIAYA/.test(k) ? 'number' : 'text', s.nilai[k].ket);
        }).join('') + fldA('SYARAT_KETENTUAN', 'Syarat & ketentuan', s.nilai.SYARAT_KETENTUAN.nilai, 'textarea', '', 5) + '<button class="btn btn-navy" type="submit">' + ikon('save', 'sm') + 'Simpan Pengaturan</button></form>';
      } else if (st.tab === 'google') {
        isi = '<form class="kelompok" id="fCid" novalidate><h3>' + ikon('key-round', 'sm') + 'Google Client ID</h3><p class="small muted">Diperlukan agar admin bisa masuk dengan akun Google. Buat di Google Cloud Console → Clients → Web application, lalu tambahkan alamat situs di <b>Authorized JavaScript origins</b>.</p>' +
          fldA('nilai', 'Client ID', s.rahasia.GOOGLE_CLIENT_ID.nilai || '', 'text', 'Berakhiran .apps.googleusercontent.com') + '<p class="small">Origin situs ini: <code>' + e(location.origin) + '</code> <button type="button" class="btn btn-teks kecil" data-salin-origin>' + ikon('copy', 'xs') + 'Salin</button></p><button class="btn btn-navy" type="submit">' + ikon('save', 'sm') + 'Simpan Client ID</button></form>';
      } else if (st.tab === 'notif') {
        isi = '<form class="kelompok" id="fNotif" novalidate><h3>' + ikon('message-circle', 'sm') + 'WhatsApp (Fonnte)</h3>' +
          '<div class="field"><label for="tok">Token Fonnte</label><input id="tok" name="token" type="password" autocomplete="off" placeholder="' + (s.rahasia.FONNTE_TOKEN.ada ? 'Tersimpan: ' + e(s.rahasia.FONNTE_TOKEN.samar) + ' — kosongkan bila tidak diubah' : 'Tempel token dari dashboard Fonnte') + '"><span class="bantu">Disimpan di Script Properties, tidak pernah tampil utuh. Tulis __HAPUS__ untuk menghapus.</span></div>' +
          '<div class="baris-saklar"><span><b>Saklar utama WhatsApp</b></span><label class="saklar"><input type="checkbox" name="NOTIF_WA_AKTIF"' + (s.nilai.NOTIF_WA_AKTIF.nilai === 'on' ? ' checked' : '') + '><span></span></label></div>' +
          '<div class="baris-saklar"><span><b>Saklar utama Email</b></span><label class="saklar"><input type="checkbox" name="NOTIF_EMAIL_AKTIF"' + (s.nilai.NOTIF_EMAIL_AKTIF.nilai === 'on' ? ' checked' : '') + '><span></span></label></div>' +
          '<h3 style="margin-top:6px">Matriks per kejadian</h3><div class="tabel-gulir"><table class="tabel"><thead><tr><th>Kejadian</th><th>WA</th><th>Email</th></tr></thead><tbody>' + s.events.map(function (ev) {
            var m = s.matriks[ev.kode] || {};
            return '<tr class="tanpa-klik"><td>' + e(ev.label) + '</td><td>' + (ev.admin ? '<span class="muted small">-</span>' : '<label class="saklar"><input type="checkbox" name="wa_' + ev.kode + '"' + (m.wa ? ' checked' : '') + '><span></span></label>') + '</td><td><label class="saklar"><input type="checkbox" name="em_' + ev.kode + '"' + (m.email ? ' checked' : '') + '><span></span></label></td></tr>';
          }).join('') + '</tbody></table></div><button class="btn btn-navy" type="submit">' + ikon('save', 'sm') + 'Simpan</button></form>' +
          '<form class="kelompok bagian" id="fTes" novalidate><h3>' + ikon('send', 'sm') + 'Tes kirim WhatsApp</h3>' + fldA('nomor', 'Nomor tujuan', '', 'tel') + '<button class="btn btn-lembut" type="submit">Kirim Pesan Tes</button></form>';
      } else if (st.tab === 'keamanan') {
        isi = '<form class="kelompok" id="fDar" novalidate><h3>' + ikon('shield', 'sm') + 'Ganti sandi akses darurat</h3><p class="small muted">Dipakai bila login Google bermasalah. Sandi disimpan sebagai hash + salt di Script Properties. Semua sesi darurat lama berakhir.</p>' +
          fldA('baru', 'Sandi baru', '', 'password', 'Minimal 10 karakter, kombinasi huruf & angka') + fldA('ulang', 'Ulangi sandi', '', 'password') + '<button class="btn btn-navy" type="submit">' + ikon('key-round', 'sm') + 'Ganti Sandi Darurat</button></form>' +
          '<div class="kartu tepi bagian"><h3 style="font-size:15px;margin-bottom:8px">Fungsi perawatan di editor Apps Script</h3><ul class="small" style="margin:0;padding-left:18px;display:grid;gap:4px"><li><code>resetAksesDarurat</code> — bila sandi darurat hilang</li><li><code>rotasiSecretSesi</code> — akhiri semua sesi login</li><li><code>bersihkanCache</code> — setelah mengedit data langsung di Sheets</li><li><code>arsipkanPengajuan</code> — arsip tahunan pengajuan selesai/batal</li><li><code>hapusDataContoh</code> — hapus tutor contoh</li></ul></div>';
      } else if (st.tab === 'migrasi') {
        isi = '<form class="kelompok" id="fMig" novalidate><h3>' + ikon('database', 'sm') + 'Impor dari spreadsheet lama</h3><p class="small muted">Spreadsheet lama <b>hanya dibaca</b>. Data dicocokkan berdasarkan nama kolom, aman dijalankan berulang (upsert), dan keputusan baru di aplikasi ini (peran/status admin, status pengajuan) tidak ditimpa. Akun admin lama masuk sebagai nonaktif.</p>' +
          fldA('sumber', 'URL atau ID spreadsheet lama', st.sumber || '', 'text', 'Harus milik akun Google yang sama dengan pemilik Apps Script') + '<button class="btn btn-lembut" type="submit">' + ikon('scan-search', 'sm') + 'Pindai (tanpa menulis)</button></form><div id="hasilMig"></div>';
      } else {
        isi = '<div class="kartu"><dl class="baris-info"><div><dt>Versi backend</dt><dd>' + e(s.versi) + '</dd></div><div><dt>Versi frontend</dt><dd>' + VERSI_APP + '</dd></div><div><dt>Waktu respons terakhir</dt><dd>' + API.lastMs + ' ms</dd></div><div><dt>Pemicu aktif</dt><dd>' + e(s.pemicu.join(', ') || '-') + '</dd></div>' +
          '<div><dt>Database</dt><dd><a href="' + e(s.spreadsheetUrl) + '" target="_blank" rel="noopener">Buka Google Sheets ' + ikon('external-link', 'xs') + '</a></dd></div><div><dt>Mode</dt><dd>' + (DEMO ? 'Demo (browser)' : 'Produksi') + '</dd></div></dl></div>' +
          '<div class="pemberitahuan info bagian">' + ikon('info', 'sm') + '<span>Data di-cache di server hingga 1 jam. Bila Anda mengedit langsung di Google Sheets, jalankan <code>bersihkanCache</code> di editor, atau tekan tombol segarkan ' + ikon('rotate-cw', 'xs') + ' di kanan atas.</span></div>';
      }
      ctx.el.innerHTML = '<div class="tab-bar">' + tabs.map(function (t) { return '<button type="button" data-tab-set="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' + isi;
      ctx.on('click', '[data-tab-set]', function (ev, b) { st.tab = b.getAttribute('data-tab-set'); history.replaceState(null, '', '#/admin/setelan?tab=' + st.tab); Router.tampilkan({ diam: true }); });
      ctx.on('click', '[data-salin-origin]', function () { salin(location.origin, 'Origin'); });
      var sub = function (id, fn) { var f = $(id, ctx.el); if (f) f.addEventListener('submit', function (ev) { ev.preventDefault(); var b = $('[type=submit]', f); tombolMemuat(b, true); Promise.resolve(fn(bacaForm(f), f)).catch(function (x) { if (x.fields) tampilGalat(f, x.fields, x.message); else toast(x.message, 'gagal'); }).then(function () { tombolMemuat(b, false); }); }); };
      var seg = [['setelan.get', {}]];
      sub('#fUmum', function (d) { return tulis('setelan.simpan', { nilai: d }, seg, 'Pengaturan tersimpan.').then(function () { Data.basiSemua(); }); });
      sub('#fCid', function (d) { return tulis('rahasia.simpan', { kunci: 'GOOGLE_CLIENT_ID', nilai: d.nilai }, seg, 'Client ID tersimpan.'); });
      sub('#fNotif', function (d) {
        var matriks = {}; s.events.forEach(function (ev) { matriks[ev.kode] = { wa: !!d['wa_' + ev.kode], email: !!d['em_' + ev.kode] }; });
        var p1 = d.token ? T('rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: d.token }) : Promise.resolve();
        return p1.then(function () { return tulis('setelan.simpan', { nilai: { NOTIF_WA_AKTIF: d.NOTIF_WA_AKTIF ? 'on' : 'off', NOTIF_EMAIL_AKTIF: d.NOTIF_EMAIL_AKTIF ? 'on' : 'off' }, matriks: matriks }, seg, 'Pengaturan notifikasi tersimpan.'); });
      });
      sub('#fTes', function (d) { return T('notif.tesWA', { nomor: d.nomor }, { batasMs: 60000 }).then(function (r) { toast(r.terkirim ? 'Pesan tes terkirim.' : 'Pesan masuk antrean; cek menu CRM → Antrean.', 'ok'); }); });
      sub('#fDar', function (d, f) { if (d.baru !== d.ulang) return tampilGalat(f, { ulang: 'Sandi tidak sama.' }); return T('auth.gantiDarurat', { baru: d.baru }).then(function () { toast('Sandi darurat diganti.', 'ok'); f.reset(); }); });
      sub('#fMig', function (d) {
        st.sumber = d.sumber;
        return T('migrasi.pindai', { sumber: d.sumber }, { batasMs: 120000 }).then(function (r) { tampilMigrasi(r, d.sumber); });
      });
    });
  }
});
function tampilMigrasi(r, sumber) {
  var el = $('#hasilMig'); if (!el) return;
  var ada = r.hasil.filter(function (h) { return h.ada; });
  el.innerHTML = '<section class="kartu bagian"><div class="bagian-h"><h2 style="font-size:16px">Hasil pindai: ' + e(r.judul) + '</h2></div><div class="tabel-gulir"><table class="tabel"><thead><tr><th>Tab</th><th>Baris sumber</th><th>Tambah</th><th>Perbarui</th><th>Lewati</th><th></th></tr></thead><tbody>' +
    r.hasil.map(function (h) { return '<tr class="tanpa-klik" data-mig="' + h.tabel + '"><td><b>' + e(h.tabel) + '</b></td>' + (h.ada ? '<td>' + h.sumber + '</td><td>' + h.tambah + '</td><td>' + h.perbarui + '</td><td>' + h.lewati + '</td><td class="st-mig">' + (h.tambah || h.perbarui ? '<span class="pill st-pending_admin">siap</span>' : '<span class="pill st-completed">sama</span>') + '</td>' : '<td colspan="5" class="muted small">tab tidak ada di sumber</td>') + '</tr>'; }).join('') +
    '</tbody></table></div>' + (ada.some(function (h) { return h.tambah || h.perbarui; }) ? '<button class="btn btn-emas" type="button" id="bJalanMig" style="margin-top:12px">' + ikon('play', 'sm') + 'Jalankan Migrasi</button>' : '<p class="small muted" style="margin-top:10px">Tidak ada perubahan untuk diimpor.</p>') + '</section>';
  var b = $('#bJalanMig'); if (!b) return;
  b.onclick = function () {
    konfirmasi('Jalankan migrasi?', 'Data diimpor per tab secara berurutan. Aman diulang (data yang sama dilewati).', { ya: 'Jalankan' }).then(function (ok) {
      if (!ok) return; tombolMemuat(b, true);
      var antre = ada.filter(function (h) { return h.tambah || h.perbarui; }), i = 0;
      var lanjut = function () {
        if (i >= antre.length) { tombolMemuat(b, false); b.remove(); toast('Migrasi selesai.', 'ok'); Data.basiSemua(); return; }
        var h = antre[i++], sel = $('[data-mig="' + h.tabel + '"] .st-mig', el); if (sel) sel.innerHTML = '<span class="pill st-waiting_payment">proses…</span>';
        T('migrasi.jalankan', { sumber: sumber, tabel: h.tabel }, { batasMs: 360000 }).then(function (x) { if (sel) sel.innerHTML = '<span class="pill st-active">+' + x.tambah + ' / ↻' + x.perbarui + '</span>'; lanjut(); })
          .catch(function (x) { if (sel) sel.innerHTML = '<span class="pill st-cancelled">gagal</span>'; toast(h.tabel + ': ' + x.message, 'gagal'); tombolMemuat(b, false); });
      };
      lanjut();
    });
  };
}
