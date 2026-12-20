/* =====================================================================
 * publik.js — Halaman klien (tanpa login): Beranda, Pembelajaran,
 * modal Skema BNSP, Direktori Guru & Trainer, Formulir Pengajuan,
 * Konfirmasi, Notifikasi, Profil, Status, Pembayaran, Kwitansi, Masuk.
 * Nomor telepon tutor tidak pernah diterima dari server publik.
 * ===================================================================== */
'use strict';

var BAWAAN_SET = { NAMA_INSTITUSI: 'Empila Institute', HERO_JUDUL: 'Satu Platform, Semua Terhubung', HERO_SUB: 'Les privat, sertifikasi BNSP, dan pelatihan terkelola langsung oleh Tim Empila.', TAGLINE: 'Learning. Connecting. Growing Together.', KOTA_LAYANAN: 'Bandung, Cimahi, Jakarta, Bogor, Surabaya, Yogyakarta' };
function katalog() {
  return Q('katalog.boot', {}).then(function (k) {
    if (!k._peta) {
      Object.defineProperty(k, '_peta', { value: {}, enumerable: false });
      k.layanan.forEach(function (l) { k._peta[l.kode] = l; });
      k._skema = {}; k.skema.forEach(function (s) { k._skema[s.kode] = s; });
      k._tutor = {}; k.tutor.forEach(function (t) { k._tutor[t.id] = t; });
    }
    return k;
  });
}
function setelan(k, kunci) { var v = k && k.setelan && k.setelan[kunci]; return v || BAWAAN_SET[kunci] || ''; }
function kotaDaftar(k) { return setelan(k, 'KOTA_LAYANAN').split(/\s*,\s*/).filter(String); }
var IKON_NOTIF = { diterima: 'clipboard-check', qc: 'shield-check', tutor: 'user-check', invoice: 'receipt', bayar: 'upload', lunas: 'badge-check', tolak: 'circle-x', status: 'refresh-cw', pengingat: 'alarm-clock' };
var URUTAN_STATUS = ['pending_admin', 'waiting_payment', 'active', 'completed'];

/* ---------- Kartu tutor (tanpa kontak) */
function kartuTutor(t, k, kodeLayanan) {
  var lay = t.layanan.map(function (x) { return k._peta[x]; }).filter(Boolean);
  var utama = kodeLayanan && k._peta[kodeLayanan] ? k._peta[kodeLayanan].judul + (t.jenjang.length ? ' ' + t.jenjang.filter(function (j) { return j !== 'Umum'; }).join('/') : '') : lay.slice(0, 2).map(function (l) { return l.judul; }).join(', ');
  return '<article class="kartu-tutor"><div class="kepala">' + avatar(t.nama, t.foto) + '<div><h3>' + e(t.nama + (t.gelar ? ', ' + t.gelar : '')) +
    (t.terverifikasi ? '<span class="ver">' + ikon('badge-check', 'xs') + 'Terverifikasi</span>' : '') + '</h3><p class="meta">' + e([t.pendidikan, t.kota.join(', ')].filter(String).join(' • ')) + '</p></div></div>' +
    '<p class="bio">' + e(t.bio) + '</p><div class="tags">' + (utama ? '<span class="lencana navy">' + e(utama) + '</span>' : '') + '<span class="lencana">' + e(LABEL_MODE[t.mode] || t.mode) + '</span>' +
    (t.pengalaman ? '<span class="lencana navy">' + e(t.pengalaman) + '</span>' : '') + '</div>' +
    '<div class="kaki"><button class="btn btn-navy penuh" type="button" data-request="' + e(t.id) + '">' + ikon('user-plus', 'sm') + 'Request Tutor Ini</button></div></article>';
}
function pilihLayananTutor(t, k, kodeLayanan) {
  if (kodeLayanan) { location.hash = '#/ajukan/' + kodeLayanan + '?tutor=' + t.id; return; }
  var lay = t.layanan.map(function (x) { return k._peta[x]; }).filter(function (l) { return l && l.aksi === 'booking_form'; });
  if (lay.length === 1) { location.hash = '#/ajukan/' + lay[0].kode + '?tutor=' + t.id; return; }
  if (!lay.length) lay = k.layanan.filter(function (l) { return l.aksi === 'booking_form'; });
  var m = Modal.buka({ judul: 'Pilih program bersama ' + t.nama, isi: '<div class="ubin-grid">' + lay.map(function (l) { return '<a class="ubin" href="#/ajukan/' + l.kode + '?tutor=' + t.id + '">' + ikon(l.ikon) + e(l.judul) + '</a>'; }).join('') + '</div>' });
  $$('a', m.el).forEach(function (a) { a.addEventListener('click', function () { m.tutup(); }); });
}

/* =====================================================================
 * BERANDA
 * ===================================================================== */
Router.daftar('', { id: 'beranda', tab: 'beranda', kepala: 'logo', judul: 'Beranda', tanpaFokus: true,
  muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) {
    var k = Data.ada('katalog.boot', {}) ? Data.c[Data.kunci('katalog.boot', {})].d : null;   // tampil seketika, data menyusul
    if (!k) katalog().then(function () { Router.segarkanDiam(); }).catch(function () { });
    var j = setelan(k, 'HERO_JUDUL'), i = j.indexOf(','), j1 = i > 0 ? j.slice(0, i + 1) : j, j2 = i > 0 ? j.slice(i + 1).trim() : '';
    var pin = [['#/guru', 'search', 'Cari Guru Les'], ['#/pembelajaran', 'calendar-days', 'Jadwal & Booking'], ['#/profil?tab=tagihan', 'shield-check', 'Pembayaran Aman'],
      ['#/profil', 'chart-column', 'Laporan Aktivitas'], ['#/bantuan', 'headset', 'Dukungan Tim Empila'], ['#/profil', 'user-round', 'Profil Pengguna']];
    var ung = [['shield', 'Tutor Terverifikasi'], ['calendar-check', 'Jadwal Fleksibel'], ['lock', 'Transaksi Aman'], ['headset', 'Dukungan Tim Empila'], ['handshake', 'Pengelolaan Terpadu']];
    ctx.el.innerHTML =
      '<section class="hero"><div><span class="tag">' + ikon('sparkles', 'xs') + e(setelan(k, 'NAMA_INSTITUSI')) + '</span><h2>' + e(j1) + (j2 ? '<span>' + e(j2) + '</span>' : '') + '</h2><p>' + e(setelan(k, 'HERO_SUB')) + '</p>' +
      '<a class="btn btn-emas" href="#/guru">Cari Guru Les ' + ikon('arrow-right', 'sm') + '</a></div><div class="hero-ilustrasi" aria-hidden="true">' +
      [['graduation-cap', 'Tutor Terverifikasi', 'Guru & trainer tersertifikasi'], ['calendar-check', 'Jadwal Fleksibel', 'Online atau Home Visit'], ['shield-check', 'Transaksi Aman', 'Bayar resmi lewat Empila']]
        .map(function (x, i) { return '<div class="hi-kartu hi-' + i + '"><span class="bulat">' + ikon(x[0], 'sm') + '</span><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></div>'; }).join('') + '</div></section>' +
      '<section class="bagian"><div class="bagian-h"><h2>Akses Cepat</h2></div>' +
      '<a class="pilih-program" href="#/pembelajaran"><span class="bulat">' + ikon('book-open') + '</span><b>Pilih Program Belajar</b>' + ikon('chevron-right') + '</a>' +
      '<div class="pintasan">' + pin.map(function (x) { return '<a class="pintas" href="' + x[0] + '"><span class="bulat">' + ikon(x[1]) + '</span>' + x[2] + '</a>'; }).join('') + '</div></section>' +
      '<section class="bagian"><div class="bagian-h"><h2>' + ikon('star', 'sm') + 'Keunggulan Empila</h2></div><div class="keunggulan">' +
      ung.map(function (x) { return '<div class="unggul"><span class="bulat">' + ikon(x[0], 'sm') + '</span>' + x[1] + '</div>'; }).join('') + '</div></section>' +
      '<section class="bagian"><a class="gabung" href="#/gabung"><span class="btn btn-emas penuh">Gabung Sekarang ' + ikon('arrow-right', 'sm') + '</span><p>Daftar sebagai Guru Les atau Trainer Mitra ' + e(setelan(k, 'NAMA_INSTITUSI')) + '</p></a></section>' +
      '<p class="tagline">' + e(setelan(k, 'TAGLINE')) + '</p>';
  }
});

/* =====================================================================
 * PEMBELAJARAN (katalog accordion) + modal skema BNSP
 * ===================================================================== */
function renderKatalog(ctx) {
  var st = HST.pembelajaran = HST.pembelajaran || {}; st.tutup = st.tutup || {};
  return katalog().then(function (k) {
    if (ctx.basi()) return;
    ctx.el.innerHTML = k.kategori.map(function (kat) {
      var isi = k.layanan.filter(function (l) { return l.kategori === kat.kode; });
      if (!isi.length) return '';
      var badan;
      if (kat.kode === 'profesional') {
        var grup = {}; isi.forEach(function (l) { (grup[l.sub || 'Profesional'] = grup[l.sub || 'Profesional'] || []).push(l); });
        badan = Object.keys(grup).map(function (g) {
          return '<div class="sub-label">' + e(g.toUpperCase()) + (/bnsp/i.test(g) ? '<span>' + ikon('info', 'xs') + 'Tiap skema beda tombol</span>' : '') + '</div><div class="ubin-grid">' +
            grup[g].map(function (l) { return '<a class="ubin" href="' + (l.aksi === 'scheme_modal' ? '#/skema/' : '#/layanan/') + e(l.kode) + '">' + ikon(l.ikon) + e(l.judul) + '</a>'; }).join('') + '</div>';
        }).join('');
      } else {
        badan = '<div class="ubin-grid">' + isi.map(function (l) { return '<a class="ubin" href="' + (l.aksi === 'scheme_modal' ? '#/skema/' : '#/layanan/') + e(l.kode) + '">' + ikon(l.ikon) + e(l.judul) + '</a>'; }).join('') + '</div>';
      }
      return '<section class="akordeon ' + (st.tutup[kat.kode] ? 'tutup' : '') + '" data-kat="' + kat.kode + '"><button class="ak-kepala" type="button" aria-expanded="' + !st.tutup[kat.kode] + '">' +
        '<span class="bulat">' + ikon(kat.ikon) + '</span><span class="t"><b>' + e(kat.judul) + '</b><small>' + e(kat.subjudul) + '</small></span>' + ikon('chevron-down', 'panah') + '</button><div class="ak-badan">' + badan + '</div></section>';
    }).join('') + '<a class="btn btn-garis penuh" href="#/guru" style="margin-top:4px">' + ikon('graduation-cap', 'sm') + 'Lihat Semua Guru & Trainer</a>';
    ctx.on('click', '.ak-kepala', function (ev, b) {
      var s = b.parentNode, kd = s.getAttribute('data-kat'); st.tutup[kd] = !st.tutup[kd];
      s.classList.toggle('tutup', st.tutup[kd]); b.setAttribute('aria-expanded', String(!st.tutup[kd]));
    });
  });
}
Router.daftar('pembelajaran', { tab: 'pembelajaran', judul: 'Menu Pembelajaran', sub: 'Pilih program sesuai kebutuhan Anda', kembali: false, jagaGulir: true,
  muat: function () { return [['katalog.boot', {}]]; }, render: renderKatalog });

