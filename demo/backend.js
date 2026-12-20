/* Salinan backend Apps Script untuk Mode Demo — dibangun otomatis oleh tools/bangun.js. Jangan diedit manual. */
window.BACKEND_GAS_PABRIK = function (SpreadsheetApp, CacheService, PropertiesService, LockService, Utilities, Session, ContentService, MailApp, UrlFetchApp, DriveApp, ScriptApp, Logger, console) {
/* Config.gs */
/* =====================================================================
 * Config.gs — Konfigurasi inti Empila Learning Network (Fase 1)
 * Versi, struktur tabel, peran & izin (matriks PRD 3.2), alur status,
 * kategori katalog, pengaturan bawaan, dan kejadian notifikasi.
 * ===================================================================== */

var APP_VERSION = '1.0.0';
var APP_NAME = 'Empila Learning Network';
var TZ = 'Asia/Jakarta';

/* ---------- Struktur tabel (nama sheet → kolom). kunci = kolom unik untuk indeks.
   teks = kolom yang WAJIB berformat teks (nomor HP, kode) agar angka 0 di depan tidak hilang. */
var SKEMA = {
  Layanan: { kunci: 'kode', kolom: ['kode', 'kategori', 'sub_kategori', 'judul', 'subjudul', 'ikon', 'label_cta', 'jenis_aksi', 'harga', 'satuan_harga', 'deskripsi', 'urutan', 'aktif'] },
  Skema_BNSP: { kunci: 'kode', kolom: ['kode', 'nama_skema', 'level', 'unit_kompetensi', 'syarat_peserta', 'jadwal_uji', 'biaya', 'aktif'] },
  Tutor: { kunci: 'id', kolom: ['id', 'nama', 'gelar', 'foto_id', 'foto_url', 'bio', 'pendidikan', 'sertifikasi', 'pengalaman', 'mode_belajar', 'kota_jangkauan', 'jenjang', 'status', 'id_mitra', 'telepon_privat', 'email_privat', 'cv_id', 'sertifikat_id', 'dibuat_pada', 'diperbarui_pada'] },
  Keahlian_Tutor: { kunci: 'id', kolom: ['id', 'id_tutor', 'kode_layanan', 'terverifikasi'] },
  Pengajuan: { kunci: 'kode_booking', kolom: ['kode_booking', 'dibuat_pada', 'jenis_form', 'kode_layanan', 'nama_klien', 'kontak_klien', 'email_klien', 'instansi', 'nama_murid', 'jenjang', 'kelas', 'mode_belajar', 'kota', 'alamat_kunjungan', 'preferensi_jadwal', 'id_tutor', 'status', 'qc_status', 'qc_catatan', 'qc_oleh', 'qc_pada', 'catatan_klien', 'detail', 'sumber', 'diperbarui_pada'] },
  Invoice: { kunci: 'nomor_invoice', kolom: ['nomor_invoice', 'kode_booking', 'subtotal', 'biaya_admin', 'potongan', 'alasan_potongan', 'total', 'status_bayar', 'jatuh_tempo', 'rincian', 'catatan', 'diterbitkan_oleh', 'diterbitkan_pada', 'tanggal_lunas', 'no_kwitansi', 'pengingat_h3', 'pengingat_h0'] },
  Pembayaran: { kunci: 'id', kolom: ['id', 'grup_bayar', 'nomor_invoice', 'kode_booking', 'jumlah', 'jumlah_transfer', 'metode', 'nama_pengirim', 'bukti_id', 'status', 'dibuat_pada', 'diverifikasi_oleh', 'diverifikasi_pada', 'catatan', 'no_kwitansi'] },
  Admin: { kunci: 'email', kolom: ['email', 'nama', 'role', 'status', 'dibuat_pada', 'login_terakhir'] },
  Log: { kunci: null, kolom: ['waktu', 'email_pelaku', 'role_pelaku', 'aksi', 'id_objek', 'nilai_lama', 'nilai_baru'] },
  Notifikasi: { kunci: 'id', kolom: ['id', 'kode_booking', 'jenis', 'judul', 'pesan', 'status_terkait', 'dibuat_pada'] },
  Pengaturan: { kunci: 'kunci', kolom: ['kunci', 'nilai', 'keterangan'] },
  AntrianNotif: { kunci: 'id', kolom: ['id', 'kanal', 'tujuan', 'nama_penerima', 'subjek', 'pesan', 'event', 'ref_id', 'blast_id', 'status', 'percobaan', 'respon', 'dibuat_pada', 'dikirim_pada'] },
  BlastWA: { kunci: 'id', kolom: ['id', 'judul', 'pesan', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuran_batch', 'jeda_detik', 'status', 'dibuat_oleh', 'dibuat_pada', 'selesai_pada'] },
  CRM_Kontak: { kunci: 'id', kolom: ['id', 'nama', 'email', 'no_wa', 'segmen', 'sumber', 'ref_id', 'tag', 'status_wa', 'cek_wa_pada', 'opt_out', 'catatan', 'jumlah_pesan', 'terakhir_dihubungi', 'dibuat_pada', 'diperbarui_pada'] },
  CRM_Interaksi: { kunci: 'id', kolom: ['id', 'id_kontak', 'kanal', 'arah', 'ringkasan', 'ref_id', 'oleh', 'tanggal'] }
};

/* ---------- Peran (PRD 3.1) */
var PERAN = {
  super_admin: 'Super Admin',
  admin: 'Admin Head Office',
  admin_qc: 'Admin QC',
  marketing: 'Marketing'
};
var SEMUA_ADMIN = ['super_admin', 'admin', 'admin_qc', 'marketing'];

/* ---------- Matriks izin (PRD 3.2). Diperiksa di server untuk SETIAP aksi. */
var IZIN = {
  'dash.lihat':          SEMUA_ADMIN,
  'pengajuan.lihat':     SEMUA_ADMIN,                          // marketing hanya melihat (kontak disamarkan)
  'pengajuan.status':    ['super_admin', 'admin'],
  'pengajuan.qc':        ['super_admin', 'admin', 'admin_qc'],
  'pengajuan.tugaskan':  ['super_admin', 'admin'],
  'invoice.terbit':      ['super_admin', 'admin'],
  'invoice.lihat':       ['super_admin', 'admin', 'admin_qc'],
  'bayar.verifikasi':    ['super_admin', 'admin'],
  'tutor.lihat':         SEMUA_ADMIN,
  'tutor.kelola':        ['super_admin', 'admin'],
  'tutor.kontak':        ['super_admin', 'admin'],             // telepon_privat hanya untuk penugasan
  'master.kelola':       ['super_admin'],
  'akun.kelola':         ['super_admin'],
  'log.lihat':           ['super_admin', 'admin', 'admin_qc'],
  'log.ekspor':          ['super_admin'],
  'laporan.unduh':       SEMUA_ADMIN,
  'crm.lihat':           ['super_admin', 'admin', 'marketing'],
  'crm.kelola':          ['super_admin', 'admin', 'marketing'],
  'notif.setelan':       ['super_admin'],
  'setelan.kelola':      ['super_admin'],
  'migrasi':             ['super_admin']
};
function boleh_(role, izin) { var d = IZIN[izin]; return !!(d && d.indexOf(role) > -1); }

/* ---------- Menu panel admin (difilter per peran di auth.boot) */
var MENU_ADMIN = [
  { id: 'admin',            label: 'Dashboard',        ikon: 'layout-dashboard', izin: 'dash.lihat' },
  { id: 'admin/pengajuan',  label: 'Pengajuan',        ikon: 'clipboard-list',   izin: 'pengajuan.lihat' },
  { id: 'admin/tagihan',    label: 'Tagihan & Bayar',  ikon: 'receipt',          izin: 'invoice.lihat' },
  { id: 'admin/tutor',      label: 'Tutor & Trainer',  ikon: 'graduation-cap',   izin: 'tutor.lihat' },
  { id: 'admin/crm',        label: 'CRM & Blast WA',   ikon: 'contact',          izin: 'crm.lihat' },
  { id: 'admin/master',     label: 'Master Layanan',   ikon: 'layout-grid',      izin: 'master.kelola' },
  { id: 'admin/akun',       label: 'Akun Admin',       ikon: 'user-cog',         izin: 'akun.kelola' },
  { id: 'admin/log',        label: 'Log Perubahan',    ikon: 'history',          izin: 'log.lihat' },
  { id: 'admin/laporan',    label: 'Laporan',          ikon: 'chart-column',     izin: 'laporan.unduh' },
  { id: 'admin/setelan',    label: 'Pengaturan',       ikon: 'settings',         izin: 'setelan.kelola' }
];

/* ---------- Alur status pengajuan (PRD F8) */
var STATUS = {
  pending_admin:   'Pending Admin',
  waiting_payment: 'Waiting Payment',
  active:          'Active',
  completed:       'Completed',
  cancelled:       'Cancelled'
};
var ALUR = {
  pending_admin:   ['waiting_payment', 'cancelled'],
  waiting_payment: ['active', 'cancelled', 'pending_admin'],
  active:          ['completed', 'cancelled'],
  completed:       [],
  cancelled:       ['pending_admin']
};
var STATUS_BAYAR = { belum_bayar: 'Belum Bayar', menunggu_verifikasi: 'Menunggu Verifikasi', lunas: 'Lunas', batal: 'Dibatalkan' };

/* ---------- Kategori katalog (urutan tampil di tab Pembelajaran) */
var KATEGORI = [
  { kode: 'basic',         judul: 'Mapel',         subjudul: 'Belajar lebih luas, lebih siap',               ikon: 'book-open' },
  { kode: 'extra',         judul: 'Mapel Extra',   subjudul: 'Kembangkan bakat dan minatmu',                 ikon: 'mic-vocal' },
  { kode: 'profesional',   judul: 'Profesional',   subjudul: 'Tingkatkan kompetensi, raih karier lebih baik', ikon: 'briefcase' },
  { kode: 'kewirausahaan', judul: 'Kewirausahaan', subjudul: 'Bangun dan kembangkan usahamu',                ikon: 'lightbulb' },
  { kode: 'ventura',       judul: 'Ventura',       subjudul: 'Travel, Learn, Experience',                    ikon: 'plane-takeoff' }
];
var JENIS_AKSI = ['booking_form', 'scheme_modal', 'proposal_request', 'event_form', 'consult_form', 'mitra_form'];
var JENJANG = ['TK', 'SD', 'SMP', 'SMA/MA', 'Umum'];
var MODE_BELAJAR = { online: 'Online', home_visit: 'Home Visit', offline: 'Tatap Muka' };

/* ---------- Pengaturan bawaan (Kelas C: boleh di sheet Pengaturan) */
var SETELAN_BAWAAN = {
  NAMA_INSTITUSI:      ['Empila Institute', 'Nama lembaga di aplikasi, email, dan kwitansi'],
  HERO_JUDUL:          ['Satu Platform, Semua Terhubung', 'Judul hero beranda'],
  HERO_SUB:            ['Les privat, sertifikasi BNSP, dan pelatihan terkelola langsung oleh Tim Empila.', 'Kalimat pendukung hero'],
  TAGLINE:             ['Learning. Connecting. Growing Together.', 'Tagline beranda (PRD 9.5 — pilih satu)'],
  WA_HEAD_OFFICE:      ['', 'Nomor WhatsApp Head Office untuk tombol Dukungan (bukan nomor tutor)'],
  EMAIL_HEAD_OFFICE:   ['', 'Email Head Office yang tampil di halaman bantuan'],
  EMAIL_ADMIN_NOTIF:   ['', 'Email penerima ringkasan pengajuan baru (pisahkan dengan koma)'],
  JAM_LAYANAN:         ['Senin–Sabtu, 08.00–17.00 WIB', 'Jam layanan Head Office'],
  KOTA_LAYANAN:        ['Bandung, Cimahi, Jakarta, Bogor, Surabaya, Yogyakarta', 'Daftar kota untuk filter (pisahkan koma)'],
  REKENING_BAYAR:      ['Bank BSI 0000000000 a.n. Empila Institute', 'Rekening tujuan transfer yang tampil di halaman pembayaran'],
  BIAYA_ADMIN_DEFAULT: ['5000', 'Biaya admin bawaan saat menerbitkan invoice (Rp)'],
  JATUH_TEMPO_HARI:    ['3', 'Jatuh tempo invoice (hari setelah terbit)'],
  APP_URL:             ['', 'Alamat situs frontend (GitHub Pages) untuk tautan di pesan'],
  NOTIF_WA_AKTIF:      ['off', 'Saklar utama notifikasi WhatsApp (on/off)'],
  NOTIF_EMAIL_AKTIF:   ['on', 'Saklar utama notifikasi email (on/off)'],
  SYARAT_KETENTUAN:    ['Seluruh pendaftaran, komunikasi awal, dan pembayaran dilakukan melalui Empila Head Office. Klien dan tutor tidak bertransaksi langsung di luar sistem. Data pribadi hanya dipakai untuk proses layanan Empila.', 'Teks Syarat & Ketentuan']
};
/* Hanya kunci ini yang boleh dikirim ke halaman publik (allowlist) */
var SETTING_PUBLIK = ['NAMA_INSTITUSI', 'HERO_JUDUL', 'HERO_SUB', 'TAGLINE', 'WA_HEAD_OFFICE', 'EMAIL_HEAD_OFFICE', 'JAM_LAYANAN', 'KOTA_LAYANAN', 'REKENING_BAYAR', 'SYARAT_KETENTUAN'];

/* ---------- Kejadian notifikasi (WA & Email). Templat memakai {variabel}. */
var NOTIF_EVENTS = {
  PENGAJUAN_DITERIMA: { label: 'Pengajuan diterima (ke klien)', wa: true, email: true,
    subjek: 'Pengajuan {kode} diterima — {institusi}',
    pesan: 'Halo {nama},\nPengajuan *{layanan}* Anda sudah kami terima dengan kode booking *{kode}*.\nTim Empila Head Office akan menghubungi Anda untuk langkah berikutnya.\nCek status: {link}\n— {institusi}' },
  PENGAJUAN_BARU_ADMIN: { label: 'Pengajuan baru (ringkasan ke admin)', wa: false, email: true, admin: true,
    subjek: 'Pengajuan baru {kode}', pesan: '{kode} · {layanan} · {nama} · {kota}' },
  TUTOR_DITUGASKAN: { label: 'Tutor ditugaskan (ke klien)', wa: true, email: false,
    subjek: 'Tutor untuk {kode}', pesan: 'Halo {nama},\nTutor *{tutor}* telah ditugaskan untuk pengajuan *{kode}* ({layanan}).\nJadwal dikonfirmasi oleh Tim Empila Head Office.\n— {institusi}' },
  TAGIHAN_TERBIT: { label: 'Invoice terbit (ke klien)', wa: true, email: true,
    subjek: 'Invoice {invoice} — {institusi}', pesan: 'Halo {nama},\nInvoice *{invoice}* untuk *{layanan}* sebesar *{total}* telah terbit. Jatuh tempo: {jatuhTempo}.\nBayar & unggah bukti transfer: {link}\n— {institusi}' },
  BUKTI_MASUK_ADMIN: { label: 'Bukti transfer masuk (ringkasan ke admin)', wa: false, email: true, admin: true,
    subjek: 'Bukti transfer {kode}', pesan: '{kode} · {invoice} · {total} · {nama}' },
  PEMBAYARAN_DITERIMA: { label: 'Pembayaran diverifikasi (ke klien)', wa: true, email: true,
    subjek: 'Pembayaran diterima — {kwitansi}', pesan: 'Halo {nama},\nPembayaran *{invoice}* sebesar *{total}* telah diverifikasi. Nomor kwitansi: *{kwitansi}*.\nKwitansi dapat dicetak di: {link}\n— {institusi}' },
  PEMBAYARAN_DITOLAK: { label: 'Pembayaran ditolak (ke klien)', wa: true, email: true,
    subjek: 'Bukti pembayaran perlu diperbaiki', pesan: 'Halo {nama},\nBukti pembayaran untuk *{invoice}* belum dapat kami verifikasi.\nCatatan: {catatan}\nSilakan unggah ulang di: {link}\n— {institusi}' },
  STATUS_BERUBAH: { label: 'Status pengajuan berubah (ke klien)', wa: true, email: false,
    subjek: 'Status {kode}: {status}', pesan: 'Halo {nama},\nStatus pengajuan *{kode}* ({layanan}) kini: *{status}*.\n{catatan}\n— {institusi}' },
  PENGINGAT_TAGIHAN: { label: 'Pengingat jatuh tempo H-3 & H-0', wa: true, email: false,
    subjek: 'Pengingat invoice {invoice}', pesan: 'Halo {nama},\nPengingat: invoice *{invoice}* sebesar *{total}* jatuh tempo *{jatuhTempo}*.\nBayar di: {link}\n— {institusi}' }
};

/* ---------- Rahasia yang boleh diubah dari dashboard (allowlist R5) */
var RAHASIA_DASHBOARD = ['FONNTE_TOKEN', 'GOOGLE_CLIENT_ID'];

/* Core.gs */
/* =====================================================================
 * Core.gs — Inti server: pintu masuk REST (doGet/doPost), batch, _sesudah,
 * cache respons L2, Script Properties sekali baca, utilitas umum.
 * Kontrak: POST text/plain {action, token, payload}
 *       → {ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, nq?, sesudah?}
 * ===================================================================== */

/* ---------- Registry aksi: A[nama] = { izin, tulis, publik, fn(ctx, p) }
   Aman terhadap urutan berkas di editor (berkas lain boleh dimuat lebih dulu). */
var A = A || {};
function aksi(nama, def) { if (!A) A = {}; A[nama] = def; }

function doPost(e) {
  var t0 = Date.now(), req;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  var res;
  if (req.action === 'batch') {                                   // maks. 10 aksi BACA dalam 1 eksekusi
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 10).map(function (c) {
      var a = A[c.action];
      if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
      return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
    }) };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req);
    if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });              // ping hangatkan dari frontend
  if (p.ping !== undefined) return json_({ success: true, ok: true, app: APP_NAME, versi: APP_VERSION, waktu: sekarang_() });
  return json_({ success: true, ok: true, app: APP_NAME, versi: APP_VERSION });
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Eksekusi satu aksi (dengan cache L2 untuk aksi baca berat) */
var CACHE_AKSI = {
  'katalog.boot': 1, 'auth.boot': 1, 'dash.data': 1, 'pengajuan.list': 1, 'pengajuan.detail': 1, 'pengajuan.lacak': 1,
  'invoice.list': 1, 'bayar.antrean': 1, 'tutor.list': 1, 'master.list': 1, 'akun.list': 1, 'log.list': 1,
  'crm.list': 1, 'notif.antrean': 1, 'blast.list': 1, 'setelan.get': 1, 'laporan.data': 1
};
function jalankan_(req) {
  var a = A[req.action], p = req.payload || {}, kunci = null, sesi = {};
  try {
    if (!a) throw galat_('VALIDATION', 'Aksi tidak dikenal: ' + req.action);
    if (!a.tulis && CACHE_AKSI[req.action] && !p._fresh) {
      var uid = 'publik';
      if (!a.publik) { var u = penggunaDariToken_(req.token, sesi); if (!u) throw galat_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.'); uid = u.email + ':' + u.role; }
      kunci = 'r_' + versi_('data') + '_' + hashPendek_(uid + '|' + req.action + '|' + JSON.stringify(p));
      var hit = CacheX.get(kunci);
      if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
    }
    delete p._fresh;
    var res = tangani_(a, req, sesi);
    if (kunci && res.ok) { var s = {}; Object.keys(res).forEach(function (k) { if (k !== 'tokenBaru') s[k] = res[k]; }); CacheX.put(kunci, s, 300); }
    if (Object.keys(_PEND).length || Object.keys(_PROP_UBAH).length) kunciDanFlush_();   // aksi baca yang mencatat (mis. login_terakhir)
    return res;
  } catch (e) {
    return galatKeRespons_(e);
  }
}

function tangani_(a, req, sesi) {
  var ctx = { user: null, req: req };
  if (!a.publik) {
    ctx.user = penggunaDariToken_(req.token, sesi);
    if (!ctx.user) throw galat_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.');
    if (a.izin && !boleh_(ctx.user.role, a.izin)) throw galat_('FORBIDDEN', 'Peran Anda (' + (PERAN[ctx.user.role] || ctx.user.role) + ') tidak memiliki izin untuk tindakan ini.');
  }
  var p = req.payload || {};
  var data = a.tulis === true ? kunci_(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
  var res = { ok: true, data: data === undefined ? null : data };
  if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
  return res;
}

function galatKeRespons_(e) {
  var code = e && e.code ? e.code : 'SERVER';
  if (code === 'SERVER') console.error('SERVER ' + (e && e.stack ? e.stack : e));
  var er = { code: code, message: code === 'SERVER' ? 'Terjadi kesalahan di server: ' + redaksiTeks_(e && e.message) : e.message };
  if (e && e.fields) er.fields = e.fields;
  return { ok: false, error: er };
}
function galat_(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
function wajib_(kondisi, pesan, field) { if (!kondisi) { var f = null; if (field) { f = {}; f[field] = pesan; } throw galat_('VALIDATION', pesan, f); } }

/* ---------- [turbo2] Tulis + baca dalam satu eksekusi */
function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = A[c[0]];
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* ---------- Script Properties: baca sekali per eksekusi, tulis sekali */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function setPropLangsung_(k, v) { PROPS.setProperty(k, String(v)); if (_PROP) _PROP[k] = String(v); }
function delProp_(k) { PROPS.deleteProperty(k); if (_PROP) delete _PROP[k]; delete _PROP_UBAH[k]; }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }

/* ---------- CacheX: nilai besar dipecah ≤ 90 KB; kepala ditulis terakhir */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};

/* ---------- Versi cache per lingkup ('tab_<nama>' & 'data'). Tulis menaikkan versi. */
var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual dari editor setelah mengedit data langsung di Google Sheets. */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('✅ Cache dibersihkan. Data dari Sheets terbaca ulang pada permintaan berikutnya.'); }

