/* Siddhartha Information System V4.0 modules.
   Existing V3 academic modules remain in place; this file adds SIS navigation,
   staff/student directory screens and Supabase-backed leave management.
*/
(function () {
  'use strict';

  const sisManager = () => !!user && ['admin', 'principal'].includes(user.role);
  const sisPrincipal = () => !!user && user.role === 'principal';
  const sisCanEditClass = () => !!user && (['admin','principal'].includes(user.role) || (user.role === 'class_teacher' && (user.classes || []).includes(cls)));
  const sisEsc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const sisDateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString() : '—';
  const sisRoleLabel = role => ({ admin:'Administrator', principal:'Principal', class_teacher:'Class Teacher', teacher:'Teacher', assistant:'Assistant' }[role] || role || '—');

  // Every signed-in staff member can view every class. Only Admin and the assigned
  // Class Teacher can edit academic records. The Edge Function enforces this again.
  allowed = () => user ? [...classes] : [];
  editable = () => sisCanEditClass() && !locked(group(), term);

  // Expose the role helpers for existing inline controls and future SIS modules.
  window.sisCanEditClass = sisCanEditClass;
  window.sisIsManager = sisManager;

  let sisLeaveApplications = [];
  let sisLeaveSettings = { day_count_mode: null };
  let sisSchoolHolidays = [];
  let sisLeaveLoaded = false;
  let sisLeaveLoading = false;
  let sisLeaveLoadError = '';
  let sisLeaveSubmitting = false;
  let sisLeaveFilter = { query: '', status: 'all', type: 'all' };
  let sisNotifications=[];
  let sisNotificationsUserId=null;
  let sisNotificationsLoaded=false;
  let sisNotificationsLoading=false;
  let sisNotificationTimer=null;
  let sisAutoBackupStarted=false;

  async function sisInvoke(body) {
    if (typeof window.sisCloudInvoke !== 'function') throw new Error('Online service is not connected. Please sign in again.');
    return window.sisCloudInvoke(body);
  }

  async function sisLoadLeaveData() {
    if (sisLeaveLoading) return;
    sisLeaveLoading = true;
    sisLeaveLoadError = '';
    try {
      const [list, settings] = await Promise.all([
        sisInvoke({ action: 'leave-list' }),
        sisInvoke({ action: 'leave-settings-get' })
      ]);
      sisLeaveApplications = list.applications || [];
      sisLeaveSettings = settings.settings || { day_count_mode: null };
      sisSchoolHolidays = settings.holidays || [];
      sisLeaveLoaded = true;
    } catch (error) {
      sisLeaveLoadError = error.message || 'Could not load leave information.';
    } finally {
      sisLeaveLoading = false;
    }
  }

  function sisEnsureLeaveData() {
    if (sisLeaveLoaded || sisLeaveLoading) return;
    sisLoadLeaveData().then(() => render());
  }

  function sisTopBar() {
    return `<div id="cloudStatus" class="cloudStatus"></div><section class="panel sis-topbar"><div><b>${sisEsc(user.fullName || user.name)}</b><span class="sis-role">${sisEsc(sisRoleLabel(user.role))}</span></div><div class="sis-top-controls"><span>Academic Year: ${sisEsc(db.year)}</span><select aria-label="Select class" onchange="cls=this.value;render()">${classes.map(c => `<option value="${sisEsc(c)}" ${c === cls ? 'selected' : ''}>${sisEsc(c)}</option>`).join('')}</select><select aria-label="Select term" onchange="term=Number(this.value);render()">${[1,2,3].map(t => `<option value="${t}" ${t === term ? 'selected' : ''}>Term ${t}</option>`).join('')}</select></div></section>`;
  }


  async function sisLoadNotifications() {
    if(!user||sisNotificationsLoading)return;
    sisNotificationsLoading=true;
    try{const result=await sisInvoke({action:'notifications-list'});sisNotifications=result.notifications||[];sisNotificationsLoaded=true;}
    catch(error){sisNotificationsLoaded=true;console.error('SIS notifications could not load:',error);}
    finally{sisNotificationsLoading=false;}
  }
  window.sisRefreshNotifications=async function(){sisNotificationsLoaded=false;await sisLoadNotifications();render();};
  window.sisMarkNotificationRead=async function(id){
    try{await sisInvoke({action:'notifications-read',id});await sisLoadNotifications();render();}
    catch(error){alert('Could not update notification: '+error.message);}
  };
  window.sisMarkAllNotificationsRead=async function(){
    try{await sisInvoke({action:'notifications-read-all'});await sisLoadNotifications();render();}
    catch(error){alert('Could not update notifications: '+error.message);}
  };
  function sisNotificationsPage(){
    const unread=sisNotifications.filter(x=>!x.read_at).length;
    const rows=sisNotifications.map(n=>[sisDateLabel(String(n.created_at||'').slice(0,10)),sisEsc(n.title),sisEsc(n.body),n.read_at?'Read':'Unread',n.read_at?'—':'<button class="secondary" onclick="sisMarkNotificationRead(\''+n.id+'\')">Mark read</button>']);
    return '<section class="panel"><div class="sectionHead"><div><h2>Notifications</h2><p>'+unread+' unread · leave requests and decisions</p></div><div class="tools"><button class="secondary" onclick="sisRefreshNotifications()">Refresh</button><button onclick="sisMarkAllNotificationsRead()">Mark all read</button></div></div>'+(rows.length?table(['Date','Notification','Details','Status','Action'],rows):'<p class="muted">No notifications yet.</p>')+'</section>';
  }

  function sisAddNavigation() {
    const nav = $('nav');
    if (!nav || !user) return;
    const unreadNotifications=sisNotifications.filter(x=>!x.read_at).length;
    const items = [
      ['sisDashboard', 'SIS Home'],
      ['notifications', 'Notifications'+(unreadNotifications?' ('+unreadNotifications+')':'')],
      ['studentInfo', 'Student Information'],
      ['teacherInfo', 'Teacher Information'],
      ['chat', 'Staff Chat'],
    ];
    if (['teacher','class_teacher','assistant'].includes(user.role) || user.staffCategory === 'non_academic') {
      items.push(['leaveApply', 'Leave Application'], ['myLeave', 'My Leave History']);
    }
    if (sisManager()) {
      items.push(['schoolAnalytics', 'School Analytics & Search']);
      items.push(['leaveApprovals', 'Leave Approval'], ['leaveReports', 'Leave Reports'], ['leaveSettings', 'Leave Settings'], ['academicSettings','Academic Calendar'], ['backup','Backup Center']);
      if (!admin()) items.push(['users', 'Accounts'], ['teacherBulk', 'Bulk Staff Upload']);
    }
    const html = items.map(([key, label]) => `<button data-sis-page="${key}" class="${page === key ? '' : 'secondary'} sis-nav-button" onclick="go('${key}')">${label}</button>`).join('');
    nav.insertAdjacentHTML('beforeend', html);
  }

  function sisUpdateNotificationBadge(){
    const button=$('nav')?.querySelector('[data-sis-page="notifications"]');
    if(!button)return;
    const unread=sisNotifications.filter(x=>!x.read_at).length;
    button.textContent='Notifications'+(unread?' ('+unread+')':'');
  }

  function sisCaptureAccountDraft(){
    if(page!=='users'||!$('sisAccountForm'))return null;
    const ids=['newuser','newpass','newfull','newstaff','role','newstaffcategory','newdesignation','newphone','newemail','newsubjects','newaddress'];
    const values={};ids.forEach(id=>{const el=$(id);if(el)values[id]=el.value;});
    const classes=[...document.querySelectorAll('#sisAccountForm .assign:checked')].map(el=>el.value);
    const activeId=document.activeElement?.id||'';
    return {values,classes,activeId};
  }
  function sisRestoreAccountDraft(draft){
    if(!draft||!$('sisAccountForm'))return;
    Object.entries(draft.values).forEach(([id,value])=>{const el=$(id);if(el)el.value=value;});
    document.querySelectorAll('#sisAccountForm .assign').forEach(el=>{el.checked=draft.classes.includes(el.value);});
    if(draft.activeId){const active=$(draft.activeId);if(active)active.focus({preventScroll:true});}
  }

  function sisLoginScreen() {
    const savedName = localStorage.getItem('sis-remember-username') || '';
    $('nav').innerHTML = '';
    $('main').innerHTML = `<section class="panel login sis-login">
      <div class="sis-login-brand"><img src="./sis-logo.png" alt="Siddhartha school crest"><div><h2>SIDDHARTHA</h2><b>INFORMATION SYSTEM</b><small>සිද්ධාර්ථ මධ්‍ය මහා විද්‍යාලය – උකුවෙල</small></div></div>
      <form id="sisLoginForm" autocomplete="on" onsubmit="event.preventDefault();login()">
        <label for="uname">Username</label><input id="uname" name="username" autocomplete="username" placeholder="Enter username" value="${sisEsc(savedName)}" required>
        <label for="pwd">Password</label><input id="pwd" name="password" type="password" autocomplete="current-password" placeholder="Enter password" required>
        <label class="sis-remember"><input id="sisRemember" type="checkbox" ${savedName ? 'checked' : ''}> Remember username / keep me signed in</label>
        <button type="submit" class="sis-login-button">Login to SIS</button>
      </form>
      <p class="muted">New staff accounts are created by the School Admin or Principal. Your browser password manager can save the password after login.</p>
    </section>`;
  }

  const sisBaseLogin = login;
  login = async function () {
    const name = $('uname')?.value?.trim() || '';
    if ($('sisRemember')?.checked) localStorage.setItem('sis-remember-username', name);
    else localStorage.removeItem('sis-remember-username');
    return sisBaseLogin();
  };

  function sisStat(label, value, note, icon) {
    return `<div class="sis-stat"><div class="sis-stat-icon">${icon || '•'}</div><div><span>${sisEsc(label)}</span><b>${sisEsc(value)}</b><small>${sisEsc(note || '')}</small></div></div>`;
  }

  function sisDashboardPage() {
    if (window.SISAnalytics && typeof window.SISAnalytics.dashboard === 'function') return window.SISAnalytics.dashboard();
    return '<section class="panel"><h2>Siddhartha Information System</h2><p>School dashboard analytics module is loading. Please refresh.</p></section>';
  }

  function sisStudentTemplate() {
    const csv = [
      ['Admission No','Name','Date of Birth','Gender','Religion','Parent Name','Student Phone','Parent Phone','Secondary Contact','WhatsApp Number','Address','Email',...sisCustomFieldDefs('students').map(f=>f.label)].join(','),
      ['S001','Sample Student','2012-05-20','Female','','Parent Name','','','','','','parent@example.com',...sisCustomFieldDefs('students').map(()=> '')].join(',')
    ].join('\r\n');
    download('SIS_Student_Bulk_Upload_Template.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
  }


  function sisCustomFieldDefs(kind) {
    db.customFields ||= {};
    db.customFields[kind] ||= [];
    return db.customFields[kind];
  }
  function sisCustomFieldEditor(kind) {
    if (!sisManager()) return '';
    const defs=sisCustomFieldDefs(kind);
    const rows=defs.map((field,index)=>[sisEsc(field.label),sisEsc(field.type),field.required?'Required':'Optional',
      '<button class="secondary" onclick="sisEditCustomField(\''+kind+'\','+index+')">Edit</button> <button class="danger" onclick="sisDeleteCustomField(\''+kind+'\','+index+')">Remove</button>']);
    return '<section class="panel sis-custom-fields"><h3>Additional '+(kind==='students'?'Student':'Teacher')+' Fields</h3><p>Add optional or required information fields without changing the existing database structure.</p>'+
      '<div class="sis-form-grid"><label>Field name<input id="sisFieldLabel_'+kind+'" maxlength="60" placeholder="e.g. Blood Group"></label>'+
      '<label>Field type<select id="sisFieldType_'+kind+'"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown</option><option value="checkbox">Checkbox</option></select></label>'+
      '<label>Dropdown options<input id="sisFieldOptions_'+kind+'" placeholder="A+, A-, B+, O+"></label>'+
      '<label>Requirement<select id="sisFieldRequired_'+kind+'"><option value="false">Optional</option><option value="true">Required</option></select></label></div>'+
      '<div class="tools"><button onclick="sisAddCustomField(\''+kind+'\')">Add Field</button></div>'+
      (rows.length?table(['Field','Type','Requirement','Action'],rows):'<p class="muted">No additional fields have been created.</p>')+'</section>';
  }
  function sisCustomFieldInputs(kind,values) {
    const defs=sisCustomFieldDefs(kind),data=values||{};
    return defs.map((field,index)=>{
      const id='sisCustomField_'+kind+'_'+index,value=data[field.key]??'',required=field.required?' required':'';
      if(field.type==='select')return '<label>'+sisEsc(field.label)+'<select id="'+id+'"'+required+'><option value="">Select</option>'+(field.options||[]).map(option=>'<option value="'+sisEsc(option)+'" '+(String(value)===String(option)?'selected':'')+'>'+sisEsc(option)+'</option>').join('')+'</select></label>';
      if(field.type==='checkbox')return '<label class="sis-custom-check"><input id="'+id+'" type="checkbox" '+(value?'checked':'')+'> '+sisEsc(field.label)+'</label>';
      return '<label>'+sisEsc(field.label)+'<input id="'+id+'" type="'+(field.type==='number'?'number':field.type==='date'?'date':'text')+'" value="'+sisEsc(value)+'"'+required+'></label>';
    }).join('');
  }
  function sisReadCustomFieldInputs(kind) {
    const result={};
    sisCustomFieldDefs(kind).forEach((field,index)=>{const el=$('sisCustomField_'+kind+'_'+index);if(el)result[field.key]=field.type==='checkbox'?!!el.checked:String(el.value||'').trim();});
    return result;
  }
  window.sisAddCustomField=function(kind){
    if(!sisManager()||!['students','teachers'].includes(kind))return;
    const label=$('sisFieldLabel_'+kind)?.value.trim()||'',type=$('sisFieldType_'+kind)?.value||'text';
    const options=String($('sisFieldOptions_'+kind)?.value||'').split(',').map(x=>x.trim()).filter(Boolean);
    if(!label)return alert('Enter a field name.');
    if(type==='select'&&!options.length)return alert('Enter at least one dropdown option.');
    const defs=sisCustomFieldDefs(kind);
    if(defs.some(x=>x.label.toLowerCase()===label.toLowerCase()))return alert('A field with this name already exists.');
    defs.push({key:'field_'+Date.now()+'_'+defs.length,label,type,options,required:$('sisFieldRequired_'+kind)?.value==='true'});
    save();render();
  };
  window.sisEditCustomField=function(kind,index){
    if(!sisManager())return;const field=sisCustomFieldDefs(kind)[Number(index)];if(!field)return;
    const label=prompt('Field name',field.label);if(label===null||!label.trim())return;field.label=label.trim();
    if(field.type==='select'){const raw=prompt('Dropdown options separated by commas',(field.options||[]).join(', '));if(raw===null)return;field.options=raw.split(',').map(x=>x.trim()).filter(Boolean);if(!field.options.length)return alert('At least one option is required.');}
    save();render();
  };
  window.sisDeleteCustomField=function(kind,index){
    if(!sisManager())return;const defs=sisCustomFieldDefs(kind),field=defs[Number(index)];
    if(!field||!confirm('Remove the field definition "'+field.label+'"? Existing saved values will remain in records.'))return;
    defs.splice(Number(index),1);save();render();
  };
  window.sisEditTeacherCustomFields=function(encodedUsername){
    if(!sisManager())return;const username=decodeURIComponent(encodedUsername),defs=sisCustomFieldDefs('teachers');
    db.staffCustomData ||= {};db.staffCustomData[username] ||= {};
    for(const field of defs){const value=prompt(field.label,db.staffCustomData[username][field.key]??'');if(value===null)return;if(field.required&&!String(value).trim())return alert('This field is required: '+field.label);db.staffCustomData[username][field.key]=value;}
    save();render();
  };

  function sisStudentsPage() {
    const g = group();
    const canEdit = sisCanEditClass();
    const form = canEdit ? `<div class="sis-form-grid">
      <label>Admission Number<input id="sisStudentId" placeholder="Admission number"></label>
      <label>Student Name<input id="sisStudentName" placeholder="Full name"></label>
      <label>Date of Birth<input id="sisStudentDob" type="date"></label>
      <label>Gender<select id="sisStudentGender"><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></label>
      <label>Religion<input id="sisStudentReligion" list="sisReligionOptions" placeholder="Buddhism / Hinduism / Islam / Christianity"><datalist id="sisReligionOptions"><option value="Buddhism"><option value="Hinduism"><option value="Islam"><option value="Christianity"><option value="Other"><option value="Prefer not to say"></datalist></label>
      <label>Parent / Guardian Name<input id="sisParentName" placeholder="Parent name"></label>
      <label>Student Contact Number<input id="sisStudentPhone" type="tel" placeholder="07XXXXXXXX"></label>
      <label>Parent Contact Number<input id="sisParentPhone" type="tel" placeholder="07XXXXXXXX"></label>
      <label>Secondary Contact Number<input id="sisSecondaryContact" type="tel" placeholder="Optional contact"></label>
      <label>WhatsApp Number<input id="sisWhatsAppNumber" type="tel" placeholder="WhatsApp contact"></label>
      <label class="sis-span-2">Address<input id="sisStudentAddress" placeholder="Home address"></label>
      <label class="sis-span-2">Parent Email<input id="sisParentEmail" type="email" placeholder="Optional email"></label>
      ${sisCustomFieldInputs('students')}
    </div><div class="tools"><button onclick="sisAddStudent()">Add Student</button><button class="secondary" onclick="sisStudentTemplate()">Download Bulk Template</button><input id="sisStudentFile" type="file" accept=".xlsx,.csv"><button class="secondary" onclick="sisImportStudents()">Bulk Upload Students</button></div>` : `<div class="notice">View only. Only the assigned Class Teacher or Admin can add, edit or delete students in this class.</div>`;
    return `<section class="panel"><div class="sectionHead"><div><h2>Student Information – ${sisEsc(cls)}</h2><p>Academic year ${sisEsc(db.year)} · ${g.students.length} students</p></div><div class="tools"><button class="secondary" onclick="SISExport.exportCurrentStudents()">Download Class Excel</button>${sisManager()?'<button class="secondary" onclick="SISExport.exportAllStudents()">Download All Students</button>':''}<button class="secondary" onclick="SISExport.printCurrent()">Print / Save PDF</button></div></div>${form}</section>${sisCustomFieldEditor('students')}
      <section class="panel"><h3>Student Register</h3>${table(['Admission No','Student Name','Date of Birth','Gender',...(sisManager()?['Religion']:[]),'Parent / Guardian','Student Phone','Parent Phone','Secondary Contact','WhatsApp Number','Address','Parent Email','Term '+term+' Attendance',...sisCustomFieldDefs('students').map(f=>f.label),'Actions'], g.students.map(s => [sisEsc(s.id),sisEsc(s.name),sisEsc(s.dob || '—'),sisEsc(s.gender || '—'),...(sisManager()?[sisEsc(s.religion || '—')]:[]),sisEsc(s.parentName || '—'),sisEsc(s.studentPhone || '—'),sisEsc(s.parentPhone || '—'),sisEsc(s.secondaryContact || '—'),sisEsc(s.whatsappNumber || '—'),sisEsc(s.address || '—'),sisEsc(s.parentEmail || '—'),(s.attendanceSummaries?.[term]?.rate!=null?Number(s.attendanceSummaries[term].rate).toFixed(1)+'%':'—'),...sisCustomFieldDefs('students').map(f=>sisEsc(s.customFields?.[f.key]??'—')),(canEdit ? `<button class="secondary" onclick="sisEditStudent('${encodeURIComponent(s.id)}')">Edit</button> <button class="danger" onclick="sisDeleteStudent('${encodeURIComponent(s.id)}')">Delete</button>` : '<span class="muted">View only</span>') + ` <button class="secondary" onclick="SISExport.exportStudentReport('${encodeURIComponent(s.id)}')">Excel</button> <button class="secondary" onclick="SISExport.printStudentReport('${encodeURIComponent(s.id)}')">PDF</button>`]))}</section>`;
  }

  window.sisStudentTemplate = sisStudentTemplate;
  window.sisAddStudent = function () {
    if (!sisCanEditClass()) return alert('You can edit only your assigned class.');
    const id = $('sisStudentId')?.value.trim() || '';
    const name = $('sisStudentName')?.value.trim() || '';
    if (!id || !name) return alert('Admission Number and Student Name are required.');
    if (['__proto__','constructor','prototype'].includes(id)) return alert('This admission number is not valid.');
    if (group().students.some(s => String(s.id) === id)) return alert('This admission number already exists in the selected class.');
    if (Object.entries(year().classes||{}).some(([className,data])=>className!==cls&&(data.students||[]).some(s=>String(s.id)===id))) return alert('This admission number already exists in another class.');
    const duplicateOtherClass = Object.entries(year().classes || {}).some(([className, classData]) => className !== cls && (classData.students || []).some(s => String(s.id) === id));
    if (duplicateOtherClass) return alert('This admission number is already used in another class for this academic year.');
    const customFields=sisReadCustomFieldInputs('students');
    for(const field of sisCustomFieldDefs('students'))if(field.required&&!String(customFields[field.key]??'').trim())return alert('Please enter the required field: '+field.label);
    group().students.push({
      id, name, dob: $('sisStudentDob').value || '', gender: $('sisStudentGender').value || '', religion: $('sisStudentReligion').value.trim() || '',
      parentName: $('sisParentName').value.trim(), studentPhone: $('sisStudentPhone').value.trim(),
      parentPhone: $('sisParentPhone').value.trim(), secondaryContact: $('sisSecondaryContact').value.trim(),
      whatsappNumber: $('sisWhatsAppNumber').value.trim(), address: $('sisStudentAddress').value.trim(),
      parentEmail: $('sisParentEmail').value.trim(), customFields
    });
    save(); render();
  };
  window.sisEditStudent = function (encodedId) {
    if (!sisCanEditClass()) return alert('You can edit only your assigned class.');
    const id=decodeURIComponent(encodedId),student=group().students.find(s=>String(s.id)===id);
    if(!student)return;
    const name=prompt('Student name',student.name);if(name===null||!name.trim())return;
    const dob=prompt('Date of birth (YYYY-MM-DD)',student.dob||'');if(dob===null)return;
    const gender=prompt('Gender',student.gender||'');if(gender===null)return;
    const religion=prompt('Religion',student.religion||'');if(religion===null)return;
    const parent=(prompt('Parent / Guardian name',student.parentName||'')??student.parentName)||'';
    const studentPhone=(prompt('Student contact number',student.studentPhone||'')??student.studentPhone)||'';
    const phone=(prompt('Parent contact number',student.parentPhone||'')??student.parentPhone)||'';
    const secondary=(prompt('Secondary contact number',student.secondaryContact||'')??student.secondaryContact)||'';
    const whatsapp=(prompt('WhatsApp number',student.whatsappNumber||'')??student.whatsappNumber)||'';
    const address=(prompt('Address',student.address||'')??student.address)||'';
    const email=(prompt('Parent email',student.parentEmail||'')??student.parentEmail)||'';
    student.customFields ||= {};
    for(const field of sisCustomFieldDefs('students')){const value=prompt(field.label,student.customFields[field.key]??'');if(value===null)return;student.customFields[field.key]=value;}
    student.name=name.trim();student.dob=dob;student.gender=gender;student.religion=religion.trim();student.parentName=parent;student.studentPhone=studentPhone;
    student.parentPhone=phone;student.secondaryContact=secondary;student.whatsappNumber=whatsapp;student.address=address;student.parentEmail=email;
    save();render();
  };
  window.sisDeleteStudent = function (encodedId) {
    if (!sisCanEditClass()) return alert('You can edit only your assigned class.');
    const id = decodeURIComponent(encodedId), g = group(), student = g.students.find(s => String(s.id) === id);
    if (!student || !confirm(`Delete ${student.name} (${student.id}) from ${cls}?`)) return;
    g.students = g.students.filter(s => String(s.id) !== id);
    for (const t of [1,2,3]) if (g.marks?.[t]) delete g.marks[t][id];
    for (const date of Object.keys(g.attendance || {})) delete g.attendance[date]?.[id];
    for (const week of Object.values(g.weeklyAttendance || {})) if (week.counts) delete week.counts[id];
    for (const key of Object.keys(g.notes || {})) if (key.startsWith(`${id}-`)) delete g.notes[key];
    save(); render();
  };
  window.sisImportStudents = async function () {
    if (!sisCanEditClass()) return alert('You can upload students only to your assigned class.');
    const file = $('sisStudentFile')?.files?.[0]; if (!file) return alert('Choose an Excel or CSV file.');
    try {
      const rows = await readRows(file);
      const clean = x => String(x ?? '').trim();
      const headerIndex = rows.findIndex(row => row.some(v => clean(v).toLowerCase() === 'admission no') && row.some(v => clean(v).toLowerCase() === 'name'));
      if (headerIndex < 0) throw new Error('Required columns: Admission No and Name. Download the template first.');
      const header = rows[headerIndex].map(x => clean(x).toLowerCase());
      const ix = name => header.indexOf(name.toLowerCase());
      const existing = new Set(group().students.map(s => String(s.id)));
      const seen = new Set(); const pending = []; const errors = [];
      for (let i = headerIndex + 1; i < rows.length; i++) {
        const row = rows[i]; if (!row.some(v => clean(v))) continue;
        const id = clean(row[ix('Admission No')]), name = clean(row[ix('Name')]);
        if (!id || !name) { errors.push(`Row ${i+1}: Admission No and Name are required.`); continue; }
        if (['__proto__','constructor','prototype'].includes(id)) { errors.push(`Row ${i+1}: Invalid Admission No ${id}.`); continue; }
        const duplicateOtherClass = Object.entries(year().classes || {}).some(([className, classData]) => className !== cls && (classData.students || []).some(s => String(s.id) === id));
        if (existing.has(id) || seen.has(id) || duplicateOtherClass) { errors.push(`Row ${i+1}: Duplicate Admission No ${id}.`); continue; }
        seen.add(id);
        const get = field => ix(field) >= 0 ? clean(row[ix(field)]) : '';
        const customFields=Object.fromEntries(sisCustomFieldDefs('students').map(f=>[f.key,get(f.label)]));
        for(const field of sisCustomFieldDefs('students'))if(field.required&&!String(customFields[field.key]??'').trim())errors.push('Row '+(i+1)+': '+field.label+' is required.');
        pending.push({ id, name, dob:get('Date of Birth'), gender:get('Gender'), religion:get('Religion'), parentName:get('Parent Name'), studentPhone:get('Student Phone'), parentPhone:get('Parent Phone'), secondaryContact:get('Secondary Contact'), whatsappNumber:get('WhatsApp Number'), address:get('Address'), parentEmail:get('Email'), customFields });
      }
      if (errors.length) throw new Error(errors.slice(0,12).join('\n'));
      if (!pending.length) throw new Error('No valid student rows found.');
      if (!confirm(`Upload ${pending.length} students to ${cls}?`)) return;
      group().students.push(...pending); save(); render(); alert(`${pending.length} students uploaded.`);
    } catch (error) { alert(`Student upload failed: ${error.message}`); }
  };


  window.sisEditTeacherProfile=async function(encodedUsername){
    if(!sisManager())return;
    const username=decodeURIComponent(encodedUsername),record=(db.users||[]).find(x=>x.name===username);
    if(!record)return alert('Staff account not found.');
    const fullName=prompt('Full name',record.fullName||record.name);if(fullName===null)return;
    const staffId=prompt('Staff ID',record.staffId||'');if(staffId===null)return;
    const designation=prompt('Designation',record.designation||'');if(designation===null)return;
    const phone=prompt('Phone',record.phone||'');if(phone===null)return;
    const email=prompt('Email',record.email||'');if(email===null)return;
    const subjects=prompt('Subjects (comma separated)',(record.subjects||[]).join(', '));if(subjects===null)return;
    const address=prompt('Address',record.address||'');if(address===null)return;
    const staffCategory=prompt('Staff category: teaching / non_academic / unclassified',record.staffCategory||'unclassified');if(staffCategory===null)return;
    if(!['teaching','non_academic','unclassified'].includes(staffCategory.trim().toLowerCase()))return alert('Invalid staff category.');
    try{
      const result=await sisInvoke({action:'staff-profile-update',username,fullName,staffId,designation,phone,email,subjects,address,staffCategory:staffCategory.trim().toLowerCase()});
      Object.assign(record,result.user||{fullName,staffId,designation,phone,email,subjects:subjects.split(',').map(x=>x.trim()).filter(Boolean),address,staffCategory:staffCategory.trim().toLowerCase()});
      render();alert('Staff information updated.');
    }catch(error){alert('Could not update staff information: '+error.message);}
  };

  function sisTeacherInfoPage() {
    const records=(db.users||[]).filter(u=>['principal','teacher','class_teacher','assistant'].includes(u.role));
    const headers=['Staff ID','Name','Role','Staff Category','Designation','Subjects','Assigned Classes','Phone','Email','Address',...sisCustomFieldDefs('teachers').map(f=>f.label),...(sisManager()?['Actions']:[])];
    const rows=records.map(u=>{
      const actions=sisManager()?'<button class="secondary" onclick="sisEditTeacherProfile(\''+encodeURIComponent(u.name)+'\')">Edit Profile</button> <button class="secondary" onclick="sisEditTeacherCustomFields(\''+encodeURIComponent(u.name)+'\')">Edit Extra Fields</button>':'—';
      return [sisEsc(u.staffId||'—'),sisEsc(u.fullName||u.name),sisEsc(sisRoleLabel(u.role)),sisEsc(u.staffCategory||'unclassified'),sisEsc(u.designation||'—'),sisEsc((u.subjects||[]).join(', ')||'—'),sisEsc((u.classes||[]).join(', ')||'All / View only'),sisEsc(u.phone||'—'),sisEsc(u.email||'—'),sisEsc(u.address||'—'),...sisCustomFieldDefs('teachers').map(f=>sisEsc(db.staffCustomData?.[u.name]?.[f.key]??'—')),...(sisManager()?[actions]:[])];
    });
    return '<section class="panel"><div class="sectionHead"><div><h2>Teacher Information</h2><p>'+records.length+' staff accounts · profile and custom information</p></div><button class="secondary" onclick="SISExport.printCurrent()">Print / Save PDF</button></div>'+table(headers,rows)+'</section>'+sisCustomFieldEditor('teachers');
  }

  function sisUsersPage() {
    if (!sisManager()) return '';
    const roleOptions = user.role === 'admin'
      ? [['principal','Principal'],['class_teacher','Class Teacher'],['teacher','Teacher (View Only)'],['assistant','Assistant (View Only)']]
      : [['class_teacher','Class Teacher'],['teacher','Teacher (View Only)'],['assistant','Assistant (View Only)']];
    const roleHtml = roleOptions.map(([value,label]) => `<option value="${value}">${label}</option>`).join('');
    const records = (db.users || []).filter(u => u.role !== 'admin');
    return `<section class="panel"><h2>Staff Account Management</h2><p>Create a Principal, Class Teacher, Teacher or Assistant account. Class Teacher accounts must have at least one assigned class.</p>
      <form id="sisAccountForm" autocomplete="off" onsubmit="event.preventDefault();addUser()"><div class="sis-form-grid">
        <label>Username<input id="newuser" type="text" autocomplete="off" placeholder="e.g. teacher01" pattern="[A-Za-z0-9._-]{1,48}" required></label>
        <label>Temporary Password<input id="newpass" type="password" autocomplete="new-password" placeholder="At least 6 characters" minlength="6" required></label>
        <label>Full Name<input id="newfull" type="text" placeholder="Staff full name" required></label>
        <label>Staff ID<input id="newstaff" placeholder="Staff ID"></label>
        <label>Role<select id="role">${roleHtml}</select></label>
        <label>Staff Category<select id="newstaffcategory"><option value="teaching">Teaching Staff</option><option value="non_academic">Non-academic Staff</option><option value="unclassified">Unclassified</option></select></label>
        <label>Designation<input id="newdesignation" placeholder="e.g. Teacher"></label>
        <label>Phone<input id="newphone" placeholder="Contact number"></label>
        <label>Email<input id="newemail" type="email" placeholder="Optional email"></label>
        <label class="sis-span-2">Subjects (separate with commas)<input id="newsubjects" placeholder="ICT, Mathematics"></label>
        <label class="sis-span-2">Address<input id="newaddress" placeholder="Staff address"></label>
      </div>
      <div class="sis-class-assign"><b>Assign classes (Class Teacher only)</b><div>${classes.map(c => `<label><input type="checkbox" class="assign" value="${sisEsc(c)}"> ${sisEsc(c)}</label>`).join('')}</div></div>
      <div class="tools"><button type="submit">Create / Update Account</button><button type="button" class="secondary" onclick="go('teacherBulk')">Bulk Upload Accounts</button></div></form>
    </section>
    <section class="panel"><h3>Staff Directory</h3>${table(['Name','Username','Role','Staff Category','Classes','Staff ID','Phone','Email'], records.map(u => [sisEsc(u.fullName || u.name),sisEsc(u.name),sisEsc(sisRoleLabel(u.role)),sisEsc(u.staffCategory||'unclassified'),sisEsc((u.classes || []).join(', ') || '—'),sisEsc(u.staffId || '—'),sisEsc(u.phone || '—'),sisEsc(u.email || '—')]))}</section>`;
  }

  function sisLeaveTypeOptions() {
    return '<option value="full_day">Full Day</option><option value="half_day">Half Day</option><option value="short_leave">Short Leave</option>';
  }
  function sisCategoryOptions() {
    return '<option value="casual">Casual</option><option value="medical">Medical</option><option value="duty">Duty</option><option value="other">Other</option>';
  }
  function sisWorkingDayCount(from, to) {
    if (!from || !to || to < from) return 0;
    const holidaySet = new Set(sisSchoolHolidays.map(x => x.holiday_date));
    const start = new Date(`${from}T12:00:00`), end = new Date(`${to}T12:00:00`); let count = 0;
    for (const d = new Date(start); d <= end; d.setDate(d.getDate()+1)) {
      const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      if (d.getDay() !== 0 && d.getDay() !== 6 && !holidaySet.has(iso)) count++;
    }
    return count;
  }
  function sisCalendarDayCount(from, to) {
    if (!from || !to || to < from) return 0;
    return Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000) + 1;
  }
  function sisShortLeaveUsage(dateValue) {
    if (!dateValue) return 0;
    const month = dateValue.slice(0,7);
    return sisLeaveApplications.filter(x => x.user_id === user.id && x.leave_type === 'short_leave' && ['pending','approved'].includes(x.status) && String(x.from_date).slice(0,7) === month).length;
  }
  function sisLeavePreview() {
    const type = $('sisLeaveType')?.value || 'full_day';
    const from = $('sisLeaveFrom')?.value || '';
    const to = $('sisLeaveTo')?.value || from;
    if (type === 'half_day') return '0.5 leave day';
    if (type === 'short_leave') {
      const start = $('sisLeaveStartTime')?.value || '', end = $('sisLeaveEndTime')?.value || '';
      if (!start || !end) return 'Select start and end time';
      const [sh,sm] = start.split(':').map(Number), [eh,em] = end.split(':').map(Number);
      const hours = (eh*60+em-sh*60-sm)/60;
      return `${hours > 0 ? hours.toFixed(2) : '—'} hours · Maximum 1 hour`;
    }
    if (sisLeaveSettings.day_count_mode === 'calendar_days') return `${sisCalendarDayCount(from,to)} calendar day(s)`;
    if (sisLeaveSettings.day_count_mode === 'working_days') return `${sisWorkingDayCount(from,to)} working day(s)`;
    return 'Principal must select Calendar Days or Working Days in Leave Settings.';
  }
  window.sisUpdateLeavePreview = function () {
    const type = $('sisLeaveType')?.value || 'full_day';
    const fromWrap = $('sisLeaveToWrap'), halfWrap = $('sisHalfDayWrap'), timeWrap = $('sisShortTimeWrap');
    if (fromWrap) fromWrap.style.display = type === 'full_day' ? '' : 'none';
    if (halfWrap) halfWrap.style.display = type === 'half_day' ? '' : 'none';
    if (timeWrap) timeWrap.style.display = type === 'short_leave' ? '' : 'none';
    const preview = $('sisLeavePreview'); if (preview) preview.textContent = sisLeavePreview();
    const usage = $('sisShortUsage'); if (usage) {
      const count = sisShortLeaveUsage($('sisLeaveFrom')?.value || '');
      usage.textContent = `Monthly Short Leave: ${count}/2 used or requested · ${Math.max(0,2-count)} remaining`;
    }
  };
  window.sisSubmitLeave = async function () {
    if (!user || (!['teacher','class_teacher','assistant'].includes(user.role) && user.staffCategory !== 'non_academic')) return alert('Only active teaching or non-academic staff can submit leave applications.');
    const leaveType = $('sisLeaveType').value, fromDate = $('sisLeaveFrom').value;
    const toDate = leaveType === 'full_day' ? $('sisLeaveTo').value : fromDate;
    if (!fromDate || !toDate) return alert('Select the leave date(s).');
    if (leaveType === 'full_day' && !sisLeaveSettings.day_count_mode) return alert('Ask the Principal to set Calendar Days or Working Days in Leave Settings first.');
    const payload = {
      action:'leave-submit', leaveType, category:$('sisLeaveCategory').value,
      fromDate, toDate, reason:$('sisLeaveReason').value.trim(),
      halfDaySession:$('sisHalfDaySession')?.value || '',
      startTime:$('sisLeaveStartTime')?.value || '', endTime:$('sisLeaveEndTime')?.value || ''
    };
    if (!payload.reason) return alert('Enter the reason for leave.');
    if (leaveType === 'short_leave') {
      if (sisShortLeaveUsage(fromDate) >= 2) return alert('You have already used or requested two Short Leaves this month.');
      if (!payload.startTime || !payload.endTime) return alert('Select Short Leave start and end times.');
      const [sh,sm] = payload.startTime.split(':').map(Number), [eh,em] = payload.endTime.split(':').map(Number);
      const hours = (eh*60+em-sh*60-sm)/60;
      if (hours <= 0 || hours > 1) return alert('Short Leave must be more than 0 and no longer than 1 hour.');
    }
    if(sisLeaveSubmitting)return;
    sisLeaveSubmitting=true;
    const submitButton=document.querySelector('.sis-leave-submit-button');
    if(submitButton){submitButton.disabled=true;submitButton.textContent='Submitting…';}
    try {
      await sisInvoke(payload);
      await sisLoadLeaveData();
      alert('Leave application sent to the Principal.');
      page = 'myLeave'; render();
    } catch (error) { alert(`Leave application failed: ${error.message}`); }
    finally { sisLeaveSubmitting=false; if(submitButton){submitButton.disabled=false;submitButton.textContent='Submit Leave Application';} }
  };

  function sisLeaveApplyPage() {
    if (!['teacher','class_teacher','assistant'].includes(user.role) && user.staffCategory !== 'non_academic') return panel('Leave Application', 'This account does not submit staff leave applications.');
    const modeText = sisLeaveSettings.day_count_mode === 'calendar_days' ? 'Calendar Days' : sisLeaveSettings.day_count_mode === 'working_days' ? 'Working Days' : 'Not configured';
    const usage = sisShortLeaveUsage(new Date().toISOString().slice(0,10));
    return `<section class="panel"><h2>Staff Leave Application</h2><p>Applicant: <b>${sisEsc(user.fullName || user.name)}</b></p><div class="sis-form-grid">
      <label>Leave Type<select id="sisLeaveType" onchange="sisUpdateLeavePreview()">${sisLeaveTypeOptions()}</select></label>
      <label>Leave Category<select id="sisLeaveCategory">${sisCategoryOptions()}</select></label>
      <label>From Date<input id="sisLeaveFrom" type="date" onchange="sisUpdateLeavePreview()"></label>
      <label id="sisLeaveToWrap">To Date<input id="sisLeaveTo" type="date" onchange="sisUpdateLeavePreview()"></label>
      <label id="sisHalfDayWrap" style="display:none">Half Day Session<select id="sisHalfDaySession"><option value="morning">Morning</option><option value="afternoon">Afternoon</option></select></label>
      <label id="sisShortTimeWrap" style="display:none">Start Time<input id="sisLeaveStartTime" type="time" onchange="sisUpdateLeavePreview()"><span class="muted">End Time</span><input id="sisLeaveEndTime" type="time" onchange="sisUpdateLeavePreview()"></label>
      <label class="sis-span-2">Reason for Leave<textarea id="sisLeaveReason" rows="3" maxlength="1000" placeholder="Enter reason for leave"></textarea></label>
    </div><div class="sis-leave-preview"><b>Automatically calculated:</b> <span id="sisLeavePreview">${sisEsc(sisLeavePreview())}</span><small id="sisShortUsage">Monthly Short Leave: ${usage}/2 used or requested · ${Math.max(0,2-usage)} remaining</small><small>Short Leave: maximum 1 hour per occasion; 2 occasions per month.</small><small>Full Day calculation mode: ${modeText}.</small></div>
      <div class="tools"><button class="sis-leave-submit-button" onclick="sisSubmitLeave()">Submit Leave Application</button><button class="secondary" onclick="go('myLeave')">View My Leave History</button></div></section>`;
  }

  function sisLeaveRowsTable(rows, showReview) {
    const headers=['Staff','Type','Category','Date(s)','Duration','Reason','Status',...(sisManager()?['Action']:['Principal Comment'])];
    const data=rows.map(x=>{
      const type={full_day:'Full Day',half_day:'Half Day',short_leave:'Short Leave'}[x.leave_type]||x.leave_type;
      const cat={casual:'Casual',medical:'Medical',duty:'Duty',other:'Other'}[x.leave_category]||x.leave_category;
      const duration=x.leave_type==='short_leave'?Number(x.duration_hours).toFixed(2)+' h ('+String(x.start_time||'').slice(0,5)+'–'+String(x.end_time||'').slice(0,5)+')':Number(x.duration_days).toFixed(2)+' day(s)';
      let action=sisEsc(x.principal_comment||'—');
      if(sisManager()){
        action=(x.status==='pending'?'<button onclick="sisReviewLeave(\''+x.id+'\',\'approved\')">Approve</button> <button class="danger" onclick="sisReviewLeave(\''+x.id+'\',\'rejected\')">Reject</button> ':'')+
          '<button class="secondary" onclick="sisAdminEditLeave(\''+x.id+'\')">Edit</button> <button class="danger" onclick="sisAdminDeleteLeave(\''+x.id+'\')">Delete</button>';
      }
      return [sisEsc(x.full_name||x.username),sisEsc(type),sisEsc(cat),sisDateLabel(x.from_date)+(x.to_date!==x.from_date?' – '+sisDateLabel(x.to_date):''),sisEsc(duration),sisEsc(x.reason),'<span class="sis-status '+sisEsc(x.status)+'">'+sisEsc(x.status)+'</span>',action];
    });
    return table(headers,data);
  }

  window.sisReviewLeave=async function(id,status){
    if(!sisManager())return alert('Only Principal or Admin can review leave.');
    const comment=prompt(status==='approved'?'Approval comment (optional)':'Reason for rejection (optional)','')??'';
    try{await sisInvoke({action:'leave-review',id,status,comment});await sisLoadLeaveData();await sisLoadNotifications();render();}
    catch(error){alert('Could not update leave application: '+error.message);}
  };
  window.sisAdminAddLeave=async function(){
    if(!sisManager())return;
    const username=prompt('Staff username');if(!username)return;
    const leaveType=prompt('Leave type: full_day, half_day, short_leave','full_day');if(!leaveType)return;
    const category=prompt('Category: casual, medical, duty, other','casual');if(!category)return;
    const fromDate=prompt('From date (YYYY-MM-DD)');if(!fromDate)return;
    const toDate=(leaveType==='half_day'||leaveType==='short_leave')?fromDate:(prompt('To date (YYYY-MM-DD)',fromDate)||fromDate);
    const reason=prompt('Reason');if(!reason)return;
    let startTime='',endTime='',halfDaySession='';
    if(leaveType==='half_day')halfDaySession=prompt('Session: morning or afternoon','morning')||'';
    if(leaveType==='short_leave'){startTime=prompt('Start time (HH:MM)','08:00')||'';endTime=prompt('End time (HH:MM)','09:00')||'';}
    try{await sisInvoke({action:'leave-admin-upsert',username,leaveType,category,fromDate,toDate,reason,startTime,endTime,halfDaySession,status:'pending'});await sisLoadLeaveData();render();alert('Leave record added.');}
    catch(error){alert('Could not add leave record: '+error.message);}
  };
  window.sisAdminEditLeave=async function(id){
    if(!sisManager())return;const row=sisLeaveApplications.find(x=>x.id===id);if(!row)return;
    const leaveType=prompt('Leave type: full_day, half_day, short_leave',row.leave_type);if(leaveType===null)return;
    const fromDate=prompt('From date (YYYY-MM-DD)',row.from_date);if(fromDate===null)return;
    const toDate=(leaveType==='half_day'||leaveType==='short_leave')?fromDate:prompt('To date (YYYY-MM-DD)',row.to_date);if(toDate===null)return;
    const category=prompt('Category: casual, medical, duty, other',row.leave_category);if(category===null)return;
    const reason=prompt('Reason',row.reason);if(reason===null)return;
    const status=prompt('Status: pending, approved, rejected',row.status);if(status===null)return;
    const halfDaySession=leaveType==='half_day'?prompt('Session: morning or afternoon',row.half_day_session||'morning')||'':'';
    const startTime=leaveType==='short_leave'?prompt('Start time (HH:MM)',String(row.start_time||'08:00').slice(0,5))||'':'';
    const endTime=leaveType==='short_leave'?prompt('End time (HH:MM)',String(row.end_time||'09:00').slice(0,5))||'':'';
    try{await sisInvoke({action:'leave-admin-upsert',id,leaveType,fromDate,toDate,category,reason,status,halfDaySession,startTime,endTime});await sisLoadLeaveData();render();alert('Leave record updated.');}
    catch(error){alert('Could not update leave record: '+error.message);}
  };
  window.sisAdminDeleteLeave=async function(id){
    if(!sisManager()||!confirm('Permanently delete this leave record?'))return;
    try{await sisInvoke({action:'leave-admin-delete',id});await sisLoadLeaveData();render();}
    catch(error){alert('Could not delete leave record: '+error.message);}
  };
  function sisLeaveFilteredRows() {
    const query=String(sisLeaveFilter.query||'').toLowerCase();
    return sisLeaveApplications.filter(x=>{
      if(sisLeaveFilter.status!=='all'&&x.status!==sisLeaveFilter.status)return false;
      if(sisLeaveFilter.type!=='all'&&x.leave_type!==sisLeaveFilter.type)return false;
      const hay=[x.full_name,x.username,x.reason,x.leave_category,x.from_date,x.to_date].join(' ').toLowerCase();
      return !query||hay.includes(query);
    });
  }
  window.sisFilterLeaveApplications=function(){
    sisLeaveFilter.query=$('sisLeaveSearch')?.value||'';
    sisLeaveFilter.status=$('sisLeaveStatus')?.value||'all';
    sisLeaveFilter.type=$('sisLeaveTypeFilter')?.value||'all';
    const out=$('sisLeaveFilteredRows');
    if(out){const rows=sisLeaveFilteredRows();out.innerHTML=rows.length?sisLeaveRowsTable(rows,true):'<p class="muted">No leave applications match these filters.</p>';}
  };
  function sisLeaveApprovalPage(){
    if(!sisManager())return '';
    const pending=sisLeaveApplications.filter(x=>x.status==='pending'),reviewed=sisLeaveApplications.filter(x=>x.status!=='pending');
    const filtered=sisLeaveFilteredRows();
    return '<section class="panel"><div class="sectionHead"><div><h2>Principal – Staff Leave Management</h2><p>Review, filter, add, edit and manage teaching and non-academic staff leave records.</p></div><div class="tools"><button class="secondary" onclick="sisLoadLeaveData().then(render)">Refresh</button><button onclick="sisAdminAddLeave()">Add Leave Record</button></div></div><div class="sis-stats">'+
      sisStat('Pending',pending.length,'Awaiting decision','⏳')+sisStat('Approved',sisLeaveApplications.filter(x=>x.status==='approved').length,'Approved requests','✓')+sisStat('Rejected',sisLeaveApplications.filter(x=>x.status==='rejected').length,'Rejected requests','×')+'</div></section>'+
      '<section class="panel"><h3>Search & Filter Applications</h3><div class="sis-form-grid"><label>Search staff / reason<input id="sisLeaveSearch" type="search" value="'+sisEsc(sisLeaveFilter.query)+'" oninput="sisFilterLeaveApplications()" placeholder="Name, username or reason"></label><label>Status<select id="sisLeaveStatus" onchange="sisFilterLeaveApplications()"><option value="all" '+(sisLeaveFilter.status==='all'?'selected':'')+'>All statuses</option><option value="pending" '+(sisLeaveFilter.status==='pending'?'selected':'')+'>Pending</option><option value="approved" '+(sisLeaveFilter.status==='approved'?'selected':'')+'>Approved</option><option value="rejected" '+(sisLeaveFilter.status==='rejected'?'selected':'')+'>Rejected</option></select></label><label>Leave Type<select id="sisLeaveTypeFilter" onchange="sisFilterLeaveApplications()"><option value="all" '+(sisLeaveFilter.type==='all'?'selected':'')+'>All types</option><option value="full_day" '+(sisLeaveFilter.type==='full_day'?'selected':'')+'>Full Day</option><option value="half_day" '+(sisLeaveFilter.type==='half_day'?'selected':'')+'>Half Day</option><option value="short_leave" '+(sisLeaveFilter.type==='short_leave'?'selected':'')+'>Short Leave</option></select></label></div><div id="sisLeaveFilteredRows">'+(filtered.length?sisLeaveRowsTable(filtered,true):'<p class="muted">No leave applications match these filters.</p>')+'</div></section>';
  }

  function sisMyLeavePage() {
    const mine = sisLeaveApplications.filter(x => x.user_id === user.id);
    return `<section class="panel"><div class="sectionHead"><div><h2>My Leave History</h2><p>${sisEsc(user.fullName || user.name)}</p></div><button class="secondary" onclick="go('leaveApply')">New Application</button></div>${mine.length ? sisLeaveRowsTable(mine,false) : '<p class="muted">You have not submitted any leave applications yet.</p>'}</section>`;
  }

  function sisLeaveReportsPage() {
    if (!sisManager()) return '';
    const byStaff = new Map();
    for (const row of sisLeaveApplications.filter(x => x.status === 'approved')) {
      const key = row.username;
      const item = byStaff.get(key) || { name:row.full_name || row.username, full:0, half:0, short:0, hours:0, days:0 };
      if (row.leave_type === 'full_day') item.full++;
      if (row.leave_type === 'half_day') item.half++;
      if (row.leave_type === 'short_leave') { item.short++; item.hours += Number(row.duration_hours || 0); }
      item.days += Number(row.duration_days || 0);
      byStaff.set(key,item);
    }
    const rows = [...byStaff.values()].sort((a,b)=>a.name.localeCompare(b.name));
    return `<section class="panel"><div class="sectionHead"><div><h2>Staff Leave Reports</h2><p>Approved leave records · ${sisLeaveApplications.length} total applications</p></div><div class="tools"><button class="secondary" onclick="sisExportLeaveReport()">Download CSV</button><button onclick="SISExport.printCurrent()">Print / Save PDF</button></div></div>
      <div class="sis-stats">${sisStat('Applications',sisLeaveApplications.length,'All statuses','🗂️')}${sisStat('Approved',sisLeaveApplications.filter(x=>x.status==='approved').length,'Approved','✓')}${sisStat('Pending',sisLeaveApplications.filter(x=>x.status==='pending').length,'Pending','⏳')}${sisStat('Rejected',sisLeaveApplications.filter(x=>x.status==='rejected').length,'Rejected','×')}</div>
      ${table(['Staff','Full Day Requests','Half Days','Short Leave Occasions','Short Leave Hours','Approved Leave Days'],rows.map(x=>[sisEsc(x.name),x.full,x.half,x.short,x.hours.toFixed(2),x.days.toFixed(2)]))}
      <h3>All Applications</h3>${sisLeaveRowsTable(sisLeaveApplications,false)}</section>`;
  }
  window.sisExportLeaveReport = function () {
    const rows = [['Staff','Username','Leave Type','Category','From','To','Days','Hours','Reason','Status','Principal Comment']];
    for (const x of sisLeaveApplications) rows.push([x.full_name,x.username,x.leave_type,x.leave_category,x.from_date,x.to_date,x.duration_days,x.duration_hours,x.reason,x.status,x.principal_comment]);
    const csv = rows.map(row => row.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\r\n');
    download('SIS_Leave_Report.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
  };

  function sisLeaveSettingsPage() {
    if (!sisManager()) return '';
    const mode = sisLeaveSettings.day_count_mode || '';
    return `<section class="panel"><h2>Leave Settings</h2><p>Choose how Full Day leave is calculated. This setting is required before Full Day applications can be submitted.</p>
      <div class="sis-form-grid"><label>Full Day Calculation<select id="sisLeaveMode"><option value="" ${!mode?'selected':''}>Select calculation mode</option><option value="calendar_days" ${mode==='calendar_days'?'selected':''}>Calendar Days – count every date</option><option value="working_days" ${mode==='working_days'?'selected':''}>Working Days – exclude weekends and listed school holidays</option></select></label></div>
      <div class="tools"><button onclick="sisSaveLeaveMode()">Save Leave Calculation Setting</button></div><p class="muted">Half Day = 0.5 day. Short Leave = maximum 1 hour, two occasions per month.</p></section>
      <section class="panel"><h3>School Holidays (for Working Days calculation)</h3><div class="sis-form-grid"><label>Holiday Date<input id="sisHolidayDate" type="date"></label><label>Holiday Name<input id="sisHolidayLabel" placeholder="e.g. School holiday"></label></div><div class="tools"><button onclick="sisAddHoliday()">Add School Holiday</button></div>${sisSchoolHolidays.length ? table(['Date','Holiday','Action'],sisSchoolHolidays.map(x=>[sisEsc(x.holiday_date),sisEsc(x.label||'—'),`<button class="danger" onclick="sisDeleteHoliday('${sisEsc(x.holiday_date)}')">Delete</button>`])) : '<p class="muted">No school holidays have been added.</p>'}</section>`;
  }
  window.sisSaveLeaveMode = async function () {
    const dayCountMode = $('sisLeaveMode').value;
    if (!dayCountMode) return alert('Choose a leave calculation mode.');
    try { await sisInvoke({ action:'leave-settings-update', dayCountMode }); await sisLoadLeaveData(); render(); alert('Leave calculation setting saved.'); }
    catch (error) { alert(`Could not save setting: ${error.message}`); }
  };
  window.sisAddHoliday = async function () {
    const holidayDate = $('sisHolidayDate').value, label = $('sisHolidayLabel').value.trim();
    if (!holidayDate) return alert('Select a holiday date.');
    try { await sisInvoke({ action:'leave-holiday-add', holidayDate, label }); await sisLoadLeaveData(); render(); }
    catch (error) { alert(`Could not add holiday: ${error.message}`); }
  };
  window.sisDeleteHoliday = async function (holidayDate) {
    if (!confirm(`Remove school holiday ${holidayDate}?`)) return;
    try { await sisInvoke({ action:'leave-holiday-delete', holidayDate }); await sisLoadLeaveData(); render(); }
    catch (error) { alert(`Could not remove holiday: ${error.message}`); }
  };


  function sisAcademicSettingsPage(){
    if(!sisManager())return '';
    const ranges=year().termDates||{};
    const history=(db.termLockHistory||[]).filter(x=>Number(x.year)===Number(db.year)).slice().reverse().map(x=>[sisEsc(x.action),sisEsc('Term '+x.term),sisEsc(new Date(x.at).toLocaleString()),sisEsc(x.by),sisEsc(x.reason||'—')]);
    return '<section class="panel"><h2>Academic Year & Term Calendar</h2><p>Set the academic year and official date range for each term. Monthly and term attendance summaries are calculated from saved attendance records.</p>'+
      '<div class="sis-form-grid"><label>Academic Year<input id="sisAcademicYear" type="number" min="2026" max="2100" value="'+sisEsc(db.year)+'"></label><div class="tools"><button onclick="sisOpenAcademicYear()">Open Academic Year</button><button class="secondary" onclick="nextTerm()">Close Current Term & Lock</button><button class="secondary" onclick="sisUnlockTerm()">Unlock Term</button></div></div>'+
      '<div class="sis-form-grid">'+[1,2,3].map(t=>'<label>Term '+t+' – Start<input id="sisTermStart'+t+'" type="date" value="'+sisEsc(ranges[t]?.start||'')+'"></label><label>Term '+t+' – End<input id="sisTermEnd'+t+'" type="date" value="'+sisEsc(ranges[t]?.end||'')+'"></label>').join('')+'</div>'+
      '<div class="tools"><button onclick="sisSaveTermDates()">Save Term Dates</button></div><p class="muted">Academic Year '+sisEsc(db.year)+' · Three terms by default. SIS does not guess official school term dates.</p></section>'+
      '<section class="panel"><h3>Term Lock / Unlock History</h3>'+(history.length?table(['Action','Term','Date','By','Reason'],history):'<p class="muted">No term lock history for this academic year.</p>')+'</section>';
  }

  window.sisUnlockTerm=function(){
    if(!sisManager())return;
    const target=Number(prompt('Which term should be unlocked? (1–3)',String(Math.max(1,Number(term)-1))));
    if(![1,2,3].includes(target))return alert('Enter a term from 1 to 3.');
    const reason=prompt('Reason for unlocking this term');if(reason===null||!reason.trim())return alert('A reason is required.');
    if(!confirm('Unlock Term '+target+' for all classes?'))return;
    classes.forEach(className=>{const g=group(className);g.locks ||= {};delete g.locks[target];g.active=Math.max(Number(g.active)||1,target);});
    db.termLockHistory ||= [];
    db.termLockHistory.push({year:db.year,action:'UNLOCK',term:target,at:new Date().toISOString(),by:user?.name||'Principal/Admin',reason:reason.trim()});
    term=target;save();render();
  };

  window.sisOpenAcademicYear=function(){
    if(!sisManager())return;
    const value=Number($('sisAcademicYear')?.value);
    if(!Number.isInteger(value)||value<2026||value>2100)return alert('Enter an academic year from 2026 to 2100.');
    if(value===Number(db.year))return alert('This academic year is already open.');
    if(!confirm('Open Academic Year '+value+'? Previous years will remain archived.'))return;
    db.year=value;term=1;year();save();render();
  };

  window.sisSaveTermDates=function(){
    if(!sisManager())return;
    const ranges={};
    for(const t of [1,2,3]){const start=$('sisTermStart'+t)?.value||'',end=$('sisTermEnd'+t)?.value||'';if(!start||!end||end<start)return alert('Enter valid start and end dates for all three terms.');ranges[t]={start,end};}
    const ordered=[ranges[1],ranges[2],ranges[3]].sort((a,b)=>a.start.localeCompare(b.start));
    if(ordered[0].end>=ordered[1].start||ordered[1].end>=ordered[2].start)return alert('Term date ranges must not overlap.');
    const oldRanges=year().termDates||{};for(const t of [1,2,3]){if(classes.some(className=>locked(group(className),t))&&(oldRanges[t]?.start!==ranges[t].start||oldRanges[t]?.end!==ranges[t].end))return alert('Term '+t+' is locked for one or more classes. Unlock it before changing its official dates.');}
    year().termDates=ranges;save();render();alert('Academic term dates saved.');
  };

  const sisPages = {
    sisDashboard: sisDashboardPage,
    schoolAnalytics: () => window.SISAnalytics ? window.SISAnalytics.render() : '<section class="panel"><p>Analytics module unavailable.</p></section>',
    studentInfo: sisStudentsPage,
    teacherInfo: sisTeacherInfoPage,
    leaveApply: sisLeaveApplyPage,
    myLeave: sisMyLeavePage,
    leaveApprovals: sisLeaveApprovalPage,
    leaveReports: sisLeaveReportsPage,
    leaveSettings: sisLeaveSettingsPage,
    notifications: sisNotificationsPage,
    academicSettings: sisAcademicSettingsPage,
    chat: () => window.SISChat ? window.SISChat.render() : '<section class="panel"><p>Staff Chat module is unavailable.</p></section>'
  };

  const sisBaseRender = render;
  render = function () {
    const accountDraft=sisCaptureAccountDraft();
    sisBaseRender();
    if (!user) {
      sisLoginScreen();
      return;
    }
    if(sisNotificationsUserId!==user.id){sisNotificationsUserId=user.id;sisNotifications=[];sisNotificationsLoaded=false;sisAutoBackupStarted=false;}
    sisAddNavigation();
    if(!sisAutoBackupStarted&&sisManager()&&window.SISBackup){sisAutoBackupStarted=true;window.SISBackup.autoBackup().catch(error=>console.warn(error));}
    if(!sisNotificationsLoaded&&!sisNotificationsLoading)sisLoadNotifications().then(()=>{if(user)sisUpdateNotificationBadge();});
    if(!sisNotificationTimer)sisNotificationTimer=window.setInterval(()=>{if(user)sisLoadNotifications().then(()=>{if(user)sisUpdateNotificationBadge();});},60000);
    if (page === 'backup') { $('main').innerHTML = sisTopBar() + (window.SISBackup ? window.SISBackup.render() : '<section class="panel"><p>Backup module unavailable.</p></section>'); document.body.dataset.page='backup'; if(window.SISBackup)window.SISBackup.mount(); return; }
    if (page === 'users') {
      $('main').innerHTML = sisTopBar() + sisUsersPage();
      sisRestoreAccountDraft(accountDraft);
      return;
    }
    if (page === 'students' || page === 'studentInfo') {
      $('main').innerHTML = sisTopBar() + sisStudentsPage();
      document.body.dataset.page = 'studentInfo';
      return;
    }
    if (sisPages[page]) {
      const leavePages = ['leaveApply','myLeave','leaveApprovals','leaveReports','leaveSettings'];
      if (page === 'sisDashboard' && sisManager() && !sisLeaveLoaded && !sisLeaveLoading) sisEnsureLeaveData();
      if (leavePages.includes(page) && !sisLeaveLoaded && !sisLeaveLoading) {
        $('main').innerHTML = sisTopBar() + '<section class="panel"><p>Loading leave information…</p></section>';
        sisEnsureLeaveData();
        return;
      }
      if (leavePages.includes(page) && sisLeaveLoadError) {
        $('main').innerHTML = sisTopBar() + `<section class="panel"><div class="notice bad">${sisEsc(sisLeaveLoadError)}</div><button onclick="sisRetryLeaveLoad()">Retry</button></section>`;
        return;
      }
      $('main').innerHTML = sisTopBar() + sisPages[page]();
      document.body.dataset.page = page;
      if (page === 'schoolAnalytics' && window.SISAnalytics) window.SISAnalytics.refreshSearch();
      if (page === 'leaveApply') sisUpdateLeavePreview();
      if (page === 'chat' && window.SISChat) window.SISChat.mount();
    }
  };

  window.sisRetryLeaveLoad = function () { sisLeaveLoaded = false; sisLeaveLoadError = ''; sisLoadLeaveData().then(render); };

  // Existing V3 account management is enhanced with the V4 profile fields and roles.
  if (typeof usersPage === 'function') usersPage = sisUsersPage;

  // Read-only users may still browse every class. These guards stop old V3 controls
  // from changing attendance or subject lists outside an assigned Class Teacher class.
  const oldSetAttendance = setAttendance;
  setAttendance = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldSetAttendance(...args); };
  const oldAllPresent = allPresent;
  allPresent = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldAllPresent(...args); };
  const oldAddSubject = addSubject;
  addSubject = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldAddSubject(...args); };
  const oldRemoveSubject = removeSubject;
  removeSubject = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldRemoveSubject(...args); };
  if (typeof saveWeek === 'function') {
    const oldSaveWeek = saveWeek;
    saveWeek = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldSaveWeek(...args); };
  }
  if (typeof deleteWeek === 'function') {
    const oldDeleteWeek = deleteWeek;
    deleteWeek = function (...args) { if (!sisCanEditClass()) return alert('View only: only the assigned Class Teacher can edit this class.'); return oldDeleteWeek(...args); };
  }

  // Load leave lists lazily when a staff user first opens an SIS leave page.
  window.sisRefreshLeaveData = () => sisLoadLeaveData().then(render);
})();