Router.daftar('skema/:kode', { id: 'skema', tab: 'pembelajaran', judul: 'Menu Pembelajaran', sub: 'Sertikom BNSP RI', kembali: false, jagaGulir: true,
  muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) { return renderKatalog(ctx).then(function () { ctx.nanti(function () { bukaSkema(ctx.p.kode); }); }); }
});
function bukaSkema(kode) {
  katalog().then(function (k) {
    var l = k._peta[kode], s = k._skema[kode];
    if (!l) { toast('Skema tidak ditemukan.', 'gagal'); location.replace('#/pembelajaran'); return; }
    s = s || { nama: l.judul, unit: [], syarat: '', jadwal: [], biaya: l.harga };
    var p = Klien.profil() || {};
    var m = Modal.buka({ eyebrow: 'Skema Sertikom BNSP RI', judul: s.nama + (s.level ? ' ' + s.level : ''),
      isi: '<div class="kartu tepi"><h3 style="font-size:14.5px;margin-bottom:10px">Unit Kompetensi</h3><ul class="daftar-unit">' +
        (s.unit.length ? s.unit.map(function (u) { return '<li>' + ikon('circle-check', 'sm') + '<span>' + e(u) + '</span></li>'; }).join('') : '<li class="muted">Rincian unit kompetensi disampaikan oleh Tim Empila.</li>') + '</ul>' +
        '<h3 style="font-size:14.5px;margin:14px 0 6px">Syarat Peserta</h3><p class="small">' + e(s.syarat || '-') + '</p>' +
        (s.biaya ? '<p class="small" style="margin-top:10px"><b>Biaya:</b> ' + rp(s.biaya) + (l.satuan ? ' / ' + e(l.satuan) : '') + '</p>' : '') + '</div>' +
        '<form class="form" id="fSkema" novalidate><input type="hidden" name="kode_layanan" value="' + e(kode) + '"><input type="text" name="_hp" tabindex="-1" autocomplete="off" class="sr" aria-hidden="true">' +
        '<div class="field" data-f="jadwal_uji"><span class="label">Jadwal Uji Kompetensi</span><div class="chips" style="margin:0;padding:2px 0">' +
        (s.jadwal.length ? s.jadwal.map(function (d, i) { return '<button type="button" class="chip emas ' + (i === 0 ? 'aktif' : '') + '" data-jadwal="' + d + '">' + ikon('calendar', 'xs') + tgl(d) + '</button>'; }).join('') : '<span class="muted small">Jadwal berikutnya diumumkan Tim Empila.</span>') +
        '</div><input type="hidden" name="jadwal_uji" value="' + e(s.jadwal[0] || '') + '"></div>' +
        '<div class="field"><label for="sNama">Nama Lengkap</label><input id="sNama" name="nama_klien" autocomplete="name" placeholder="Sesuai KTP untuk sertifikat" value="' + e(p.nama || '') + '"></div>' +
        '<div class="grid2"><div class="field"><label for="sWa">WhatsApp</label><input id="sWa" name="kontak_klien" type="tel" inputmode="tel" autocomplete="tel" placeholder="0812xxxxxxxx" value="' + e(p.wa || '') + '"></div>' +
        '<div class="field"><label for="sEm">Email</label><input id="sEm" name="email_klien" type="email" autocomplete="email" placeholder="nama@email.com" value="' + e(p.email || '') + '"></div></div>' +
        '<div class="field"><label for="sIns">Instansi / Perusahaan <span class="opsi">(opsional)</span></label><input id="sIns" name="instansi" placeholder="Nama instansi atau perorangan"></div>' +
        '<div class="field" data-f="persetujuan"><label class="cek"><input type="checkbox" name="persetujuan"><span>Saya menyetujui data digunakan oleh Tim Empila Head Office untuk proses verifikasi asesmen BNSP.</span></label></div></form>',
      kaki: '<button class="btn btn-garis" type="button" data-tutup>Tutup</button><button class="btn btn-emas" type="submit" form="fSkema" id="bSkema">' + ikon('send', 'sm') + e(l.cta || 'Daftar Skema Ini') + '</button>' });
    var f = $('#fSkema', m.el);
    m.el.addEventListener('click', function (ev) { var c = ev.target.closest('[data-jadwal]'); if (!c) return; $$('[data-jadwal]', m.el).forEach(function (x) { x.classList.toggle('aktif', x === c); }); f.jadwal_uji.value = c.getAttribute('data-jadwal'); });
    f.addEventListener('submit', function (ev) { ev.preventDefault(); kirimPengajuan(f, $('#bSkema', m.el), l, m); });
    m.janji.then(function () { if (/^#\/skema\//.test(location.hash)) history.replaceState(null, '', '#/pembelajaran'); });
  });
}

/* =====================================================================
 * DETAIL LAYANAN → direktori guru terfilter / info + formulir
 * ===================================================================== */
function saringTutor(k, st, kodeLayanan) {
  return k.tutor.filter(function (t) {
    if (kodeLayanan && t.layanan.indexOf(kodeLayanan) < 0) return false;
    if (st.mapel && t.layanan.indexOf(st.mapel) < 0) return false;
    if (st.jenjang && t.jenjang.indexOf(st.jenjang) < 0) return false;
    if (st.mode === 'home_visit' && !/home|keduanya/.test(t.mode)) return false;
    if (st.mode === 'online' && !/online|keduanya/.test(t.mode)) return false;
    if (st.kota && !t.kota.some(function (x) { return x.toLowerCase() === st.kota.toLowerCase(); })) return false;
    if (st.cari) { var c = st.cari.toLowerCase(); if ((t.nama + ' ' + t.bio + ' ' + t.pendidikan).toLowerCase().indexOf(c) < 0) return false; }
    return true;
  }).sort(function (a, b) { return (b.terverifikasi ? 1 : 0) - (a.terverifikasi ? 1 : 0); });
}
function chipFilter(st, k, opsi) {
  var c = function (nama, nilai, label, ik) { return '<button type="button" class="chip ' + ((st[nama] || '') === nilai ? 'aktif' : '') + '" data-saring="' + nama + '" data-nilai="' + e(nilai) + '">' + (ik ? ikon(ik, 'xs') : '') + e(label) + '</button>'; };
  var h = '';
  if (opsi.mapel) h += '<div class="chips">' + c('mapel', '', 'Semua Program') + k.layanan.filter(function (l) { return l.aksi === 'booking_form' || l.kategori === 'profesional'; }).filter(function (l) { return k.tutor.some(function (t) { return t.layanan.indexOf(l.kode) > -1; }); }).map(function (l) { return c('mapel', l.kode, l.judul); }).join('') + '</div>';
  if (opsi.jenjang) h += '<div class="chips">' + c('jenjang', '', 'Semua Jenjang') + ['TK', 'SD', 'SMP', 'SMA/MA'].map(function (j) { return c('jenjang', j, j); }).join('') + '</div>';
  h += '<div class="chips">' + c('mode', '', 'Semua Mode') + c('mode', 'home_visit', 'Home Visit', 'house') + c('mode', 'online', 'Online', 'monitor') +
    '<button type="button" class="chip ' + (st.kota ? 'aktif' : '') + '" data-pilih-kota>' + ikon('map-pin', 'xs') + e(st.kota ? 'Kota ' + st.kota : 'Semua Kota') + '</button></div>';
  return h;
}
function pasangFilter(ctx, st, k) {
  ctx.on('click', '[data-saring]', function (ev, b) { st[b.getAttribute('data-saring')] = b.getAttribute('data-nilai'); Router.tampilkan({ diam: true }); });
  ctx.on('click', '[data-pilih-kota]', function () {
    var kota = kotaDaftar(k), m = Modal.buka({ judul: 'Pilih kota', isi: '<div class="chips" style="flex-wrap:wrap;margin:0;padding:0"><button class="chip ' + (!st.kota ? 'aktif' : '') + '" data-k="">Semua Kota</button>' + kota.map(function (x) { return '<button class="chip ' + (st.kota === x ? 'aktif' : '') + '" data-k="' + e(x) + '">' + e(x) + '</button>'; }).join('') + '</div>' });
    m.el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-k]'); if (!b) return; st.kota = b.getAttribute('data-k'); m.tutup(); Router.tampilkan({ diam: true }); });
  });
  ctx.on('click', '[data-request]', function (ev, b) { var t = k._tutor[b.getAttribute('data-request')]; if (t) pilihLayananTutor(t, k, ctx.p.kode && k._peta[ctx.p.kode] && k._peta[ctx.p.kode].aksi === 'booking_form' ? ctx.p.kode : ''); });
  ctx.on('input', '[data-cari]', debounce(function (ev, inp) { st.cari = ev.target.value; Router.tampilkan({ diam: true }); }, 250));
}
Router.daftar('layanan/:kode', { id: 'layanan', tab: 'pembelajaran', kembali: '#/pembelajaran', jagaGulir: false, judul: 'Program', kerangka: 'kartu',
  muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) {
    return katalog().then(function (k) {
      var l = k._peta[ctx.p.kode];
      if (!l) throw new ApiError('NOT_FOUND', 'Program tidak ditemukan atau sedang tidak aktif.');
      if (l.aksi === 'scheme_modal') { location.replace('#/skema/' + l.kode); return; }
      var kat = k.kategori.filter(function (x) { return x.kode === l.kategori; })[0] || {};
      var st = HST['layanan:' + l.kode] = HST['layanan:' + l.kode] || {};
      if (l.aksi === 'booking_form') {
        ctx.judul(l.judul, 'Kategori ' + (kat.judul || '') + ' • Direktori Guru Terverifikasi');
        var daftar = saringTutor(k, st, l.kode);
        ctx.el.innerHTML = chipFilter(st, k, { jenjang: l.kategori === 'basic' }) +
          '<p class="small muted" style="margin:6px 0 12px">' + daftar.length + ' guru tersedia' + (l.harga ? ' · mulai ' + rp(l.harga) + ' / ' + e(l.satuan) : '') + '</p>' +
          (daftar.length ? '<div class="daftar-tutor">' + daftar.map(function (t) { return kartuTutor(t, k, l.kode); }).join('') + '</div>'
            : '<div class="kosong">' + ikon('user-search') + '<h3>Belum ada guru yang cocok</h3><p>Ubah filter, atau ajukan jadwal dan Tim Empila akan mencarikan guru untuk Anda.</p></div>') +
          '<div class="cta-lengket"><a class="btn btn-emas penuh" href="#/ajukan/' + l.kode + (st.jenjang ? '?jenjang=' + encodeURIComponent(st.jenjang) : '') + (st.mode ? (st.jenjang ? '&' : '?') + 'mode=' + st.mode : '') + '">' + ikon('calendar-plus', 'sm') + e(l.cta || 'Ajukan Jadwal Belajar') + '</a></div>';
        pasangFilter(ctx, st, k);
      } else {
        ctx.judul(l.judul, kat.judul || '');
        var tutor = k.tutor.filter(function (t) { return t.layanan.indexOf(l.kode) > -1; });
        ctx.el.innerHTML = '<div class="kartu" style="display:flex;gap:14px;align-items:flex-start"><span class="avatar" style="background:var(--accent-soft)">' + ikon(l.ikon, 'lg') + '</span><div><h2 style="font-size:20px">' + e(l.judul) + '</h2>' +
          (l.subjudul ? '<p class="muted small">' + e(l.subjudul) + '</p>' : '') + '<p style="margin-top:10px;font-size:14.5px">' + e(l.deskripsi || kat.subjudul || '') + '</p>' +
          (l.harga ? '<p style="margin-top:10px"><span class="lencana">' + rp(l.harga) + (l.satuan ? ' / ' + e(l.satuan) : '') + '</span></p>' : l.satuan ? '<p style="margin-top:10px"><span class="lencana">Biaya ' + e(l.satuan) + '</span></p>' : '') + '</div></div>' +
          '<div class="kartu tepi bagian"><h3 style="font-size:15px;margin-bottom:8px">Cara kerjanya</h3><ol class="small" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Isi formulir singkat.</li><li>Tim Empila Head Office menghubungi Anda untuk menyusun kebutuhan & ' + (l.aksi === 'proposal_request' ? 'proposal' : 'jadwal') + '.</li><li>Invoice diterbitkan, pembayaran aman lewat Empila.</li></ol></div>' +
          (tutor.length ? '<section class="bagian"><div class="bagian-h"><h2>Trainer terkait</h2></div><div class="daftar-tutor">' + tutor.map(function (t) { return kartuTutor(t, k, '').replace(/<div class="kaki">[\s\S]*?<\/div><\/article>/, '</article>'); }).join('') + '</div></section>' : '') +
          '<div class="cta-lengket"><a class="btn btn-emas penuh" href="#/ajukan/' + l.kode + '">' + ikon('send', 'sm') + e(l.cta || 'Ajukan') + '</a></div>';
      }
    });
  }
});

/* =====================================================================
 * DIREKTORI GURU & TRAINER
 * ===================================================================== */
Router.daftar('guru', { tab: 'guru', judul: 'Guru & Trainer', sub: 'Tutor terverifikasi Empila', kembali: '#/', kerangka: 'kartu',
  muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) {
    return katalog().then(function (k) {
      var st = ctx.st, daftar = saringTutor(k, st, '');
      ctx.el.innerHTML = '<div class="cari" style="margin-bottom:12px">' + ikon('search', 'sm') + '<input type="search" data-cari placeholder="Cari nama, mapel, atau keahlian…" value="' + e(st.cari || '') + '" aria-label="Cari guru"></div>' +
        chipFilter(st, k, { mapel: true }) +
        '<p class="small muted" style="margin:6px 0 12px">' + daftar.length + ' guru & trainer · kontak dikelola Tim Empila</p>' +
        (daftar.length ? '<div class="daftar-tutor">' + daftar.map(function (t) { return kartuTutor(t, k, st.mapel && k._peta[st.mapel] && k._peta[st.mapel].aksi === 'booking_form' ? st.mapel : ''); }).join('') + '</div>'
          : '<div class="kosong">' + ikon('user-search') + '<h3>Tidak ada yang cocok</h3><p>Coba ubah filter atau kata kunci.</p></div>');
      pasangFilter(ctx, st, k);
      ctx.nanti(function () { var c = $('[data-cari]', ctx.el); if (c && st.cari) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } });
    });
  }
});