/* ---------- Utilitas umum */
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }
function sekarang_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function tambahHari_(tgl, n) { var d = new Date(String(tgl).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function toNumber_(v) { if (typeof v === 'number') return v; var n = Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; }
function rupiah_(n) { n = Math.round(toNumber_(n)); return 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
var BULAN_ = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tglIndo_(s) { s = String(s || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s; return +s.slice(8, 10) + ' ' + BULAN_[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); }
function bersih_(v, maks) { v = v === null || v === undefined ? '' : String(v); v = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim(); return maks ? v.slice(0, maks) : v; }
function yaTidak_(v) { return v === true || /^(ya|y|yes|true|1|aktif|on)$/i.test(String(v)); }

/* Nomor HP: simpan 08…, kirim 62… */
function hp08_(v) {
  var s = String(v || '').replace(/[^\d+]/g, '');
  if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.indexOf('8') === 0) s = '0' + s;
  return s;
}
function hp62_(v) { var s = hp08_(v); return s ? '62' + s.slice(1) : ''; }
function hpValid_(v) { return /^08[1-9]\d{7,11}$/.test(hp08_(v)); }
function emailValid_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }
function samarHp_(v) { var s = hp08_(v); return s.length < 8 ? '••••' : s.slice(0, 4) + '••••' + s.slice(-3); }
function samarEmail_(v) { var s = String(v || ''); var i = s.indexOf('@'); return i < 1 ? (s ? '•••' : '') : s.charAt(0) + '•••' + s.slice(i); }
function samarNama_(v) { return String(v || '').split(/\s+/).map(function (w) { return w ? w.charAt(0) + '***' : ''; }).join(' '); }

/* Pengaturan (sheet Pengaturan + bawaan) */
var _SET = null;
function setting_(k, def) {
  if (!_SET) { _SET = {}; Object.keys(SETELAN_BAWAAN).forEach(function (x) { _SET[x] = SETELAN_BAWAAN[x][0]; }); try { DB.all('Pengaturan').forEach(function (r) { _SET[r.kunci] = String(r.nilai); }); } catch (e) { } }
  var v = _SET[k]; return v === undefined || v === '' ? (def === undefined ? '' : def) : v;
}
function settingPublik_() { var o = {}; SETTING_PUBLIK.forEach(function (k) { o[k] = setting_(k); }); return o; }

/* Db.gs */
/* =====================================================================
 * Db.gs — Mesin data Google Sheets (pola turbo2):
 * tabel penuh di memori ← cache tabel berversi (L1, write-through),
 * unit-of-work (_PEND) → flush_ = 1 setValues per blok, lock pendek.
 * Jangan pernah appendRow/setValue/getValues di dalam loop.
 * ===================================================================== */

var _SS = null, _DB = {}, _PEND = {}, _NQ = 0, _SEQ = {};

function ss_() { if (!_SS) _SS = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); return _SS; }
function sheet_(t) {
  if (!prop_('SPREADSHEET_ID')) throw galat_('SETUP', 'Aplikasi belum di-setup. Jalankan setupAppEnvironment() di editor Apps Script.');
  var sh = ss_().getSheetByName(t);
  if (!sh) throw galat_('SETUP', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment() sekali lagi.');
  return sh;
}
function keString_(v) {                                   // tanggal → teks stabil (aman untuk cache & JSON)
  if (v instanceof Date) {
    var jam = Utilities.formatDate(v, TZ, 'HH:mm:ss');
    if (v.getFullYear() < 1901) return jam.slice(0, 5);
    return Utilities.formatDate(v, TZ, jam === '00:00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
  }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '') kosong = false; } });
    if (kosong) o.__kosong = true;                           // baris kosong tetap disimpan agar indeks = nomor baris
    return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}
function kunciTabel_(t) { return (SKEMA[t] && SKEMA[t].kunci) || 'id'; }
function indeks_(t) {
  var d = muatTabel_(t), k = kunciTabel_(t);
  if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (r[k] !== undefined && r[k] !== '') d.idx[String(r[k])] = i; }); d.idxN = d.rows.length; }
  return d.idx;
}
function sel_(v) {                                         // nilai sel aman (anti formula injection, batas 45 rb karakter)
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string') {
    if (/^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;
    if (v.length > 45000) v = v.slice(0, 45000);
  }
  return v;
}

var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[String(id)]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  where: function (t, fn) { return this.all(t).filter(fn); },
  insert: function (t, rows) {
    var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); });
    return rows;
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[String(id)];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data ' + id + ' tidak ditemukan di ' + t + '.');
    var lama = {}; Object.keys(patch).forEach(function (k) { lama[k] = d.rows[i][k]; d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
    return lama;
  },
  /* Tulis ulang seluruh isi tab (dipakai arsip & migrasi besar). */
  tulisUlang: function (t, rows) {
    var d = muatTabel_(t); d.rows = rows.slice(); d.n0 = 0; d.idx = null;
    _PEND[t] = { tambah: d.rows.slice(), ubah: {}, ulang: true };
  }
};

function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? sel_(r[c]) : ''; }); };
    if (p.ulang) {
      var last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, head.length).clearContent();
    }
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {                                 // gabungkan baris bersebelahan → 1 setValues per blok
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {                                   // semua baris baru: 1 setValues
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 500);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      d.n0 = d.rows.length;
    }
    ubahTab.push(t);
  });
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));   // L1 tab berubah + seluruh L2 mati
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });   // write-through
  }
  _PEND = {};
  Object.keys(_SEQ).forEach(function (k) { setProp_(k, _SEQ[k]); }); _SEQ = {};
  flushProp_();
}

/* ---------- Lock pendek untuk setiap aksi TULIS. Gagal = tidak ada yang tertulis. */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PROP = null; _SET = null; var r = fn(); flush_(); return r; }   // baca versi TERBARU di dalam kunci
  catch (e) { _PEND = {}; _DB = {}; _SEQ = {}; _PROP_UBAH = {}; _NQ = 0; throw e; }
  finally { l.releaseLock(); }
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }

/* ---------- Nomor urut aman (dipanggil HANYA di dalam kunci_) */
function nomorBerikut_(kunciSeq, cekUnik) {
  var n = _SEQ[kunciSeq] !== undefined ? +_SEQ[kunciSeq] : +prop_(kunciSeq, '0');
  do { n++; } while (cekUnik && cekUnik(n));
  _SEQ[kunciSeq] = String(n);
  return n;
}
function pad_(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
function idBaru_(prefix) { return prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }

/* ---------- Log perubahan (PRD: setiap perubahan tercatat di sheet Log) */
function catatLog_(ctx, aksiNama, idObjek, lama, baru) {
  var u = (ctx && ctx.user) || { email: 'publik', role: 'klien' };
  DB.insert('Log', [{ waktu: sekarang_(), email_pelaku: u.email, role_pelaku: u.role, aksi: aksiNama, id_objek: String(idObjek || ''),
    nilai_lama: lama === undefined || lama === null ? '' : JSON.stringify(redaksi_(lama)).slice(0, 2000),
    nilai_baru: baru === undefined || baru === null ? '' : JSON.stringify(redaksi_(baru)).slice(0, 2000) }]);
}

/* Keamanan.gs */
/* =====================================================================
 * Keamanan.gs — Rahasia di Script Properties, token sesi HMAC tanpa
 * penyimpanan, login Google (verifikasi ID token di server), akses darurat
 * (hash + salt, kunci 15 menit setelah 5x gagal), redaksi log.
 * Peran & status SELALU diperiksa ulang ke sheet Admin di setiap permintaan.
 * ===================================================================== */

var SESI_JAM = 12;

/* ---------- Kriptografi */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }

/* ---------- Token sesi HMAC (dikirim di body POST, bukan URL) */
function secret_() {
  var s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setPropLangsung_('SESSION_SECRET', s); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(email, role, nama, darurat) {
  var now = Date.now();
  return signToken_({ e: email, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function verifyToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null;                                   // sesi telah dicabut
    return { email: p.e, role: p.r, nama: p.n || '', iat: p.i, exp: p.x, darurat: !!p.d };
  } catch (e) { return null; }
}
function revokeAll_(email) {
  var t = String(Date.now());
  setPropLangsung_('REV_' + email, t);
  CacheService.getScriptCache().put('rev_' + email, t, 21600);
}

/* Token → pengguna aktif. Peran & status dibaca ulang dari sheet Admin (L1 cache). */
var _PENGGUNA = {};
function penggunaDariToken_(token, sesi) {
  if (!token) return null;
  if (_PENGGUNA[token] !== undefined) return _PENGGUNA[token];
  var t = verifyToken_(token), u = null;
  if (t) {
    if (t.darurat) {
      u = { email: t.email, role: 'super_admin', nama: 'Akses Darurat', darurat: true };
    } else {
      var a = DB.get('Admin', String(t.email).toLowerCase());
      if (a && String(a.status).toLowerCase() === 'aktif' && PERAN[a.role]) u = { email: a.email, role: a.role, nama: a.nama || t.nama, darurat: false };
    }
    if (u && sesi && Date.now() - t.iat > SESI_JAM * 3600e3 / 2) sesi.tokenBaru = buatSesi_(u.email, u.role, u.nama, u.darurat);   // sliding session
  }
  _PENGGUNA[token] = u;
  return u;
}

/* ---------- Login Google: ID token diverifikasi ke Google (aud = GOOGLE_CLIENT_ID) */
function verifikasiIdTokenGoogle_(idToken) {
  var cid = prop_('GOOGLE_CLIENT_ID');
  if (!cid) throw galat_('SETUP', 'Login Google belum diaktifkan. Super Admin perlu mengisi Google Client ID di menu Pengaturan.');
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw galat_('AUTH_REQUIRED', 'Token Google tidak valid. Coba masuk lagi.');
  var info = JSON.parse(res.getContentText());
  if (info.aud !== cid) throw galat_('AUTH_REQUIRED', 'Token Google bukan untuk aplikasi ini.');
  if (String(info.email_verified) !== 'true') throw galat_('AUTH_REQUIRED', 'Email Google belum terverifikasi.');
  if (+info.exp * 1000 < Date.now()) throw galat_('AUTH_REQUIRED', 'Token Google kedaluwarsa.');
  return { email: String(info.email).toLowerCase(), nama: info.name || '' };
}

/* ---------- Akses darurat (untuk masuk pertama sebelum akun admin dibuat) */
function setupRahasia_() {
  secret_();
  if (!prop_('QR_SECRET')) setPropLangsung_('QR_SECRET', acak_(48));
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(16), salt = Utilities.getUuid();
    PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    _PROP = null;
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali di log ini)');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
    return true;
  }
  return false;
}
/** Jalankan dari editor bila sandi darurat hilang. Sandi baru tampil di Log eksekusi. */
function resetAksesDarurat() {
  var p = sandiAcak_(16), salt = Utilities.getUuid();
  PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  PROPS.deleteProperty('DARURAT_KUNCI_SAMPAI'); PROPS.deleteProperty('DARURAT_GAGAL');
  _PROP = null; revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru → nama pengguna: darurat · kata sandi: ' + p);
}
/** Mengakhiri SEMUA sesi login aktif (mis. bila ada perangkat hilang). */
function rotasiSecretSesi() { setPropLangsung_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

/* ---------- Redaksi otomatis untuk log & audit */
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|telepon_privat)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1); });
  return out;
}
function redaksiTeks_(s) { return String(s || '').replace(/(token|key|secret)=[^&\s]+/gi, '$1=[DISAMARKAN]').slice(0, 300); }

/* ---------- Pembatas laju sederhana untuk aksi publik */
function batasLaju_(kunci, maks, detik) {
  var c = CacheService.getScriptCache(), k = 'rl_' + hashPendek_(kunci), n = +(c.get(k) || 0);
  if (n >= maks) throw galat_('RATE_LIMIT', 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.');
  c.put(k, String(n + 1), detik);
}

/* =====================================================================
 * Aksi autentikasi
 * ===================================================================== */
aksi('auth.config', { publik: true, fn: function () {
  return { googleClientId: prop_('GOOGLE_CLIENT_ID'), institusi: setting_('NAMA_INSTITUSI'), demo: prop_('DEMO_MODE') === '1' };
} });

aksi('auth.google', { publik: true, fn: function (ctx, p) {
  wajib_(p.credential, 'Token Google kosong.');
  var g = verifikasiIdTokenGoogle_(String(p.credential));
  var a = DB.get('Admin', g.email);
  if (!a) throw galat_('FORBIDDEN', 'Email ' + g.email + ' belum terdaftar sebagai admin. Hubungi Super Admin.');
  if (String(a.status).toLowerCase() !== 'aktif') throw galat_('FORBIDDEN', 'Akun ' + g.email + ' sedang nonaktif.');
  DB.update('Admin', a.email, { login_terakhir: sekarang_(), nama: a.nama || g.nama });
  return { token: buatSesi_(a.email, a.role, a.nama || g.nama, false), me: { email: a.email, nama: a.nama || g.nama, role: a.role } };
} });

aksi('auth.darurat', { publik: true, fn: function (ctx, p) {
  var kunciSampai = +prop_('DARURAT_KUNCI_SAMPAI', '0');
  if (kunciSampai > Date.now()) throw galat_('RATE_LIMIT', 'Akses darurat terkunci sampai ' + Utilities.formatDate(new Date(kunciSampai), TZ, 'HH:mm') + ' WIB karena terlalu banyak percobaan.');
  var ok = samaAman_(String(p.username || '').trim().toLowerCase(), prop_('EMERGENCY_USER', 'darurat')) &&
           !!prop_('EMERGENCY_PASS_HASH') && samaAman_(hashPass_(String(p.password || ''), prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'));
  if (!ok) {
    var gagal = +prop_('DARURAT_GAGAL', '0') + 1;
    if (gagal >= 5) { setPropLangsung_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60e3)); setPropLangsung_('DARURAT_GAGAL', '0'); }
    else setPropLangsung_('DARURAT_GAGAL', String(gagal));
    throw galat_('AUTH_REQUIRED', 'Nama pengguna atau kata sandi salah.' + (gagal >= 5 ? ' Akses dikunci 15 menit.' : ' Sisa percobaan: ' + (5 - gagal) + '.'));
  }
  setPropLangsung_('DARURAT_GAGAL', '0');
  var ctxL = { user: { email: 'darurat', role: 'super_admin' } };
  kunci_(function () { catatLog_(ctxL, 'login_darurat', 'darurat', null, { waktu: sekarang_() }); });
  return { token: buatSesi_('darurat', 'super_admin', 'Akses Darurat', true), me: { email: 'darurat', nama: 'Akses Darurat', role: 'super_admin', darurat: true } };
} });

/* Mode demo (hanya bila Script Property DEMO_MODE = 1; TIDAK pernah aktif di produksi) */
aksi('auth.demo', { publik: true, fn: function (ctx, p) {
  if (prop_('DEMO_MODE') !== '1') throw galat_('FORBIDDEN', 'Mode demo tidak aktif.');
  var a = DB.all('Admin').filter(function (x) { return x.role === p.role && String(x.status).toLowerCase() === 'aktif'; })[0];
  if (!a) throw galat_('NOT_FOUND', 'Akun demo untuk peran ini tidak ada.');
  return { token: buatSesi_(a.email, a.role, a.nama, false), me: { email: a.email, nama: a.nama, role: a.role } };
} });

aksi('auth.keluar', { izin: 'dash.lihat', fn: function (ctx) { return { keluar: true, email: ctx.user.email }; } });

/* Ganti sandi darurat dari dashboard (Super Admin) */
aksi('auth.gantiDarurat', { izin: 'setelan.kelola', tulis: true, fn: function (ctx, p) {
  var b = String(p.baru || '');
  wajib_(b.length >= 10 && /\d/.test(b) && /[A-Za-z]/.test(b), 'Sandi minimal 10 karakter, berisi huruf dan angka.', 'baru');
  var salt = Utilities.getUuid();
  setProp_('EMERGENCY_SALT', salt); setProp_('EMERGENCY_PASS_HASH', hashPass_(b, salt));
  revokeAll_('darurat');
  catatLog_(ctx, 'ganti_sandi_darurat', 'darurat', null, { diubah: true });
  return { ok: true };
} });

/* Publik.gs */
/* =====================================================================
 * Publik.gs — Aksi tanpa login: katalog + direktori tutor (tanpa kontak),
 * pengajuan jadwal (semua jenis formulir), lacak status oleh klien.
 * Nomor telepon & email tutor TIDAK PERNAH dikirim ke halaman publik.
 * ===================================================================== */

/* Tutor → bentuk publik (allowlist kolom) */
function tutorPublik_(t, keahlian) {
  return {
    id: t.id, nama: t.nama, gelar: t.gelar || '', foto: t.foto_url || '', bio: bersih_(t.bio, 280), pendidikan: t.pendidikan || '',
    sertifikasi: t.sertifikasi || '', pengalaman: t.pengalaman || '', mode: String(t.mode_belajar || 'online'),
    kota: daftar_(t.kota_jangkauan), jenjang: daftar_(t.jenjang),
    layanan: (keahlian[t.id] || []).map(function (k) { return k.kode; }),
    terverifikasi: (keahlian[t.id] || []).some(function (k) { return k.v; })
  };
}
function daftar_(s) { return String(s || '').split(/\s*[,;\n]\s*/).filter(function (x) { return x; }); }
function petaKeahlian_() {
  var m = {};
  DB.all('Keahlian_Tutor').forEach(function (k) { (m[k.id_tutor] = m[k.id_tutor] || []).push({ kode: k.kode_layanan, v: yaTidak_(k.terverifikasi) }); });
  return m;
}
function layananPublik_(l) {
  return { kode: l.kode, kategori: l.kategori, sub: l.sub_kategori || '', judul: l.judul, subjudul: l.subjudul || '', ikon: l.ikon || 'book-open',
    cta: l.label_cta || 'Ajukan', aksi: l.jenis_aksi, harga: toNumber_(l.harga), satuan: l.satuan_harga || '', deskripsi: l.deskripsi || '', urutan: toNumber_(l.urutan) };
}
function skemaPublik_(s) {
  return { kode: s.kode, nama: s.nama_skema, level: s.level || '', unit: daftar2_(s.unit_kompetensi), syarat: s.syarat_peserta || '',
    jadwal: daftar_(s.jadwal_uji).filter(function (d) { return d >= hariIni_(); }), biaya: toNumber_(s.biaya) };
}
function daftar2_(s) { return String(s || '').split(/\s*\n\s*|\s*;\s*/).filter(function (x) { return x; }); }

aksi('katalog.boot', { publik: true, fn: function () {
  var ke = petaKeahlian_();
  return {
    setelan: settingPublik_(),
    kategori: KATEGORI,
    layanan: DB.all('Layanan').filter(function (l) { return yaTidak_(l.aktif); }).map(layananPublik_).sort(function (a, b) { return a.urutan - b.urutan; }),
    skema: DB.all('Skema_BNSP').filter(function (s) { return yaTidak_(s.aktif); }).map(skemaPublik_),
    tutor: DB.all('Tutor').filter(function (t) { return String(t.status).toLowerCase() === 'aktif'; }).map(function (t) { return tutorPublik_(t, ke); }),
    jenjang: JENJANG, mode: MODE_BELAJAR, status: STATUS, versi: APP_VERSION
  };
} });

/* ---------- Validasi & pembuatan pengajuan */
function validasiPengajuan_(p, lay) {
  var f = {}, jenis = lay.jenis_aksi;
  var cek = function (k, ok, pesan) { if (!ok && !f[k]) f[k] = pesan; };
  var v = function (k, maks) { return bersih_(p[k], maks || 200); };
  var d = {
    nama_klien: v('nama_klien', 80), kontak_klien: hp08_(p.kontak_klien), email_klien: v('email_klien', 120).toLowerCase(),
    instansi: v('instansi', 120), nama_murid: v('nama_murid', 80), jenjang: v('jenjang', 20), kelas: v('kelas', 20),
    mode_belajar: v('mode_belajar', 20), kota: v('kota', 60), alamat_kunjungan: v('alamat_kunjungan', 300),
    preferensi_jadwal: v('preferensi_jadwal', 200), catatan_klien: v('catatan_klien', 1000), id_tutor: v('id_tutor', 40)
  };
  var ext = {};
  cek('nama_klien', d.nama_klien.length >= 3, 'Nama minimal 3 huruf.');
  cek('kontak_klien', hpValid_(d.kontak_klien), 'Nomor WhatsApp tidak valid. Contoh: 081234567890.');
  cek('email_klien', emailValid_(d.email_klien), 'Alamat email tidak valid.');
  if (jenis === 'booking_form') {
    cek('nama_murid', d.nama_murid.length >= 2, 'Nama murid wajib diisi.');
    cek('jenjang', ['TK', 'SD', 'SMP', 'SMA/MA', 'Umum'].indexOf(d.jenjang) > -1, 'Pilih jenjang.');
    cek('mode_belajar', d.mode_belajar === 'online' || d.mode_belajar === 'home_visit', 'Pilih mode belajar.');
    cek('kota', d.kota.length >= 2, 'Kota wajib diisi.');
    if (d.mode_belajar === 'home_visit') cek('alamat_kunjungan', d.alamat_kunjungan.length >= 10, 'Alamat kunjungan wajib diisi untuk Home Visit (minimal 10 karakter).');
    else d.alamat_kunjungan = '';
    cek('preferensi_jadwal', d.preferensi_jadwal.length >= 3, 'Tuliskan hari dan jam yang diinginkan.');
    if (d.id_tutor) { var t = DB.get('Tutor', d.id_tutor); cek('id_tutor', t && String(t.status).toLowerCase() === 'aktif', 'Tutor yang dipilih tidak tersedia.'); }
  } else if (jenis === 'scheme_modal') {
    d.mode_belajar = d.mode_belajar || 'offline';
    ext.jadwal_uji = v('jadwal_uji', 20);
    cek('persetujuan', yaTidak_(p.persetujuan), 'Centang persetujuan penggunaan data untuk verifikasi asesmen.');
    ext.persetujuan = true;
  } else if (jenis === 'event_form') {
    ext.jumlah_peserta = Math.max(1, Math.min(500, toNumber_(p.jumlah_peserta) || 1));
    d.mode_belajar = d.mode_belajar || 'offline';
  } else if (jenis === 'consult_form') {
    cek('instansi', d.instansi.length >= 2, 'Nama usaha wajib diisi.');
    cek('catatan_klien', d.catatan_klien.length >= 10, 'Ceritakan kebutuhan Anda (minimal 10 karakter).');
    d.mode_belajar = d.mode_belajar === 'online' ? 'online' : 'offline';
  } else if (jenis === 'proposal_request') {
    cek('instansi', d.instansi.length >= 2, 'Nama instansi/sekolah wajib diisi.');
    ext.jumlah_peserta = toNumber_(p.jumlah_peserta);
    cek('jumlah_peserta', ext.jumlah_peserta >= 5, 'Perkiraan jumlah peserta minimal 5 orang.');
    cek('kota', d.kota.length >= 2, 'Kota/tujuan wajib diisi.');
    cek('preferensi_jadwal', d.preferensi_jadwal.length >= 3, 'Tuliskan perkiraan tanggal kegiatan.');
    d.mode_belajar = 'offline';
  } else if (jenis === 'mitra_form') {
    cek('kota', d.kota.length >= 2, 'Kota domisili wajib diisi.');
    ext.pendidikan = v('pendidikan', 120); ext.bidang = v('bidang', 200); ext.pengalaman = v('pengalaman', 500);
    cek('pendidikan', ext.pendidikan.length >= 2, 'Pendidikan terakhir wajib diisi.');
    cek('bidang', ext.bidang.length >= 2, 'Mapel/bidang yang diampu wajib diisi.');
    d.mode_belajar = d.mode_belajar === 'home_visit' ? 'home_visit' : (d.mode_belajar === 'online' ? 'online' : 'online');
  }
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
  d.detail = Object.keys(ext).length ? JSON.stringify(ext) : '';
  return d;
}

aksi('pengajuan.buat', { publik: true, tulis: 'manual', fn: function (ctx, p) {
  if (p._hp) throw galat_('VALIDATION', 'Pengajuan tidak dapat diproses.');
  var lay = DB.get('Layanan', p.kode_layanan);
  if (!lay || !yaTidak_(lay.aktif)) throw galat_('VALIDATION', 'Layanan tidak ditemukan atau sedang tidak aktif.');
  var d = validasiPengajuan_(p, lay);                                     // validasi DI LUAR lock (cepat)
  batasLaju_('ajukan:' + d.kontak_klien, 6, 3600);
  batasLaju_('ajukan:global', 120, 60);
  return kunci_(function () {
    var tahun = Utilities.formatDate(new Date(), TZ, 'yyyy');
    var n = nomorBerikut_('SEQ_EMP_' + tahun, function (x) { return !!DB.get('Pengajuan', 'EMP-' + tahun + '-' + pad_(x, 4)); });
    var kode = 'EMP-' + tahun + '-' + pad_(n, 4), now = sekarang_();
    var row = { kode_booking: kode, dibuat_pada: now, jenis_form: lay.jenis_aksi, kode_layanan: lay.kode, status: 'pending_admin', qc_status: 'belum', sumber: 'publik', diperbarui_pada: now };
    Object.keys(d).forEach(function (k) { row[k] = d[k]; });
    DB.insert('Pengajuan', [row]);
    notifInApp_(kode, 'diterima', 'Pengajuan Diterima Tim Empila', 'Pengajuan ' + kode + ' (' + lay.judul + ') sedang diverifikasi oleh tim Admin QC kami.', 'pending_admin');
    catatLog_({ user: { email: 'publik:' + d.kontak_klien, role: 'klien' } }, 'pengajuan_dibuat', kode, null, { status: 'pending_admin', layanan: lay.kode });
    var vars = { kode: kode, layanan: lay.judul, kota: d.kota || '-', link: tautanApp_('#/pengajuan/' + kode) };
    kirimNotif_('PENGAJUAN_DITERIMA', { nama: d.nama_klien, hp: d.kontak_klien, email: d.email_klien }, vars, kode);
    kirimNotif_('PENGAJUAN_BARU_ADMIN', { nama: d.nama_klien }, vars, kode);
    crmUpsert_({ nama: d.nama_klien, email: d.email_klien, no_wa: d.kontak_klien, segmen: segmenDariKategori_(lay.kategori), sumber: 'pengajuan', ref_id: kode });
    return { kode: kode, status: 'pending_admin', layanan: lay.judul, kategori: lay.kategori, mode: d.mode_belajar, kota: d.kota, dibuat_pada: now };
  });
} });

function tautanApp_(hash) { var u = setting_('APP_URL'); return u ? u.replace(/\/+$/, '') + '/' + hash : hash; }
function segmenDariKategori_(k) { return { basic: 'Orang Tua/Siswa', extra: 'Orang Tua/Siswa', profesional: 'Peserta Sertifikasi', kewirausahaan: 'UMKM', ventura: 'Sekolah/Korporat', internal: 'Calon Mitra' }[k] || 'Klien'; }

function notifInApp_(kode, jenis, judul, pesan, status) {
  DB.insert('Notifikasi', [{ id: idBaru_('NTF'), kode_booking: kode, jenis: jenis, judul: judul, pesan: pesan, status_terkait: status || '', dibuat_pada: sekarang_() }]);
}

/* Ringkasan pengajuan untuk klien (TANPA data internal & kontak tutor) */
function ringkasKlien_(r) {
  var lay = DB.get('Layanan', r.kode_layanan) || {}, t = r.id_tutor ? DB.get('Tutor', r.id_tutor) : null;
  var inv = DB.where('Invoice', function (i) { return i.kode_booking === r.kode_booking && i.status_bayar !== 'batal'; }).map(function (i) {
    var bayar = DB.where('Pembayaran', function (b) { return b.nomor_invoice === i.nomor_invoice; }).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; })[0];
    return { nomor: i.nomor_invoice, subtotal: toNumber_(i.subtotal), biaya_admin: toNumber_(i.biaya_admin), potongan: toNumber_(i.potongan), total: toNumber_(i.total),
      status: i.status_bayar, jatuh_tempo: i.jatuh_tempo, terlambat: i.status_bayar === 'belum_bayar' && i.jatuh_tempo && i.jatuh_tempo < hariIni_(),
      rincian: i.rincian || '', diterbitkan_pada: i.diterbitkan_pada, no_kwitansi: i.no_kwitansi || '',
      bayar: bayar ? { status: bayar.status, catatan: bayar.status === 'ditolak' ? bayar.catatan : '', tanggal: bayar.dibuat_pada } : null };
  });
  return {
    kode: r.kode_booking, ditemukan: true, layanan: lay.judul || r.kode_layanan, kategori: lay.kategori || '', jenis: r.jenis_form,
    status: r.status, dibuat_pada: r.dibuat_pada, diperbarui_pada: r.diperbarui_pada, mode: r.mode_belajar, kota: r.kota,
    nama_klien: r.nama_klien, nama_murid: r.nama_murid, jenjang: r.jenjang, preferensi_jadwal: r.preferensi_jadwal,
    tutor: t ? { nama: t.nama, gelar: t.gelar || '', foto: t.foto_url || '' } : null,
    invoice: inv,
    notifikasi: DB.where('Notifikasi', function (n) { return n.kode_booking === r.kode_booking; }).map(function (n) {
      return { id: n.id, jenis: n.jenis, judul: n.judul, pesan: n.pesan, status: n.status_terkait, waktu: n.dibuat_pada };
    })
  };
}

