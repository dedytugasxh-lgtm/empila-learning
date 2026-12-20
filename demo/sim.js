/* =====================================================================
 * sim.js — Simulator Google Apps Script (Node & peramban).
 * Dipakai untuk: (1) uji otomatis backend tanpa Google, (2) MODE DEMO
 * frontend (data tersimpan di localStorage peramban, bukan Google).
 * Meniru: SpreadsheetApp, CacheService (batas 100 KB), PropertiesService,
 * LockService (tidak reentrant), Utilities (SHA-256/HMAC/base64),
 * DriveApp, MailApp, UrlFetchApp, ScriptApp, Session, ContentService.
 * Setiap eksekusi membuat instance backend baru (global direset) — sama
 * seperti GAS. Menghitung getValues/setValues untuk uji kinerja.
 * ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- SHA-256 & HMAC (byte 0..255) */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = bytes.length, m = bytes.slice(); m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8; for (var s = 7; s >= 0; s--) m.push(s >= 4 ? 0 : (bits >>> (s * 8)) & 0xff);
    var w = new Array(64);
    for (var i = 0; i < m.length; i += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[i + 4 * t] << 24) | (m[i + 4 * t + 1] << 16) | (m[i + 4 * t + 2] << 8) | m[i + 4 * t + 3];
      for (t = 16; t < 64; t++) {
        var s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = []; h.forEach(function (x) { out.push((x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff); });
    return out;
  }
  function ror(x, n) { return (x >>> n) | (x << (32 - n)); }
  function hmac(key, msg) {
    if (key.length > 64) key = sha256(key);
    var k = key.slice(); while (k.length < 64) k.push(0);
    var ip = k.map(function (b) { return b ^ 0x36; }), op = k.map(function (b) { return b ^ 0x5c; });
    return sha256(op.concat(sha256(ip.concat(msg))));
  }
  function utf8(s) { var o = [], str = unescape(encodeURIComponent(String(s))); for (var i = 0; i < str.length; i++) o.push(str.charCodeAt(i)); return o; }
  function deutf8(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i] & 0xff); try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }
  function keByte(v) { return typeof v === 'string' ? utf8(v) : v.map(function (x) { return x & 0xff; }); }
  function bertanda(b) { return b.map(function (x) { return x > 127 ? x - 256 : x; }); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) {
    var s = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) { var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]; s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + B64[n >> 6 & 63] + B64[n & 63]; }
    var r = bytes.length - i;
    if (r === 1) { var n1 = bytes[i] << 16; s += B64[n1 >> 18 & 63] + B64[n1 >> 12 & 63] + '=='; }
    if (r === 2) { var n2 = (bytes[i] << 16) | (bytes[i + 1] << 8); s += B64[n2 >> 18 & 63] + B64[n2 >> 12 & 63] + B64[n2 >> 6 & 63] + '='; }
    return s;
  }
  function unb64(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
    var out = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) { buf = (buf << 6) | B64.indexOf(s[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); } }
    return out;
  }
  function uuid() {
    var h = '0123456789abcdef', s = '';
    for (var i = 0; i < 36; i++) s += (i === 8 || i === 13 || i === 18 || i === 23) ? '-' : i === 14 ? '4' : h[Math.floor(Math.random() * 16)];
    return s;
  }

  /* ---------- Format tanggal (zona Asia/Jakarta = UTC+7, tetap) */
  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function formatDate(d, tz, pola) {
    var off = /Jakarta|GMT\+7|\+07/.test(tz || 'Asia/Jakarta') ? 7 : 0, x = new Date(d.getTime() + off * 3600e3);
    var map = { yyyy: x.getUTCFullYear(), MM: pad(x.getUTCMonth() + 1), dd: pad(x.getUTCDate()), HH: pad(x.getUTCHours()), mm: pad(x.getUTCMinutes()), ss: pad(x.getUTCSeconds()) };
    return pola.replace(/yyyy|MM|dd|HH|mm|ss/g, function (k) { return map[k]; });
  }

  /* ---------- Status simulator (bisa diserialisasi) */
  function stateBaru() { return { ss: {}, props: {}, cache: {}, drive: { files: {}, folders: {} }, triggers: [], owner: 'pemilik@empila.id', urutan: 0 }; }
  var SIM = { state: stateBaru(), stat: { getValues: 0, setValues: 0, eksekusi: 0 }, logs: [], mails: [], fetches: [], lock: false, now: null,
    fetchHandler: null, verbose: false, latensi: 0 };
  SIM.reset = function () { SIM.state = stateBaru(); SIM.stat = { getValues: 0, setValues: 0, eksekusi: 0 }; SIM.logs = []; SIM.mails = []; SIM.fetches = []; SIM.lock = false; };
  SIM.ekspor = function () { var s = Object.assign({}, SIM.state, { cache: {} }); return JSON.stringify(s, function (k, v) { return v instanceof Date ? { __d: v.toISOString() } : v; }); };
  SIM.impor = function (s) {
    var o = JSON.parse(s, function (k, v) { return v && typeof v === 'object' && v.__d ? new Date(v.__d) : v; });
    SIM.state = o; SIM.state.cache = {};                                              // cache tidak dipulihkan (seperti GAS setelah lama)
  };

  /* ---------- Spreadsheet */
  function adaptasiNilai(v, fmt) {                         // meniru Sheets: teks angka/tanggal diubah bila sel bukan format teks
    if (typeof v !== 'string' || fmt === '@') return v;
    if (/^-?\d+(\.\d+)?$/.test(v) && v.length < 16) return Number(v);
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], (+m[4] || 0) - 7, +m[5] || 0, +m[6] || 0));
    return v;
  }
  function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
  Range.prototype = {
    getValues: function () {
      SIM.stat.getValues++; var d = this.sh.d, out = [];
      for (var i = 0; i < this.nr; i++) { var row = d.rows[this.r - 1 + i] || [], o = []; for (var j = 0; j < this.nc; j++) { var v = row[this.c - 1 + j]; o.push(v === undefined || v === null ? '' : v); } out.push(o); }
      return out;
    },
    getValue: function () { return this.getValues()[0][0]; },
    setValues: function (vals) {
      SIM.stat.setValues++; var d = this.sh.d;
      if (vals.length !== this.nr || (vals[0] && vals[0].length !== this.nc)) throw new Error('Jumlah baris/kolom data (' + vals.length + 'x' + (vals[0] || []).length + ') tidak sama dengan rentang (' + this.nr + 'x' + this.nc + ').');
      for (var i = 0; i < this.nr; i++) {
        var ri = this.r - 1 + i; while (d.rows.length <= ri) d.rows.push([]);
        for (var j = 0; j < this.nc; j++) { var ci = this.c - 1 + j, v = vals[i][j]; if (typeof v === 'string' && v.length > 50000) throw new Error('Isi sel melebihi 50000 karakter.'); d.rows[ri][ci] = adaptasiNilai(v, d.fmt[ci]); }
      }
      if (this.r + this.nr - 1 > d.maxRows) d.maxRows = this.r + this.nr - 1;
      return this;
    },
    setValue: function (v) { return this.setValues([[v]]); },
    clearContent: function () { var d = this.sh.d; for (var i = 0; i < this.nr; i++) { var row = d.rows[this.r - 1 + i]; if (row) for (var j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } trim(d); return this; },
    setNumberFormat: function (f) { for (var j = 0; j < this.nc; j++) this.sh.d.fmt[this.c - 1 + j] = f; return this; },
    setFontWeight: function () { return this; }, setBackground: function () { return this; }, setFontColor: function () { return this; },
    setWrap: function () { return this; }, setHorizontalAlignment: function () { return this; }
  };
  function trim(d) { while (d.rows.length && d.rows[d.rows.length - 1].every(function (v) { return v === '' || v === undefined || v === null; })) d.rows.pop(); }
  function Sheet(d) { this.d = d; }
  Sheet.prototype = {
    getName: function () { return this.d.name; }, setName: function (n) { this.d.name = n; return this; },
    getLastRow: function () { trim(this.d); return this.d.rows.length; },
    getLastColumn: function () { var m = 0; this.d.rows.forEach(function (r) { for (var j = r.length - 1; j >= 0; j--) if (r[j] !== '' && r[j] !== undefined && r[j] !== null) { if (j + 1 > m) m = j + 1; break; } }); return m; },
    getMaxRows: function () { return Math.max(this.d.maxRows, this.d.rows.length); },
    insertRowsAfter: function (a, n) { this.d.maxRows += n; return this; },
    getRange: function (r, c, nr, nc) { if (typeof r === 'string') throw new Error('Notasi A1 tidak didukung simulator'); return new Range(this, r, c, nr || 1, nc || 1); },
    getDataRange: function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
    appendRow: function (row) { SIM.stat.setValues++; this.d.rows.push(row.map(function (v, j) { return adaptasiNilai(v, this.d.fmt[j]); }, this)); return this; },
    clearContents: function () { this.d.rows = []; return this; }, clear: function () { this.d.rows = []; return this; },
    setFrozenRows: function () { return this; }, setColumnWidth: function () { return this; }, autoResizeColumns: function () { return this; }, setTabColor: function () { return this; }, hideSheet: function () { return this; }
  };
  function Spreadsheet(id) { this.id = id; }
  Spreadsheet.prototype = {
    d: function () { var x = SIM.state.ss[this.id]; if (!x) throw new Error('Spreadsheet tidak ditemukan'); return x; },
    getId: function () { return this.id; }, getName: function () { return this.d().name; },
    getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; },
    getSheetByName: function (n) { var s = this.d().sheets.filter(function (x) { return x.name === n; })[0]; return s ? new Sheet(s) : null; },
    getSheets: function () { return this.d().sheets.map(function (s) { return new Sheet(s); }); },
    getActiveSheet: function () { return new Sheet(this.d().sheets[0]); },
    insertSheet: function (n) { if (this.getSheetByName(n)) throw new Error('Sheet ' + n + ' sudah ada'); var s = { name: n, rows: [], fmt: {}, maxRows: 1000 }; this.d().sheets.push(s); return new Sheet(s); },
    deleteSheet: function (sh) { var d = this.d(); d.sheets = d.sheets.filter(function (s) { return s !== sh.d; }); }
  };
  function idAcak(p) { return (p || '') + uuid().replace(/-/g, '').slice(0, 20) + (++SIM.state.urutan); }
  var SpreadsheetApp = {
    create: function (name) { var id = idAcak('ss'); SIM.state.ss[id] = { name: name, sheets: [{ name: 'Sheet1', rows: [], fmt: {}, maxRows: 1000 }] }; SIM.state.drive.files[id] = { name: name, mime: 'application/vnd.google-apps.spreadsheet', parent: null }; return new Spreadsheet(id); },
    openById: function (id) { if (!SIM.state.ss[id]) throw new Error('Tidak dapat membuka spreadsheet ' + id); return new Spreadsheet(id); },
    getActiveSpreadsheet: function () { var ids = Object.keys(SIM.state.ss); return ids.length ? new Spreadsheet(ids[0]) : null; }
  };

  /* ---------- Cache, Properties, Lock */
  var BATAS_CACHE = 100 * 1024;
  var Cache = {
    get: function (k) { var e = SIM.state.cache[k]; if (!e) return null; if (e.x < Date.now()) { delete SIM.state.cache[k]; return null; } return e.v; },
    put: function (k, v, ttl) { v = String(v); if (v.length > BATAS_CACHE) throw new Error('Argument too large: value'); if (k.length > 250) throw new Error('Kunci cache terlalu panjang'); SIM.state.cache[k] = { v: v, x: Date.now() + Math.min(ttl || 600, 21600) * 1000 }; },
    getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = Cache.get(k); if (v !== null) o[k] = v; }); return o; },
    putAll: function (m, ttl) { Object.keys(m).forEach(function (k) { Cache.put(k, m[k], ttl); }); },
    remove: function (k) { delete SIM.state.cache[k]; }, removeAll: function (ks) { ks.forEach(function (k) { delete SIM.state.cache[k]; }); }
  };
  var Props = {
    getProperty: function (k) { var v = SIM.state.props[k]; return v === undefined ? null : v; },
    setProperty: function (k, v) { SIM.state.props[k] = String(v); return Props; },
    setProperties: function (o) { Object.keys(o).forEach(function (k) { SIM.state.props[k] = String(o[k]); }); return Props; },
    getProperties: function () { var o = {}; Object.keys(SIM.state.props).forEach(function (k) { o[k] = SIM.state.props[k]; }); return o; },
    deleteProperty: function (k) { delete SIM.state.props[k]; return Props; }
  };
  var Lock = { tryLock: function () { if (SIM.lock) return false; SIM.lock = true; return true; }, waitLock: function () { if (!Lock.tryLock()) throw new Error('Lock timeout'); }, releaseLock: function () { SIM.lock = false; }, hasLock: function () { return SIM.lock; } };

  /* ---------- Drive */
  function Blob(bytes, mime, name) { this.b = bytes; this.m = mime || 'application/octet-stream'; this.n = name || 'berkas'; }
  Blob.prototype = { getBytes: function () { return bertanda(this.b); }, getDataAsString: function () { return deutf8(this.b); }, getContentType: function () { return this.m; }, getName: function () { return this.n; }, setName: function (n) { this.n = n; return this; } };
  function File(id) { this.id = id; }
  File.prototype = {
    f: function () { return SIM.state.drive.files[this.id]; }, getId: function () { return this.id; }, getName: function () { return this.f().name; },
    getBlob: function () { var f = this.f(); return new Blob(unb64(f.data || ''), f.mime, f.name); },
    setSharing: function (a, p) { this.f().sharing = a + ':' + p; return this; }, moveTo: function (folder) { this.f().parent = folder.id; return this; },
    setTrashed: function (t) { this.f().trashed = !!t; return this; }, getUrl: function () { return 'https://drive.google.com/file/d/' + this.id + '/view'; }
  };
  function Folder(id) { this.id = id; }
  Folder.prototype = {
    getId: function () { return this.id; }, getName: function () { return SIM.state.drive.folders[this.id].name; },
    createFolder: function (n) { var id = idAcak('fd'); SIM.state.drive.folders[id] = { name: n, parent: this.id }; return new Folder(id); },
    createFile: function (blob) { var id = idAcak('fl'); SIM.state.drive.files[id] = { name: blob.n, mime: blob.m, data: b64(blob.b), parent: this.id }; return new File(id); },
    getUrl: function () { return 'https://drive.google.com/drive/folders/' + this.id; }
  };
  var DriveApp = {
    createFolder: function (n) { var id = idAcak('fd'); SIM.state.drive.folders[id] = { name: n, parent: null }; return new Folder(id); },
    getFolderById: function (id) { if (!SIM.state.drive.folders[id]) throw new Error('Folder tidak ditemukan'); return new Folder(id); },
    getFileById: function (id) { if (!SIM.state.drive.files[id]) throw new Error('Berkas tidak ditemukan'); return new File(id); },
    getRootFolder: function () { return new Folder('root'); },
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW', EDIT: 'EDIT' }
  };

  /* ---------- Layanan lain */
  var Utilities = {
    getUuid: uuid,
    DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5', SHA_1: 'SHA_1' }, Charset: { UTF_8: 'UTF_8' },
    computeDigest: function (alg, v) { return bertanda(sha256(keByte(v))); },
    computeHmacSha256Signature: function (v, k) { return bertanda(hmac(keByte(k), keByte(v))); },
    base64Encode: function (v) { return b64(keByte(v)); },
    base64EncodeWebSafe: function (v) { return b64(keByte(v)).replace(/\+/g, '-').replace(/\//g, '_'); },
    base64Decode: function (s) { return bertanda(unb64(s)); }, base64DecodeWebSafe: function (s) { return bertanda(unb64(s)); },
    newBlob: function (data, mime, name) { return new Blob(typeof data === 'string' ? utf8(data) : data.map(function (x) { return x & 0xff; }), mime, name); },
    formatDate: formatDate, sleep: function () { }
  };
  var Session = { getScriptTimeZone: function () { return 'Asia/Jakarta'; }, getActiveUser: function () { return { getEmail: function () { return ''; } }; }, getEffectiveUser: function () { return { getEmail: function () { return SIM.state.owner; } }; } };
  var ContentService = { MimeType: { JSON: 'JSON', TEXT: 'TEXT' }, createTextOutput: function (s) { var o = { s: s, getContent: function () { return o.s; }, setMimeType: function () { return o; } }; return o; } };
  var MailApp = { sendEmail: function (o) { SIM.mails.push(typeof o === 'object' ? o : { to: arguments[0], subject: arguments[1], body: arguments[2] }); }, getRemainingDailyQuota: function () { return 100; } };
  function Respons(code, body) { return { getResponseCode: function () { return code; }, getContentText: function () { return typeof body === 'string' ? body : JSON.stringify(body); } }; }
  function ambil(url, opt) {
    SIM.fetches.push({ url: url, opt: opt });
    if (SIM.fetchHandler) { var r = SIM.fetchHandler(url, opt || {}); if (r) return Respons(r.code || 200, r.body); }
    if (/fonnte\.com\/validate/.test(url)) { var t = String((opt.payload || {}).target || '').split(','); return Respons(200, { status: true, registered: t.filter(function (x) { return !/0$/.test(x); }), not_registered: t.filter(function (x) { return /0$/.test(x); }) }); }
    if (/fonnte\.com\/send/.test(url)) return Respons(200, { status: true, detail: 'simulasi' });
    if (/oauth2\.googleapis\.com\/tokeninfo/.test(url)) return Respons(400, { error: 'invalid_token' });
    return Respons(404, 'tidak ada');
  }
  var UrlFetchApp = { fetch: ambil, fetchAll: function (reqs) { return reqs.map(function (r) { return ambil(r.url, r); }); } };
  function Trigger(t) { this.t = t; }
  Trigger.prototype = { getHandlerFunction: function () { return this.t.fn; }, getUniqueId: function () { return this.t.id; } };
  var ScriptApp = {
    getProjectTriggers: function () { return SIM.state.triggers.map(function (t) { return new Trigger(t); }); },
    deleteTrigger: function (tr) { SIM.state.triggers = SIM.state.triggers.filter(function (t) { return t.id !== tr.t.id; }); },
    newTrigger: function (fn) { var t = { fn: fn, id: idAcak('tr') }, b = { timeBased: function () { return b; }, everyMinutes: function (n) { t.menit = n; return b; }, everyHours: function () { return b; }, everyDays: function () { return b; }, atHour: function (h) { t.jam = h; return b; }, inTimezone: function () { return b; }, create: function () { SIM.state.triggers.push(t); return new Trigger(t); } }; return b; },
    getService: function () { return { getUrl: function () { return 'https://script.google.com/macros/s/SIMULASI/exec'; } }; }
  };
  var Logger = { log: function () { var s = Array.prototype.slice.call(arguments).join(' '); SIM.logs.push(s); if (SIM.verbose) (root.console || console).log('[GAS]', s); } };
  var konsol = { log: Logger.log, info: Logger.log, warn: function (s) { SIM.logs.push('WARN ' + s); }, error: function (s) { SIM.logs.push('ERROR ' + s); if (SIM.verbose) (root.console || console).error('[GAS]', s); } };

  var GLOBAL = { SpreadsheetApp: SpreadsheetApp, CacheService: { getScriptCache: function () { return Cache; }, getUserCache: function () { return Cache; } },
    PropertiesService: { getScriptProperties: function () { return Props; } }, LockService: { getScriptLock: function () { return Lock; } },
    Utilities: Utilities, Session: Session, ContentService: ContentService, MailApp: MailApp, UrlFetchApp: UrlFetchApp, DriveApp: DriveApp,
    ScriptApp: ScriptApp, Logger: Logger, console: konsol };

  /* ---------- Backend: dikompilasi sekali, di-instansiasi per eksekusi */
  var pabrik = null;
  SIM.muat = function (kode) {
    var nama = []; kode.replace(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm, function (m, n) { nama.push(n); });
    var ret = '\nreturn {' + nama.map(function (n) { return n + ':' + n; }).join(',') + ', __A: typeof A !== "undefined" ? A : null};';
    pabrik = new Function(Object.keys(GLOBAL).join(','), kode + ret);
    return nama;
  };
  SIM.namaGlobal = Object.keys(GLOBAL);
  /* Backend yang sudah dikemas sebagai fungsi oleh tools/bangun.js (tanpa eval — aman untuk CSP ketat) */
  SIM.muatPabrik = function (fn) { pabrik = fn; };
  SIM.instansi = function () { var g = Object.keys(GLOBAL).map(function (k) { return GLOBAL[k]; }); return pabrik.apply(null, g); };
  SIM.jalankan = function (namaFungsi, arg) {
    SIM.stat.eksekusi++; SIM.lock = false;
    var b = SIM.instansi();
    if (!b[namaFungsi]) throw new Error('Fungsi ' + namaFungsi + ' tidak ada');
    try { return b[namaFungsi](arg); } finally { SIM.lock = false; }
  };
  SIM.post = function (req) { return JSON.parse(SIM.jalankan('doPost', { postData: { contents: JSON.stringify(req) } }).getContent()); };
  SIM.get = function (param) { return JSON.parse(SIM.jalankan('doGet', { parameter: param || {} }).getContent()); };
  SIM.sha256hex = function (s) { return sha256(utf8(s)).map(function (b) { return pad(b.toString(16)); }).join(''); };

  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.GAS_SIM = SIM;
})(typeof window !== 'undefined' ? window : globalThis);