/* =====================================================================
 * FORMULIR PENGAJUAN (semua jenis)
 * ===================================================================== */
function fld(nama, label, o) {
  o = o || {};
  var id = 'f_' + nama, attr = ' id="' + id + '" name="' + nama + '"' + (o.ph ? ' placeholder="' + e(o.ph) + '"' : '') + (o.ac ? ' autocomplete="' + o.ac + '"' : '') + (o.list ? ' list="' + o.list + '"' : '');
  var lab = '<label for="' + id + '">' + e(label) + (o.opsional ? ' <span class="opsi">(opsional)</span>' : '') + '</label>';
  var input;
  if (o.tipe === 'textarea') input = '<textarea' + attr + ' rows="' + (o.baris || 3) + '">' + e(o.nilai || '') + '</textarea>';
  else if (o.tipe === 'select') input = '<select' + attr + '>' + o.opsi.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<option value="' + e(v) + '"' + (v === o.nilai ? ' selected' : '') + '>' + e(l) + '</option>'; }).join('') + '</select>';
  else input = (o.ikon ? '<div class="ikon-input">' + ikon(o.ikon, 'sm') : '') + '<input' + attr + ' type="' + (o.tipe || 'text') + '"' + (o.tipe === 'tel' ? ' inputmode="tel"' : o.tipe === 'number' ? ' inputmode="numeric" min="' + (o.min || 0) + '"' : '') + ' value="' + e(o.nilai === undefined ? '' : o.nilai) + '">' + (o.ikon ? '</div>' : '');
  return '<div class="field" data-f="' + nama + '"' + (o.sembunyi ? ' hidden' : '') + '>' + lab + input + (o.bantu ? '<span class="bantu">' + e(o.bantu) + '</span>' : '') + '</div>';
}
function pilihMode(nilai, opsi) {
  return '<div class="field" data-f="mode_belajar"><span class="label">Mode Belajar</span><div class="pilih2">' + opsi.map(function (x) {
    return '<button type="button" class="opsi-btn ' + (nilai === x[0] ? 'aktif' : '') + '" data-mode="' + x[0] + '">' + ikon(x[2], 'sm') + x[1] + '</button>';
  }).join('') + '</div><input type="hidden" name="mode_belajar" value="' + e(nilai || '') + '"></div>';
}
function kelompok(no, judul, isi) { return '<section class="kelompok" data-langkah="' + no + '"><h3><i>' + no + '</i>' + e(judul) + '</h3>' + isi + '</section>'; }
function validasiKlien(d, aksi) {
  var f = {};
  if (String(d.nama_klien || '').length < 3) f.nama_klien = 'Nama minimal 3 huruf.';
  if (!hpValid(d.kontak_klien)) f.kontak_klien = 'Nomor WhatsApp tidak valid. Contoh: 081234567890.';
  if (!emailValid(d.email_klien)) f.email_klien = 'Alamat email tidak valid.';
  if (aksi === 'booking_form') {
    if (String(d.nama_murid || '').length < 2) f.nama_murid = 'Nama murid wajib diisi.';
    if (!d.jenjang) f.jenjang = 'Pilih jenjang.';
    if (!d.mode_belajar) f.mode_belajar = 'Pilih mode belajar.';
    if (String(d.kota || '').length < 2) f.kota = 'Kota wajib diisi.';
    if (d.mode_belajar === 'home_visit' && String(d.alamat_kunjungan || '').length < 10) f.alamat_kunjungan = 'Alamat kunjungan wajib diisi untuk Home Visit.';
    if (String(d.preferensi_jadwal || '').length < 3) f.preferensi_jadwal = 'Tuliskan hari dan jam yang diinginkan.';
  }
  if (aksi === 'scheme_modal' && !d.persetujuan) f.persetujuan = 'Centang persetujuan penggunaan data.';
  if (aksi === 'consult_form') { if (String(d.instansi || '').length < 2) f.instansi = 'Nama usaha wajib diisi.'; if (String(d.catatan_klien || '').length < 10) f.catatan_klien = 'Ceritakan kebutuhan Anda (minimal 10 karakter).'; }
  if (aksi === 'proposal_request') { if (String(d.instansi || '').length < 2) f.instansi = 'Nama instansi/sekolah wajib diisi.'; if ((+d.jumlah_peserta || 0) < 5) f.jumlah_peserta = 'Minimal 5 peserta.'; if (String(d.kota || '').length < 2) f.kota = 'Kota/tujuan wajib diisi.'; if (String(d.preferensi_jadwal || '').length < 3) f.preferensi_jadwal = 'Tuliskan perkiraan tanggal.'; }
  if (aksi === 'mitra_form') { if (String(d.kota || '').length < 2) f.kota = 'Kota domisili wajib diisi.'; if (String(d.pendidikan || '').length < 2) f.pendidikan = 'Pendidikan wajib diisi.'; if (String(d.bidang || '').length < 2) f.bidang = 'Mapel/bidang wajib diisi.'; }
  return f;
}
function kirimPengajuan(form, btn, l, modal) {
  var d = bacaForm(form), f = validasiKlien(d, l.aksi);
  if (Object.keys(f).length) { tampilGalat(form, f); return; }
  bersihGalat(form); tombolMemuat(btn, true);
  T('pengajuan.buat', d).then(function (r) {
    Klien.tambah({ kode: r.kode, wa: hp08(d.kontak_klien), layanan: r.layanan, tanggal: r.dibuat_pada });
    Klien.simpanProfil(d);
    Sesiku.set('terkirim_' + r.kode, { kode: r.kode, layanan: r.layanan, mode: r.mode, kota: r.kota, status: r.status });
    if (modal) modal.tutup();
    location.hash = '#/terkirim/' + r.kode;
  }).catch(function (er) {
    tombolMemuat(btn, false);
    if (er.fields) tampilGalat(form, er.fields, er.message); else toast(er.message, 'gagal');
  });
}
function renderForm(ctx, kode) {
  return katalog().then(function (k) {
    var l = k._peta[kode];
    if (!l) throw new ApiError('NOT_FOUND', 'Program tidak ditemukan atau sedang tidak aktif.');
    if (l.aksi === 'scheme_modal') { location.replace('#/skema/' + l.kode); return; }
    var p = Klien.profil() || {}, q = ctx.q, t = q.tutor ? k._tutor[q.tutor] : null;
    var jenjangQ = q.jenjang || (t && t.jenjang[0] !== 'Umum' ? '' : '');
    ctx.judul(l.aksi === 'mitra_form' ? 'Gabung Mitra Tutor' : l.aksi === 'proposal_request' ? 'Custom Proposal Request' : l.aksi === 'consult_form' ? 'Permintaan Konsultasi' : l.aksi === 'event_form' ? 'Pendaftaran Peserta' : 'Form Pengajuan Jadwal',
      'Program: ' + l.judul + (jenjangQ ? ' (' + jenjangQ + ')' : ''));
    var kota = kotaDaftar(k), dl = '<datalist id="dlKota">' + kota.map(function (x) { return '<option value="' + e(x) + '">'; }).join('') + '</datalist>';
    var klien = function (lbNama) {
      return fld('nama_klien', lbNama || 'Nama Orang Tua / Klien', { ac: 'name', nilai: p.nama }) +
        '<div class="grid2">' + fld('kontak_klien', 'Nomor WhatsApp Aktif', { tipe: 'tel', ac: 'tel', ph: '0812xxxxxxxx', nilai: p.wa, ikon: 'message-circle' }) +
        fld('email_klien', 'Email', { tipe: 'email', ac: 'email', ph: 'nama@email.com', nilai: p.email, ikon: 'mail' }) + '</div>';
    };
    var badan = '', langkah = [];
    if (l.aksi === 'booking_form') {
      langkah = ['Data Klien', 'Kebutuhan', 'Jadwal'];
      var mode = q.mode || (t && t.mode === 'online' ? 'online' : '');
      badan = kelompok(1, 'Data Klien & Murid', klien() +
        '<div class="grid2">' + fld('nama_murid', 'Nama Murid', { ph: 'Contoh: Raka Pratama' }) +
        '<div class="grid2" style="grid-template-columns:1fr 1fr">' + fld('jenjang', 'Jenjang', { tipe: 'select', opsi: [['', 'Pilih']].concat(['TK', 'SD', 'SMP', 'SMA/MA', 'Umum']), nilai: jenjangQ }) + fld('kelas', 'Kelas', { opsional: true, ph: 'mis. 8' }) + '</div></div>') +
        kelompok(2, 'Mode & Lokasi Belajar', pilihMode(mode, [['home_visit', 'Home Visit', 'house'], ['online', 'Online', 'monitor']]) +
          fld('kota', 'Kota', { list: 'dlKota', ph: 'Kota tempat belajar', nilai: q.kota || '' }) +
          fld('alamat_kunjungan', 'Alamat Kunjungan', { ikon: 'map-pin', ph: 'Jl. Dipatiukur No. 18, Coblong', sembunyi: mode !== 'home_visit', bantu: 'Hanya dibagikan ke tutor yang ditugaskan.' })) +
        kelompok(3, 'Preferensi Jadwal', fld('preferensi_jadwal', 'Hari & Jam yang Diinginkan', { ph: 'Contoh: Selasa & Kamis, pukul 16.00 WIB' }) +
          fld('catatan_klien', 'Catatan untuk Tim Empila', { tipe: 'textarea', opsional: true, ph: 'Materi yang ingin difokuskan, target ujian, dll.', baris: 2 }));
    } else if (l.aksi === 'event_form') {
      langkah = ['Data Peserta', 'Detail'];
      badan = kelompok(1, 'Data Peserta', klien('Nama Lengkap') + fld('instansi', 'Instansi / Sekolah', { opsional: true })) +
        kelompok(2, 'Detail Pendaftaran', '<div class="grid2">' + fld('jumlah_peserta', 'Jumlah Peserta', { tipe: 'number', nilai: 1, min: 1 }) + fld('preferensi_jadwal', 'Sesi / Tanggal yang Diminati', { opsional: true }) + '</div>' + fld('catatan_klien', 'Catatan', { tipe: 'textarea', opsional: true, baris: 2 }));
    } else if (l.aksi === 'consult_form') {
      langkah = ['Data Usaha', 'Kebutuhan'];
      badan = kelompok(1, 'Data Pemilik & Usaha', klien('Nama Pemilik / PIC') + '<div class="grid2">' + fld('instansi', 'Nama Usaha') + fld('kota', 'Kota', { list: 'dlKota' }) + '</div>') +
        kelompok(2, 'Kebutuhan Konsultasi', pilihMode('offline', [['offline', 'Tatap Muka', 'users'], ['online', 'Online', 'monitor']]) +
          fld('catatan_klien', 'Ceritakan kebutuhan atau kendala usaha Anda', { tipe: 'textarea', baris: 4 }) + fld('preferensi_jadwal', 'Waktu yang Nyaman Dihubungi', { opsional: true, ph: 'Contoh: hari kerja setelah 13.00' }));
    } else if (l.aksi === 'proposal_request') {
      langkah = ['Data PIC', 'Kegiatan'];
      badan = kelompok(1, 'Data Penanggung Jawab', klien('Nama PIC') + fld('instansi', 'Nama Sekolah / Instansi / Perusahaan')) +
        kelompok(2, 'Rencana Kegiatan', '<div class="grid2">' + fld('jumlah_peserta', 'Perkiraan Jumlah Peserta', { tipe: 'number', min: 5 }) + fld('kota', 'Kota Asal / Tujuan', { list: 'dlKota' }) + '</div>' +
          fld('preferensi_jadwal', 'Perkiraan Tanggal Kegiatan', { ph: 'Contoh: minggu ke-2 Maret 2027' }) + fld('catatan_klien', 'Kebutuhan Khusus', { tipe: 'textarea', opsional: true, ph: 'Tujuan kegiatan, anggaran per peserta, fasilitas yang diinginkan…' }));
    } else if (l.aksi === 'mitra_form') {
      langkah = ['Data Diri', 'Keahlian'];
      badan = kelompok(1, 'Data Diri', klien('Nama Lengkap') + fld('kota', 'Kota Domisili', { list: 'dlKota' })) +
        kelompok(2, 'Pendidikan & Keahlian', '<div class="grid2">' + fld('pendidikan', 'Pendidikan Terakhir', { ph: 'S1 Pendidikan Matematika' }) + fld('bidang', 'Mapel / Bidang yang Diampu', { ph: 'Matematika SMP, Coding' }) + '</div>' +
          pilihMode('online', [['online', 'Online', 'monitor'], ['home_visit', 'Home Visit', 'house']]) + fld('pengalaman', 'Pengalaman Mengajar', { tipe: 'textarea', opsional: true, baris: 3 }) +
          '<div class="pemberitahuan info">' + ikon('info', 'sm') + '<span>Tim Empila akan menghubungi Anda untuk verifikasi dokumen (CV, ijazah, sertifikat) dan wawancara.</span></div>');
    }
    var tutorKartu = t ? '<div class="tutor-terpilih">' + avatar(t.nama, t.foto, 'sm') + '<div style="flex:1;min-width:0"><b class="small" style="color:var(--primary)">Tutor pilihan: ' + e(t.nama + (t.gelar ? ', ' + t.gelar : '')) + '</b><p class="tiny muted">Ketersediaan dikonfirmasi Tim Empila</p></div><a class="btn btn-teks kecil" href="#/ajukan/' + l.kode + '">Ganti</a></div><input type="hidden" name="id_tutor" value="' + e(t.id) + '">' : '';
    ctx.el.innerHTML = '<div class="langkah" aria-hidden="true">' + langkah.map(function (x, i) { return (i ? '<span class="garis"></span>' : '') + '<span class="l" data-l="' + (i + 1) + '"><i>' + (i + 1) + '</i>' + e(x) + '</span>'; }).join('') + '</div>' +
      '<form class="form" id="fAjukan" novalidate><input type="hidden" name="kode_layanan" value="' + e(l.kode) + '"><input type="text" name="_hp" tabindex="-1" autocomplete="off" class="sr" aria-hidden="true">' + tutorKartu + badan + dl +
      '<p class="tiny muted" style="text-align:center">Data Anda hanya dipakai Tim Empila Head Office untuk memproses pengajuan ini.</p>' +
      '<button class="btn btn-emas penuh" type="submit" id="bKirim">' + ikon('send', 'sm') + 'Kirim Pengajuan</button></form>';
    var form = $('#fAjukan', ctx.el), btn = $('#bKirim', ctx.el);
    var perbaruiLangkah = function () {
      var d = bacaForm(form), f = validasiKlien(d, l.aksi), aktif = 0;
      $$('[data-langkah]', form).forEach(function (s, i) {
        var nama = $$('[name]', s).map(function (x) { return x.name; }), ok = nama.every(function (n) { return !f[n]; });
        var el = $('.langkah [data-l="' + (i + 1) + '"]', ctx.el); if (!el) return;
        el.classList.toggle('selesai', ok); if (!ok && !aktif) aktif = i + 1;
      });
      $$('.langkah .l', ctx.el).forEach(function (x) { x.classList.toggle('aktif', +x.getAttribute('data-l') === (aktif || langkah.length)); });
    };
    ctx.on('click', '[data-mode]', function (ev, b) {
      $$('[data-mode]', form).forEach(function (x) { x.classList.toggle('aktif', x === b); });
      form.mode_belajar.value = b.getAttribute('data-mode');
      var ff = b.closest('.field'); if (ff && ff.classList.contains('salah')) { ff.classList.remove('salah'); var er = $('.err', ff); if (er) er.remove(); }
      var al = $('[data-f="alamat_kunjungan"]', form); if (al) al.hidden = form.mode_belajar.value !== 'home_visit';
      perbaruiLangkah();
    });
    ctx.on('input', 'input, textarea, select', debounce(perbaruiLangkah, 150));
    ctx.on('change', 'select', perbaruiLangkah);
    ctx.on('blur', 'input', function () { });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); kirimPengajuan(form, btn, l); });
    ctx.nanti(perbaruiLangkah);
  });
}
Router.daftar('ajukan/:kode', { id: 'ajukan', tab: 'pembelajaran', judul: 'Form Pengajuan Jadwal', kembali: '#/pembelajaran', muat: function () { return [['katalog.boot', {}]]; }, render: function (ctx) { return renderForm(ctx, ctx.p.kode); } });
Router.daftar('gabung', { tab: 'beranda', judul: 'Gabung Mitra Tutor', kembali: '#/', muat: function () { return [['katalog.boot', {}]]; }, render: function (ctx) { return renderForm(ctx, 'MITRA-TUTOR'); } });