aksi('pengajuan.lacak', { publik: true, fn: function (ctx, p) {
  var items = (p.items || []).slice(0, 30);
  return items.map(function (it) {
    var r = DB.get('Pengajuan', String(it.kode || '').trim().toUpperCase());
    if (!r || hp08_(r.kontak_klien) !== hp08_(it.wa)) return { kode: String(it.kode || '').toUpperCase(), ditemukan: false };
    return ringkasKlien_(r);
  });
} });

/* Klien/admin memancing pengiriman antrean lebih cepat (dibatasi 1x/15 detik) */
aksi('notif.kuras', { publik: true, fn: function () {
  var c = CacheService.getScriptCache();
  if (c.get('kuras')) return { lewati: true };
  c.put('kuras', '1', 15);
  return prosesAntrianNotif({ maks: 25 });
} });

/* Admin.gs */
/* =====================================================================
 * Admin.gs — Panel internal sesuai peran: boot, dashboard, pengajuan
 * (QC, status, penugasan tutor), tutor, master layanan & skema BNSP,
 * akun admin, log, laporan, pengaturan & rahasia.
 * Semua aksi di sini memerlukan token login + izin peran (Config.IZIN).
 * ===================================================================== */

function lihatKontak_(role) { return role !== 'marketing'; }            // PRD F10: marketing tidak melihat kontak lengkap
function namaTutor_(id) { var t = id ? DB.get('Tutor', id) : null; return t ? t.nama : ''; }
function judulLayanan_(kode) { var l = DB.get('Layanan', kode); return l ? l.judul : kode; }
function grupMenunggu_() {
  var g = {}; DB.all('Pembayaran').forEach(function (b) { if (b.status === 'menunggu') g[b.grup_bayar] = 1; });
  return Object.keys(g);
}

/* ---------- Boot panel: 1 panggilan untuk seluruh kerangka */
aksi('auth.boot', { izin: 'dash.lihat', fn: function (ctx) {
  var u = ctx.user, badge = {};
  if (boleh_(u.role, 'pengajuan.lihat')) badge['admin/pengajuan'] = DB.where('Pengajuan', function (r) { return r.status === 'pending_admin'; }).length;
  if (boleh_(u.role, 'invoice.lihat')) badge['admin/tagihan'] = grupMenunggu_().length;
  return {
    me: { email: u.email, nama: u.nama, role: u.role, peran: PERAN[u.role], darurat: !!u.darurat },
    menu: MENU_ADMIN.filter(function (m) { return boleh_(u.role, m.izin); }),
    izin: Object.keys(IZIN).filter(function (k) { return boleh_(u.role, k); }),
    badge: badge, setelan: settingPublik_(), status: STATUS, statusBayar: STATUS_BAYAR, alur: ALUR, peran: PERAN,
    versi: APP_VERSION, demo: prop_('DEMO_MODE') === '1'
  };
} });

/* ---------- Dashboard ringkasan */
aksi('dash.data', { izin: 'dash.lihat', fn: function (ctx) {
  var rows = DB.all('Pengajuan'), per = {}, kat = {}, lay = {};
  Object.keys(STATUS).forEach(function (s) { per[s] = 0; });
  DB.all('Layanan').forEach(function (l) { lay[l.kode] = l; });
  var senin = function (s) { var d = new Date(String(s).slice(0, 10) + 'T12:00:00Z'); var w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };
  var minggu = [], m0 = senin(hariIni_());
  for (var i = 7; i >= 0; i--) minggu.push({ mulai: tambahHari_(m0, -7 * i), n: 0 });
  var idxM = {}; minggu.forEach(function (m, i) { idxM[m.mulai] = i; });
  rows.forEach(function (r) {
    per[r.status] = (per[r.status] || 0) + 1;
    var k = (lay[r.kode_layanan] || {}).kategori || 'lainnya'; kat[k] = (kat[k] || 0) + 1;
    var mi = idxM[senin(r.dibuat_pada)]; if (mi !== undefined) minggu[mi].n++;
  });
  var namaKat = {}; KATEGORI.forEach(function (k) { namaKat[k.kode] = k.judul; }); namaKat.internal = 'Pendaftaran Mitra';
  var out = {
    status: per, total: rows.length, minggu: minggu,
    kategori: Object.keys(kat).map(function (k) { return { kode: k, label: namaKat[k] || k, n: kat[k] }; }).sort(function (a, b) { return b.n - a.n; }),
    terbaru: rows.slice(-6).reverse().map(function (r) { return { kode: r.kode_booking, klien: r.nama_klien, layanan: (lay[r.kode_layanan] || {}).judul || r.kode_layanan, status: r.status, tanggal: r.dibuat_pada, qc: r.qc_status }; }),
    qcBelum: rows.filter(function (r) { return r.status === 'pending_admin' && r.qc_status !== 'valid'; }).length
  };
  if (boleh_(ctx.user.role, 'invoice.lihat')) {
    var bln = hariIni_().slice(0, 7), inv = DB.all('Invoice');
    out.keuangan = {
      lunasBulanIni: inv.filter(function (i) { return i.status_bayar === 'lunas' && String(i.tanggal_lunas).slice(0, 7) === bln; }).reduce(function (a, i) { return a + toNumber_(i.total); }, 0),
      belumBayar: inv.filter(function (i) { return i.status_bayar === 'belum_bayar'; }).reduce(function (a, i) { return a + toNumber_(i.total); }, 0),
      buktiMenunggu: grupMenunggu_().length
    };
  }
  return out;
} });

/* ---------- Pengajuan */
aksi('pengajuan.list', { izin: 'pengajuan.lihat', fn: function (ctx) {
  var lay = {}, tut = {}, invTerakhir = {}, kontak = lihatKontak_(ctx.user.role);
  DB.all('Layanan').forEach(function (l) { lay[l.kode] = l; });
  DB.all('Tutor').forEach(function (t) { tut[t.id] = t.nama; });
  DB.all('Invoice').forEach(function (i) { if (i.status_bayar !== 'batal') invTerakhir[i.kode_booking] = i.status_bayar; });
  return DB.all('Pengajuan').map(function (r) {
    var l = lay[r.kode_layanan] || {};
    return { kode: r.kode_booking, tanggal: r.dibuat_pada, klien: r.nama_klien, instansi: r.instansi || '',
      kontak: kontak ? r.kontak_klien : samarHp_(r.kontak_klien), email: kontak ? r.email_klien : samarEmail_(r.email_klien),
      murid: r.nama_murid || '', jenjang: r.jenjang || '', layanan: l.judul || r.kode_layanan, kode_layanan: r.kode_layanan, kategori: l.kategori || '',
      mode: r.mode_belajar, kota: r.kota || '', tutor: tut[r.id_tutor] || '', id_tutor: r.id_tutor || '', status: r.status, qc: r.qc_status || 'belum',
      jenis: r.jenis_form, bayar: invTerakhir[r.kode_booking] || '', diperbarui: r.diperbarui_pada };
  }).reverse();
} });

aksi('pengajuan.detail', { izin: 'pengajuan.lihat', fn: function (ctx, p) {
  var r = DB.get('Pengajuan', p.kode); if (!r) throw galat_('NOT_FOUND', 'Pengajuan ' + p.kode + ' tidak ditemukan.');
  var role = ctx.user.role, kontak = lihatKontak_(role), lay = DB.get('Layanan', r.kode_layanan) || {};
  var d = {}; Object.keys(r).forEach(function (k) { d[k] = r[k]; });
  if (!kontak) { d.kontak_klien = samarHp_(r.kontak_klien); d.email_klien = samarEmail_(r.email_klien); d.alamat_kunjungan = r.alamat_kunjungan ? '(disembunyikan)' : ''; }
  try { d.detail = r.detail ? JSON.parse(r.detail) : {}; } catch (e) { d.detail = {}; }
  var t = r.id_tutor ? DB.get('Tutor', r.id_tutor) : null;
  var out = {
    p: d, layanan: { kode: lay.kode, judul: lay.judul, kategori: lay.kategori, harga: toNumber_(lay.harga), satuan: lay.satuan_harga, jenis: lay.jenis_aksi },
    tutor: t ? { id: t.id, nama: t.nama, gelar: t.gelar, foto: t.foto_url, kota: t.kota_jangkauan, telepon: boleh_(role, 'tutor.kontak') ? t.telepon_privat : undefined } : null,
    log: DB.where('Log', function (l) { return l.id_objek === r.kode_booking; }).reverse().slice(0, 50),
    alur: boleh_(role, 'pengajuan.status') ? ALUR[r.status] || [] : [],
    invoice: boleh_(role, 'invoice.lihat') ? DB.where('Invoice', function (i) { return i.kode_booking === r.kode_booking; }).map(function (i) {
      return { nomor: i.nomor_invoice, subtotal: toNumber_(i.subtotal), biaya_admin: toNumber_(i.biaya_admin), potongan: toNumber_(i.potongan), total: toNumber_(i.total),
        status: i.status_bayar, jatuh_tempo: i.jatuh_tempo, diterbitkan_pada: i.diterbitkan_pada, no_kwitansi: i.no_kwitansi, rincian: i.rincian, catatan: i.catatan };
    }) : []
  };
  if (boleh_(role, 'pengajuan.tugaskan')) out.kandidat = kandidatTutor_(r);
  return out;
} });

/* Kandidat tutor: berdasarkan Keahlian_Tutor + kota_jangkauan (PRD F8) */
function kandidatTutor_(r) {
  var ke = petaKeahlian_(), kota = String(r.kota || '').toLowerCase();
  return DB.all('Tutor').filter(function (t) { return String(t.status).toLowerCase() === 'aktif'; }).map(function (t) {
    var ks = ke[t.id] || [], cocok = ks.filter(function (k) { return k.kode === r.kode_layanan; })[0];
    var kotaOk = daftar_(t.kota_jangkauan).some(function (k) { return k.toLowerCase() === kota; });
    var modeOk = r.mode_belajar !== 'home_visit' || /home|keduanya/i.test(t.mode_belajar);
    var skor = (cocok ? 4 : 0) + (cocok && cocok.v ? 2 : 0) + (kotaOk ? 2 : 0) + (modeOk ? 1 : 0);
    return { id: t.id, nama: t.nama, gelar: t.gelar || '', foto: t.foto_url || '', kota: t.kota_jangkauan, mode: t.mode_belajar,
      keahlian: !!cocok, terverifikasi: !!(cocok && cocok.v), kotaCocok: kotaOk, modeCocok: modeOk, skor: skor,
      aktif: DB.where('Pengajuan', function (x) { return x.id_tutor === t.id && x.status === 'active'; }).length };
  }).filter(function (k) { return k.keahlian || k.kotaCocok; }).sort(function (a, b) { return b.skor - a.skor || a.aktif - b.aktif; }).slice(0, 20);
}

aksi('pengajuan.qc', { izin: 'pengajuan.qc', tulis: true, fn: function (ctx, p) {
  var r = DB.get('Pengajuan', p.kode); if (!r) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  wajib_(p.hasil === 'valid' || p.hasil === 'tolak', 'Pilih hasil validasi.');
  wajib_(p.hasil === 'valid' || bersih_(p.catatan).length >= 5, 'Tuliskan alasan bila pengajuan tidak lolos QC.', 'catatan');
  wajib_(r.status === 'pending_admin', 'Validasi QC hanya untuk pengajuan berstatus Pending Admin.');
  var baru = { qc_status: p.hasil, qc_catatan: bersih_(p.catatan, 500), qc_oleh: ctx.user.email, qc_pada: sekarang_(), diperbarui_pada: sekarang_() };
  var lama = DB.update('Pengajuan', r.kode_booking, baru);
  catatLog_(ctx, 'qc_' + p.hasil, r.kode_booking, { qc_status: lama.qc_status }, { qc_status: p.hasil, catatan: baru.qc_catatan });
  if (p.hasil === 'valid') notifInApp_(r.kode_booking, 'qc', 'Pengajuan Terverifikasi', 'Data pengajuan ' + r.kode_booking + ' sudah divalidasi. Tim Empila sedang mencarikan tutor dan menyiapkan invoice.', r.status);
  return { kode: r.kode_booking, qc: p.hasil };
} });

aksi('pengajuan.status', { izin: 'pengajuan.status', tulis: true, fn: function (ctx, p) {
  var r = DB.get('Pengajuan', p.kode); if (!r) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  var baru = String(p.status || ''), lama = r.status, catatan = bersih_(p.catatan, 300);
  wajib_(STATUS[baru], 'Status tidak dikenal.');
  wajib_((ALUR[lama] || []).indexOf(baru) > -1, 'Perubahan ' + STATUS[lama] + ' → ' + STATUS[baru] + ' tidak diizinkan.');
  if (lama === 'pending_admin' && baru === 'waiting_payment') wajib_(r.qc_status === 'valid', 'Pengajuan harus lolos Validasi QC sebelum diteruskan.');
  if (baru === 'active') {
    var inv = DB.where('Invoice', function (i) { return i.kode_booking === r.kode_booking && i.status_bayar !== 'batal'; });
    var lunas = inv.length > 0 && inv.every(function (i) { return i.status_bayar === 'lunas'; });
    wajib_(lunas || catatan.length >= 5, 'Invoice belum lunas. Tuliskan alasan bila tetap ingin mengaktifkan (mis. program gratis).', 'catatan');
  }
  if (baru === 'cancelled') wajib_(catatan.length >= 5, 'Tuliskan alasan pembatalan.', 'catatan');
  DB.update('Pengajuan', r.kode_booking, { status: baru, diperbarui_pada: sekarang_() });
  if (baru === 'cancelled') DB.where('Invoice', function (i) { return i.kode_booking === r.kode_booking && i.status_bayar === 'belum_bayar'; }).forEach(function (i) { DB.update('Invoice', i.nomor_invoice, { status_bayar: 'batal', catatan: 'Pengajuan dibatalkan' }); });
  catatLog_(ctx, 'ubah_status', r.kode_booking, { status: lama }, { status: baru, catatan: catatan });
  var judul = { waiting_payment: 'Menunggu Pembayaran', active: 'Program Aktif', completed: 'Program Selesai', cancelled: 'Pengajuan Dibatalkan', pending_admin: 'Pengajuan Dibuka Kembali' }[baru];
  notifInApp_(r.kode_booking, 'status', judul, 'Status pengajuan ' + r.kode_booking + ' kini ' + STATUS[baru] + '.' + (catatan ? ' Catatan: ' + catatan : ''), baru);
  if (baru !== 'waiting_payment') kirimNotif_('STATUS_BERUBAH', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien },
    { kode: r.kode_booking, layanan: judulLayanan_(r.kode_layanan), status: STATUS[baru], catatan: catatan }, r.kode_booking);
  return { kode: r.kode_booking, status: baru };
} });

