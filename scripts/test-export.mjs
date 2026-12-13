import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../www/sis-export.js', import.meta.url), 'utf8');
const context = { window: {}, console };
vm.runInNewContext(source, context, { filename: 'www/sis-export.js' });
const core = context.window.SISExportCore;
assert.ok(core, 'Export core should be exposed for deterministic tests.');
assert.ok(context.window.SISExport, 'Export API should load without the application render function.');

assert.equal(core.xmlEscape("&<>\"'"), '&amp;&lt;&gt;&quot;&apos;');
assert.equal(core.columnName(0), 'A');
assert.equal(core.columnName(25), 'Z');
assert.equal(core.columnName(26), 'AA');
assert.equal(core.safeSheetName('Marks/10-A'), 'Marks_10-A');

const parts = core.buildWorkbookParts([
  { name: 'Student Data', rows: [['Admission No', 'Name'], ['S001', 'Nimal & Sons']] },
  { name: 'Term 1', rows: [['Subject', 'Marks'], ['Maths', 85]] }
]);
assert.ok(parts['[Content_Types].xml'].includes('/xl/worksheets/sheet2.xml'));
assert.ok(parts['xl/workbook.xml'].includes('Student Data'));
assert.ok(parts['xl/workbook.xml'].includes('Term 1'));
assert.ok(parts['xl/worksheets/sheet1.xml'].includes('Nimal &amp; Sons'));
assert.ok(parts['xl/worksheets/sheet2.xml'].includes('Maths'));
assert.ok(parts['xl/worksheets/sheet2.xml'].includes('85'));

console.log('SIS 4.2.0 Excel workbook generation tests passed.');