/* =====================================================================
 * KONFIRMASI
 * ===================================================================== */
Router.daftar('terkirim/:kode', { tab: 'pembelajaran', judul: 'Pengajuan Terkirim', kembali: '#/',
  render: function (ctx) {
    var d = Sesiku.get('terkirim_' + ctx.p.kode, null), lanjut = d ? Promise.resolve(d) : Klien.lacak().then(function (x) { var r = x.filter(function (y) { return y.kode === ctx.p.kode; })[0]; return r ? { kode: r.kode, layanan: r.layanan, mode: r.mode, kota: r.kota, status: r.status } : { kode: ctx.p.kode }; });
    return lanjut.then(function (d) {
      ctx.el.innerHTML = '<div class="sukses"><span class="centang">' + ikon('check') + '</span><h2 style="font-size:24px">Pengajuan Terkirim</h2><p class="muted">Tim Empila akan menghubungi Anda untuk langkah berikutnya.</p></div>' +
        '<div class="kartu" style="margin-top:16px;text-align:center"><p class="small muted" style="margin-bottom:8px">Kode Booking Anda</p><button type="button" class="kode-booking" data-salin="' + e(d.kode) + '" aria-label="Salin kode booking">' + e(d.kode) + ikon('copy', 'sm') + '</button>' +
        '<p class="tiny muted" style="margin-top:8px">Simpan kode ini. Status juga tersimpan otomatis di perangkat ini.</p><dl class="baris-info" style="margin-top:12px;text-align:left">' +
        '<div><dt>Layanan</dt><dd>' + e(d.layanan || '-') + '</dd></div><div><dt>Mode Belajar</dt><dd>' + e([LABEL_MODE[d.mode] || d.mode, d.kota].filter(Boolean).join(' • ') || '-') + '</dd></div><div><dt>Status Saat Ini</dt><dd>' + pill(d.status || 'pending_admin') + '</dd></div></dl></div>' +
        '<div style="display:grid;gap:10px;margin-top:18px"><a class="btn btn-navy penuh" href="#/pengajuan/' + e(d.kode) + '">' + ikon('activity', 'sm') + 'Lihat Status</a><a class="btn btn-garis penuh" href="#/">Kembali ke Beranda</a></div>';
      ctx.on('click', '[data-salin]', function (ev, b) { salin(b.getAttribute('data-salin'), 'Kode booking'); });
    });
  }
});

