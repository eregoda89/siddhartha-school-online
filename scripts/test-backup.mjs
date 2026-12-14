import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../www/sis-backup.js',import.meta.url),'utf8');
const context={window:{},console};
vm.runInNewContext(source,context,{filename:'www/sis-backup.js'});
const core=context.window.SISBackupCore;
assert.ok(core,'Backup core should be exposed.');
assert.ok(context.window.SISBackup,'Backup UI module should load.');
const valid={format:'SIS_BACKUP_V1',school_state:{data:{years:{2026:{classes:{}}}}}};
assert.equal(core.validateBackupPayload(valid),valid);
assert.equal(core.sizeLabel(512),'512 B');
assert.equal(core.sizeLabel(2048),'2.0 KB');
assert.equal(core.sizeLabel(1048576),'1.00 MB');
assert.throws(()=>core.validateBackupPayload(null),/valid SIS backup/);
assert.throws(()=>core.validateBackupPayload({format:'OTHER',school_state:{data:{years:{}}}}),/valid SIS backup/);
assert.throws(()=>core.validateBackupPayload({format:'SIS_BACKUP_V1',school_state:{data:{}}}),/valid SIS backup/);
console.log('SIS 4.2.0 cloud backup validation tests passed.');