aksi('pengajuan.tugaskan', { izin: 'pengajuan.tugaskan', tulis: true, fn: function (ctx, p) {
  var r = DB.get('Pengajuan', p.kode); if (!r) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  wajib_(r.status !== 'cancelled' && r.status !== 'completed', 'Pengajuan sudah ditutup.');
  var id = String(p.id_tutor || ''), t = id ? DB.get('Tutor', id) : null;
  if (id) wajib_(t && String(t.status).toLowerCase() === 'aktif', 'Tutor tidak aktif atau tidak ditemukan.');
  DB.update('Pengajuan', r.kode_booking, { id_tutor: id, diperbarui_pada: sekarang_() });
  catatLog_(ctx, 'tugaskan_tutor', r.kode_booking, { id_tutor: r.id_tutor }, { id_tutor: id, nama: t ? t.nama : '' });
  if (t) {
    notifInApp_(r.kode_booking, 'tutor', 'Tutor Ditugaskan', t.nama + ' telah dikonfirmasi untuk ' + judulLayanan_(r.kode_layanan) + (r.kota ? ' di ' + r.kota : '') + '.', r.status);
    kirimNotif_('TUTOR_DITUGASKAN', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien }, { kode: r.kode_booking, layanan: judulLayanan_(r.kode_layanan), tutor: t.nama }, r.kode_booking);
  }
  return { kode: r.kode_booking, id_tutor: id, tutor: t ? t.nama : '' };
} });

/* ---------- Tutor & Keahlian */
aksi('tutor.list', { izin: 'tutor.lihat', fn: function (ctx) {
  var ke = petaKeahlian_(), kontak = boleh_(ctx.user.role, 'tutor.kontak'), beban = {};
  DB.all('Pengajuan').forEach(function (r) { if (r.id_tutor && r.status === 'active') beban[r.id_tutor] = (beban[r.id_tutor] || 0) + 1; });
  return DB.all('Tutor').map(function (t) {
    var o = {}; SKEMA.Tutor.kolom.forEach(function (k) { o[k] = t[k]; });
    if (!kontak) { delete o.telepon_privat; delete o.email_privat; }
    delete o.cv_id; delete o.sertifikat_id;
    o.ada_cv = !!t.cv_id; o.ada_sertifikat = !!t.sertifikat_id;
    o.keahlian = ke[t.id] || []; o.aktif_mengajar = beban[t.id] || 0;
    return o;
  });
} });

function simpanBerkasDrive_(berkas, folderKunci, publik, namaDasar) {
  if (!berkas || !berkas.data) return null;
  var mime = String(berkas.mime || '');
  wajib_(/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(mime), 'Format berkas harus JPG, PNG, WEBP, atau PDF.');
  var bytes = Utilities.base64Decode(String(berkas.data).replace(/^data:[^,]+,/, ''));
  wajib_(bytes.length <= 3 * 1024 * 1024, 'Ukuran berkas maksimal 3 MB.');
  var folder = DriveApp.getFolderById(prop_(folderKunci));
  var f = folder.createFile(Utilities.newBlob(bytes, mime, (namaDasar || 'berkas') + '-' + Date.now() + (mime === 'application/pdf' ? '.pdf' : '.jpg')));
  if (publik) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);    // hanya FOTO tutor; dokumen pribadi tetap privat
  return f.getId();
}

aksi('tutor.simpan', { izin: 'tutor.kelola', tulis: 'manual', fn: function (ctx, p) {
  var t = p.tutor || {}, f = {};
  var nama = bersih_(t.nama, 80); if (nama.length < 3) f.nama = 'Nama tutor wajib diisi.';
  var tel = t.telepon_privat ? hp08_(t.telepon_privat) : '';
  if (tel && !hpValid_(tel)) f.telepon_privat = 'Nomor telepon tidak valid.';
  if (t.email_privat && !emailValid_(t.email_privat)) f.email_privat = 'Email tidak valid.';
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Periksa kembali isian tutor.', f);
  // Unggah berkas di LUAR lock (Drive lambat)
  var fotoId = simpanBerkasDrive_(p.foto, 'FOLDER_FOTO', true, 'foto-' + nama.replace(/\W+/g, '-').toLowerCase());
  var cvId = simpanBerkasDrive_(p.cv, 'FOLDER_DOKUMEN', false, 'cv-' + nama.replace(/\W+/g, '-').toLowerCase());
  var serId = simpanBerkasDrive_(p.sertifikat, 'FOLDER_DOKUMEN', false, 'sertifikat-' + nama.replace(/\W+/g, '-').toLowerCase());
  return kunci_(function () {
    var now = sekarang_(), id = String(t.id || ''), lama = id ? DB.get('Tutor', id) : null;
    if (id && !lama) throw galat_('NOT_FOUND', 'Tutor tidak ditemukan.');
    var row = {
      nama: nama, gelar: bersih_(t.gelar, 40), bio: bersih_(t.bio, 600), pendidikan: bersih_(t.pendidikan, 160), sertifikasi: bersih_(t.sertifikasi, 300),
      pengalaman: bersih_(t.pengalaman, 120), mode_belajar: ['online', 'home_visit', 'keduanya'].indexOf(t.mode_belajar) > -1 ? t.mode_belajar : 'online',
      kota_jangkauan: daftar_(t.kota_jangkauan).join(', '), jenjang: daftar_(t.jenjang).join(', '),
      status: String(t.status || 'aktif').toLowerCase() === 'nonaktif' ? 'nonaktif' : 'aktif', id_mitra: bersih_(t.id_mitra, 30),
      telepon_privat: tel, email_privat: bersih_(t.email_privat, 120).toLowerCase(), diperbarui_pada: now
    };
    if (!boleh_(ctx.user.role, 'tutor.kontak') && lama) { row.telepon_privat = lama.telepon_privat; row.email_privat = lama.email_privat; }
    if (fotoId) { row.foto_id = fotoId; row.foto_url = 'https://drive.google.com/thumbnail?id=' + fotoId + '&sz=w400'; }
    if (cvId) row.cv_id = cvId;
    if (serId) row.sertifikat_id = serId;
    if (lama) { DB.update('Tutor', id, row); }
    else {
      id = 'TTR-' + pad_(nomorBerikut_('SEQ_TUTOR', function (x) { return !!DB.get('Tutor', 'TTR-' + pad_(x, 4)); }), 4);
      row.id = id; row.dibuat_pada = now; DB.insert('Tutor', [row]);
    }
    if (Array.isArray(p.keahlian)) {
      var sisa = DB.all('Keahlian_Tutor').filter(function (k) { return k.id_tutor !== id; });
      var baruK = p.keahlian.filter(function (k) { return DB.get('Layanan', k.kode); }).map(function (k) {
        return { id: id + '|' + k.kode, id_tutor: id, kode_layanan: k.kode, terverifikasi: yaTidak_(k.terverifikasi) ? 'YA' : 'TIDAK' };
      });
      DB.tulisUlang('Keahlian_Tutor', sisa.concat(baruK));
    }
    catatLog_(ctx, lama ? 'tutor_ubah' : 'tutor_tambah', id, lama ? { nama: lama.nama, status: lama.status } : null, { nama: row.nama, status: row.status, keahlian: (p.keahlian || []).length });
    return { id: id };
  });
} });

aksi('tutor.berkas', { izin: 'tutor.kontak', fn: function (ctx, p) {
  var t = DB.get('Tutor', p.id); if (!t) throw galat_('NOT_FOUND', 'Tutor tidak ditemukan.');
  var fid = p.jenis === 'cv' ? t.cv_id : t.sertifikat_id; if (!fid) throw galat_('NOT_FOUND', 'Berkas belum diunggah.');
  var b = DriveApp.getFileById(fid).getBlob();
  return { nama: b.getName(), mime: b.getContentType(), data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
} });

/* ---------- Master layanan & skema BNSP (super_admin) */
aksi('master.list', { izin: 'master.kelola', fn: function () {
  return { layanan: DB.all('Layanan'), skema: DB.all('Skema_BNSP'), kategori: KATEGORI.concat([{ kode: 'internal', judul: 'Internal (tersembunyi)' }]), jenis: JENIS_AKSI };
} });

aksi('layanan.simpan', { izin: 'master.kelola', tulis: true, fn: function (ctx, p) {
  var l = p.layanan || {}, f = {};
  var kode = String(l.kode || '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,24}$/.test(kode)) f.kode = 'Kode 3–24 karakter: huruf besar, angka, tanda hubung.';
  if (!bersih_(l.judul)) f.judul = 'Judul wajib diisi.';
  if (KATEGORI.map(function (k) { return k.kode; }).concat(['internal']).indexOf(l.kategori) < 0) f.kategori = 'Pilih kategori.';
  if (JENIS_AKSI.indexOf(l.jenis_aksi) < 0) f.jenis_aksi = 'Pilih jenis aksi.';
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Periksa isian layanan.', f);
  var lama = DB.get('Layanan', kode);
  if (p.baru && lama) throw galat_('VALIDATION', 'Kode ' + kode + ' sudah dipakai.', { kode: 'Kode sudah dipakai.' });
  var row = { kategori: l.kategori, sub_kategori: bersih_(l.sub_kategori, 60), judul: bersih_(l.judul, 80), subjudul: bersih_(l.subjudul, 120), ikon: bersih_(l.ikon, 40) || 'book-open',
    label_cta: bersih_(l.label_cta, 40), jenis_aksi: l.jenis_aksi, harga: toNumber_(l.harga), satuan_harga: bersih_(l.satuan_harga, 30),
    deskripsi: bersih_(l.deskripsi, 1000), urutan: toNumber_(l.urutan), aktif: yaTidak_(l.aktif) ? 'YA' : 'TIDAK' };
  var sebelum = null;
  if (lama) { sebelum = {}; Object.keys(row).forEach(function (k) { sebelum[k] = lama[k]; }); DB.update('Layanan', kode, row); }
  else { row.kode = kode; DB.insert('Layanan', [row]); }
  catatLog_(ctx, lama ? 'layanan_ubah' : 'layanan_tambah', kode, sebelum, row);
  return { kode: kode };
} });

aksi('skema.simpan', { izin: 'master.kelola', tulis: true, fn: function (ctx, p) {
  var s = p.skema || {}, kode = String(s.kode || '').trim().toUpperCase();
  wajib_(/^[A-Z0-9-]{3,24}$/.test(kode), 'Kode skema tidak valid.', 'kode');
  wajib_(bersih_(s.nama_skema).length >= 3, 'Nama skema wajib diisi.', 'nama_skema');
  var jadwal = daftar_(s.jadwal_uji);
  wajib_(jadwal.every(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }), 'Jadwal uji ditulis yyyy-mm-dd, dipisah koma.', 'jadwal_uji');
  var row = { nama_skema: bersih_(s.nama_skema, 120), level: bersih_(s.level, 40), unit_kompetensi: bersih_(s.unit_kompetensi, 3000), syarat_peserta: bersih_(s.syarat_peserta, 1000),
    jadwal_uji: jadwal.sort().join(', '), biaya: toNumber_(s.biaya), aktif: yaTidak_(s.aktif) ? 'YA' : 'TIDAK' };
  var lama = DB.get('Skema_BNSP', kode), sebelum = null;
  if (lama) { sebelum = {}; Object.keys(row).forEach(function (k) { sebelum[k] = lama[k]; }); DB.update('Skema_BNSP', kode, row); }
  else { row.kode = kode; DB.insert('Skema_BNSP', [row]); }
  catatLog_(ctx, lama ? 'skema_ubah' : 'skema_tambah', kode, sebelum, row);
  return { kode: kode };
} });

/* ---------- Akun admin (super_admin) */
aksi('akun.list', { izin: 'akun.kelola', fn: function () { return DB.all('Admin'); } });

aksi('akun.simpan', { izin: 'akun.kelola', tulis: true, fn: function (ctx, p) {
  var email = String(p.email || '').trim().toLowerCase();
  wajib_(emailValid_(email), 'Email Google tidak valid.', 'email');
  wajib_(PERAN[p.role], 'Pilih peran.', 'role');
  var status = p.status === 'nonaktif' ? 'nonaktif' : 'aktif', nama = bersih_(p.nama, 80);
  wajib_(nama.length >= 2, 'Nama wajib diisi.', 'nama');
  var lama = DB.get('Admin', email);
  if (lama && lama.role === 'super_admin' && (p.role !== 'super_admin' || status !== 'aktif')) {
    var sisaSA = DB.where('Admin', function (a) { return a.role === 'super_admin' && String(a.status).toLowerCase() === 'aktif' && a.email !== email; }).length;
    wajib_(sisaSA > 0, 'Tidak bisa: ini satu-satunya Super Admin aktif.');
  }
  wajib_(!(lama && email === ctx.user.email && (p.role !== lama.role || status !== 'aktif')),'Anda tidak dapat mengubah peran atau menonaktifkan akun sendiri.');
  if (lama) {
    DB.update('Admin', email, { nama: nama, role: p.role, status: status });
    if (lama.role !== p.role || lama.status !== status) revokeAll_(email);      // sesi lama langsung tidak berlaku
  } else {
    DB.insert('Admin', [{ email: email, nama: nama, role: p.role, status: status, dibuat_pada: sekarang_(), login_terakhir: '' }]);
  }
  catatLog_(ctx, lama ? 'akun_ubah' : 'akun_tambah', email, lama ? { role: lama.role, status: lama.status } : null, { role: p.role, status: status, nama: nama });
  return { email: email };
} });

/* ---------- Log */
aksi('log.list', { izin: 'log.lihat', fn: function () { return DB.all('Log').slice(-1500).reverse(); } });

/* ---------- Laporan (kolom sesuai hak peran, PRD F10) */
aksi('laporan.data', { izin: 'laporan.unduh', fn: function (ctx, p) {
  var role = ctx.user.role, jenis = p.jenis || 'pengajuan', dari = p.dari || '', sampai = p.sampai || '';
  var dalam = function (t) { t = String(t || '').slice(0, 10); return (!dari || t >= dari) && (!sampai || t <= sampai); };
  var lay = {}; DB.all('Layanan').forEach(function (l) { lay[l.kode] = l; });
  if (jenis === 'pengajuan') {
    var kontak = lihatKontak_(role);
    return { judul: 'Laporan Pengajuan', kolom: [['kode_booking', 'Kode Booking'], ['dibuat_pada', 'Tanggal'], ['nama_klien', 'Klien'], ['kontak', 'WhatsApp'], ['email', 'Email'], ['instansi', 'Instansi'],
      ['nama_murid', 'Murid'], ['jenjang', 'Jenjang'], ['layanan', 'Layanan'], ['mode', 'Mode'], ['kota', 'Kota'], ['tutor', 'Tutor'], ['status', 'Status'], ['qc', 'QC']],
      baris: DB.all('Pengajuan').filter(function (r) { return dalam(r.dibuat_pada); }).map(function (r) {
        return { kode_booking: r.kode_booking, dibuat_pada: r.dibuat_pada, nama_klien: r.nama_klien, kontak: kontak ? r.kontak_klien : samarHp_(r.kontak_klien),
          email: kontak ? r.email_klien : samarEmail_(r.email_klien), instansi: r.instansi, nama_murid: r.nama_murid, jenjang: r.jenjang,
          layanan: (lay[r.kode_layanan] || {}).judul || r.kode_layanan, mode: MODE_BELAJAR[r.mode_belajar] || r.mode_belajar, kota: r.kota, tutor: namaTutor_(r.id_tutor),
          status: STATUS[r.status] || r.status, qc: r.qc_status };
      }) };
  }
  if (jenis === 'invoice') {
    wajib_(boleh_(role, 'invoice.lihat'), 'Peran Anda tidak dapat mengunduh laporan invoice.');
    return { judul: 'Laporan Invoice', kolom: [['nomor_invoice', 'No. Invoice'], ['kode_booking', 'Kode Booking'], ['diterbitkan_pada', 'Terbit'], ['subtotal', 'Subtotal'], ['biaya_admin', 'Biaya Admin'],
      ['potongan', 'Potongan'], ['total', 'Total'], ['status_bayar', 'Status'], ['jatuh_tempo', 'Jatuh Tempo'], ['tanggal_lunas', 'Lunas'], ['no_kwitansi', 'Kwitansi']],
      baris: DB.all('Invoice').filter(function (i) { return dalam(i.diterbitkan_pada); }).map(function (i) {
        return { nomor_invoice: i.nomor_invoice, kode_booking: i.kode_booking, diterbitkan_pada: i.diterbitkan_pada, subtotal: toNumber_(i.subtotal), biaya_admin: toNumber_(i.biaya_admin),
          potongan: toNumber_(i.potongan), total: toNumber_(i.total), status_bayar: STATUS_BAYAR[i.status_bayar] || i.status_bayar, jatuh_tempo: i.jatuh_tempo, tanggal_lunas: i.tanggal_lunas, no_kwitansi: i.no_kwitansi };
      }) };
  }
  if (jenis === 'tutor') {
    wajib_(boleh_(role, 'tutor.lihat'), 'Peran Anda tidak dapat mengunduh data tutor.');
    var ke = petaKeahlian_();
    return { judul: 'Data Tutor & Trainer', kolom: [['id', 'ID'], ['nama', 'Nama'], ['pendidikan', 'Pendidikan'], ['mode_belajar', 'Mode'], ['kota_jangkauan', 'Kota Jangkauan'], ['jenjang', 'Jenjang'], ['keahlian', 'Keahlian'], ['status', 'Status']],
      baris: DB.all('Tutor').map(function (t) { return { id: t.id, nama: t.nama, pendidikan: t.pendidikan, mode_belajar: t.mode_belajar, kota_jangkauan: t.kota_jangkauan, jenjang: t.jenjang,
        keahlian: (ke[t.id] || []).map(function (k) { return k.kode + (k.v ? ' ✓' : ''); }).join(', '), status: t.status }; }) };
  }
  if (jenis === 'log') {
    wajib_(boleh_(role, 'log.ekspor'), 'Hanya Super Admin yang dapat mengekspor log.');
    return { judul: 'Log Perubahan', kolom: [['waktu', 'Waktu'], ['email_pelaku', 'Pelaku'], ['role_pelaku', 'Peran'], ['aksi', 'Aksi'], ['id_objek', 'Objek'], ['nilai_lama', 'Nilai Lama'], ['nilai_baru', 'Nilai Baru']],
      baris: DB.all('Log').filter(function (l) { return dalam(l.waktu); }) };
  }
  throw galat_('VALIDATION', 'Jenis laporan tidak dikenal.');
} });

/* ---------- Pengaturan & rahasia (super_admin) */
aksi('setelan.get', { izin: 'setelan.kelola', fn: function () {
  var nilai = {}; Object.keys(SETELAN_BAWAAN).forEach(function (k) { nilai[k] = { nilai: setting_(k), ket: SETELAN_BAWAAN[k][1] }; });
  var pemicu = []; try { pemicu = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { }
  return {
    nilai: nilai,
    rahasia: { FONNTE_TOKEN: { ada: !!prop_('FONNTE_TOKEN'), samar: samarkan_(prop_('FONNTE_TOKEN')) }, GOOGLE_CLIENT_ID: { ada: !!prop_('GOOGLE_CLIENT_ID'), nilai: prop_('GOOGLE_CLIENT_ID') } },
    matriks: matriksNotif_(), events: Object.keys(NOTIF_EVENTS).map(function (k) { return { kode: k, label: NOTIF_EVENTS[k].label, admin: !!NOTIF_EVENTS[k].admin }; }),
    spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID') + '/edit', pemicu: pemicu, versi: APP_VERSION
  };
} });

aksi('setelan.simpan', { izin: 'setelan.kelola', tulis: true, fn: function (ctx, p) {
  var masuk = p.nilai || {}, berubah = {};
  Object.keys(masuk).forEach(function (k) {
    if (!SETELAN_BAWAAN[k]) return;
    var v = bersih_(masuk[k], 3000), lama = DB.get('Pengaturan', k);
    if (k === 'APP_URL' && v) wajib_(/^https:\/\/[^\s]+$/.test(v), 'Alamat situs harus diawali https://', 'APP_URL');
    if (lama) { if (String(lama.nilai) !== v) { DB.update('Pengaturan', k, { nilai: v }); berubah[k] = v; } }
    else { DB.insert('Pengaturan', [{ kunci: k, nilai: v, keterangan: SETELAN_BAWAAN[k][1] }]); berubah[k] = v; }
  });
  if (p.matriks) { setProp_('NOTIF_MATRIKS', JSON.stringify(p.matriks)); berubah.NOTIF_MATRIKS = 'diubah'; }
  if (Object.keys(berubah).length) catatLog_(ctx, 'setelan_ubah', 'Pengaturan', null, berubah);
  return { berubah: Object.keys(berubah) };
} });

aksi('rahasia.simpan', { izin: 'setelan.kelola', tulis: true, fn: function (ctx, p) {
  var k = String(p.kunci || '');
  wajib_(RAHASIA_DASHBOARD.indexOf(k) > -1, 'Kunci tidak diizinkan.');
  var v = String(p.nilai || '').trim();
  if (!v) return { ada: !!prop_(k) };                                    // kosong = tidak berubah
  if (v === '__HAPUS__') { delProp_(k); catatLog_(ctx, 'rahasia_hapus', k, null, { dihapus: true }); return { ada: false }; }
  if (k === 'GOOGLE_CLIENT_ID') wajib_(/\.apps\.googleusercontent\.com$/.test(v), 'Client ID harus berakhiran .apps.googleusercontent.com');
  setProp_(k, v);
  catatLog_(ctx, 'rahasia_ubah', k, null, { diubah: true });
  return { ada: true, samar: k === 'GOOGLE_CLIENT_ID' ? v : samarkan_(v) };
} });

/* Tagihan.gs */
/* =====================================================================
 * Tagihan.gs — Invoice manual (nomor urut otomatis), unggah bukti transfer
 * oleh klien (1 bukti untuk beberapa invoice = GrupBayar), verifikasi
 * semua-atau-tidak, nomor kwitansi tahunan + tanda QR HMAC, pengingat H-3/H-0.
 * ===================================================================== */

function totalInvoice_(subtotal, admin, potongan) { return Math.max(0, Math.round(toNumber_(subtotal) + toNumber_(admin) - toNumber_(potongan))); }
function tandaKwitansi_(no) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(no), prop_('QR_SECRET') || secret_())).replace(/=+$/, '').slice(0, 14); }