/* =====================================================================
 * NOTIFIKASI (pembaruan status milik pengajuan di perangkat ini)
 * ===================================================================== */
Router.daftar('notifikasi', { tab: 'notifikasi', judul: 'Notifikasi', sub: 'Pembaruan status pengajuan & pesan Tim Empila', kembali: false, kerangka: 'kartu',
  muat: function () { var it = Klien.items(); return it.length ? [['pengajuan.lacak', { items: it }]] : []; },
  render: function (ctx) {
    return Klien.lacak().then(function (data) {
      var dibaca = Lokal.get('empila_dibaca', ''), semua = [];
      data.forEach(function (p) { (p.notifikasi || []).forEach(function (n) { semua.push(Object.assign({ kode: p.kode, layanan: p.layanan }, n)); }); });
      semua.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
      var baru = semua.filter(function (n) { return n.waktu > dibaca; }).length;
      ctx.judul('Notifikasi', baru ? baru + ' pembaruan baru' : 'Pembaruan status pengajuan & pesan Tim Empila');
      if (!semua.length) {
        ctx.el.innerHTML = '<div class="kosong">' + ikon('bell-off') + '<h3>Belum ada notifikasi</h3><p>Notifikasi muncul setelah Anda mengirim pengajuan dari perangkat ini.</p><a class="btn btn-emas" href="#/pembelajaran">Pilih Program Belajar</a><a class="btn btn-teks" href="#/lacak">Punya kode booking? Cek status</a></div>';
      } else {
        ctx.el.innerHTML = '<div class="daftar">' + semua.map(function (n) {
          var dtj = n.jenis === 'invoice' || n.jenis === 'tolak' || n.jenis === 'pengingat' ? '#/bayar/' + n.kode : '#/pengajuan/' + n.kode;
          return '<a class="notif ' + (n.waktu > dibaca ? 'baru' : '') + '" href="' + dtj + '" style="text-decoration:none;color:inherit"><span class="bulat">' + ikon(IKON_NOTIF[n.jenis] || 'bell') + '</span><div style="min-width:0"><h3>' + e(n.judul) + '</h3><p>' + e(n.pesan) + '</p><div class="kaki">' + (n.status ? pill(n.status) : '') + '<span>' + tglJam(n.waktu) + '</span><span class="mono" style="font-size:11px">' + e(n.kode) + '</span></div></div></a>';
        }).join('') + '</div>';
      }
      ctx.nanti(function () { if (semua.length) { Lokal.set('empila_dibaca', semua[0].waktu); Lencana.hitung(data); } });
    });
  }
});

/* =====================================================================
 * PROFIL (riwayat pengajuan di perangkat + menu)
 * ===================================================================== */
Router.daftar('profil', { tab: 'profil', judul: 'Profil', sub: 'Riwayat pengajuan & pengaturan', kembali: false, kerangka: 'kartu',
  muat: function () { var it = Klien.items(); return it.length ? [['pengajuan.lacak', { items: it }]] : []; },
  render: function (ctx) {
    return Klien.lacak().then(function (data) {
      var p = Klien.profil(), tab = ctx.q.tab === 'tagihan';
      var tagihan = []; data.forEach(function (x) { (x.invoice || []).forEach(function (i) { tagihan.push(Object.assign({ kode: x.kode, layanan: x.layanan }, i)); }); });
      var riwayat = data.filter(function (x) { return x.ditemukan; });
      var admin = Sesi.ada() && Sesi.me;
      ctx.el.innerHTML = '<div class="profil-kepala">' + avatar(p ? p.nama : 'Pengunjung') + '<div style="min-width:0;position:relative;z-index:1"><h2>' + e(p ? p.nama : 'Pengunjung') + '</h2><p>' + e(p ? [p.email, p.wa].filter(String).join(' • ') : 'Data muncul setelah Anda mengirim pengajuan') + '</p>' +
        '<span class="lencana" style="margin-top:6px">' + (admin ? e(Sesi.boot ? Sesi.boot.me.peran : 'Admin') : 'Orang Tua / Klien') + '</span></div></div>' +
        '<div class="tab-bar" style="margin-top:16px"><button type="button" class="' + (!tab ? 'aktif' : '') + '" data-tab="riwayat">Riwayat Pengajuan</button><button type="button" class="' + (tab ? 'aktif' : '') + '" data-tab="tagihan">Tagihan & Pembayaran' + (tagihan.some(function (i) { return i.status === 'belum_bayar'; }) ? ' •' : '') + '</button></div>' +
        (!tab ? (riwayat.length ? '<div class="daftar">' + riwayat.map(function (x) {
          return '<a class="item-riwayat" href="#/pengajuan/' + e(x.kode) + '"><div class="t"><b class="mono" style="font-size:14px">' + e(x.kode) + '</b><p class="meta">' + e(x.layanan + (x.mode ? ' • ' + (LABEL_MODE[x.mode] || x.mode) : '')) + '</p><p class="meta">' + tgl(x.dibuat_pada) + (x.kota ? ' • ' + e(x.kota) : '') + '</p></div>' + pill(x.status) + '</a>';
        }).join('') + '</div>' : '<div class="kosong">' + ikon('clipboard-list') + '<h3>Belum ada pengajuan</h3><p>Pengajuan yang Anda kirim dari perangkat ini akan muncul di sini.</p></div>')
          : (tagihan.length ? '<div class="daftar">' + tagihan.map(function (i) {
            return '<a class="item-riwayat" href="' + (i.status === 'lunas' && i.no_kwitansi ? '#/kwitansi/' + e(i.no_kwitansi) : '#/bayar/' + e(i.kode)) + '"><div class="t"><b class="mono" style="font-size:13.5px">' + e(i.nomor) + '</b><p class="meta">' + e(i.layanan) + ' • ' + e(i.kode) + '</p><p class="meta"><b>' + rp(i.total) + '</b> · jatuh tempo ' + tgl(i.jatuh_tempo) + '</p></div>' + pill(i.terlambat ? 'terlambat' : i.status, i.terlambat ? 'Terlambat' : null) + '</a>';
          }).join('') + '</div>' : '<div class="kosong">' + ikon('receipt') + '<h3>Belum ada tagihan</h3><p>Invoice terbit setelah pengajuan diverifikasi Tim Empila.</p></div>')) +
        '<a class="btn btn-teks penuh" href="#/lacak" style="margin-top:8px">' + ikon('plus', 'sm') + 'Tambah pengajuan dengan kode booking</a>' +
        '<div class="menu-list bagian">' +
        (admin ? '<a href="#/admin"><span class="bulat">' + ikon('user-cog', 'sm') + '</span><span class="t">Buka Panel Admin<span class="tiny muted" style="display:block;font-weight:500">' + e(Sesi.me.email) + '</span></span>' + ikon('chevron-right', 'sm') + '</a>'
          : '<a href="#/masuk"><span class="bulat">' + ikon('user-cog', 'sm') + '</span><span class="t">Masuk ke Panel Admin</span>' + ikon('chevron-right', 'sm') + '</a>') +
        '<button type="button" data-pasang hidden><span class="bulat">' + ikon('download', 'sm') + '</span><span class="t">Pasang Aplikasi di HP</span>' + ikon('chevron-right', 'sm') + '</button>' +
        '<a href="#/bantuan"><span class="bulat">' + ikon('circle-help', 'sm') + '</span><span class="t">Bantuan</span>' + ikon('chevron-right', 'sm') + '</a>' +
        '<a href="#/syarat"><span class="bulat">' + ikon('file-text', 'sm') + '</span><span class="t">Syarat dan Ketentuan</span>' + ikon('chevron-right', 'sm') + '</a>' +
        '<a href="#/gabung"><span class="bulat">' + ikon('handshake', 'sm') + '</span><span class="t">Gabung jadi Mitra Tutor</span>' + ikon('chevron-right', 'sm') + '</a>' +
        '<button type="button" data-keluar style="color:var(--danger)"><span class="bulat" style="background:#FEE2E2">' + ikon('log-out', 'sm') + '</span><span class="t">' + (admin ? 'Keluar dari Panel Admin' : 'Hapus Data di Perangkat Ini') + '</span></button></div>' +
        '<p class="tiny muted" style="text-align:center;margin-top:16px">Empila Learning Network v' + VERSI_APP + (DEMO ? ' · Mode Demo' : '') + '</p>';
      ctx.nanti(function () { if (PWA.prompt) $$('[data-pasang]', ctx.el).forEach(function (b) { b.hidden = false; }); });
      ctx.on('click', '[data-tab]', function (ev, b) { history.replaceState(null, '', b.getAttribute('data-tab') === 'tagihan' ? '#/profil?tab=tagihan' : '#/profil'); Router.tampilkan({ diam: true }); });
      ctx.on('click', '[data-pasang]', function () { PWA.pasang(); });
      ctx.on('click', '[data-keluar]', function () {
        if (admin) { Sesi.keluar(); return; }
        konfirmasi('Hapus data di perangkat ini?', 'Daftar pengajuan dan data kontak yang tersimpan di browser ini akan dihapus. Pengajuan Anda tetap tersimpan di Empila dan bisa dibuka lagi dengan kode booking + nomor WhatsApp.', { ya: 'Hapus', bahaya: true })
          .then(function (r) { if (r) { Klien.bersihkan(); Data.hapusSemua(); Lencana.n = 0; Lencana.perbarui(); toast('Data perangkat dihapus.', 'ok'); Router.tampilkan(); } });
      });
    });
  }
});

