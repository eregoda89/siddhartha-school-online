/* SIS 4.1.0 export centre: Excel workbook generation and A4 print/PDF. */
(function (root) {
  'use strict';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const xmlEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
  }[c]));
  function columnName(index) {
    let value = '';
    for (index++; index; index = Math.floor((index - 1) / 26)) {
      value = String.fromCharCode(65 + (index - 1) % 26) + value;
    }
    return value;
  }
  function safeSheetName(value, used = new Set()) {
    let base = String(value || 'Report').replace(/[\[\]:*?/\\]/g, '_').trim().slice(0, 31) || 'Report';
    let name = base, counter = 2;
    while (used.has(name.toLowerCase())) {
      const suffix = ' ' + counter++;
      name = base.slice(0, 31 - suffix.length) + suffix;
    }
    used.add(name.toLowerCase());
    return name;
  }
  function buildWorkbookParts(sheets) {
    if (!Array.isArray(sheets) || !sheets.length) throw new Error('There is no report data to export.');
    const used = new Set();
    const clean = sheets.map((sheet, index) => ({
      name: safeSheetName(sheet.name || 'Report ' + (index + 1), used),
      rows: Array.isArray(sheet.rows) ? sheet.rows : []
    }));
    const contentOverrides = clean.map((_, i) =>
      '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    ).join('');
    const workbookSheets = clean.map((sheet, i) =>
      '<sheet name="' + xmlEscape(sheet.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'
    ).join('');
    const relationships = clean.map((_, i) =>
      '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'
    ).join('');
    const parts = {
      '[Content_Types].xml':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        contentOverrides + '</Types>',
      '_rels/.rels':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
      'xl/workbook.xml':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets>' + workbookSheets + '</sheets></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        relationships + '</Relationships>'
    };
    clean.forEach((sheet, sheetIndex) => {
      const rows = sheet.rows.map((row, rowIndex) => {
        const cells = (Array.isArray(row) ? row : [row]).map((value, colIndex) => {
          if (value === null || value === undefined || value === '') return '';
          const ref = columnName(colIndex) + (rowIndex + 1);
          if (typeof value === 'number' && Number.isFinite(value)) {
            return '<c r="' + ref + '"><v>' + value + '</v></c>';
          }
          if (typeof value === 'boolean') {
            return '<c r="' + ref + '" t="b"><v>' + (value ? '1' : '0') + '</v></c>';
          }
          return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' +
            xmlEscape(value) + '</t></is></c>';
        }).join('');
        return '<row r="' + (rowIndex + 1) + '">' + cells + '</row>';
      }).join('');
      parts['xl/worksheets/sheet' + (sheetIndex + 1) + '.xml'] =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
        rows + '</sheetData></worksheet>';
    });
    return parts;
  }
  function plainText(element) {
    const clone = element.cloneNode(true);
    clone.querySelectorAll('button,.noPrint,.sis-export-toolbar,input,select,textarea,script,style').forEach(node => node.remove());
    return (clone.innerText || clone.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function collectSheets() {
    const main = document.getElementById('main');
    if (!main) return [];
    const clone = main.cloneNode(true);
    clone.querySelectorAll('#sisExportToolbar,#sisPrintHeader,.sis-topbar,.cloudStatus,.noPrint,button,script,style').forEach(node => node.remove());
    clone.querySelectorAll('input,select,textarea').forEach(node => {
      const value = node.tagName === 'SELECT'
        ? (node.selectedOptions?.[0]?.textContent || '')
        : (node.value || '');
      const span = document.createElement('span');
      span.textContent = value;
      node.replaceWith(span);
    });
    const pageTitle = (document.querySelector('body')?.dataset?.page || 'SIS Report').replace(/([A-Z])/g, ' $1');
    if (typeof page !== 'undefined' && page === 'chat' && root.SISChat) {
      return [{ name: 'Staff Chat', rows: root.SISChat.exportRows() }];
    }
    const tables = Array.from(clone.querySelectorAll('table'));
    const sheets = [];
    tables.forEach((table, index) => {
      const rows = Array.from(table.querySelectorAll('tr')).map(tr =>
        Array.from(tr.querySelectorAll('th,td')).map(cell => (cell.innerText || cell.textContent || '').replace(/\s+/g, ' ').trim())
      ).filter(row => row.some(value => value !== ''));
      if (!rows.length) return;
      const panel = table.closest('.panel') || table.parentElement;
      const heading = panel?.querySelector('h2,h3,h4')?.textContent?.trim() || pageTitle + ' ' + (index + 1);
      sheets.push({ name: heading, rows });
    });
    if (!sheets.length) {
      const headings = Array.from(clone.querySelectorAll('h1,h2,h3,h4,p,.kpi,.sis-stat'))
        .map(el => plainText(el)).filter(Boolean);
      if (headings.length) sheets.push({ name: pageTitle, rows: [['Information'], ...headings.map(x => [x])] });
    }
    return sheets;
  }
  function fileBase() {
    const pageName = typeof page !== 'undefined' ? String(page) : 'report';
    const className = typeof cls !== 'undefined' ? String(cls) : '';
    const year = typeof db !== 'undefined' ? String(db.year || '') : '';
    return ('SIS-' + pageName + '-' + className + '-' + year).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-|-$/g, '');
  }
  async function exportCurrent() {
    try {
      const sheets = collectSheets();
      if (!sheets.length) throw new Error('This page has no report data to export.');
      if (typeof JSZip === 'undefined') throw new Error('Excel export library is not loaded. Refresh the app and try again.');
      const zip = new JSZip();
      const parts = buildWorkbookParts(sheets);
      Object.entries(parts).forEach(([path, content]) => zip.file(path, content));
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      if (typeof download !== 'function') throw new Error('Download service is not available.');
      download(fileBase() + '.xlsx', blob, MIME);
    } catch (error) {
      alert('Excel export failed: ' + error.message);
    }
  }
  async function exportChat() {
    if (!root.SISChat) return alert('Staff Chat is not available.');
    return exportCurrent();
  }
  function setOrientation(value) {
    const orientation = value === 'portrait' ? 'portrait' : 'landscape';
    let style = document.getElementById('sisPrintPageRule');
    if (!style) {
      style = document.createElement('style');
      style.id = 'sisPrintPageRule';
      document.head.appendChild(style);
    }
    style.textContent = '@page { size: A4 ' + orientation + '; margin: 8mm; }';
  }
  function printCurrent() {
    const select = document.getElementById('sisPrintOrientation');
    setOrientation(select?.value || 'landscape');
    const header = document.getElementById('sisPrintHeader');
    if (header) header.style.display = 'block';
    window.setTimeout(() => window.print(), 50);
  }
  function toolbarHtml() {
    return '<section class="panel sis-export-toolbar noPrint" id="sisExportToolbar">' +
      '<div class="sis-export-label"><b>Export & Print</b><small>Download the current report or print it on A4 paper.</small></div>' +
      '<label class="sis-print-select">Page layout <select id="sisPrintOrientation" onchange="SISExport.setOrientation(this.value)">' +
      '<option value="landscape" selected>A4 Landscape</option><option value="portrait">A4 Portrait</option></select></label>' +
      '<button class="secondary" onclick="SISExport.exportCurrent()">Download Excel</button>' +
      '<button onclick="SISExport.printCurrent()">Print / Save PDF</button>' +
      '<span id="sisExportStatus"></span></section>';
  }
  function attach() {
    const main = document.getElementById('main');
    if (!main || typeof user === 'undefined' || !user || document.getElementById('sisExportToolbar')) return;
    const header = document.createElement('div');
    header.id = 'sisPrintHeader';
    header.innerHTML = '<div class="sis-print-brand"><b>SIDDHARTHA CENTRAL COLLEGE – UKUWELA</b><span>Siddhartha Information System · ' +
      (document.querySelector('meta[name="sis-version"]')?.content || '4.1.0') +
      '</span></div><div class="sis-print-meta">' +
      (typeof db !== 'undefined' ? 'Academic Year: ' + String(db.year || '') : '') +
      (typeof cls !== 'undefined' && cls ? ' · Class: ' + String(cls) : '') +
      (typeof term !== 'undefined' ? ' · Term: ' + String(term) : '') +
      '</div>';
    main.insertAdjacentElement('afterbegin', header);
    main.insertAdjacentHTML('afterbegin', toolbarHtml());
  }
  // Keep this module independent from the app's private render function.
  // The main content node is observed so the export toolbar is restored after
  // navigation without coupling this file to app.js or the SIS render wrapper.
  root.SISExportCore = { xmlEscape, columnName, safeSheetName, buildWorkbookParts };
  root.SISExport = {
    xmlEscape, columnName, safeSheetName, buildWorkbookParts,
    collectSheets, exportCurrent, exportChat, setOrientation, printCurrent, attach
  };

  let mainObserver = null;
  function observeMain() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const main = document.getElementById('main');
    if (!main || mainObserver) return;
    mainObserver = new MutationObserver(() => attach());
    mainObserver.observe(main, { childList: true, subtree: true });
    attach();
  }
  observeMain();
})(window);