/* ---------- Daftar invoice + bukti terakhir */
aksi('invoice.list', { izin: 'invoice.lihat', fn: function () {
  var pj = {}, lay = {}, byr = {};
  DB.all('Pengajuan').forEach(function (r) { pj[r.kode_booking] = r; });
  DB.all('Layanan').forEach(function (l) { lay[l.kode] = l.judul; });
  DB.all('Pembayaran').forEach(function (b) { var x = byr[b.nomor_invoice]; if (!x || x.dibuat_pada < b.dibuat_pada) byr[b.nomor_invoice] = b; });
  return DB.all('Invoice').map(function (i) {
    var r = pj[i.kode_booking] || {}, b = byr[i.nomor_invoice];
    return { nomor: i.nomor_invoice, kode: i.kode_booking, klien: r.nama_klien || '', kontak: r.kontak_klien || '', layanan: lay[r.kode_layanan] || '',
      subtotal: toNumber_(i.subtotal), biaya_admin: toNumber_(i.biaya_admin), potongan: toNumber_(i.potongan), total: toNumber_(i.total),
      status: i.status_bayar, terlambat: i.status_bayar === 'belum_bayar' && !!i.jatuh_tempo && i.jatuh_tempo < hariIni_(),
      jatuh_tempo: i.jatuh_tempo, terbit: i.diterbitkan_pada, lunas: i.tanggal_lunas, kwitansi: i.no_kwitansi, rincian: i.rincian,
      bayar: b ? { grup: b.grup_bayar, status: b.status, tanggal: b.dibuat_pada, catatan: b.catatan } : null };
  }).reverse();
} });

/* ---------- Terbitkan invoice (manual oleh admin) */
aksi('invoice.terbit', { izin: 'invoice.terbit', tulis: true, fn: function (ctx, p) {
  var r = DB.get('Pengajuan', p.kode); if (!r) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  wajib_(['pending_admin', 'waiting_payment', 'active'].indexOf(r.status) > -1, 'Invoice tidak dapat diterbitkan untuk pengajuan berstatus ' + STATUS[r.status] + '.');
  if (r.status === 'pending_admin') wajib_(r.qc_status === 'valid', 'Pengajuan harus lolos Validasi QC sebelum invoice diterbitkan.');
  var lay = DB.get('Layanan', r.kode_layanan) || {};
  var subtotal = p.subtotal === undefined || p.subtotal === '' ? toNumber_(lay.harga) : toNumber_(p.subtotal);
  var admin = p.biaya_admin === undefined || p.biaya_admin === '' ? toNumber_(setting_('BIAYA_ADMIN_DEFAULT', '0')) : toNumber_(p.biaya_admin);
  var potongan = toNumber_(p.potongan);
  wajib_(subtotal >= 0 && admin >= 0 && potongan >= 0, 'Nominal tidak boleh negatif.');
  wajib_(potongan === 0 || bersih_(p.alasan_potongan).length >= 3, 'Tuliskan alasan potongan/beasiswa.', 'alasan_potongan');
  var total = totalInvoice_(subtotal, admin, potongan), now = sekarang_();
  var jt = /^\d{4}-\d{2}-\d{2}$/.test(p.jatuh_tempo || '') ? p.jatuh_tempo : tambahHari_(hariIni_(), toNumber_(setting_('JATUH_TEMPO_HARI', '3')));
  var ym = Utilities.formatDate(new Date(), TZ, 'yyyyMM');
  var no = 'INV-' + ym + '-' + pad_(nomorBerikut_('SEQ_INV_' + ym, function (x) { return !!DB.get('Invoice', 'INV-' + ym + '-' + pad_(x, 4)); }), 4);
  var gratis = total === 0;
  var row = { nomor_invoice: no, kode_booking: r.kode_booking, subtotal: subtotal, biaya_admin: admin, potongan: potongan, alasan_potongan: bersih_(p.alasan_potongan, 200),
    total: total, status_bayar: gratis ? 'lunas' : 'belum_bayar', jatuh_tempo: jt, rincian: bersih_(p.rincian, 300) || (lay.judul || r.kode_layanan) + (lay.satuan_harga ? ' (' + lay.satuan_harga + ')' : ''),
    catatan: gratis ? 'Gratis / beasiswa penuh' : bersih_(p.catatan, 300), diterbitkan_oleh: ctx.user.email, diterbitkan_pada: now, tanggal_lunas: gratis ? now : '', no_kwitansi: '' };
  DB.insert('Invoice', [row]);
  catatLog_(ctx, 'invoice_terbit', r.kode_booking, null, { nomor: no, total: total });
  if (r.status === 'pending_admin') {
    DB.update('Pengajuan', r.kode_booking, { status: gratis ? 'active' : 'waiting_payment', diperbarui_pada: now });
    catatLog_(ctx, 'ubah_status', r.kode_booking, { status: 'pending_admin' }, { status: gratis ? 'active' : 'waiting_payment', karena: 'invoice ' + no });
  }
  notifInApp_(r.kode_booking, 'invoice', 'Invoice Terbit — ' + r.kode_booking,
    'Admin Head Office telah menerbitkan invoice ' + no + ' sebesar ' + rupiah_(total) + ' untuk ' + (lay.judul || '') + '. ' + (gratis ? 'Program ini gratis.' : 'Silakan selesaikan pembayaran sebelum ' + tglIndo_(jt) + '.'),
    gratis ? 'active' : 'waiting_payment');
  if (!gratis) kirimNotif_('TAGIHAN_TERBIT', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien },
    { kode: r.kode_booking, invoice: no, layanan: lay.judul || '', total: rupiah_(total), jatuhTempo: tglIndo_(jt), link: tautanApp_('#/bayar/' + r.kode_booking) }, no);
  return { nomor: no, total: total, status: row.status_bayar };
} });

aksi('invoice.ubah', { izin: 'invoice.terbit', tulis: true, fn: function (ctx, p) {
  var i = DB.get('Invoice', p.nomor); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
  wajib_(i.status_bayar === 'belum_bayar', 'Hanya invoice Belum Bayar yang bisa dikoreksi.');
  var sub = toNumber_(p.subtotal), adm = toNumber_(p.biaya_admin), pot = toNumber_(p.potongan);
  wajib_(pot === 0 || bersih_(p.alasan_potongan).length >= 3, 'Tuliskan alasan potongan.', 'alasan_potongan');
  var baru = { subtotal: sub, biaya_admin: adm, potongan: pot, alasan_potongan: bersih_(p.alasan_potongan, 200), total: totalInvoice_(sub, adm, pot) };
  if (/^\d{4}-\d{2}-\d{2}$/.test(p.jatuh_tempo || '')) baru.jatuh_tempo = p.jatuh_tempo;
  if (p.rincian !== undefined) baru.rincian = bersih_(p.rincian, 300);
  var lama = DB.update('Invoice', i.nomor_invoice, baru);
  catatLog_(ctx, 'invoice_koreksi', i.kode_booking, lama, baru);
  return { nomor: i.nomor_invoice, total: baru.total };
} });

aksi('invoice.batal', { izin: 'invoice.terbit', tulis: true, fn: function (ctx, p) {
  var i = DB.get('Invoice', p.nomor); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
  wajib_(i.status_bayar === 'belum_bayar', 'Hanya invoice Belum Bayar tanpa bukti masuk yang bisa dibatalkan.');
  wajib_(bersih_(p.alasan).length >= 5, 'Tuliskan alasan pembatalan.', 'alasan');
  DB.update('Invoice', i.nomor_invoice, { status_bayar: 'batal', catatan: 'Dibatalkan: ' + bersih_(p.alasan, 200) });
  catatLog_(ctx, 'invoice_batal', i.kode_booking, { status_bayar: i.status_bayar, nomor: i.nomor_invoice }, { status_bayar: 'batal', alasan: bersih_(p.alasan, 200) });
  return { nomor: i.nomor_invoice };
} });

/* ---------- Klien mengunggah bukti transfer (tanpa login: kode booking + WhatsApp) */
aksi('bayar.kirim', { publik: true, tulis: 'manual', fn: function (ctx, p) {
  var wa = hp08_(p.wa), nomor = (p.invoices || []).slice(0, 10);
  wajib_(hpValid_(wa), 'Nomor WhatsApp tidak valid.', 'wa');
  wajib_(nomor.length > 0, 'Pilih minimal satu invoice.');
  var cekInv = function () {
    return nomor.map(function (n) {
      var i = DB.get('Invoice', n); if (!i) throw galat_('NOT_FOUND', 'Invoice ' + n + ' tidak ditemukan.');
      var r = DB.get('Pengajuan', i.kode_booking);
      if (!r || hp08_(r.kontak_klien) !== wa) throw galat_('FORBIDDEN', 'Invoice ' + n + ' tidak terhubung dengan nomor WhatsApp ini.');
      if (i.status_bayar !== 'belum_bayar') throw galat_('VALIDATION', 'Invoice ' + n + ' berstatus ' + (STATUS_BAYAR[i.status_bayar] || i.status_bayar) + '.');
      return { i: i, r: r };
    });
  };
  var daftar = cekInv();
  var transfer = toNumber_(p.jumlah_transfer), pengirim = bersih_(p.nama_pengirim, 80);
  wajib_(transfer > 0, 'Isi jumlah yang ditransfer.', 'jumlah_transfer');
  wajib_(pengirim.length >= 3, 'Isi nama pemilik rekening pengirim.', 'nama_pengirim');
  wajib_(p.bukti && p.bukti.data, 'Unggah foto/berkas bukti transfer.', 'bukti');
  batasLaju_('bayar:' + wa, 10, 3600);
  var fid = simpanBerkasDrive_(p.bukti, 'FOLDER_BUKTI', false, 'bukti-' + daftar[0].r.kode_booking);     // di LUAR lock
  try {
    return kunci_(function () {
      daftar = cekInv();                                                    // cek ulang di dalam lock
      var now = sekarang_(), grup = idBaru_('PBY'), rows = [];
      daftar.forEach(function (x, k) {
        rows.push({ id: k === 0 ? grup : idBaru_('PBY'), grup_bayar: grup, nomor_invoice: x.i.nomor_invoice, kode_booking: x.r.kode_booking, jumlah: toNumber_(x.i.total),
          jumlah_transfer: transfer, metode: bersih_(p.metode, 40) || 'Transfer Bank', nama_pengirim: pengirim, bukti_id: fid, status: 'menunggu', dibuat_pada: now,
          diverifikasi_oleh: '', diverifikasi_pada: '', catatan: '', no_kwitansi: '' });
        DB.update('Invoice', x.i.nomor_invoice, { status_bayar: 'menunggu_verifikasi' });
      });
      DB.insert('Pembayaran', rows);
      var kodeSet = {}; daftar.forEach(function (x) { kodeSet[x.r.kode_booking] = 1; });
      Object.keys(kodeSet).forEach(function (kode) {
        notifInApp_(kode, 'bayar', 'Bukti Pembayaran Terkirim', 'Bukti transfer ' + rupiah_(transfer) + ' sedang diverifikasi oleh Admin Head Office.', 'waiting_payment');
        catatLog_({ user: { email: 'publik:' + wa, role: 'klien' } }, 'bukti_bayar', kode, null, { grup: grup, transfer: transfer });
      });
      var total = daftar.reduce(function (a, x) { return a + toNumber_(x.i.total); }, 0);
      kirimNotif_('BUKTI_MASUK_ADMIN', { nama: daftar[0].r.nama_klien }, { kode: Object.keys(kodeSet).join(', '), invoice: nomor.join(', '), total: rupiah_(transfer) }, grup);
      return { grup: grup, total_tagihan: total, transfer: transfer, selisih: transfer - total };
    });
  } catch (e) { try { DriveApp.getFileById(fid).setTrashed(true); } catch (x) { } throw e; }
} });

/* ---------- Antrean verifikasi (dihitung per bukti/grup) */
aksi('bayar.antrean', { izin: 'invoice.lihat', fn: function (ctx, p) {
  var g = {}, pj = {}, lay = {};
  DB.all('Pengajuan').forEach(function (r) { pj[r.kode_booking] = r; });
  DB.all('Layanan').forEach(function (l) { lay[l.kode] = l.judul; });
  DB.all('Pembayaran').forEach(function (b) {
    var x = g[b.grup_bayar] = g[b.grup_bayar] || { grup: b.grup_bayar, status: b.status, tanggal: b.dibuat_pada, pengirim: b.nama_pengirim, metode: b.metode,
      transfer: toNumber_(b.jumlah_transfer), ada_bukti: !!b.bukti_id, catatan: b.catatan, kwitansi: b.no_kwitansi, verifikator: b.diverifikasi_oleh, item: [], total: 0 };
    var r = pj[b.kode_booking] || {};
    x.item.push({ invoice: b.nomor_invoice, kode: b.kode_booking, klien: r.nama_klien || '', layanan: lay[r.kode_layanan] || '', jumlah: toNumber_(b.jumlah) });
    x.total += toNumber_(b.jumlah);
  });
  var semua = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
  return { menunggu: semua.filter(function (x) { return x.status === 'menunggu'; }), riwayat: semua.filter(function (x) { return x.status !== 'menunggu'; }).slice(0, 100) };
} });

aksi('bayar.bukti', { izin: 'invoice.lihat', fn: function (ctx, p) {
  var b = DB.where('Pembayaran', function (x) { return x.grup_bayar === p.grup; })[0];
  if (!b || !b.bukti_id) throw galat_('NOT_FOUND', 'Bukti tidak ditemukan.');
  var blob = DriveApp.getFileById(b.bukti_id).getBlob();
  return { mime: blob.getContentType(), data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
} });

/* ---------- Verifikasi 1 klik: semua invoice dalam grup diterima/ditolak bersama */
aksi('bayar.verifikasi', { izin: 'bayar.verifikasi', tulis: true, fn: function (ctx, p) {
  var rows = DB.where('Pembayaran', function (x) { return x.grup_bayar === p.grup; });
  wajib_(rows.length, 'Bukti pembayaran tidak ditemukan.');
  wajib_(rows.every(function (x) { return x.status === 'menunggu'; }), 'Bukti ini sudah diproses.');
  var terima = p.terima === true, catatan = bersih_(p.catatan, 300), now = sekarang_();
  wajib_(terima || catatan.length >= 5, 'Tuliskan alasan penolakan agar klien bisa memperbaiki.', 'catatan');
  var kw = '';
  if (terima) {
    var th = Utilities.formatDate(new Date(), TZ, 'yyyy');
    kw = 'KW-' + th + '-' + pad_(nomorBerikut_('SEQ_KW_' + th), 6);
  }
  var perKode = {};
  rows.forEach(function (b) {
    DB.update('Pembayaran', b.id, { status: terima ? 'terverifikasi' : 'ditolak', diverifikasi_oleh: ctx.user.email, diverifikasi_pada: now, catatan: catatan, no_kwitansi: kw });
    DB.update('Invoice', b.nomor_invoice, terima ? { status_bayar: 'lunas', tanggal_lunas: now, no_kwitansi: kw } : { status_bayar: 'belum_bayar' });
    (perKode[b.kode_booking] = perKode[b.kode_booking] || []).push(b);
  });
  Object.keys(perKode).forEach(function (kode) {
    var r = DB.get('Pengajuan', kode); if (!r) return;
    var inv = perKode[kode].map(function (b) { return b.nomor_invoice; }).join(', ');
    var total = perKode[kode].reduce(function (a, b) { return a + toNumber_(b.jumlah); }, 0);
    catatLog_(ctx, terima ? 'bayar_terverifikasi' : 'bayar_ditolak', kode, { status: 'menunggu' }, { grup: p.grup, kwitansi: kw, catatan: catatan });
    if (terima) {
      var semuaLunas = DB.where('Invoice', function (i) { return i.kode_booking === kode && i.status_bayar !== 'batal'; }).every(function (i) { return i.status_bayar === 'lunas'; });
      if (semuaLunas && r.status === 'waiting_payment') {
        DB.update('Pengajuan', kode, { status: 'active', diperbarui_pada: now });
        catatLog_(ctx, 'ubah_status', kode, { status: 'waiting_payment' }, { status: 'active', karena: 'pembayaran ' + kw });
      }
      notifInApp_(kode, 'lunas', 'Pembayaran Diterima', 'Pembayaran ' + inv + ' (' + rupiah_(total) + ') telah diverifikasi. Nomor kwitansi: ' + kw + '.', semuaLunas ? 'active' : r.status);
      kirimNotif_('PEMBAYARAN_DITERIMA', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien }, { kode: kode, invoice: inv, total: rupiah_(total), kwitansi: kw, link: tautanApp_('#/pengajuan/' + kode) }, kw);
    } else {
      notifInApp_(kode, 'tolak', 'Bukti Pembayaran Perlu Diperbaiki', 'Bukti untuk ' + inv + ' belum dapat diverifikasi. Catatan: ' + catatan, r.status);
      kirimNotif_('PEMBAYARAN_DITOLAK', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien }, { kode: kode, invoice: inv, catatan: catatan, link: tautanApp_('#/bayar/' + kode) }, p.grup);
    }
  });
  return { grup: p.grup, kwitansi: kw, terima: terima };
} });

/* ---------- Kwitansi: data cetak (klien dengan kode+WA, atau admin) & verifikasi QR publik */
function dataKwitansi_(kw) {
  var rows = DB.where('Pembayaran', function (b) { return b.no_kwitansi === kw && b.status === 'terverifikasi'; });
  if (!rows.length) return null;
  var r = DB.get('Pengajuan', rows[0].kode_booking) || {}, ver = DB.get('Admin', rows[0].diverifikasi_oleh) || {};
  var url = tautanApp_('#/cek-kwitansi/' + kw + '.' + tandaKwitansi_(kw));
  return { no: kw, tanggal: rows[0].diverifikasi_pada, institusi: setting_('NAMA_INSTITUSI'), email_ho: setting_('EMAIL_HEAD_OFFICE'), wa_ho: setting_('WA_HEAD_OFFICE'),
    penerima: r.nama_klien || '', instansi: r.instansi || '', kontak: samarHp_(r.kontak_klien), pengirim: rows[0].nama_pengirim, metode: rows[0].metode,
    transfer: toNumber_(rows[0].jumlah_transfer), verifikator: ver.nama || (rows[0].diverifikasi_oleh === 'darurat' ? 'Admin Head Office' : rows[0].diverifikasi_oleh),
    item: rows.map(function (b) { var i = DB.get('Invoice', b.nomor_invoice) || {}; return { invoice: b.nomor_invoice, kode: b.kode_booking, rincian: i.rincian || judulLayanan_((DB.get('Pengajuan', b.kode_booking) || {}).kode_layanan), subtotal: toNumber_(i.subtotal), biaya_admin: toNumber_(i.biaya_admin), potongan: toNumber_(i.potongan), total: toNumber_(b.jumlah) }; }),
    total: rows.reduce(function (a, b) { return a + toNumber_(b.jumlah); }, 0), url: url, tanda: tandaKwitansi_(kw) };
}
aksi('kwitansi.data', { publik: true, fn: function (ctx, p) {
  var kw = String(p.no || '').trim().toUpperCase(), d = dataKwitansi_(kw);
  if (!d) throw galat_('NOT_FOUND', 'Kwitansi tidak ditemukan.');
  var u = ctx.req.token ? penggunaDariToken_(ctx.req.token) : null;
  if (!(u && boleh_(u.role, 'invoice.lihat'))) {
    var ok = d.item.some(function (it) { var r = DB.get('Pengajuan', it.kode); return r && r.kode_booking === String(p.kode || '').toUpperCase() && hp08_(r.kontak_klien) === hp08_(p.wa); });
    if (!ok) throw galat_('FORBIDDEN', 'Kwitansi hanya dapat dibuka oleh pemilik pengajuan.');
  }
  return d;
} });
aksi('kwitansi.verify', { publik: true, fn: function (ctx, p) {
  var s = String(p.kode || ''), i = s.lastIndexOf('.'), kw = s.slice(0, i).toUpperCase(), sig = s.slice(i + 1);
  if (i < 1 || !samaAman_(tandaKwitansi_(kw), sig)) return { valid: false };
  var d = dataKwitansi_(kw); if (!d) return { valid: false };
  return { valid: true, no: kw, tanggal: d.tanggal, total: d.total, nama: samarNama_(d.penerima), jumlah_item: d.item.length, institusi: d.institusi };
} });

/* ---------- Pengingat jatuh tempo H-3 & H-0 (dipanggil pemicuHarian) */
function kirimPengingatTagihan_() {
  return kunci_(function () {
    var hari = hariIni_(), n = 0;
    DB.where('Invoice', function (i) { return i.status_bayar === 'belum_bayar' && i.jatuh_tempo; }).forEach(function (i) {
      var h3 = i.jatuh_tempo === tambahHari_(hari, 3) && !i.pengingat_h3, h0 = i.jatuh_tempo === hari && !i.pengingat_h0;
      if (!h3 && !h0) return;
      var r = DB.get('Pengajuan', i.kode_booking); if (!r || r.status === 'cancelled') return;
      kirimNotif_('PENGINGAT_TAGIHAN', { nama: r.nama_klien, hp: r.kontak_klien, email: r.email_klien },
        { kode: r.kode_booking, invoice: i.nomor_invoice, total: rupiah_(i.total), jatuhTempo: tglIndo_(i.jatuh_tempo), link: tautanApp_('#/bayar/' + r.kode_booking) }, i.nomor_invoice);
      var patch = {}; patch[h3 ? 'pengingat_h3' : 'pengingat_h0'] = sekarang_(); DB.update('Invoice', i.nomor_invoice, patch);
      notifInApp_(r.kode_booking, 'pengingat', 'Pengingat Pembayaran', 'Invoice ' + i.nomor_invoice + ' (' + rupiah_(i.total) + ') jatuh tempo ' + tglIndo_(i.jatuh_tempo) + '.', r.status);
      n++;
    });
    return n;
  });
}

/* Notifikasi.gs */
/* =====================================================================
 * Notifikasi.gs — Antrean non-blocking WhatsApp (Fonnte) & Email (MailApp).
 * Transaksi hanya menulis baris ke AntrianNotif; pengiriman dilakukan
 * pemicu 1 menit / notif.kuras, DI LUAR lock. Dua lapis saklar:
 * saklar utama (Pengaturan) + matriks per kejadian (Script Properties).
 * Token Fonnte hanya di Script Properties (tampil tersamar di dashboard).
 * ===================================================================== */