/* =====================================================================
 * LACAK (tambahkan pengajuan dengan kode booking + WhatsApp)
 * ===================================================================== */
Router.daftar('lacak', { tab: 'profil', judul: 'Cek Status Pengajuan', sub: 'Gunakan kode booking & nomor WhatsApp', kembali: '#/profil',
  render: function (ctx) {
    var p = Klien.profil() || {};
    ctx.el.innerHTML = '<form class="kelompok" id="fLacak" novalidate><p class="small muted">Masukkan kode booking dan nomor WhatsApp yang dipakai saat mengajukan.</p>' +
      fld('kode', 'Kode Booking', { ph: 'EMP-2026-0142', nilai: ctx.q.kode || '', ikon: 'ticket' }) + fld('wa', 'Nomor WhatsApp', { tipe: 'tel', ph: '0812xxxxxxxx', nilai: p.wa || '', ikon: 'message-circle' }) +
      '<button class="btn btn-navy penuh" type="submit" id="bLacak">' + ikon('search', 'sm') + 'Cek Status</button></form>';
    var f = $('#fLacak', ctx.el);
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var d = bacaForm(f), kode = d.kode.toUpperCase().replace(/\s+/g, ''), er = {};
      if (!/^EMP-\d{4}-\d{3,}$/.test(kode)) er.kode = 'Format kode: EMP-2026-0142.';
      if (!hpValid(d.wa)) er.wa = 'Nomor WhatsApp tidak valid.';
      if (Object.keys(er).length) return tampilGalat(f, er);
      var b = $('#bLacak', f); tombolMemuat(b, true);
      T('pengajuan.lacak', { items: [{ kode: kode, wa: hp08(d.wa) }] }).then(function (r) {
        tombolMemuat(b, false);
        if (!r[0] || !r[0].ditemukan) return tampilGalat(f, { kode: 'Kode booking dan nomor WhatsApp tidak cocok.' });
        Klien.tambah({ kode: kode, wa: hp08(d.wa), layanan: r[0].layanan, tanggal: r[0].dibuat_pada });
        Data.basiSemua(); location.hash = '#/pengajuan/' + kode;
      }).catch(function (x) { tombolMemuat(b, false); toast(x.message, 'gagal'); });
    });
  }
});

/* =====================================================================
 * STATUS PENGAJUAN (klien)
 * ===================================================================== */
function ambilMilik(kode) {
  return Klien.lacak().then(function (data) {
    var r = data.filter(function (x) { return x.kode === kode; })[0];
    if (!r) { location.replace('#/lacak?kode=' + encodeURIComponent(kode)); throw new ApiError('NOT_FOUND', 'Pengajuan belum tersimpan di perangkat ini.'); }
    if (!r.ditemukan) throw new ApiError('NOT_FOUND', 'Pengajuan ' + kode + ' tidak ditemukan.');
    return { r: r, semua: data };
  });
}
Router.daftar('pengajuan/:kode', { id: 'statusKlien', tab: 'profil', judul: 'Status Pengajuan', kembali: '#/profil', kerangka: 'kartu',
  muat: function () { var it = Klien.items(); return it.length ? [['pengajuan.lacak', { items: it }]] : []; },
  render: function (ctx) {
    return ambilMilik(ctx.p.kode).then(function (x) {
      var r = x.r, idx = URUTAN_STATUS.indexOf(r.status);
      ctx.judul(r.kode, r.layanan);
      var inv = r.invoice || [];
      ctx.el.innerHTML = '<div class="kartu"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><p class="tiny muted">Kode Booking</p><b class="mono" style="color:var(--primary);font-size:17px">' + e(r.kode) + '</b></div>' + pill(r.status) + '</div>' +
        (r.status === 'cancelled' ? '<div class="pemberitahuan bahaya" style="margin-top:12px">' + ikon('circle-x', 'sm') + '<span>Pengajuan ini dibatalkan. Hubungi Tim Empila bila ada pertanyaan.</span></div>' :
          '<div class="garis-waktu" style="margin-top:14px">' + ['Diterima', 'Pembayaran', 'Aktif', 'Selesai'].map(function (t, i) { return '<div class="g ' + (i <= idx ? 'ok' : '') + '"><i></i>' + t + '</div>'; }).join('') + '</div>') +
        '<dl class="baris-info" style="margin-top:10px"><div><dt>Layanan</dt><dd>' + e(r.layanan) + '</dd></div>' + (r.nama_murid ? '<div><dt>Murid</dt><dd>' + e(r.nama_murid + (r.jenjang ? ' (' + r.jenjang + ')' : '')) + '</dd></div>' : '') +
        '<div><dt>Mode</dt><dd>' + e([LABEL_MODE[r.mode] || r.mode, r.kota].filter(Boolean).join(' • ') || '-') + '</dd></div>' + (r.preferensi_jadwal ? '<div><dt>Preferensi jadwal</dt><dd>' + e(r.preferensi_jadwal) + '</dd></div>' : '') +
        '<div><dt>Diajukan</dt><dd>' + tglJam(r.dibuat_pada) + '</dd></div></dl></div>' +
        (r.tutor ? '<section class="bagian"><div class="bagian-h"><h2>Tutor</h2></div><div class="kartu" style="display:flex;gap:12px;align-items:center">' + avatar(r.tutor.nama, r.tutor.foto) + '<div><b style="color:var(--primary)">' + e(r.tutor.nama + (r.tutor.gelar ? ', ' + r.tutor.gelar : '')) + '</b><p class="tiny muted">Seluruh komunikasi jadwal melalui Tim Empila Head Office.</p></div></div></section>' : '') +
        (inv.length ? '<section class="bagian"><div class="bagian-h"><h2>Invoice</h2></div><div class="daftar">' + inv.map(function (i) {
          var aksi = i.status === 'belum_bayar' ? '<a class="btn btn-emas penuh" href="#/bayar/' + e(r.kode) + '">' + ikon('upload', 'sm') + 'Bayar & Unggah Bukti</a>' :
            i.status === 'menunggu_verifikasi' ? '<div class="pemberitahuan info">' + ikon('hourglass', 'sm') + '<span>Bukti transfer sedang diverifikasi Admin Head Office.</span></div>' :
              i.status === 'lunas' && i.no_kwitansi ? '<a class="btn btn-garis penuh" href="#/kwitansi/' + e(i.no_kwitansi) + '">' + ikon('printer', 'sm') + 'Lihat & Cetak Kwitansi</a>' : '';
          return '<div class="kartu"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b class="mono" style="color:var(--primary);font-size:14px">' + e(i.nomor) + '</b>' + pill(i.terlambat ? 'terlambat' : i.status, i.terlambat ? 'Terlambat' : null) + '</div>' +
            '<dl class="baris-info" style="margin:6px 0 10px"><div><dt>' + e(i.rincian || 'Biaya program') + '</dt><dd>' + rp(i.subtotal) + '</dd></div>' + (i.biaya_admin ? '<div><dt>Biaya admin</dt><dd>' + rp(i.biaya_admin) + '</dd></div>' : '') + (i.potongan ? '<div><dt>Potongan</dt><dd>− ' + rp(i.potongan) + '</dd></div>' : '') +
            '<div><dt><b>Total</b></dt><dd style="font-size:17px">' + rp(i.total) + '</dd></div><div><dt>Jatuh tempo</dt><dd>' + tgl(i.jatuh_tempo) + '</dd></div></dl>' +
            (i.bayar && i.bayar.status === 'ditolak' && i.status === 'belum_bayar' ? '<div class="pemberitahuan bahaya" style="margin-bottom:10px">' + ikon('circle-alert', 'sm') + '<span>Bukti sebelumnya ditolak: ' + e(i.bayar.catatan) + '</span></div>' : '') + aksi + '</div>';
        }).join('') + '</div></section>' : '') +
        '<section class="bagian"><div class="bagian-h"><h2>Riwayat</h2></div><div class="kartu"><div class="log-list">' + (r.notifikasi || []).slice().reverse().map(function (n) { return '<div class="lg"><i></i><div><b>' + e(n.judul) + '</b><span>' + e(n.pesan) + '</span><br><span>' + tglJam(n.waktu) + '</span></div></div>'; }).join('') + '</div></div></section>' +
        '<a class="btn btn-teks penuh" href="#/bantuan" style="margin-top:12px">' + ikon('headset', 'sm') + 'Hubungi Tim Empila</a>';
    });
  }
});

/* =====================================================================
 * PEMBAYARAN: pilih invoice (1 bukti untuk beberapa invoice) + unggah bukti
 * ===================================================================== */
