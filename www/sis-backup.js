/* SIS 4.2.0 secure cloud backup centre. */
(function(root){
  'use strict';
  const state={items:[],loading:false,loaded:false,error:''};
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function invoke(body){if(typeof root.sisCloudInvoke!=='function')return Promise.reject(new Error('Cloud service is not connected.'));return root.sisCloudInvoke(body);}
  function validateBackupPayload(data){
    if(!data||data.format!=='SIS_BACKUP_V1'||!data.school_state||!data.school_state.data||typeof data.school_state.data.years!=='object')throw new Error('This is not a valid SIS backup file.');
    return data;
  }
  function sizeLabel(bytes){const n=Number(bytes||0);return n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';}
  function render(){
    const rows=state.items.map(item=>'<tr><td>'+esc(new Date(item.created_at).toLocaleString())+'</td><td>'+esc(sizeLabel(item.file_size_bytes))+'</td><td>'+esc(item.format_version)+'</td><td><button class="secondary" onclick="SISBackup.download(\''+esc(item.id)+'\')">Download</button> <button class="danger" onclick="SISBackup.restore(\''+esc(item.id)+'\')">Restore</button></td></tr>').join('');
    return '<section class="panel sis-backup-panel"><div class="sectionHead"><div><h2>Secure Cloud Backup Center</h2><p>Private school backups · passwords and login credentials are never included.</p></div><div class="tools"><button class="secondary" onclick="SISBackup.load().then(()=>window.render())">Refresh</button><button onclick="SISBackup.create()">Create Backup Now</button></div></div>'+
      '<div class="sis-stats"><div class="sis-stat"><div><span>Stored backups</span><b>'+state.items.length+'</b><small>Latest 30 snapshots</small></div></div><div class="sis-stat"><div><span>Automatic backup</span><b>Daily</b><small>On first Principal/Admin sign-in</small></div></div></div>'+
      (state.error?'<div class="notice bad">'+esc(state.error)+'</div>':'')+
      (state.loading?'<p class="muted">Loading backup history…</p>':'')+
      (state.items.length?'<div class="scroll"><table><thead><tr><th>Created</th><th>Size</th><th>Format</th><th>Actions</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="muted">No cloud backups have been created yet.</p>')+
      '<p class="muted">Backup contents: academic years, students, marks, attendance, school settings, staff directory snapshot (reference only), leave applications, holidays and staff chat records. Staff profiles and user accounts are preserved separately and are not overwritten during restore. Chat attachment files are stored separately and are not included in this JSON snapshot. Restoring updates the school data and adds/updates saved leave and chat records; it does not delete accounts.</p></section>';
  }
  async function load(){
    if(state.loading)return;
    state.loading=true;state.error='';
    try{const result=await invoke({action:'backup-list'});state.items=result.backups||[];state.loaded=true;}
    catch(error){state.error=error.message||'Could not load backup history.';state.loaded=true;}
    finally{state.loading=false;}
  }
  async function mount(){if(!state.loaded&&!state.loading){await load();if(typeof root.render==='function')root.render();}}
  async function create(automatic){
    try{const result=await invoke({action:'backup-create',automatic:!!automatic});if(result.backup){state.items=[result.backup,...state.items.filter(x=>x.id!==result.backup.id)].slice(0,30);}state.error='';if(!automatic)alert('Cloud backup created successfully.');if(typeof root.render==='function')root.render();return result.backup;}
    catch(error){state.error=error.message||'Backup failed.';if(!automatic)alert('Backup failed: '+state.error);if(typeof root.render==='function')root.render();throw error;}
  }
  async function download(id){
    try{const result=await invoke({action:'backup-download',id});if(!result.signedUrl)throw new Error('The backup download link was not returned.');root.open(result.signedUrl,'_blank','noopener');}
    catch(error){alert('Could not download backup: '+error.message);}
  }
  async function restore(id){
    const item=state.items.find(x=>x.id===id);if(!item)return;
    if(!confirm('Restore backup from '+new Date(item.created_at).toLocaleString()+'? Current academic data will be replaced. Staff accounts and passwords will remain unchanged.'))return;
    try{await invoke({action:'backup-restore',id});if(typeof root.cloudReloadFromServer==='function')await root.cloudReloadFromServer(false);await load();if(typeof root.render==='function')root.render();alert('Backup restored. Review the restored school data before continuing.');}
    catch(error){alert('Restore failed: '+error.message);}
  }
  async function autoBackup(){
    if(typeof user==='undefined'||!user||!['admin','principal'].includes(user.role))return;
    const key='sis-last-auto-backup-'+user.id,now=Date.now(),last=Number(root.localStorage?.getItem(key)||0);
    if(last&&now-last<24*60*60*1000)return;
    try{await create(true);root.localStorage?.setItem(key,String(now));}
    catch(error){console.warn('SIS daily cloud backup was not completed:',error.message);}
  }
  root.SISBackupCore={validateBackupPayload,sizeLabel};
  root.SISBackup={render,mount,load,create,download,restore,autoBackup};
})(window);