function matriksNotif_() {
  var m = {}, simpan = {};
  try { simpan = JSON.parse(prop_('NOTIF_MATRIKS', '{}')); } catch (e) { }
  Object.keys(NOTIF_EVENTS).forEach(function (k) {
    var d = NOTIF_EVENTS[k], s = simpan[k] || {};
    m[k] = { wa: s.wa === undefined ? !!d.wa : !!s.wa, email: s.email === undefined ? !!d.email : !!s.email };
  });
  return m;
}
function waAktif_() { return setting_('NOTIF_WA_AKTIF') === 'on' && !!prop_('FONNTE_TOKEN'); }
function emailAktif_() { return setting_('NOTIF_EMAIL_AKTIF') === 'on'; }
function isiTemplate_(tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] === undefined || v[k] === null ? '' : String(v[k]); }).replace(/\n{3,}/g, '\n\n').trim(); }
function barisAntrian_(kanal, tujuan, nama, subjek, pesan, event, ref, blast) {
  return { id: idBaru_('ANT'), kanal: kanal, tujuan: tujuan, nama_penerima: nama || '', subjek: subjek || '', pesan: pesan, event: event, ref_id: ref || '', blast_id: blast || '',
    status: 'Antri', percobaan: 0, respon: '', dibuat_pada: sekarang_(), dikirim_pada: '' };
}

/* Panggil HANYA di dalam kunci_ (menulis lewat DB + flush_) */
function kirimNotif_(event, penerima, vars, refId) {
  try {
    var def = NOTIF_EVENTS[event], m = matriksNotif_()[event]; if (!def || !m) return 0;
    var v = { institusi: setting_('NAMA_INSTITUSI'), link: setting_('APP_URL'), nama: (penerima && penerima.nama) || 'Bapak/Ibu' };
    Object.keys(vars || {}).forEach(function (k) { v[k] = vars[k]; });
    var rows = [];
    if (def.admin) {
      var tujuan = setting_('EMAIL_ADMIN_NOTIF');
      if (emailAktif_() && m.email && tujuan) rows.push(barisAntrian_('EMAIL_ADMIN', tujuan, 'Tim Admin', isiTemplate_(def.subjek, v), isiTemplate_(def.pesan, v), event, refId, ''));
    } else {
      var p = penerima || {};
      if (waAktif_() && m.wa && hpValid_(p.hp)) rows.push(barisAntrian_('WA', hp08_(p.hp), p.nama, '', isiTemplate_(def.pesan, v), event, refId, ''));
      if (emailAktif_() && m.email && emailValid_(p.email)) rows.push(barisAntrian_('EMAIL', String(p.email).trim(), p.nama, isiTemplate_(def.subjek, v), isiTemplate_(def.pesan, v), event, refId, ''));
    }
    if (!rows.length) return 0;
    DB.insert('AntrianNotif', rows);
    setProp_('ANTRIAN_ADA', '1');
    _NQ += rows.length;
    return rows.length;
  } catch (e) { console.error('kirimNotif_ ' + event + ': ' + e.message); return 0; }
}

/* ---------- Pemroses antrean: ambil (lock) → kirim (tanpa lock) → catat (lock) */
function prosesAntrianNotif(opsi) {
  opsi = opsi || {};
  if (!opsi.paksa && PROPS.getProperty('ANTRIAN_ADA') !== '1') return { diproses: 0 };
  var maks = opsi.maks || 60, ambil;
  try {
    ambil = kunci_(function () {
      var batas = new Date(Date.now() - 10 * 60e3), batasS = Utilities.formatDate(batas, TZ, 'yyyy-MM-dd HH:mm:ss'), blast = {}, out = [];
      DB.all('BlastWA').forEach(function (b) { blast[b.id] = b; });
      var kuotaBlast = {};
      DB.all('AntrianNotif').forEach(function (r) {
        if (r.status === 'Proses' && r.dikirim_pada && r.dikirim_pada < batasS) DB.update('AntrianNotif', r.id, { status: 'Antri' });   // macet → ulang
      });
      DB.all('AntrianNotif').forEach(function (r) {
        if (out.length >= maks || r.status !== 'Antri') return;
        if (r.blast_id) {
          var b = blast[r.blast_id]; if (!b || b.status !== 'Berjalan') return;
          kuotaBlast[r.blast_id] = (kuotaBlast[r.blast_id] || 0) + 1;
          if (kuotaBlast[r.blast_id] > Math.max(5, toNumber_(b.ukuran_batch) || 20)) return;
        }
        DB.update('AntrianNotif', r.id, { status: 'Proses', percobaan: toNumber_(r.percobaan) + 1, dikirim_pada: sekarang_() });
        out.push({ id: r.id, kanal: r.kanal, tujuan: r.tujuan, nama: r.nama_penerima, subjek: r.subjek, pesan: r.pesan, event: r.event, blast: r.blast_id, jeda: r.blast_id ? toNumber_((blast[r.blast_id] || {}).jeda_detik) : 0, percobaan: toNumber_(r.percobaan) + 1 });
      });
      if (!out.length) setProp_('ANTRIAN_ADA', '0');
      return out;
    });
  } catch (e) { if (e.code === 'SERVER_BUSY') return { diproses: 0, sibuk: true }; throw e; }
  if (!ambil.length) return { diproses: 0 };

  var hasil = {};                                             // id → {ok, respon}
  var wa = ambil.filter(function (x) { return x.kanal === 'WA'; });
  if (wa.length) kirimFonnte_(wa).forEach(function (h, i) { hasil[wa[i].id] = h; });
  ambil.filter(function (x) { return x.kanal === 'EMAIL'; }).forEach(function (x) { hasil[x.id] = kirimEmail_(x.tujuan, x.subjek, x.pesan); });
  var adm = ambil.filter(function (x) { return x.kanal === 'EMAIL_ADMIN'; });
  if (adm.length) { var h = kirimRingkasanAdmin_(adm); adm.forEach(function (x) { hasil[x.id] = h; }); }

  kunci_(function () {
    var blastUbah = {};
    ambil.forEach(function (x) {
      var h = hasil[x.id] || { ok: false, respon: 'tidak terkirim' };
      var status = h.ok ? 'Terkirim' : (x.percobaan >= 3 ? 'Gagal' : 'Antri');
      DB.update('AntrianNotif', x.id, { status: status, respon: String(h.respon || '').slice(0, 300), dikirim_pada: sekarang_() });
      if (x.blast && status !== 'Antri') { var bu = blastUbah[x.blast] = blastUbah[x.blast] || { t: 0, g: 0 }; if (h.ok) bu.t++; else bu.g++; }
      if (h.ok && (x.kanal === 'WA' || x.kanal === 'EMAIL')) crmCatatKirim_(x);
      if (status === 'Antri') setProp_('ANTRIAN_ADA', '1');
    });
    Object.keys(blastUbah).forEach(function (id) {
      var b = DB.get('BlastWA', id); if (!b) return;
      var t = toNumber_(b.terkirim) + blastUbah[id].t, g = toNumber_(b.gagal) + blastUbah[id].g, selesai = t + g >= toNumber_(b.total);
      DB.update('BlastWA', id, { terkirim: t, gagal: g, status: selesai ? 'Selesai' : b.status, selesai_pada: selesai ? sekarang_() : '' });
    });
    if (DB.all('AntrianNotif').some(function (r) { return r.status === 'Antri'; })) setProp_('ANTRIAN_ADA', '1');
  });
  return { diproses: ambil.length, terkirim: Object.keys(hasil).filter(function (k) { return hasil[k].ok; }).length };
}

/* Fonnte: banyak pesan dalam 1 request lewat parameter "data"; cadangan fetchAll paralel */
function kirimFonnte_(daftar) {
  var token = prop_('FONNTE_TOKEN');
  if (!token) return daftar.map(function () { return { ok: false, respon: 'Token Fonnte belum diisi' }; });
  var item = daftar.map(function (x) { return { target: hp62_(x.tujuan), message: x.pesan, delay: x.jeda ? (x.jeda + '-' + (x.jeda + 5)) : '2' }; });
  try {
    var res = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token }, payload: { data: JSON.stringify(item) }, muteHttpExceptions: true });
    var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
    if (res.getResponseCode() === 200 && j.status === true) return daftar.map(function () { return { ok: true, respon: 'ok' }; });
  } catch (e) { }
  var reqs = item.map(function (it) { return { url: 'https://api.fonnte.com/send', method: 'post', headers: { Authorization: token }, payload: { target: it.target, message: it.message, countryCode: '62' }, muteHttpExceptions: true }; });
  try {
    return UrlFetchApp.fetchAll(reqs).map(function (r) {
      var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { }
      return { ok: r.getResponseCode() === 200 && j.status === true, respon: redaksiTeks_(j.reason || j.detail || r.getContentText()) };
    });
  } catch (e) { return daftar.map(function () { return { ok: false, respon: redaksiTeks_(e.message) }; }); }
}

function kirimEmail_(to, subjek, pesan) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, respon: 'Kuota email harian habis' };
    var html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#1F2937">' +
      String(pesan).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '</div>';
    MailApp.sendEmail({ to: to, subject: subjek, body: String(pesan).replace(/\*/g, ''), htmlBody: html, name: setting_('NAMA_INSTITUSI') });
    return { ok: true, respon: 'ok' };
  } catch (e) { return { ok: false, respon: redaksiTeks_(e.message) }; }
}
/* Notifikasi admin digabung menjadi SATU email ringkasan per putaran (hemat kuota) */
function kirimRingkasanAdmin_(rows) {
  var baru = rows.filter(function (r) { return r.event === 'PENGAJUAN_BARU_ADMIN'; }), bukti = rows.filter(function (r) { return r.event === 'BUKTI_MASUK_ADMIN'; });
  var subj = 'Empila: ' + [baru.length ? baru.length + ' pengajuan baru' : '', bukti.length ? bukti.length + ' bukti transfer' : ''].filter(String).join(', ');
  var isi = (baru.length ? '*Pengajuan baru*\n' + baru.map(function (r) { return '• ' + r.pesan; }).join('\n') + '\n\n' : '') +
            (bukti.length ? '*Bukti transfer menunggu verifikasi*\n' + bukti.map(function (r) { return '• ' + r.pesan; }).join('\n') + '\n\n' : '') +
            'Buka panel admin: ' + tautanApp_('#/admin/pengajuan');
  return kirimEmail_(rows[0].tujuan, subj, isi);
}

/* ---------- Aksi panel */
aksi('notif.antrean', { izin: 'crm.lihat', fn: function () {
  var semua = DB.all('AntrianNotif'), hitung = { Antri: 0, Proses: 0, Terkirim: 0, Gagal: 0, Batal: 0 };
  semua.forEach(function (r) { hitung[r.status] = (hitung[r.status] || 0) + 1; });
  return { hitung: hitung, baris: semua.slice(-300).reverse().map(function (r) {
    return { id: r.id, kanal: r.kanal, tujuan: r.kanal === 'WA' ? samarHp_(r.tujuan) : samarEmail_(r.tujuan), nama: r.nama_penerima, subjek: r.subjek, pesan: String(r.pesan).slice(0, 160),
      event: r.event, status: r.status, percobaan: r.percobaan, respon: r.respon, dibuat: r.dibuat_pada, dikirim: r.dikirim_pada };
  }), waAktif: waAktif_(), emailAktif: emailAktif_(), adaToken: !!prop_('FONNTE_TOKEN') };
} });

aksi('notif.ulang', { izin: 'crm.kelola', tulis: true, fn: function (ctx, p) {
  var n = 0;
  DB.all('AntrianNotif').forEach(function (r) { if (r.status === 'Gagal' && (!p.id || r.id === p.id)) { DB.update('AntrianNotif', r.id, { status: 'Antri', percobaan: 0 }); n++; } });
  if (n) setProp_('ANTRIAN_ADA', '1');
  return { diulang: n };
} });

aksi('notif.tesWA', { izin: 'notif.setelan', tulis: 'manual', fn: function (ctx, p) {
  wajib_(hpValid_(p.nomor), 'Nomor WhatsApp tidak valid.', 'nomor');
  wajib_(prop_('FONNTE_TOKEN'), 'Isi token Fonnte terlebih dahulu.');
  kunci_(function () {
    DB.insert('AntrianNotif', [barisAntrian_('WA', hp08_(p.nomor), 'Tes', '', 'Tes notifikasi WhatsApp dari ' + setting_('NAMA_INSTITUSI') + ' ✅\n' + sekarang_(), 'TES', '', '')]);
    setProp_('ANTRIAN_ADA', '1');
  });
  return prosesAntrianNotif({ paksa: true, maks: 5 });
} });

/* CRM.gs */
/* =====================================================================
 * CRM.gs — Kontak klien terpadu (otomatis dari pengajuan), tag, catatan,
 * opt-out, riwayat interaksi, cek nomor WhatsApp (Fonnte /validate),
 * dan Blast WhatsApp ber-batch dengan jeda (anti-blokir).
 * Kontak tutor TIDAK dimasukkan ke CRM (nomor tutor bersifat privat).
 * ===================================================================== */