Router.daftar('bayar/:kode', { id: 'bayar', tab: 'profil', judul: 'Pembayaran', sub: 'Transfer & unggah bukti', kembali: '#/profil?tab=tagihan', kerangka: 'kartu',
  muat: function () { var it = Klien.items(); return it.length ? [['pengajuan.lacak', { items: it }], ['katalog.boot', {}]] : [['katalog.boot', {}]]; },
  render: function (ctx) {
    return Promise.all([ambilMilik(ctx.p.kode), katalog()]).then(function (h) {
      var x = h[0], k = h[1], wa = (Klien.daftar().filter(function (d) { return d.kode === ctx.p.kode; })[0] || {}).wa;
      var daftar = [];
      x.semua.forEach(function (p) { var w = (Klien.daftar().filter(function (d) { return d.kode === p.kode; })[0] || {}).wa; if (w !== wa) return; (p.invoice || []).forEach(function (i) { if (i.status === 'belum_bayar') daftar.push(Object.assign({ kode: p.kode, layanan: p.layanan }, i)); }); });
      if (!daftar.length) {
        var tunggu = (x.r.invoice || []).some(function (i) { return i.status === 'menunggu_verifikasi'; });
        ctx.el.innerHTML = '<div class="kosong">' + ikon(tunggu ? 'hourglass' : 'circle-check') + '<h3>' + (tunggu ? 'Bukti sedang diverifikasi' : 'Tidak ada tagihan yang perlu dibayar') + '</h3><p>' + (tunggu ? 'Anda akan menerima notifikasi setelah Admin memverifikasi pembayaran.' : 'Invoice akan muncul di sini setelah diterbitkan Tim Empila.') + '</p><a class="btn btn-garis" href="#/pengajuan/' + e(ctx.p.kode) + '">Lihat Status</a></div>';
        return;
      }
      var rek = setelan(k, 'REKENING_BAYAR');
      ctx.el.innerHTML = '<div class="pemberitahuan info">' + ikon('shield-check', 'sm') + '<span><b>Transaksi Aman:</b> bayar hanya ke rekening resmi Empila di bawah ini. Jangan transfer langsung ke tutor.</span></div>' +
        '<div class="kartu bagian" style="margin-top:14px"><p class="tiny muted">Rekening Tujuan</p><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-top:4px"><b style="color:var(--primary);font-size:15.5px">' + e(rek) + '</b><button class="btn btn-lembut kecil" type="button" data-salin-rek>' + ikon('copy', 'xs') + 'Salin</button></div></div>' +
        '<form class="form bagian" id="fBayar" novalidate><section class="kelompok"><h3><i>1</i>Pilih Invoice</h3><p class="tiny muted">Satu bukti transfer boleh untuk beberapa invoice sekaligus.</p>' +
        daftar.map(function (i) { return '<label class="cek kartu tepi" style="padding:12px"><input type="checkbox" name="inv" value="' + e(i.nomor) + '" data-total="' + i.total + '"' + (i.kode === ctx.p.kode ? ' checked' : '') + '><span style="flex:1"><b class="mono" style="color:var(--primary)">' + e(i.nomor) + '</b><span class="tiny muted" style="display:block">' + e(i.layanan + ' • ' + i.kode) + ' · jatuh tempo ' + tgl(i.jatuh_tempo) + '</span></span><b style="color:var(--primary)">' + rp(i.total) + '</b></label>'; }).join('') +
        '<div class="baris-info"><div><span class="k">Total dipilih</span><b class="v" id="totalPilih" style="font-size:18px">' + rp(0) + '</b></div></div></section>' +
        '<section class="kelompok"><h3><i>2</i>Data Transfer</h3><div class="grid2">' + fld('jumlah_transfer', 'Jumlah Ditransfer (Rp)', { tipe: 'number', ikon: 'banknote' }) + fld('nama_pengirim', 'Nama Pemilik Rekening Pengirim', { ac: 'name', nilai: (Klien.profil() || {}).nama || '' }) + '</div>' +
        fld('metode', 'Metode', { tipe: 'select', opsi: ['Transfer Bank', 'QRIS', 'E-Wallet', 'Setor Tunai'] }) +
        '<div class="field" data-f="bukti"><span class="label">Foto / Berkas Bukti Transfer</span><label class="unggah" id="zonaBukti">' + ikon('image-up', 'lg') + '<b style="color:var(--primary)">Pilih foto atau PDF</b><span>JPG/PNG otomatis dikompres · PDF maks. 2,5 MB</span><input type="file" accept="image/*,application/pdf" id="inBukti" hidden></label></div></section>' +
        '<button class="btn btn-emas penuh" type="submit" id="bBayar">' + ikon('send', 'sm') + 'Kirim Bukti Pembayaran</button></form>';
      var f = $('#fBayar', ctx.el), bukti = null;
      var hitung = function () { var t = $$('[name=inv]:checked', f).reduce(function (a, c) { return a + (+c.getAttribute('data-total')); }, 0); $('#totalPilih', f).textContent = rp(t); f.jumlah_transfer.value = t || ''; };
      hitung();
      ctx.on('change', '[name=inv]', hitung);
      ctx.on('click', '[data-salin-rek]', function () { salin(rek.replace(/^\D*?(\d[\d\s-]{5,})\D.*$/, '$1').trim() || rek, 'Nomor rekening'); });
      $('#inBukti', f).addEventListener('change', function (ev) {
        var file = ev.target.files[0], z = $('#zonaBukti', f);
        bacaBerkas(file, 1600).then(function (b) {
          bukti = b; z.classList.add('ada');
          z.innerHTML = (b.mime === 'application/pdf' ? ikon('file-text', 'xl') + '<b>' + e(b.nama) + '</b>' : '<img src="' + b.data + '" alt="Pratinjau bukti">') + '<span>Ketuk untuk mengganti</span>';
          z.appendChild(ev.target);
        }).catch(function (x) { toast(x.message, 'gagal'); });
      });
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var inv = $$('[name=inv]:checked', f).map(function (c) { return c.value; }), d = bacaForm(f), er = {};
        if (!inv.length) { toast('Pilih minimal satu invoice.', 'gagal'); return; }
        if (!(+d.jumlah_transfer > 0)) er.jumlah_transfer = 'Isi jumlah yang ditransfer.';
        if (String(d.nama_pengirim).length < 3) er.nama_pengirim = 'Isi nama pemilik rekening.';
        if (!bukti) er.bukti = 'Unggah bukti transfer.';
        if (Object.keys(er).length) return tampilGalat(f, er);
        var b = $('#bBayar', f); tombolMemuat(b, true);
        T('bayar.kirim', { wa: wa, invoices: inv, jumlah_transfer: +d.jumlah_transfer, nama_pengirim: d.nama_pengirim, metode: d.metode, bukti: { mime: bukti.mime, data: bukti.data } }, { batasMs: 90000 })
          .then(function (r) {
            toast(r.selisih > 0 ? 'Bukti terkirim. Kelebihan ' + rp(r.selisih) + ' akan dikonfirmasi Admin.' : r.selisih < 0 ? 'Bukti terkirim. Kurang ' + rp(-r.selisih) + ' — Admin akan menghubungi Anda.' : 'Bukti pembayaran terkirim. Terima kasih!', 'ok');
            location.hash = '#/pengajuan/' + ctx.p.kode;
          }).catch(function (x) { tombolMemuat(b, false); if (x.fields) tampilGalat(f, x.fields, x.message); else toast(x.message, 'gagal'); });
      });
    });
  }
});

/* =====================================================================
 * KWITANSI (cetak / PDF, QR verifikasi HMAC) & CEK KWITANSI
 * ===================================================================== */
function htmlKwitansi(d, qr) {
  return '<article class="kwitansi" id="kwitansi"><div class="kw-kepala"><div style="display:flex;gap:12px;align-items:center"><img src="img/logo.svg" alt="" width="46" height="46"><div><b style="color:var(--primary);font-size:16px;letter-spacing:1px">' + e(d.institusi) + '</b><p class="tiny muted">Empila Learning Network · Head Office</p></div></div>' +
    '<div style="text-align:right"><h2>KWITANSI</h2><p class="mono" style="color:var(--primary)">' + e(d.no) + '</p><p class="tiny muted">' + tglJam(d.tanggal) + '</p></div></div>' +
    '<dl class="baris-info" style="margin-top:10px"><div><dt>Telah diterima dari</dt><dd>' + e(d.penerima) + (d.instansi ? ' — ' + e(d.instansi) : '') + '</dd></div><div><dt>Pengirim / metode</dt><dd>' + e(d.pengirim + ' · ' + d.metode) + '</dd></div></dl>' +
    '<table><thead><tr><th>Invoice</th><th>Keterangan</th><th class="n">Jumlah</th></tr></thead><tbody>' + d.item.map(function (i) { return '<tr><td class="mono" style="font-size:12px">' + e(i.invoice) + '<br><span class="muted">' + e(i.kode) + '</span></td><td>' + e(i.rincian) + (i.potongan ? '<br><span class="tiny muted">Potongan ' + rp(i.potongan) + '</span>' : '') + (i.biaya_admin ? '<br><span class="tiny muted">Termasuk biaya admin ' + rp(i.biaya_admin) + '</span>' : '') + '</td><td class="n">' + rp(i.total) + '</td></tr>'; }).join('') +
    '<tr><td colspan="2" class="n"><b>Total</b></td><td class="n total">' + rp(d.total) + '</td></tr></tbody></table>' +
    '<div class="kw-kaki"><div><span class="lunas">LUNAS</span><p class="tiny muted" style="margin-top:12px">Diverifikasi oleh ' + e(d.verifikator) + '<br>Pindai QR untuk memeriksa keaslian kwitansi.</p></div><div style="text-align:center">' + (qr ? '<img class="qr" src="' + qr + '" alt="QR verifikasi kwitansi">' : '') + '<p class="tiny muted mono" style="font-size:9px;max-width:140px;word-break:break-all">' + e(d.no + '.' + d.tanda) + '</p></div></div></article>';
}
function qrDataUrl(teks) { return muatSkrip('js/vendor/qrcode.js').then(function () { var q = window.qrcode(0, 'M'); q.addData(teks); q.make(); return q.createDataURL(5, 2); }).catch(function () { return ''; }); }
Router.daftar('kwitansi/:no', { id: 'kwitansi', tab: 'profil', judul: 'Kwitansi', kembali: '#/profil?tab=tagihan', kerangka: 'kartu',
  render: function (ctx) {
    var no = ctx.p.no, p = { no: no };
    var ambil = Sesi.ada() && Sesi.boleh('invoice.lihat') ? Promise.resolve() : Klien.lacak().then(function (data) {
      var r = data.filter(function (x) { return (x.invoice || []).some(function (i) { return i.no_kwitansi === no; }); })[0];
      if (!r) throw new ApiError('FORBIDDEN', 'Kwitansi ini tidak terhubung dengan pengajuan di perangkat ini.');
      p.kode = r.kode; p.wa = (Klien.daftar().filter(function (d) { return d.kode === r.kode; })[0] || {}).wa;
    });
    return ambil.then(function () { return Q('kwitansi.data', p); }).then(function (d) {
      var url = /^https?:/.test(d.url) ? d.url : location.href.split('#')[0] + d.url;
      return qrDataUrl(url).then(function (qr) {
        ctx.el.innerHTML = htmlKwitansi(d, qr) + '<div class="no-print" style="display:grid;gap:10px;max-width:760px;margin:16px auto 0"><button class="btn btn-navy penuh" type="button" data-pdf>' + ikon('file-down', 'sm') + 'Unduh PDF</button><button class="btn btn-garis penuh" type="button" data-cetak>' + ikon('printer', 'sm') + 'Cetak</button></div>';
        ctx.on('click', '[data-cetak]', function () { window.print(); });
        ctx.on('click', '[data-pdf]', function (ev, b) { tombolMemuat(b, true); muatSkrip('js/ekspor.js').then(function () { return Ekspor.kwitansiPdf(d, qr); }).catch(function (x) { toast(x.message, 'gagal'); }).then(function () { tombolMemuat(b, false); }); });
      });
    });
  }
});
Router.daftar('cek-kwitansi/:kode', { tab: 'beranda', judul: 'Verifikasi Kwitansi', kembali: '#/',
  render: function (ctx) {
    return Q('kwitansi.verify', { kode: ctx.p.kode }).then(function (v) {
      ctx.el.innerHTML = v.valid ? '<div class="sukses"><span class="centang">' + ikon('shield-check') + '</span><h2>Kwitansi Asli</h2><p class="muted">Diterbitkan oleh ' + e(v.institusi) + '</p></div><div class="kartu"><dl class="baris-info"><div><dt>Nomor</dt><dd class="mono">' + e(v.no) + '</dd></div><div><dt>Tanggal</dt><dd>' + tglJam(v.tanggal) + '</dd></div><div><dt>Atas nama</dt><dd>' + e(v.nama) + '</dd></div><div><dt>Total</dt><dd>' + rp(v.total) + '</dd></div><div><dt>Jumlah invoice</dt><dd>' + v.jumlah_item + '</dd></div></dl></div>'
        : '<div class="sukses"><span class="centang" style="background:var(--st-cancel-bg);color:var(--st-cancel)">' + ikon('shield-x') + '</span><h2>Kwitansi Tidak Valid</h2><p class="muted">Kode verifikasi tidak cocok dengan data Empila. Hubungi Tim Empila Head Office.</p><a class="btn btn-garis" href="#/bantuan">Hubungi Kami</a></div>';
    });
  }
});

