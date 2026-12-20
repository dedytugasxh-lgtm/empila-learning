/* =====================================================================
 * demo.js — Server demo: menjalankan backend Apps Script (backend.js) di
 * simulator GAS (sim.js) langsung di browser. Data tersimpan di
 * localStorage browser ini. Aktif otomatis bila js/config.js kosong.
 * ===================================================================== */
(function () {
  'use strict';
  var SIM = window.GAS_SIM, KUNCI = 'empila_demo_v1', tSimpan = null;
  function simpan() { clearTimeout(tSimpan); tSimpan = setTimeout(function () { try { localStorage.setItem(KUNCI, SIM.ekspor()); } catch (e) { console.warn('Demo: penyimpanan penuh', e); } }, 300); }
  function post(action, payload, token) { return SIM.post({ action: action, payload: payload || {}, token: token }); }
  function isiAwal() {
    SIM.reset(); SIM.state.owner = 'hendra@empila.demo';
    SIM.jalankan('setupAppEnvironment');
    SIM.state.props.DEMO_MODE = '1';
    var sandi = (SIM.logs.filter(function (l) { return /Kata sandi\s+:/.test(l); })[0] || '').split(':').pop().trim();
    var t = post('auth.darurat', { username: 'darurat', password: sandi }).data.token;
    post('akun.simpan', { email: 'hendra@empila.demo', nama: 'Hendra Wijaya', role: 'super_admin', status: 'aktif' }, t);
    [['siti.ho@empila.demo', 'Siti Aminah', 'admin'], ['qc.dimas@empila.demo', 'Dimas Pratama', 'admin_qc'], ['marketing@empila.demo', 'Nadia Putri', 'marketing']]
      .forEach(function (a) { post('akun.simpan', { email: a[0], nama: a[1], role: a[2], status: 'aktif' }, t); });
    post('setelan.simpan', { nilai: { WA_HEAD_OFFICE: '081200000000', EMAIL_HEAD_OFFICE: 'headoffice@empila.demo', EMAIL_ADMIN_NOTIF: 'headoffice@empila.demo' } }, t);
    var contoh = [
      ['MPL-MTK', 'Ibu Ratna Sari', '081223456789', 'Raka Pratama', 'SMP', 'home_visit', 'Bandung', 'Jl. Dipatiukur No. 18, Coblong', 'TTR-0001', 'lunas'],
      ['MPL-ING', 'Bapak Hendro', '081311112233', 'Salsa', 'SMA/MA', 'home_visit', 'Bandung', 'Jl. Setiabudi No. 45, Sukasari', 'TTR-0005', 'aktif'],
      ['BNSP-TOT', 'Andi Wijaya', '081377776666', '', '', 'offline', 'Jakarta', '', 'TTR-0003', 'invoice'],
      ['EXT-COD', 'Ibu Maya', '081255554444', 'Kevin', 'SD', 'online', 'Bogor', '', 'TTR-0004', 'qc'],
      ['VEN-TOUR', 'SMA Harapan Bangsa', '081399998888', '', '', 'offline', 'Yogyakarta', '', '', 'baru'],
      ['MPL-IPA', 'Ibu Lestari', '081266667777', 'Dinda', 'SD', 'online', 'Cimahi', '', 'TTR-0002', 'bukti'],
      ['KWU-LEGAL', 'Pak Budi (Toko Berkah)', '081344445555', '', '', 'offline', 'Surabaya', '', 'TTR-0006', 'baru'],
      ['MPL-MTK', 'Ibu Wulan', '081288889999', 'Rafi', 'SMA/MA', 'online', 'Jakarta', '', '', 'batal']
    ];
    var kodeList = [];
    contoh.forEach(function (c, i) {
      var p = { kode_layanan: c[0], nama_klien: c[1], kontak_klien: c[2], email_klien: 'klien' + (i + 1) + '@contoh.demo', nama_murid: c[3], jenjang: c[4], mode_belajar: c[5], kota: c[6], alamat_kunjungan: c[7],
        preferensi_jadwal: 'Selasa & Kamis, 16.00 WIB', instansi: c[0] === 'VEN-TOUR' ? 'SMA Harapan Bangsa' : c[0] === 'KWU-LEGAL' ? 'Toko Berkah' : c[0] === 'BNSP-TOT' ? 'PT Maju Karya' : '', jumlah_peserta: 40, persetujuan: true, jadwal_uji: '', catatan_klien: c[0] === 'KWU-LEGAL' ? 'Ingin mengurus NIB dan izin edar produk makanan.' : '' };
      var r = post('pengajuan.buat', p); if (!r.ok) { console.warn('demo', r); return; }
      var kode = r.data.kode, tahap = c[9]; kodeList.push(kode);
      if (tahap === 'baru') return;
      post('pengajuan.qc', { kode: kode, hasil: 'valid' }, t);
      if (tahap === 'qc') return;
      if (tahap === 'batal') { post('pengajuan.status', { kode: kode, status: 'cancelled', catatan: 'Klien membatalkan karena jadwal bentrok.' }, t); return; }
      if (c[8]) post('pengajuan.tugaskan', { kode: kode, id_tutor: c[8] }, t);
      var inv = post('invoice.terbit', { kode: kode, subtotal: c[0] === 'BNSP-TOT' ? 2850000 : 600000, biaya_admin: 5000 }, t).data;
      if (tahap === 'invoice') return;
      var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
      var b = post('bayar.kirim', { wa: c[2], invoices: [inv.nomor], jumlah_transfer: inv.total, nama_pengirim: c[1], metode: 'Transfer Bank', bukti: { mime: 'image/png', data: png } }).data;
      if (tahap === 'bukti') return;
      post('bayar.verifikasi', { grup: b.grup, terima: true }, t);
      if (tahap === 'lunas') post('pengajuan.status', { kode: kode, status: 'completed', catatan: 'Paket 4 pertemuan selesai.' }, t);
    });
    // sebar tanggal pengajuan ke 7 minggu terakhir agar grafik terisi
    var ss = SIM.state.ss[SIM.state.props.SPREADSHEET_ID], sh = ss.sheets.filter(function (s) { return s.name === 'Pengajuan'; })[0];
    var iT = sh.rows[0].indexOf('dibuat_pada');
    for (var r = 1; r < sh.rows.length; r++) { var d = new Date(Date.now() + 7 * 3600e3 - (sh.rows.length - r) * 4.6 * 864e5); sh.rows[r][iT] = d.toISOString().slice(0, 10) + ' ' + String(9 + r % 8).padStart(2, '0') + ':15:00'; }
    SIM.jalankan('prosesAntrianNotif', { paksa: true, maks: 200 });
    SIM.jalankan('bersihkanCache');
    // klien contoh di perangkat ini (pengajuan pertama) agar tab Notifikasi & Profil terisi
    try {
      if (!localStorage.getItem('empila_milik')) {
        localStorage.setItem('empila_milik', JSON.stringify([{ kode: kodeList[2], wa: '081377776666', layanan: 'Training of Trainer (TOT)' }, { kode: kodeList[0], wa: '081223456789', layanan: 'Matematika' }]));
        localStorage.setItem('empila_klien', JSON.stringify({ nama: 'Ibu Ratna Sari', wa: '081223456789', email: 'klien1@contoh.demo' }));
      }
    } catch (e) { }
    simpan();
  }
  window.DemoServer = {
    mulai: function () {
      if (window.BACKEND_GAS_PABRIK) SIM.muatPabrik(window.BACKEND_GAS_PABRIK); else SIM.muat(window.BACKEND_GAS);
      var s = null; try { s = localStorage.getItem(KUNCI); } catch (e) { }
      if (s) { try { SIM.impor(s); } catch (e) { s = null; } }
      if (!s) isiAwal();
      setInterval(function () { try { SIM.jalankan('pemicuMenit'); simpan(); } catch (e) { } }, 60000);
    },
    kirim: function (req) {
      return new Promise(function (ok) {
        setTimeout(function () { var r; try { r = SIM.post(req); } catch (e) { r = { ok: false, error: { code: 'SERVER', message: e.message } }; } simpan(); ok(r); }, 84 + Math.random() * 56);
      });
    }
  };
})();