/* Panggil di dalam kunci_. Cocokkan berdasarkan nomor WA, lalu email. */
function crmUpsert_(k) {
  var wa = hp08_(k.no_wa), email = String(k.email || '').toLowerCase(), now = sekarang_();
  var ada = DB.all('CRM_Kontak').filter(function (c) { return (wa && hp08_(c.no_wa) === wa) || (!wa && email && c.email === email); })[0];
  if (ada) {
    var patch = { diperbarui_pada: now };
    if (!ada.nama && k.nama) patch.nama = k.nama;
    if (!ada.email && email) patch.email = email;
    var seg = daftar_(ada.segmen); if (k.segmen && seg.indexOf(k.segmen) < 0) { seg.push(k.segmen); patch.segmen = seg.join(', '); }
    if (k.ref_id) patch.ref_id = k.ref_id;
    DB.update('CRM_Kontak', ada.id, patch);
    return { id: ada.id, baru: false };
  }
  var id = idBaru_('KTK');
  DB.insert('CRM_Kontak', [{ id: id, nama: k.nama || '', email: email, no_wa: wa, segmen: k.segmen || 'Klien', sumber: k.sumber || 'manual', ref_id: k.ref_id || '',
    tag: k.tag || '', status_wa: '', cek_wa_pada: '', opt_out: 'TIDAK', catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', dibuat_pada: now, diperbarui_pada: now }]);
  return { id: id, baru: true };
}
function crmCatatKirim_(x) {
  var wa = x.kanal === 'WA' ? hp08_(x.tujuan) : '', em = x.kanal === 'EMAIL' ? String(x.tujuan).toLowerCase() : '';
  var c = DB.all('CRM_Kontak').filter(function (k) { return (wa && hp08_(k.no_wa) === wa) || (em && k.email === em); })[0];
  if (!c) return;
  DB.update('CRM_Kontak', c.id, { jumlah_pesan: toNumber_(c.jumlah_pesan) + 1, terakhir_dihubungi: sekarang_() });
  DB.insert('CRM_Interaksi', [{ id: idBaru_('INT'), id_kontak: c.id, kanal: x.kanal, arah: 'Keluar', ringkasan: (x.blast ? 'Blast: ' : '') + (x.subjek || x.event || '') + ' — ' + String(x.pesan).slice(0, 120), ref_id: x.blast || '', oleh: 'Sistem', tanggal: sekarang_() }]);
}

aksi('crm.list', { izin: 'crm.lihat', fn: function () {
  var segmen = {}, tag = {};
  var rows = DB.all('CRM_Kontak').map(function (c) {
    daftar_(c.segmen).forEach(function (s) { segmen[s] = (segmen[s] || 0) + 1; });
    daftar_(c.tag).forEach(function (t) { tag[t] = (tag[t] || 0) + 1; });
    return { id: c.id, nama: c.nama, email: c.email, no_wa: c.no_wa, segmen: c.segmen, sumber: c.sumber, ref: c.ref_id, tag: c.tag, status_wa: c.status_wa,
      opt_out: yaTidak_(c.opt_out), catatan: c.catatan, pesan: toNumber_(c.jumlah_pesan), terakhir: c.terakhir_dihubungi, dibuat: c.dibuat_pada };
  }).reverse();
  return { kontak: rows, segmen: segmen, tag: tag, waAktif: waAktif_() };
} });

aksi('crm.sync', { izin: 'crm.kelola', tulis: true, fn: function (ctx) {
  var lay = {}, baru = 0, ubah = 0;
  DB.all('Layanan').forEach(function (l) { lay[l.kode] = l.kategori; });
  DB.all('Pengajuan').forEach(function (r) {
    if (!hpValid_(r.kontak_klien) && !emailValid_(r.email_klien)) return;
    var h = crmUpsert_({ nama: r.nama_klien, email: r.email_klien, no_wa: r.kontak_klien, segmen: segmenDariKategori_(lay[r.kode_layanan]), sumber: 'pengajuan', ref_id: r.kode_booking });
    if (h.baru) baru++; else ubah++;
  });
  catatLog_(ctx, 'crm_sync', 'CRM_Kontak', null, { baru: baru, diperbarui: ubah });
  return { baru: baru, diperbarui: ubah };
} });

aksi('crm.simpan', { izin: 'crm.kelola', tulis: true, fn: function (ctx, p) {
  var k = p.kontak || {};
  if (!k.id) {
    wajib_(bersih_(k.nama).length >= 2, 'Nama wajib diisi.', 'nama');
    wajib_(hpValid_(k.no_wa) || emailValid_(k.email), 'Isi nomor WhatsApp atau email yang valid.', 'no_wa');
    var h = crmUpsert_({ nama: bersih_(k.nama, 80), email: k.email, no_wa: k.no_wa, segmen: bersih_(k.segmen, 40) || 'Manual', sumber: 'manual', tag: bersih_(k.tag, 200) });
    catatLog_(ctx, 'crm_tambah', h.id, null, { nama: k.nama });
    return h;
  }
  var c = DB.get('CRM_Kontak', k.id); if (!c) throw galat_('NOT_FOUND', 'Kontak tidak ditemukan.');
  var patch = { diperbarui_pada: sekarang_() };
  if (k.nama !== undefined) patch.nama = bersih_(k.nama, 80);
  if (k.tag !== undefined) patch.tag = daftar_(k.tag).join(', ');
  if (k.segmen !== undefined) patch.segmen = daftar_(k.segmen).join(', ');
  if (k.catatan !== undefined) patch.catatan = bersih_(k.catatan, 1000);
  if (k.opt_out !== undefined) patch.opt_out = k.opt_out ? 'YA' : 'TIDAK';
  var lama = DB.update('CRM_Kontak', c.id, patch);
  catatLog_(ctx, 'crm_ubah', c.id, lama, patch);
  return { id: c.id };
} });

aksi('crm.interaksi', { izin: 'crm.lihat', fn: function (ctx, p) {
  return DB.where('CRM_Interaksi', function (i) { return i.id_kontak === p.id; }).reverse().slice(0, 100);
} });
aksi('crm.catat', { izin: 'crm.kelola', tulis: true, fn: function (ctx, p) {
  var c = DB.get('CRM_Kontak', p.id_kontak); if (!c) throw galat_('NOT_FOUND', 'Kontak tidak ditemukan.');
  wajib_(bersih_(p.ringkasan).length >= 3, 'Tuliskan ringkasan interaksi.', 'ringkasan');
  DB.insert('CRM_Interaksi', [{ id: idBaru_('INT'), id_kontak: c.id, kanal: bersih_(p.kanal, 20) || 'Telepon', arah: p.arah === 'Masuk' ? 'Masuk' : 'Keluar', ringkasan: bersih_(p.ringkasan, 500), ref_id: '', oleh: ctx.user.email, tanggal: sekarang_() }]);
  DB.update('CRM_Kontak', c.id, { terakhir_dihubungi: sekarang_() });
  return { ok: true };
} });

/* Cek nomor terdaftar WhatsApp (maks. 50 per panggilan). UrlFetch di LUAR lock. */
aksi('crm.cekWA', { izin: 'crm.kelola', tulis: 'manual', fn: function (ctx, p) {
  var token = prop_('FONNTE_TOKEN'); wajib_(token, 'Isi token Fonnte di Pengaturan terlebih dahulu.');
  var kandidat = DB.all('CRM_Kontak').filter(function (c) { return hpValid_(c.no_wa) && (!p.ids || p.ids.indexOf(c.id) > -1) && (p.ulang || !c.status_wa); }).slice(0, 50);
  if (!kandidat.length) return { dicek: 0 };
  var res = UrlFetchApp.fetch('https://api.fonnte.com/validate', { method: 'post', headers: { Authorization: token },
    payload: { target: kandidat.map(function (c) { return hp62_(c.no_wa); }).join(','), countryCode: '62' }, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
  if (!j.status) throw galat_('SERVER', 'Fonnte menolak permintaan: ' + redaksiTeks_(j.reason || res.getContentText()));
  var reg = {}; (j.registered || []).forEach(function (n) { reg[String(n)] = 1; });
  return kunci_(function () {
    var ya = 0;
    kandidat.forEach(function (c) { var ok = !!reg[hp62_(c.no_wa)]; if (ok) ya++; DB.update('CRM_Kontak', c.id, { status_wa: ok ? 'Terdaftar' : 'Tidak Terdaftar', cek_wa_pada: sekarang_() }); });
    return { dicek: kandidat.length, terdaftar: ya };
  });
} });

/* ---------- Blast WhatsApp */
function sasaranBlast_(f) {
  f = f || {};
  return DB.all('CRM_Kontak').filter(function (c) {
    if (!hpValid_(c.no_wa) || yaTidak_(c.opt_out) || c.status_wa === 'Tidak Terdaftar') return false;   // hormati opt-out
    if (f.segmen && daftar_(c.segmen).indexOf(f.segmen) < 0) return false;
    if (f.tag && daftar_(c.tag).indexOf(f.tag) < 0) return false;
    if (f.ids && f.ids.length && f.ids.indexOf(c.id) < 0) return false;
    return true;
  });
}
aksi('blast.pratinjau', { izin: 'crm.kelola', fn: function (ctx, p) {
  var s = sasaranBlast_(p.filter);
  return { total: s.length, contoh: s.slice(0, 5).map(function (c) { return { nama: c.nama, no_wa: samarHp_(c.no_wa) }; }) };
} });
aksi('blast.buat', { izin: 'crm.kelola', tulis: true, fn: function (ctx, p) {
  wajib_(waAktif_(), 'Notifikasi WhatsApp belum aktif. Super Admin perlu mengisi token Fonnte dan menyalakan saklar WA.');
  var judul = bersih_(p.judul, 80), pesan = bersih_(p.pesan, 2000);
  wajib_(judul.length >= 3, 'Judul blast wajib diisi.', 'judul');
  wajib_(pesan.length >= 10, 'Pesan minimal 10 karakter.', 'pesan');
  var batch = [10, 20, 50].indexOf(+p.ukuran_batch) > -1 ? +p.ukuran_batch : 20, jeda = Math.max(3, Math.min(30, toNumber_(p.jeda_detik) || 5));
  var sasaran = sasaranBlast_(p.filter).slice(0, 1000);
  wajib_(sasaran.length > 0, 'Tidak ada kontak yang cocok dengan filter (kontak opt-out otomatis dikecualikan).');
  var id = idBaru_('BLW'), inst = setting_('NAMA_INSTITUSI');
  DB.insert('BlastWA', [{ id: id, judul: judul, pesan: pesan, sasaran: JSON.stringify(p.filter || {}), total: sasaran.length, terkirim: 0, gagal: 0, ukuran_batch: batch, jeda_detik: jeda,
    status: 'Berjalan', dibuat_oleh: ctx.user.email, dibuat_pada: sekarang_(), selesai_pada: '' }]);
  DB.insert('AntrianNotif', sasaran.map(function (c) {
    return barisAntrian_('WA', hp08_(c.no_wa), c.nama, judul, isiTemplate_(pesan, { nama: c.nama || 'Bapak/Ibu', institusi: inst }) + '\n\nBalas STOP bila tidak ingin menerima info lagi.', 'BLAST', id, id);
  }));
  setProp_('ANTRIAN_ADA', '1'); _NQ += sasaran.length;
  catatLog_(ctx, 'blast_buat', id, null, { judul: judul, total: sasaran.length, batch: batch, jeda: jeda });
  return { id: id, total: sasaran.length };
} });
aksi('blast.list', { izin: 'crm.lihat', fn: function () { return DB.all('BlastWA').reverse(); } });
aksi('blast.hentikan', { izin: 'crm.kelola', tulis: true, fn: function (ctx, p) {
  var b = DB.get('BlastWA', p.id); if (!b) throw galat_('NOT_FOUND', 'Blast tidak ditemukan.');
  wajib_(b.status === 'Berjalan', 'Blast sudah tidak berjalan.');
  var n = 0;
  DB.all('AntrianNotif').forEach(function (r) { if (r.blast_id === b.id && r.status === 'Antri') { DB.update('AntrianNotif', r.id, { status: 'Batal' }); n++; } });
  DB.update('BlastWA', b.id, { status: 'Dihentikan', selesai_pada: sekarang_() });
  catatLog_(ctx, 'blast_hentikan', b.id, { status: 'Berjalan' }, { status: 'Dihentikan', dibatalkan: n });
  return { dibatalkan: n };
} });

/* Migrasi.gs */
/* =====================================================================
 * Migrasi.gs — Impor/sinkronisasi data dari spreadsheet LAMA ke database
 * aplikasi ini tanpa menyentuh spreadsheet lama (hanya dibaca).
 * Cocok berdasarkan NAMA header, upsert idempoten (aman diulang), mode
 * Pindai (dry-run) sebelum Jalankan, dan delta-sync sebelum cutover.
 * Keputusan baru di aplikasi (peran/status admin, status pengajuan) TIDAK
 * ditimpa data lama.
 * ===================================================================== */

var RENCANA_MIGRASI = [
  { tabel: 'Layanan',        kunci: function (r) { return String(r.kode || '').toUpperCase(); }, perbarui: ['judul', 'subjudul', 'harga', 'satuan_harga', 'deskripsi', 'ikon', 'label_cta', 'urutan'] },
  { tabel: 'Skema_BNSP',     kunci: function (r) { return String(r.kode || '').toUpperCase(); }, perbarui: ['nama_skema', 'level', 'unit_kompetensi', 'syarat_peserta', 'jadwal_uji', 'biaya'] },
  { tabel: 'Tutor',          kunci: function (r) { return r.id; }, perbarui: ['bio', 'pendidikan', 'sertifikasi', 'pengalaman', 'foto_id', 'foto_url', 'kota_jangkauan', 'jenjang', 'gelar'] },
  { tabel: 'Keahlian_Tutor', kunci: function (r) { return r.id_tutor && r.kode_layanan ? r.id_tutor + '|' + r.kode_layanan : ''; }, perbarui: ['terverifikasi'] },
  { tabel: 'Admin',          kunci: function (r) { return String(r.email || '').toLowerCase(); }, perbarui: ['nama'] },
  { tabel: 'Pengajuan',      kunci: function (r) { return String(r.kode_booking || '').toUpperCase(); }, perbarui: [] },
  { tabel: 'Invoice',        kunci: function (r) { return r.nomor_invoice; }, perbarui: [] },
  { tabel: 'Pembayaran',     kunci: function (r) { return r.id; }, perbarui: [] },
  { tabel: 'Notifikasi',     kunci: function (r) { return r.id; }, perbarui: [] },
  { tabel: 'CRM_Kontak',     kunci: function (r) { return r.id; }, perbarui: ['tag', 'catatan'] },
  { tabel: 'CRM_Interaksi',  kunci: function (r) { return r.id; }, perbarui: [] },
  { tabel: 'Log',            kunci: function (r) { return [r.waktu, r.email_pelaku, r.aksi, r.id_objek].join('|'); }, perbarui: [], urutkan: 'waktu' }
];

function bukaSumber_(idAtauUrl) {
  var m = String(idAtauUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/), id = m ? m[1] : String(idAtauUrl || '').trim();
  wajib_(id.length >= 20, 'Tempel URL atau ID spreadsheet lama.', 'sumber');
  if (id === prop_('SPREADSHEET_ID')) throw galat_('VALIDATION', 'Itu spreadsheet aplikasi ini. Masukkan spreadsheet LAMA.', { sumber: 'Bukan spreadsheet lama.' });
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw galat_('VALIDATION', 'Spreadsheet tidak dapat dibuka. Pastikan ID benar dan pemiliknya akun Google yang sama.', { sumber: 'Tidak dapat dibuka.' }); }
}
function normHeader_(h) { return String(h || '').trim().toLowerCase().replace(/[^\w]+/g, '_').replace(/^_|_$/g, ''); }
function bacaSumber_(ss, nama) {
  var sh = ss.getSheetByName(nama); if (!sh) return null;
  var v = sh.getDataRange().getValues(); if (v.length <= 1) return [];
  var h = v[0].map(normHeader_);
  return v.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) {
    var o = {}; h.forEach(function (k, i) { if (k) o[k] = keString_(r[i]); }); return o;
  });
}
function normalBaris_(t, r) {
  if (t === 'Pengajuan' && r.kontak_klien) r.kontak_klien = hp08_(r.kontak_klien);
  if (t === 'Tutor' && r.telepon_privat) r.telepon_privat = hp08_(r.telepon_privat);
  if (t === 'CRM_Kontak' && r.no_wa) r.no_wa = hp08_(r.no_wa);
  ['email', 'email_klien', 'email_privat'].forEach(function (k) { if (r[k]) r[k] = String(r[k]).trim().toLowerCase(); });
  if (r.foto_url) { var m = String(r.foto_url).match(/\/file\/d\/([\w-]+)/) || String(r.foto_url).match(/[?&]id=([\w-]+)/); if (m) { r.foto_id = r.foto_id || m[1]; r.foto_url = 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400'; } }
  if (t === 'Keahlian_Tutor' && !r.id) r.id = r.id_tutor + '|' + r.kode_layanan;
  if (t === 'Layanan' || t === 'Skema_BNSP') r.kode = String(r.kode || '').toUpperCase();
  if (t === 'Pengajuan') { r.kode_booking = String(r.kode_booking || '').toUpperCase(); if (!r.status) r.status = 'pending_admin'; }
  return r;
}

/* Upsert satu tabel memakai mesin DB (dryRun = hanya menghitung) */
function upsertTabel_(rencana, sumberRows, dryRun) {
  var t = rencana.tabel, kol = SKEMA[t].kolom, idx = {}, res = { tabel: t, sumber: sumberRows.length, tambah: 0, perbarui: 0, lewati: 0 }, dilihat = {};
  DB.all(t).forEach(function (r) { var k = rencana.kunci(r); if (k) idx[k] = r; });
  var baru = [];
  sumberRows.forEach(function (src) {
    src = normalBaris_(t, src);
    var k = rencana.kunci(src);
    if (!k || dilihat[k]) { res.lewati++; return; }
    dilihat[k] = 1;
    var ada = idx[k];
    if (ada) {
      var patch = {};
      rencana.perbarui.forEach(function (f) { if (src[f] !== undefined && src[f] !== '' && String(ada[f]) !== String(src[f])) patch[f] = src[f]; });
      if (Object.keys(patch).length) { res.perbarui++; if (!dryRun) DB.update(t, ada[SKEMA[t].kunci], patch); } else res.lewati++;
    } else {
      var o = {}; kol.forEach(function (c) { o[c] = src[c] === undefined ? '' : src[c]; });
      if (t === 'Admin') { o.role = PERAN[o.role] ? o.role : 'marketing'; o.status = 'nonaktif'; }   // akun lama masuk NONAKTIF; Super Admin yang mengaktifkan
      baru.push(o); res.tambah++;
    }
  });
  if (!dryRun && baru.length) {
    if (rencana.urutkan) { var semua = DB.all(t).concat(baru).sort(function (a, b) { return String(a[rencana.urutkan]) < String(b[rencana.urutkan]) ? -1 : 1; }); DB.tulisUlang(t, semua); }
    else DB.insert(t, baru);
  }
  return res;
}

/* Setelah impor: nomor urut disejajarkan dengan data yang ada agar tidak bentrok */
function sejajarkanNomor_() {
  var maks = {};
  var catat = function (k, n) { if (n > (maks[k] || 0)) maks[k] = n; };
  DB.all('Pengajuan').forEach(function (r) { var m = String(r.kode_booking).match(/^EMP-(\d{4})-(\d+)$/); if (m) catat('SEQ_EMP_' + m[1], +m[2]); });
  DB.all('Invoice').forEach(function (r) { var m = String(r.nomor_invoice).match(/^INV-(\d{6})-(\d+)$/); if (m) catat('SEQ_INV_' + m[1], +m[2]); var k = String(r.no_kwitansi).match(/^KW-(\d{4})-(\d+)$/); if (k) catat('SEQ_KW_' + k[1], +k[2]); });
  DB.all('Tutor').forEach(function (r) { var m = String(r.id).match(/^TTR-(\d+)$/); if (m) catat('SEQ_TUTOR', +m[1]); });
  Object.keys(maks).forEach(function (k) { if (+prop_(k, '0') < maks[k]) setProp_(k, String(maks[k])); });
}

aksi('migrasi.pindai', { izin: 'migrasi', tulis: 'manual', fn: function (ctx, p) {
  var ss = bukaSumber_(p.sumber);
  return { judul: ss.getName(), hasil: RENCANA_MIGRASI.map(function (r) {
    var rows = bacaSumber_(ss, r.tabel);
    if (rows === null) return { tabel: r.tabel, ada: false };
    var h = upsertTabel_(r, rows, true); h.ada = true; return h;
  }) };
} });

aksi('migrasi.jalankan', { izin: 'migrasi', tulis: 'manual', fn: function (ctx, p) {
  var ss = bukaSumber_(p.sumber), rencana = RENCANA_MIGRASI.filter(function (r) { return r.tabel === p.tabel; })[0];
  wajib_(rencana, 'Tabel tidak dikenal.');
  var rows = bacaSumber_(ss, rencana.tabel);                          // baca sumber di LUAR lock
  if (rows === null) return { tabel: rencana.tabel, ada: false };
  return kunci_(function () {
    var h = upsertTabel_(rencana, rows, false);
    sejajarkanNomor_();
    catatLog_(ctx, 'migrasi', rencana.tabel, null, h);
    h.ada = true; return h;
  });
} });

/* Sistem.gs */
/* =====================================================================
 * Sistem.gs — setupAppEnvironment (aman diulang), data awal, pemicu
 * (1 menit: antrean + hangatkan cache; harian: pengingat tagihan),
 * arsip tahunan pengajuan, hapus data contoh, cek kesehatan.
 * Jalankan setupAppEnvironment() SEKALI dari editor Apps Script.
 * ===================================================================== */

function setupAppEnvironment() {
  Logger.log('🚀 Memulai setup ' + APP_NAME + ' v' + APP_VERSION + '…');
  _PROP = null;
  var ss = null, baruDibuat = false;
  if (prop_('SPREADSHEET_ID')) { try { ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); } catch (e) { ss = null; } }
  if (!ss) {
    var root = DriveApp.createFolder('📁 ' + APP_NAME);
    var foto = root.createFolder('🖼️ Foto Tutor (publik)'), dok = root.createFolder('🔒 CV & Sertifikat Tutor (privat)');
    var bukti = root.createFolder('🔒 Bukti Transfer (privat)'), ekspor = root.createFolder('📤 Ekspor');
    ss = SpreadsheetApp.create('🗃️ Database — ' + APP_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(root);
    PROPS.setProperties({ SPREADSHEET_ID: ss.getId(), FOLDER_ROOT: root.getId(), FOLDER_FOTO: foto.getId(), FOLDER_DOKUMEN: dok.getId(), FOLDER_BUKTI: bukti.getId(), FOLDER_EKSPOR: ekspor.getId() });
    _PROP = null; _SS = ss; baruDibuat = true;
    Logger.log('📁 Folder Drive & spreadsheet database dibuat.');
  }
  _SS = ss;
  // 1) Pastikan semua tab + kolom ada (kolom baru ditambahkan di kanan, data lama tidak disentuh)
  Object.keys(SKEMA).forEach(function (t) {
    var sh = ss.getSheetByName(t), kol = SKEMA[t].kolom;
    if (!sh) { sh = ss.insertSheet(t); sh.getRange(1, 1, 1, kol.length).setValues([kol]); }
    else {
      var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String).filter(String);
      var kurang = kol.filter(function (k) { return head.indexOf(k) < 0; });
      if (kurang.length) sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]);
    }
    var n = Math.max(sh.getLastColumn(), kol.length);
    sh.getRange(1, 1, sh.getMaxRows(), n).setNumberFormat('@');                       // semua teks: nomor HP & kode aman
    sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#0E2A5C').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  });
  ['Sheet1', 'Lembar1', 'Sheet 1'].forEach(function (nm) { var s = ss.getSheetByName(nm); if (s && s.getLastRow() <= 1 && ss.getSheets().length > 1) ss.deleteSheet(s); });
  // 2) AppConfig: catatan ID sumber daya (baca saja; sumber kebenaran tetap Script Properties)
  var ac = ss.getSheetByName('AppConfig') || ss.insertSheet('AppConfig');
  ac.clearContents();
  var acRows = [['kunci', 'nilai', 'keterangan'],
    ['APP_VERSION', APP_VERSION, 'Versi backend'], ['SPREADSHEET_ID', prop_('SPREADSHEET_ID'), 'Database ini'],
    ['FOLDER_ROOT', prop_('FOLDER_ROOT'), 'Folder utama Drive'], ['FOLDER_FOTO', prop_('FOLDER_FOTO'), 'Foto tutor (publik)'],
    ['FOLDER_DOKUMEN', prop_('FOLDER_DOKUMEN'), 'CV & sertifikat (privat)'], ['FOLDER_BUKTI', prop_('FOLDER_BUKTI'), 'Bukti transfer (privat)'],
    ['DIPERBARUI', sekarang_(), 'Terakhir setup dijalankan'], ['CATATAN', 'Jangan simpan token/sandi di sheet ini', 'Rahasia hanya di Script Properties']];
  ac.getRange(1, 1, acRows.length, 3).setNumberFormat('@').setValues(acRows);
  // 3) Data awal (hanya bila tab masih kosong)
  bersihkanCache();
  var pemilik = ''; try { pemilik = Session.getEffectiveUser().getEmail(); } catch (e) { }
  kunci_(function () {
    if (!DB.all('Pengaturan').length) DB.insert('Pengaturan', Object.keys(SETELAN_BAWAAN).map(function (k) { return { kunci: k, nilai: k === 'EMAIL_ADMIN_NOTIF' ? pemilik : SETELAN_BAWAAN[k][0], keterangan: SETELAN_BAWAAN[k][1] }; }));
    else Object.keys(SETELAN_BAWAAN).forEach(function (k) { if (!DB.get('Pengaturan', k)) DB.insert('Pengaturan', [{ kunci: k, nilai: SETELAN_BAWAAN[k][0], keterangan: SETELAN_BAWAAN[k][1] }]); });
    if (!DB.all('Layanan').length) DB.insert('Layanan', SEED_LAYANAN.map(function (r, i) { r.urutan = r.urutan || (i + 1) * 10; r.aktif = 'YA'; return r; }));
    if (!DB.all('Skema_BNSP').length) DB.insert('Skema_BNSP', SEED_SKEMA.map(function (r) { r.aktif = 'YA'; return r; }));
    if (!DB.all('Tutor').length) {
      var now = sekarang_();
      DB.insert('Tutor', SEED_TUTOR.map(function (t) { t.status = 'aktif'; t.id_mitra = 'CONTOH'; t.dibuat_pada = now; t.diperbarui_pada = now; return t; }));
      var ks = []; SEED_TUTOR_KEAHLIAN.forEach(function (x) { ks.push({ id: x[0] + '|' + x[1], id_tutor: x[0], kode_layanan: x[1], terverifikasi: x[2] ? 'YA' : 'TIDAK' }); });
      DB.insert('Keahlian_Tutor', ks);
      setProp_('SEQ_TUTOR', String(SEED_TUTOR.length));
    }
    if (!DB.all('Admin').length && pemilik) DB.insert('Admin', [{ email: pemilik.toLowerCase(), nama: 'Pemilik Aplikasi', role: 'super_admin', status: 'aktif', dibuat_pada: sekarang_(), login_terakhir: '' }]);
  });
  // 4) Rahasia (SESSION_SECRET, QR_SECRET, akses darurat) — tidak menimpa yang sudah ada
  var daruratBaru = setupRahasia_();
  // 5) Pemicu
  pasangPemicu_();
  Logger.log('📊 Spreadsheet: ' + ss.getUrl());
  if (pemilik) Logger.log('👤 Super Admin awal: ' + pemilik + ' (masuk dengan Google setelah Client ID diisi)');
  if (!daruratBaru) Logger.log('🔐 Akses darurat sudah ada sebelumnya (jalankan resetAksesDarurat bila lupa sandi).');
  Logger.log('ℹ️ Data tutor contoh ber-ID mitra "CONTOH". Hapus lewat fungsi hapusDataContoh setelah data asli diisi.');
  Logger.log('✅ Setup selesai' + (baruDibuat ? ' (instalasi baru)' : ' (pembaruan aman)') + '. Lanjut: Deploy → Aplikasi web.');
}

function pasangPemicu_() {
  var ada = {}; ScriptApp.getProjectTriggers().forEach(function (t) { ada[t.getHandlerFunction()] = 1; });
  if (!ada.pemicuMenit) ScriptApp.newTrigger('pemicuMenit').timeBased().everyMinutes(1).create();
  if (!ada.pemicuHarian) ScriptApp.newTrigger('pemicuHarian').timeBased().atHour(7).everyDays(1).inTimezone(TZ).create();
  Logger.log('⏱️ Pemicu aktif: pemicuMenit (tiap 1 menit), pemicuHarian (07.00 WIB).');
}

/* ---------- Pemicu */
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  try { ['Layanan', 'Skema_BNSP', 'Tutor', 'Keahlian_Tutor', 'Pengaturan', 'Admin', 'Pengajuan', 'Invoice', 'Pembayaran', 'Notifikasi'].forEach(function (t) { muatTabel_(t); }); } catch (e) { return 'belum-setup'; }
  return 'ok';
}
function pemicuMenit() {
  try { prosesAntrianNotif(); } catch (e) { console.error('antrean: ' + e.message); }
  if (prop_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick');
}
function pemicuHarian() {
  try { var n = kirimPengingatTagihan_(); if (n) Logger.log('Pengingat terkirim: ' + n); } catch (e) { console.error('pengingat: ' + e.message); }
  try { prosesAntrianNotif(); } catch (e) { }
}

/* ---------- Perawatan (jalankan manual dari editor) */
/** Pindahkan pengajuan Completed/Cancelled tahun-tahun lalu ke tab Arsip_Pengajuan_<tahun>. */
function arsipkanPengajuan() {
  var th = +Utilities.formatDate(new Date(), TZ, 'yyyy');
  var hasil = kunci_(function () {
    var semua = DB.all('Pengajuan'), sisa = [], arsip = {};
    semua.forEach(function (r) {
      var y = +String(r.dibuat_pada).slice(0, 4);
      if (y && y < th && (r.status === 'completed' || r.status === 'cancelled')) (arsip[y] = arsip[y] || []).push(r); else sisa.push(r);
    });
    var kol = SKEMA.Pengajuan.kolom;
    Object.keys(arsip).forEach(function (y) {
      var nm = 'Arsip_Pengajuan_' + y, sh = ss_().getSheetByName(nm) || ss_().insertSheet(nm);
      if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, kol.length).setValues([kol]);
      sh.getRange(sh.getLastRow() + 1, 1, arsip[y].length, kol.length).setNumberFormat('@').setValues(arsip[y].map(function (r) { return kol.map(function (k) { return sel_(r[k]); }); }));
    });
    if (sisa.length !== semua.length) DB.tulisUlang('Pengajuan', sisa);
    return { dipindah: semua.length - sisa.length, tahun: Object.keys(arsip) };
  });
  Logger.log('🗄️ Arsip: ' + hasil.dipindah + ' pengajuan dipindah (' + hasil.tahun.join(', ') + ').');
}
/** Hapus tutor contoh (id_mitra = CONTOH) beserta keahliannya. */
function hapusDataContoh() {
  var n = kunci_(function () {
    var contoh = {}; DB.all('Tutor').forEach(function (t) { if (t.id_mitra === 'CONTOH') contoh[t.id] = 1; });
    DB.tulisUlang('Tutor', DB.all('Tutor').filter(function (t) { return !contoh[t.id]; }));
    DB.tulisUlang('Keahlian_Tutor', DB.all('Keahlian_Tutor').filter(function (k) { return !contoh[k.id_tutor]; }));
    return Object.keys(contoh).length;
  });
  Logger.log('🧹 ' + n + ' tutor contoh dihapus.');
}
/** Ringkasan kondisi aplikasi di Log eksekusi. */
function cekKesehatan() {
  Logger.log('Versi ' + APP_VERSION + ' · Spreadsheet ' + (prop_('SPREADSHEET_ID') ? 'OK' : 'BELUM') + ' · Client ID ' + (prop_('GOOGLE_CLIENT_ID') ? 'OK' : 'belum') + ' · Fonnte ' + (prop_('FONNTE_TOKEN') ? 'OK' : 'belum'));
  Object.keys(SKEMA).forEach(function (t) { try { Logger.log('  ' + t + ': ' + DB.all(t).length + ' baris'); } catch (e) { Logger.log('  ' + t + ': ' + e.message); } });
  Logger.log('  Pemicu: ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join(', '));
}

/* =====================================================================
 * Data awal (sesuai referensi visual PRD). Semua dapat diubah di menu
 * Master Layanan tanpa mengubah kode. Harga = contoh, sesuaikan.
 * ===================================================================== */
var SEED_LAYANAN = [
  { kode: 'MPL-IPA', kategori: 'basic', sub_kategori: 'Mapel', judul: 'IPA', subjudul: 'Fisika, Kimia, Biologi', ikon: 'flask-conical', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 150000, satuan_harga: 'sesi', deskripsi: 'Les privat IPA untuk SD, SMP, dan SMA/MA bersama tutor terverifikasi.' },
  { kode: 'MPL-IPS', kategori: 'basic', sub_kategori: 'Mapel', judul: 'IPS', subjudul: 'Sejarah, Geografi, Ekonomi', ikon: 'globe', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 150000, satuan_harga: 'sesi', deskripsi: 'Les privat IPS dengan pendekatan pemahaman konsep dan latihan soal.' },
  { kode: 'MPL-ING', kategori: 'basic', sub_kategori: 'Mapel', judul: 'Bahasa Inggris', subjudul: 'Grammar, speaking, ujian', ikon: 'languages', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 150000, satuan_harga: 'sesi', deskripsi: 'Bahasa Inggris sekolah dan percakapan, termasuk persiapan ujian.' },
  { kode: 'MPL-MTK', kategori: 'basic', sub_kategori: 'Mapel', judul: 'Matematika', subjudul: 'Konsep bertahap & latihan', ikon: 'calculator', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 150000, satuan_harga: 'sesi', deskripsi: 'Matematika SD/SMP/SMA dengan metode konsep bertahap, persiapan ujian dan olimpiade.' },
  { kode: 'EXT-PS', kategori: 'extra', sub_kategori: 'Mapel Extra', judul: 'Public Speaking', subjudul: 'Percaya diri berbicara', ikon: 'mic', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 175000, satuan_harga: 'sesi', deskripsi: 'Latihan berbicara di depan umum untuk anak dan remaja.' },
  { kode: 'EXT-WRT', kategori: 'extra', sub_kategori: 'Mapel Extra', judul: 'Writing', subjudul: 'Menulis kreatif & akademik', ikon: 'pen-line', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 175000, satuan_harga: 'sesi', deskripsi: 'Menulis cerita, esai, dan karya tulis.' },
  { kode: 'EXT-COD', kategori: 'extra', sub_kategori: 'Mapel Extra', judul: 'Coding', subjudul: 'Logika & pemrograman dasar', ikon: 'code-xml', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 200000, satuan_harga: 'sesi', deskripsi: 'Belajar logika pemrograman dan membuat proyek sederhana.' },
  { kode: 'EXT-MNR', kategori: 'extra', sub_kategori: 'Mapel Extra', judul: 'Manner', subjudul: 'Etiket & sopan santun', ikon: 'users', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 175000, satuan_harga: 'sesi', deskripsi: 'Etiket, sopan santun, dan keterampilan sosial.' },
  { kode: 'EXT-LKS', kategori: 'extra', sub_kategori: 'Mapel Extra', judul: 'Melukis & Mewarnai', subjudul: 'Seni rupa anak', ikon: 'palette', label_cta: 'Ajukan Jadwal Belajar', jenis_aksi: 'booking_form', harga: 175000, satuan_harga: 'sesi', deskripsi: 'Kelas seni rupa untuk mengembangkan kreativitas.' },
  { kode: 'BNSP-TOT', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Training of Trainer (TOT)', ikon: 'presentation', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2850000, satuan_harga: 'peserta' },
  { kode: 'BNSP-DIGMAR', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'IT Digital Marketing', ikon: 'megaphone', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'BNSP-SDM', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'SDM (Service Excellent, 4J)', ikon: 'handshake', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'BNSP-ADM', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Office Administrative', ikon: 'file-text', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2250000, satuan_harga: 'peserta' },
  { kode: 'BNSP-PS', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Public Speaking', ikon: 'mic', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2250000, satuan_harga: 'peserta' },
  { kode: 'BNSP-BOGA', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Tata Boga', ikon: 'chef-hat', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'BNSP-WISATA', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Pariwisata (MLCE 4J)', ikon: 'tree-palm', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'BNSP-UMKM', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Pendampingan UMKM', ikon: 'trending-up', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'BNSP-TANI', kategori: 'profesional', sub_kategori: 'Sertikom BNSP RI', judul: 'Teknik Pertanian (ISO/4J/16.40)', ikon: 'sprout', label_cta: 'Daftar Skema Ini', jenis_aksi: 'scheme_modal', harga: 2500000, satuan_harga: 'peserta' },
  { kode: 'KWU-KONS', kategori: 'kewirausahaan', sub_kategori: 'Kewirausahaan', judul: 'Konsultasi', subjudul: 'Strategi & perencanaan usaha', ikon: 'messages-square', label_cta: 'Minta Konsultasi', jenis_aksi: 'consult_form', harga: 0, satuan_harga: 'sesuai kebutuhan', deskripsi: 'Konsultasi bisnis untuk UMKM: model usaha, keuangan sederhana, pemasaran.' },
  { kode: 'KWU-LEGAL', kategori: 'kewirausahaan', sub_kategori: 'Kewirausahaan', judul: 'Legalitas', subjudul: 'NIB, izin, badan usaha', ikon: 'scale', label_cta: 'Minta Konsultasi', jenis_aksi: 'consult_form', harga: 0, satuan_harga: 'sesuai kebutuhan', deskripsi: 'Pendampingan legalitas usaha: NIB, perizinan, dan pendirian badan usaha.' },
  { kode: 'KWU-TRAIN', kategori: 'kewirausahaan', sub_kategori: 'Kewirausahaan', judul: 'Training', subjudul: 'Pelatihan tim & pemilik', ikon: 'presentation', label_cta: 'Minta Konsultasi', jenis_aksi: 'consult_form', harga: 0, satuan_harga: 'sesuai kebutuhan', deskripsi: 'Pelatihan kewirausahaan untuk pemilik dan tim usaha.' },
  { kode: 'KWU-MAINT', kategori: 'kewirausahaan', sub_kategori: 'Kewirausahaan', judul: 'Maintenance', subjudul: 'Pendampingan berkelanjutan', ikon: 'settings', label_cta: 'Minta Konsultasi', jenis_aksi: 'consult_form', harga: 0, satuan_harga: 'bulan', deskripsi: 'Pendampingan rutin agar usaha terus berkembang.' },
  { kode: 'VEN-SEM', kategori: 'ventura', sub_kategori: 'Ventura', judul: 'Seminar & Workshop', subjudul: 'Pendaftaran individu', ikon: 'users-round', label_cta: 'Daftar Sekarang', jenis_aksi: 'event_form', harga: 150000, satuan_harga: 'peserta', deskripsi: 'Seminar dan workshop terbuka. Daftar sebagai peserta individu.' },
  { kode: 'VEN-TOUR', kategori: 'ventura', sub_kategori: 'Ventura', judul: 'Study Tour', subjudul: 'Paket sekolah & komunitas', ikon: 'compass', label_cta: 'Minta Proposal', jenis_aksi: 'proposal_request', harga: 0, satuan_harga: 'sesuai proposal', deskripsi: 'Program kunjungan belajar untuk sekolah dan komunitas. Kami susunkan proposal khusus.' },
  { kode: 'VEN-CB', kategori: 'ventura', sub_kategori: 'Ventura', judul: 'Capacity Building with Outbond', subjudul: 'Untuk tim & korporat', ikon: 'tent-tree', label_cta: 'Minta Proposal', jenis_aksi: 'proposal_request', harga: 0, satuan_harga: 'sesuai proposal', deskripsi: 'Capacity building dan outbond untuk tim kerja. Kami susunkan proposal khusus.' },
  { kode: 'MITRA-TUTOR', kategori: 'internal', sub_kategori: 'Mitra', judul: 'Pendaftaran Mitra Tutor', ikon: 'user-plus', label_cta: 'Gabung Sekarang', jenis_aksi: 'mitra_form', harga: 0, satuan_harga: '', deskripsi: 'Daftar sebagai Guru Les atau Trainer Mitra Empila Institute.', urutan: 999 }
];
var SEED_SKEMA = [
  { kode: 'BNSP-TOT', nama_skema: 'Training of Trainer (TOT)', level: 'Level 4', unit_kompetensi: 'Merencanakan penyajian materi pelatihan kerja\nMelaksanakan pelatihan tatap muka & daring\nMengevaluasi hasil dan efektivitas pembelajaran', syarat_peserta: 'Minimal lulusan D3/S1 atau praktisi berpengalaman mengajar minimal 1 tahun, melampirkan KTP dan CV.', jadwal_uji: '2027-01-24, 2027-02-21, 2027-03-21', biaya: 2850000 },
  { kode: 'BNSP-DIGMAR', nama_skema: 'IT Digital Marketing', level: '', unit_kompetensi: 'Menyusun strategi pemasaran digital\nMengelola konten media sosial\nMengukur kinerja kampanye digital', syarat_peserta: 'Minimal lulusan SMA/SMK sederajat, berpengalaman mengelola pemasaran digital, melampirkan KTP, CV, dan portofolio.', jadwal_uji: '2027-01-31, 2027-02-28', biaya: 2500000 },
  { kode: 'BNSP-SDM', nama_skema: 'SDM (Service Excellent, 4J)', level: '', unit_kompetensi: 'Memberikan pelayanan prima kepada pelanggan\nMenangani keluhan pelanggan\nMembangun komunikasi efektif di tempat kerja', syarat_peserta: 'Bekerja atau berpengalaman di bidang pelayanan minimal 1 tahun, melampirkan KTP dan CV.', jadwal_uji: '2027-02-07, 2027-03-07', biaya: 2500000 },
  { kode: 'BNSP-ADM', nama_skema: 'Office Administrative', level: '', unit_kompetensi: 'Mengelola dokumen dan arsip kantor\nMengoperasikan aplikasi perkantoran\nMenyusun surat dan laporan', syarat_peserta: 'Minimal lulusan SMA/SMK sederajat, melampirkan KTP dan CV.', jadwal_uji: '2027-02-14, 2027-03-14', biaya: 2250000 },
  { kode: 'BNSP-PS', nama_skema: 'Public Speaking', level: '', unit_kompetensi: 'Menyiapkan materi presentasi\nMenyampaikan presentasi secara efektif\nMengelola interaksi dengan audiens', syarat_peserta: 'Minimal lulusan SMA/SMK sederajat, melampirkan KTP dan CV.', jadwal_uji: '2027-01-17, 2027-02-14', biaya: 2250000 },
  { kode: 'BNSP-BOGA', nama_skema: 'Tata Boga', level: '', unit_kompetensi: 'Menerapkan keamanan dan sanitasi pangan\nMengolah hidangan sesuai standar resep\nMenyajikan hidangan', syarat_peserta: 'Berpengalaman di bidang kuliner minimal 1 tahun atau lulusan SMK Tata Boga, melampirkan KTP dan CV.', jadwal_uji: '2027-02-21, 2027-03-28', biaya: 2500000 },
  { kode: 'BNSP-WISATA', nama_skema: 'Pariwisata (MLCE 4J)', level: '', unit_kompetensi: 'Merencanakan kegiatan MICE/perjalanan\nMengoordinasikan pelaksanaan kegiatan\nMelayani peserta kegiatan', syarat_peserta: 'Berpengalaman di bidang pariwisata atau penyelenggaraan acara, melampirkan KTP dan CV.', jadwal_uji: '2027-02-28, 2027-03-28', biaya: 2500000 },
  { kode: 'BNSP-UMKM', nama_skema: 'Pendampingan UMKM', level: '', unit_kompetensi: 'Mengidentifikasi kebutuhan pengembangan UMKM\nMenyusun rencana pendampingan usaha\nMengevaluasi hasil pendampingan', syarat_peserta: 'Praktisi atau pendamping UMKM berpengalaman minimal 1 tahun, melampirkan KTP dan CV.', jadwal_uji: '2027-03-07, 2027-04-04', biaya: 2500000 },
  { kode: 'BNSP-TANI', nama_skema: 'Teknik Pertanian (ISO/4J/16.40)', level: '', unit_kompetensi: 'Menerapkan teknik budidaya sesuai standar\nMengoperasikan alat dan mesin pertanian\nMenerapkan K3 di bidang pertanian', syarat_peserta: 'Praktisi atau lulusan bidang pertanian, melampirkan KTP dan CV.', jadwal_uji: '2027-03-14, 2027-04-11', biaya: 2500000 }
];
var SEED_TUTOR = [
  { id: 'TTR-0001', nama: 'Budi Santoso', gelar: 'M.Pd', bio: 'Berpengalaman 7 tahun membimbing persiapan ujian sekolah & olimpiade dengan metode konsep bertahap.', pendidikan: 'S2 Pendidikan Matematika', sertifikasi: 'Sertifikat Pendidik', pengalaman: '7 tahun', mode_belajar: 'keduanya', kota_jangkauan: 'Bandung, Cimahi', jenjang: 'SMP, SMA/MA', telepon_privat: '' },
  { id: 'TTR-0002', nama: 'Anisa Rahmawati', gelar: 'S.Pd', bio: 'Pendekatan sabar dan komunikatif untuk membangun rasa percaya diri siswa SD dan SMP.', pendidikan: 'S1 Pendidikan Matematika & IPA', sertifikasi: '', pengalaman: '4 tahun', mode_belajar: 'keduanya', kota_jangkauan: 'Cimahi, Bandung', jenjang: 'SD, SMP', telepon_privat: '' },
  { id: 'TTR-0003', nama: 'Citra Dewi', gelar: 'M.M', bio: 'Trainer pengembangan SDM dan pelayanan prima untuk instansi dan perusahaan.', pendidikan: 'S2 Manajemen SDM', sertifikasi: 'Sertifikat Kompetensi TOT', pengalaman: '9 tahun', mode_belajar: 'online', kota_jangkauan: 'Jakarta, Bogor', jenjang: 'Umum', telepon_privat: '' },
  { id: 'TTR-0004', nama: 'Rizky Firmansyah', gelar: 'S.Kom', bio: 'Mengajar coding untuk anak dan remaja serta pemasaran digital untuk pelaku usaha.', pendidikan: 'S1 Teknik Informatika', sertifikasi: 'Sertifikat Digital Marketing', pengalaman: '5 tahun', mode_belajar: 'online', kota_jangkauan: 'Bandung, Jakarta', jenjang: 'SD, SMP, SMA/MA, Umum', telepon_privat: '' },
  { id: 'TTR-0005', nama: 'Dewi Lestari', gelar: 'S.S', bio: 'Bahasa Inggris percakapan dan public speaking dengan metode praktik langsung.', pendidikan: 'S1 Sastra Inggris', sertifikasi: 'TOEFL ITP 600', pengalaman: '6 tahun', mode_belajar: 'keduanya', kota_jangkauan: 'Bandung, Bogor', jenjang: 'SD, SMP, SMA/MA', telepon_privat: '' },
  { id: 'TTR-0006', nama: 'Hendro Wibowo', gelar: 'S.E', bio: 'Konsultan UMKM untuk perencanaan usaha, legalitas, dan pendampingan berkelanjutan.', pendidikan: 'S1 Ekonomi Manajemen', sertifikasi: 'Pendamping UMKM', pengalaman: '10 tahun', mode_belajar: 'keduanya', kota_jangkauan: 'Surabaya, Yogyakarta', jenjang: 'Umum', telepon_privat: '' }
];
var SEED_TUTOR_KEAHLIAN = [
  ['TTR-0001', 'MPL-MTK', 1], ['TTR-0001', 'MPL-IPA', 0], ['TTR-0002', 'MPL-MTK', 1], ['TTR-0002', 'MPL-IPA', 1],
  ['TTR-0003', 'BNSP-TOT', 1], ['TTR-0003', 'BNSP-SDM', 1], ['TTR-0003', 'KWU-TRAIN', 0],
  ['TTR-0004', 'EXT-COD', 1], ['TTR-0004', 'BNSP-DIGMAR', 1],
  ['TTR-0005', 'MPL-ING', 1], ['TTR-0005', 'EXT-PS', 1], ['TTR-0005', 'EXT-WRT', 0],
  ['TTR-0006', 'KWU-KONS', 1], ['TTR-0006', 'KWU-LEGAL', 1], ['TTR-0006', 'BNSP-UMKM', 0]
];

return {boleh_: boleh_, aksi: aksi, doPost: doPost, doGet: doGet, json_: json_, jalankan_: jalankan_, tangani_: tangani_, galatKeRespons_: galatKeRespons_, galat_: galat_, wajib_: wajib_, bacaSesudah_: bacaSesudah_, prop_: prop_, setProp_: setProp_, setPropLangsung_: setPropLangsung_, delProp_: delProp_, flushProp_: flushProp_, versi_: versi_, naikkanVersi_: naikkanVersi_, bersihkanCache: bersihkanCache, hashPendek_: hashPendek_, sekarang_: sekarang_, hariIni_: hariIni_, tambahHari_: tambahHari_, toNumber_: toNumber_, rupiah_: rupiah_, tglIndo_: tglIndo_, bersih_: bersih_, yaTidak_: yaTidak_, hp08_: hp08_, hp62_: hp62_, hpValid_: hpValid_, emailValid_: emailValid_, samarHp_: samarHp_, samarEmail_: samarEmail_, samarNama_: samarNama_, setting_: setting_, settingPublik_: settingPublik_, ss_: ss_, sheet_: sheet_, keString_: keString_, muatTabel_: muatTabel_, kunciTabel_: kunciTabel_, indeks_: indeks_, sel_: sel_, flush_: flush_, kunci_: kunci_, kunciDanFlush_: kunciDanFlush_, nomorBerikut_: nomorBerikut_, pad_: pad_, idBaru_: idBaru_, catatLog_: catatLog_, acak_: acak_, sandiAcak_: sandiAcak_, hashPass_: hashPass_, samaAman_: samaAman_, samarkan_: samarkan_, secret_: secret_, hmac_: hmac_, signToken_: signToken_, buatSesi_: buatSesi_, verifyToken_: verifyToken_, revokeAll_: revokeAll_, penggunaDariToken_: penggunaDariToken_, verifikasiIdTokenGoogle_: verifikasiIdTokenGoogle_, setupRahasia_: setupRahasia_, resetAksesDarurat: resetAksesDarurat, rotasiSecretSesi: rotasiSecretSesi, redaksi_: redaksi_, redaksiTeks_: redaksiTeks_, batasLaju_: batasLaju_, tutorPublik_: tutorPublik_, daftar_: daftar_, petaKeahlian_: petaKeahlian_, layananPublik_: layananPublik_, skemaPublik_: skemaPublik_, daftar2_: daftar2_, validasiPengajuan_: validasiPengajuan_, tautanApp_: tautanApp_, segmenDariKategori_: segmenDariKategori_, notifInApp_: notifInApp_, ringkasKlien_: ringkasKlien_, lihatKontak_: lihatKontak_, namaTutor_: namaTutor_, judulLayanan_: judulLayanan_, grupMenunggu_: grupMenunggu_, kandidatTutor_: kandidatTutor_, simpanBerkasDrive_: simpanBerkasDrive_, totalInvoice_: totalInvoice_, tandaKwitansi_: tandaKwitansi_, dataKwitansi_: dataKwitansi_, kirimPengingatTagihan_: kirimPengingatTagihan_, matriksNotif_: matriksNotif_, waAktif_: waAktif_, emailAktif_: emailAktif_, isiTemplate_: isiTemplate_, barisAntrian_: barisAntrian_, kirimNotif_: kirimNotif_, prosesAntrianNotif: prosesAntrianNotif, kirimFonnte_: kirimFonnte_, kirimEmail_: kirimEmail_, kirimRingkasanAdmin_: kirimRingkasanAdmin_, crmUpsert_: crmUpsert_, crmCatatKirim_: crmCatatKirim_, sasaranBlast_: sasaranBlast_, bukaSumber_: bukaSumber_, normHeader_: normHeader_, bacaSumber_: bacaSumber_, normalBaris_: normalBaris_, upsertTabel_: upsertTabel_, sejajarkanNomor_: sejajarkanNomor_, setupAppEnvironment: setupAppEnvironment, pasangPemicu_: pasangPemicu_, hangatkan_: hangatkan_, pemicuMenit: pemicuMenit, pemicuHarian: pemicuHarian, arsipkanPengajuan: arsipkanPengajuan, hapusDataContoh: hapusDataContoh, cekKesehatan: cekKesehatan, __A: typeof A !== "undefined" ? A : null};
};