/* =====================================================================
 * BANTUAN, SYARAT, DEMO, 404
 * ===================================================================== */
Router.daftar('bantuan', { tab: 'profil', judul: 'Dukungan Tim Empila', sub: 'Kami siap membantu', kembali: '#/',
  muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) {
    return katalog().then(function (k) {
      var wa = setelan(k, 'WA_HEAD_OFFICE'), em = setelan(k, 'EMAIL_HEAD_OFFICE');
      var pesan = encodeURIComponent('Halo Tim Empila, saya butuh bantuan' + (Klien.daftar()[0] ? ' untuk pengajuan ' + Klien.daftar()[0].kode : '') + '.');
      ctx.el.innerHTML = '<div class="kartu" style="display:grid;gap:12px"><p>Semua komunikasi layanan dilakukan melalui <b>Empila Head Office</b> agar jadwal, pembayaran, dan kualitas belajar tetap terjamin.</p>' +
        (wa ? '<a class="btn btn-emas penuh" target="_blank" rel="noopener" href="https://wa.me/' + hp08(wa).replace(/^0/, '62') + '?text=' + pesan + '">' + ikon('message-circle', 'sm') + 'Chat WhatsApp Head Office</a>' : '<div class="pemberitahuan peringatan">' + ikon('info', 'sm') + '<span>Nomor WhatsApp Head Office belum diatur.</span></div>') +
        (em ? '<a class="btn btn-garis penuh" href="mailto:' + e(em) + '">' + ikon('mail', 'sm') + e(em) + '</a>' : '') +
        '<p class="small muted">' + ikon('clock', 'xs') + ' ' + e(setelan(k, 'JAM_LAYANAN')) + '</p></div>' +
        '<section class="bagian"><div class="bagian-h"><h2>Pertanyaan Umum</h2></div><div class="daftar">' +
        [['Bagaimana cara melihat status pengajuan?', 'Buka tab Profil. Pengajuan dari perangkat ini muncul otomatis. Dari perangkat lain, pilih "Tambah pengajuan dengan kode booking".'],
          ['Bisakah saya menghubungi tutor langsung?', 'Demi keamanan dan kualitas layanan, kontak tutor dikelola Tim Empila. Semua penjadwalan dan pembayaran dilakukan melalui Head Office.'],
          ['Ke mana saya membayar?', 'Hanya ke rekening resmi Empila yang tercantum di halaman pembayaran, lalu unggah bukti transfer. Kwitansi resmi terbit setelah diverifikasi.'],
          ['Apakah data saya aman?', 'Data Anda hanya dipakai untuk proses layanan Empila. Nomor dan alamat hanya dibagikan ke tutor yang ditugaskan.']]
          .map(function (x) { return '<details class="kartu tepi"><summary style="cursor:pointer;font-weight:600;color:var(--primary)">' + x[0] + '</summary><p class="small" style="margin-top:8px">' + x[1] + '</p></details>'; }).join('') + '</div></section>';
    });
  }
});
Router.daftar('syarat', { tab: 'profil', judul: 'Syarat dan Ketentuan', kembali: '#/profil', muat: function () { return [['katalog.boot', {}]]; },
  render: function (ctx) { return katalog().then(function (k) { ctx.el.innerHTML = '<div class="kartu"><p style="white-space:pre-line">' + e(setelan(k, 'SYARAT_KETENTUAN')) + '</p></div>'; }); } });
Router.daftar('tentang-demo', { tab: 'profil', judul: 'Tentang Mode Demo', kembali: '#/',
  render: function (ctx) {
    ctx.el.innerHTML = '<div class="kartu" style="display:grid;gap:12px"><p>Aplikasi sedang berjalan dalam <b>Mode Demo</b>: backend Google Apps Script disimulasikan di browser ini dengan data contoh, sehingga semua fitur bisa dicoba tanpa server.</p>' +
      '<p class="small muted">Mode demo aktif bila <code>js/config.js</code> belum berisi URL /exec Apps Script. Setelah diisi, aplikasi otomatis memakai Google Sheets Anda.</p>' +
      '<p class="small">Coba panel admin: Profil → Masuk ke Panel Admin → pilih peran (Super Admin, Admin, Admin QC, Marketing).</p>' +
      '<button class="btn btn-merah" type="button" id="resetDemo">' + ikon('rotate-ccw', 'sm') + 'Reset data demo</button></div>';
    $('#resetDemo', ctx.el).onclick = function () { konfirmasi('Reset data demo?', 'Semua data contoh di browser ini dikembalikan ke awal.', { ya: 'Reset', bahaya: true }).then(function (r) { if (!r) return; Lokal.del('empila_demo_v1'); Klien.bersihkan(); Sesi.hapus(); Lokal.del('empila_c_katalog.boot'); location.hash = '#/'; location.reload(); }); };
  }
});
Router.daftar('404', { id: '404', judul: 'Halaman tidak ditemukan', kembali: '#/',
  render: function (ctx) { ctx.el.innerHTML = '<div class="kosong">' + ikon('map') + '<h3>Halaman tidak ditemukan</h3><p>Tautan mungkin sudah berubah.</p><a class="btn btn-navy" href="#/">Ke Beranda</a></div>'; } });

/* =====================================================================
 * MASUK PANEL ADMIN (Google · akses darurat · demo per peran)
 * ===================================================================== */
function selesaiMasuk(res, ke) {
  Sesi.simpan(res.data.token, res.data.me);
  var boot = res.sesudah && res.sesudah[0];
  var lanjut = boot && boot.ok ? Promise.resolve(boot.data) : API.panggil('auth.boot', {});
  return lanjut.then(function (b) { Sesi.terapkanBoot(b); toast('Selamat datang, ' + (b.me.nama || b.me.email) + '.', 'ok'); location.hash = '#/' + (ke || 'admin'); });
}
function masukDengan(aksi, payload, ke, btn) {
  Data.hapusSemua();
  if (btn) tombolMemuat(btn, true);
  return T(aksi, payload, { lengkap: true, sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function (res) { return selesaiMasuk(res, ke); })
    .catch(function (x) { if (btn) tombolMemuat(btn, false); toast(x.message, 'gagal'); throw x; });
}
Router.daftar('masuk', { tab: 'profil', judul: 'Masuk Panel Admin', sub: 'Khusus tim internal Empila', kembali: '#/profil',
  render: function (ctx) {
    if (Sesi.ada()) { location.replace('#/admin'); return; }
    API.hangatkan('admin');
    var ke = ctx.q.ke || 'admin';
    return Q('auth.config', {}).then(function (c) {
      ctx.el.innerHTML = '<div class="kartu" style="max-width:440px;margin:12px auto;display:grid;gap:16px;justify-items:center;text-align:center;padding:28px 20px"><img src="img/logo.svg" alt="" width="64" height="64"><div><h2>Panel Admin Empila</h2><p class="small muted">Masuk dengan akun Google yang terdaftar di sheet Admin.</p></div>' +
        (c.googleClientId ? '<div id="gBtn" style="min-height:44px"></div><p class="tiny muted" id="gInfo">Memuat tombol Google…</p>' : '<div class="pemberitahuan peringatan" style="text-align:left">' + ikon('info', 'sm') + '<span>Login Google belum diaktifkan. Super Admin masuk dengan <b>Akses Darurat</b>, lalu mengisi Google Client ID di menu Pengaturan.</span></div>') +
        (c.demo || DEMO ? '<div style="width:100%;display:grid;gap:8px"><p class="small" style="font-weight:600;color:var(--primary)">Mode Demo — masuk sebagai:</p>' + [['super_admin', 'Super Admin'], ['admin', 'Admin Head Office'], ['admin_qc', 'Admin QC'], ['marketing', 'Marketing']].map(function (r) { return '<button class="btn btn-lembut penuh" type="button" data-demo="' + r[0] + '">' + ikon('user-round', 'sm') + r[1] + '</button>'; }).join('') + '</div>' : '') +
        '<a class="btn btn-teks" href="#/masuk/darurat' + (ctx.q.ke ? '?ke=' + encodeURIComponent(ctx.q.ke) : '') + '">' + ikon('key-round', 'sm') + 'Akses darurat</a></div>';
      ctx.on('click', '[data-demo]', function (ev, b) { masukDengan('auth.demo', { role: b.getAttribute('data-demo') }, ke, b).catch(function () { }); });
      if (c.googleClientId) ctx.nanti(function () {
        muatSkrip('https://accounts.google.com/gsi/client').then(function () {
          if (ctx.basi() || !window.google) return;
          google.accounts.id.initialize({ client_id: c.googleClientId, callback: function (r) { masukDengan('auth.google', { credential: r.credential }, ke).catch(function () { }); }, ux_mode: 'popup' });
          var w = Math.min(320, $('#gBtn').parentNode.clientWidth - 40);
          google.accounts.id.renderButton($('#gBtn'), { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: w });
          var info = $('#gInfo'); if (info) info.remove();
        }).catch(function () { var info = $('#gInfo'); if (info) info.textContent = 'Tombol Google gagal dimuat. Periksa koneksi, atau gunakan akses darurat.'; });
      });
    });
  }
});
Router.daftar('masuk/darurat', { id: 'darurat', tab: 'profil', judul: 'Akses Darurat', sub: 'Untuk masuk pertama / bila login Google bermasalah', kembali: '#/masuk',
  render: function (ctx) {
    if (Sesi.ada()) { location.replace('#/admin'); return; }
    ctx.el.innerHTML = '<form class="kelompok" id="fDar" novalidate style="max-width:440px;margin:12px auto"><div class="pemberitahuan peringatan">' + ikon('triangle-alert', 'sm') + '<span>Sandi darurat tampil sekali di Log eksekusi saat setupAppEnvironment. Akses terkunci 15 menit setelah 5x salah.</span></div>' +
      fld('username', 'Nama Pengguna', { ac: 'username', nilai: 'darurat', ikon: 'user-round' }) + fld('password', 'Kata Sandi', { tipe: 'password', ac: 'current-password', ikon: 'key-round' }) +
      '<button class="btn btn-navy penuh" type="submit" id="bDar">' + ikon('log-in', 'sm') + 'Masuk</button></form>';
    var f = $('#fDar', ctx.el);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); var d = bacaForm(f); if (!d.password) return tampilGalat(f, { password: 'Isi kata sandi.' }); masukDengan('auth.darurat', d, ctx.q.ke, $('#bDar', f)).catch(function () { }); });
  }
});
