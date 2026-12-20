/* =====================================================================
 * ekspor.js — dimuat HANYA saat tombol unduh ditekan.
 * Excel (.xlsx) ditulis langsung (zip tanpa kompresi, tanpa pustaka).
 * PDF memakai jsPDF + autoTable dari folder js/vendor (tanpa CDN).
 * ===================================================================== */
'use strict';
var Ekspor = (function () {
  var enc = new TextEncoder();
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var lokal = [], pusat = [], offset = 0, now = new Date();
    var dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF, dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var nama = enc.encode(f.n), data = enc.encode(f.d), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nama.length, true); h.setUint16(28, 0, true);
      lokal.push(new Uint8Array(h.buffer), nama, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nama.length, true); c.setUint32(42, offset, true);
      pusat.push(new Uint8Array(c.buffer), nama);
      offset += 30 + nama.length + data.length;
    });
    var ukPusat = pusat.reduce(function (a, b) { return a + b.length; }, 0), akhir = new DataView(new ArrayBuffer(22));
    akhir.setUint32(0, 0x06054b50, true); akhir.setUint16(8, files.length, true); akhir.setUint16(10, files.length, true); akhir.setUint32(12, ukPusat, true); akhir.setUint32(16, offset, true);
    return new Blob(lokal.concat(pusat, [new Uint8Array(akhir.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function x(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kolomHuruf(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function namaBerkas(judul, ext) { return (judul + ' ' + new Date().toISOString().slice(0, 10)).replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim() + '.' + ext; }
  function simpan(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function sel(v) { return v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : v; }

  function xlsx(judul, kolom, baris) {
    var head = kolom.map(function (k) { return k[1]; }), lebar = kolom.map(function (k, i) { return Math.min(48, Math.max(10, String(head[i]).length + 2, baris.slice(0, 200).reduce(function (m, r) { return Math.max(m, String(sel(r[k[0]])).length + 2); }, 0))); });
    var rows = '<row r="1">' + head.map(function (h, i) { return '<c r="' + kolomHuruf(i) + '1" t="inlineStr" s="1"><is><t>' + x(h) + '</t></is></c>'; }).join('') + '</row>';
    baris.forEach(function (r, ri) {
      rows += '<row r="' + (ri + 2) + '">' + kolom.map(function (k, ci) {
        var v = sel(r[k[0]]), ref = kolomHuruf(ci) + (ri + 2);
        return typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '" s="2"><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
      }).join('') + '</row>';
    });
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + lebar.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + rows + '</sheetData>' +
      '<autoFilter ref="A1:' + kolomHuruf(kolom.length - 1) + (baris.length + 1) + '"/></worksheet>';
    var nmSheet = x(judul.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31));
    return Promise.resolve(simpan(zip([
      { n: '[Content_Types].xml', d: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { n: '_rels/.rels', d: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { n: 'xl/workbook.xml', d: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + nmSheet + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + nmSheet + '\'!$A$1:$' + kolomHuruf(kolom.length - 1) + '$' + (baris.length + 1) + '</definedName></definedNames></workbook>' },
      { n: 'xl/_rels/workbook.xml.rels', d: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { n: 'xl/styles.xml', d: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E2A5C"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      { n: 'xl/worksheets/sheet1.xml', d: sheet }
    ]), namaBerkas(judul, 'xlsx')));
  }

  function siapPdf() { return muatSkrip('js/vendor/jspdf.umd.min.js').then(function () { return muatSkrip('js/vendor/jspdf.plugin.autotable.min.js'); }).then(function () { return window.jspdf.jsPDF; }); }
  function kepala(doc, judul, info) {
    var w = doc.internal.pageSize.getWidth();
    doc.setFillColor(14, 42, 92); doc.rect(0, 0, w, 56, 'F'); doc.setFillColor(242, 178, 51); doc.rect(0, 56, w, 4, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('EMPILA LEARNING NETWORK', 32, 26);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(judul + (info ? ' · ' + info : ''), 32, 43);
    doc.text('Dicetak ' + new Date().toLocaleString('id-ID'), w - 32, 43, { align: 'right' }); doc.setTextColor(31, 41, 55);
  }
  function nomorHalaman(doc) { var n = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight(); for (var i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text('Halaman ' + i + ' dari ' + n, w - 32, h - 16, { align: 'right' }); } }
  function teksPdf(v) { return String(sel(v)).replace(/[^\x20-\x7E -ÿ]/g, function (c) { return { '—': '-', '–': '-', '•': '*', '✓': 'v', '…': '...', '−': '-', '→': '->' }[c] || ''; }); }
  function pdf(judul, kolom, baris, info) {
    return siapPdf().then(function (jsPDF) {
      var doc = new jsPDF({ orientation: kolom.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
      kepala(doc, judul, info);
      doc.autoTable({ startY: 74, head: [kolom.map(function (k) { return k[1]; })], body: baris.map(function (r) { return kolom.map(function (k) { var v = r[k[0]]; return typeof v === 'number' && /total|subtotal|biaya|potongan|harga/.test(k[0]) ? 'Rp ' + v.toLocaleString('id-ID') : teksPdf(v); }); }),
        styles: { fontSize: 7.5, cellPadding: 4, overflow: 'linebreak' }, headStyles: { fillColor: [14, 42, 92], textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [243, 245, 249] }, margin: { left: 24, right: 24 } });
      doc.setFontSize(8.5); doc.setTextColor(91, 98, 112); doc.text(baris.length + ' baris', 24, doc.lastAutoTable.finalY + 16);
      nomorHalaman(doc); doc.save(namaBerkas(judul, 'pdf'));
    });
  }
  function kwitansiPdf(d, qr) {
    return siapPdf().then(function (jsPDF) {
      var doc = new jsPDF({ unit: 'pt', format: 'a5', orientation: 'landscape' }), w = doc.internal.pageSize.getWidth();
      kepala(doc, 'KWITANSI ' + d.no, d.institusi);
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      doc.text('Telah diterima dari : ' + teksPdf(d.penerima) + (d.instansi ? ' (' + teksPdf(d.instansi) + ')' : ''), 28, 84);
      doc.text('Tanggal verifikasi  : ' + teksPdf(tglJam(d.tanggal)) + '   ·   Metode: ' + teksPdf(d.metode) + ' (' + teksPdf(d.pengirim) + ')', 28, 100);
      doc.autoTable({ startY: 112, head: [['Invoice', 'Kode Booking', 'Keterangan', 'Jumlah']], body: d.item.map(function (i) { return [i.invoice, i.kode, teksPdf(i.rincian), 'Rp ' + i.total.toLocaleString('id-ID')]; }).concat([[{ content: 'TOTAL', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold' } }, { content: 'Rp ' + d.total.toLocaleString('id-ID'), styles: { fontStyle: 'bold' } }]]),
        styles: { fontSize: 9 }, headStyles: { fillColor: [14, 42, 92] }, columnStyles: { 3: { halign: 'right' } }, margin: { left: 28, right: 150 } });
      if (qr) doc.addImage(qr, 'PNG', w - 132, 76, 104, 104);
      doc.setFontSize(7); doc.setTextColor(91, 98, 112); doc.text('Pindai untuk verifikasi keaslian', w - 80, 190, { align: 'center' });
      var y = Math.max(doc.lastAutoTable.finalY + 26, 210);
      doc.setDrawColor(22, 101, 52); doc.setTextColor(22, 101, 52); doc.setLineWidth(2); doc.roundedRect(28, y - 16, 74, 24, 4, 4); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('LUNAS', 65, y, { align: 'center' });
      doc.setTextColor(91, 98, 112); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text('Diverifikasi oleh ' + teksPdf(d.verifikator) + ' · Kode verifikasi ' + d.no + '.' + d.tanda, 116, y - 2);
      doc.save(namaBerkas('Kwitansi ' + d.no, 'pdf'));
    });
  }
  return { xlsx: xlsx, pdf: pdf, kwitansiPdf: kwitansiPdf };
})();
