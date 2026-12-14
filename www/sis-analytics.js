(function (root) {
  'use strict';
  const core = root.SISAnalyticsCore;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isManager = () => !!user && ['admin','principal'].includes(user.role);
  const staffRoles = ['principal','teacher','class_teacher','assistant'];
  const categoryLabels = {aesthetic:'සෞන්දර්ය',languages:'භාෂා',commerce:'වාණිජ',scienceTech:'විද්‍යා හා තාක්ෂණ',humanities:'මානව ශාස්ත්‍ර',other:'වෙනත්'};
  let searchState = {kind:'students',query:'',className:'all',gender:'all',religion:'all',subjectCategory:'all',subject:'all',staffRole:'all'};
  let subjectScope = 'aesthetic';
  let lastSearchRows = [];
  const norm = core.normalize;
  function religionOf(student) {
    if (student && student.religion) return String(student.religion).trim();
    const defs = db.customFields && Array.isArray(db.customFields.students) ? db.customFields.students : [];
    const def = defs.find(x => norm(x.label) === 'religion');
    return def && student && student.customFields ? String(student.customFields[def.key] || '').trim() : '';
  }
  function allStudentRows() {
    const rows = [];
    for (const className of classes) {
      const g = group(className);
      for (const student of g.students || []) rows.push({className, group:g, student});
    }
    return rows;
  }
  function allStaffRows() {
    return (db.users || []).filter(x => staffRoles.includes(x.role));
  }
  function statCard(label, value, note, icon, style) {
    return '<article class="sis-analytics-stat '+(style || '')+'"><span class="sis-analytics-icon">'+(icon || '•')+'</span><div><small>'+esc(label)+'</small><b>'+esc(value)+'</b><span>'+esc(note || '')+'</span></div></article>';
  }
  function tableHtml(headers, rows) {
    if (!rows.length) return '<p class="muted">දත්ත නොමැත · No records found.</p>';
    return '<div class="scroll sis-analytics-table"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+(cell ?? '')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  function sectionTitle(title, subtitle) {
    return '<div class="sis-analytics-section-title"><div><h3>'+title+'</h3><p>'+subtitle+'</p></div></div>';
  }
  function classComparisonHtml(classRows) {
    const headers = ['පන්තිය','සිසුන්','සාමාන්‍යය','සමත් %','අවධානය අවශ්‍ය සිසුන්','ලකුණු සම්පූර්ණතාව','පැමිණීම'];
    const rows = classRows.map(x => [
      esc(x.className), x.group.students.length,
      x.summary.avg == null ? '—' : Number(x.summary.avg).toFixed(1),
      x.summary.rate == null ? '—' : x.summary.rate,
      x.summary.failed,
      x.summary.completion == null ? '—' : x.summary.completion,
      x.summary.attendance == null ? '—' : Number(x.summary.attendance).toFixed(1)+'%'
    ]);
    return '<section class="panel sis-analytics-panel">'+sectionTitle('පන්ති සංසන්දනාත්මක වාර්තාව','සිසුන් ගණන, සාමාන්‍ය ලකුණු, සමත් ප්‍රතිශතය, අවධානය අවශ්‍ය සිසුන්, ලකුණු සම්පූර්ණතාව සහ පැමිණීම එකම වගුවක.')+tableHtml(headers,rows)+'</section>';
  }
  function dashboard() {
    if (!isManager()) {
      const g = group(cls);
      const o = overview(g, term);
      return '<section class="sis-analytics-hero"><div><small>SIDDHARTHA INFORMATION SYSTEM</small><h2>'+esc(cls)+' · පන්ති Dashboard</h2><p>වාර්ෂික වර්ෂය '+esc(db.year)+' · Term '+term+'</p></div></section>'+
        '<div class="sis-analytics-stats">'+statCard('සිසුන්',g.students.length,'තෝරාගත් පන්තිය','🎓')+statCard('පන්ති සාමාන්‍යය',o.avg == null ? '—' : Number(o.avg).toFixed(1),'ලකුණු දත්ත අනුව','📊')+statCard('පැමිණීම',o.attendance == null ? '—' : Number(o.attendance).toFixed(1)+'%','සටහන් කළ දින','📅')+statCard('වැඩිදියුණු කළ යුතු සිසුන්',o.failed,'අවම එක් විෂයක් 40ට අඩු','⚑')+'</div>';
    }
    const classRows = classes.map(className => {
      const g = group(className), o = overview(g, term);
      return {className, group:g, summary:o};
    });
    const students = classRows.reduce((n, x) => n + x.group.students.length, 0);
    const staff = allStaffRows();
    const teachers = staff.filter(x => x.staffCategory === 'teaching').length;
    const nonAcademic = staff.filter(x => x.staffCategory === 'non_academic').length;
    const principals = staff.filter(x => x.role === 'principal').length;
    const unclassified = staff.filter(x => !x.staffCategory || x.staffCategory === 'unclassified').length;
    const totalStaff = staff.length;
    const weekly = core.weeklyAttendance(classRows.map(x => ({className:x.className,group:x.group})));
    const recentWeeks = weekly.slice(-12);
    const present = weekly.reduce((n,x)=>n+x.present,0);
    const absent = weekly.reduce((n,x)=>n+x.absent,0);
    const schoolRate = present + absent ? present * 100 / (present + absent) : null;
    const genders = core.countBy(allStudentRows().map(x=>x.student), x=>x.gender, 'සඳහන් නැත');
    const religions = core.countBy(allStudentRows().map(x=>x.student), religionOf, 'සඳහන් නැත');
    const genderRows = Object.entries(genders).sort((a,b)=>b[1]-a[1]).map(x=>[esc(x[0]),x[1]]);
    const religionRows = Object.entries(religions).sort((a,b)=>b[1]-a[1]).map(x=>[esc(x[0]),x[1]]);
    const performanceRows = classRows.map(x => {
      const avg = x.summary.avg;
      const status = core.classPerformance(avg, 60);
      const label = status === 'good' ? 'හොඳ ප්‍රගතිය' : status === 'attention' ? 'අවධානය අවශ්‍යයි' : 'දත්ත ප්‍රමාණවත් නැත';
      const rate = x.summary.rate == null ? '—' : Number(x.summary.rate).toFixed(1)+'%';
      const attendanceRate = x.summary.attendance == null ? '—' : Number(x.summary.attendance).toFixed(1)+'%';
      return '<article class="sis-class-performance '+status+'"><div class="sis-class-performance-head"><b>'+esc(x.className)+'</b><span>'+label+'</span></div><div class="sis-class-performance-number">'+(avg == null ? '—' : Number(avg).toFixed(1))+'<small>සාමාන්‍යය</small></div><div class="sis-class-performance-meta"><span>සිසුන් '+x.group.students.length+'</span><span>විෂය සමත් '+rate+'</span><span>පැමිණීම '+attendanceRate+'</span></div><div class="sis-analytics-progress"><i style="width:'+Math.max(0,Math.min(100,Number(avg)||0))+'%"></i></div><div class="tools"><button class="secondary" onclick="jumpClass(\''+esc(x.className)+'\',\'report\')">පන්ති වාර්තාව</button><button class="secondary" onclick="jumpClass(\''+esc(x.className)+'\',\'charts\')">විෂය විශ්ලේෂණය</button></div></article>';
    }).join('');
    const maxRecorded = Math.max(1,...recentWeeks.map(x=>x.recorded));
    const weekBars = recentWeeks.length ? recentWeeks.map(x=>'<div class="sis-week-row"><div><b>'+esc(x.weekStart)+'</b><small>'+x.present+' පැමිණි · '+x.absent+' නොපැමිණි</small></div><div class="sis-week-track"><i style="width:'+Math.max(0,Math.min(100,Number(x.rate)||0))+'%"></i></div><strong>'+(x.rate == null ? '—' : x.rate.toFixed(1)+'%')+'</strong></div>').join('') : '<p class="muted">තවම සතිපතා පැමිණීමේ දත්ත ඇතුළත් කර නැත.</p>';
    const subjectAgg = new Map();
    for (const x of classRows) for (const s of x.summary.ss) {
      const item = subjectAgg.get(s.s) || {selected:0,att:0,fail:0,avgSum:0,avgN:0};
      item.selected += s.selected; item.att += s.att; item.fail += s.fail;
      if (s.avg != null) { item.avgSum += s.avg * s.att; item.avgN += s.att; }
      subjectAgg.set(s.s,item);
    }
    const subjectRows = Array.from(subjectAgg.entries()).sort((a,b)=>a[0].localeCompare(b[0])).map(([name,x])=>[
      esc(name),x.selected,x.fail,x.att ? ((x.att-x.fail)*100/x.att).toFixed(1)+'%' : '—',x.avgN ? (x.avgSum/x.avgN).toFixed(1) : '—'
    ]);
    return '<section class="sis-analytics-hero"><div><small>SIDDHARTHA · SCHOOL INTELLIGENCE</small><h2>විදුහල්පති Dashboard</h2><p>'+esc(db.year)+' අධ්‍යයන වර්ෂය · Term '+term+' · සමස්ත පාසල් දත්ත</p></div><div class="sis-analytics-hero-actions"><button class="secondary" onclick="SISExport.printCurrent()">Print / PDF</button><button onclick="go(\'schoolAnalytics\')">Advanced Search & Analytics</button></div></section>'+
      '<div class="sis-analytics-stats">'+
        statCard('මුළු සිසුන්',students,'සියලු ශ්‍රේණි හා පන්ති','🎓')+
        statCard('ගුරුවරුන්',teachers,'Teaching category staff','👩‍🏫')+
        statCard('මුළු කාර්ය මණ්ඩලය',totalStaff,'සියලු Staff Directory records','🧑‍💼')+
        statCard('අනධ්‍යයන කාර්ය මණ්ඩලය',nonAcademic,'වර්ගීකරණය කළ කාර්ය මණ්ඩලය','👥')+
        statCard('විදුහල්පතිවරු',principals,'Principal accounts','🏫')+
        statCard('වර්ගීකරණය නොකළ Staff',unclassified,'Staff Directory තුළ වර්ගය සකසන්න','⚙','warning')+
        statCard('සමස්ත පැමිණීම',schoolRate == null ? '—' : schoolRate.toFixed(1)+'%','වාර්තා කළ සිසු-දින අනුව','📅')+
        statCard('පන්ති ගණන',classes.length,'Grade 6–13','📚')+
        statCard('විෂය සටහන්',classRows.reduce((n,x)=>n+x.summary.entered,0),'තෝරාගත් Term '+term,'📝')
      +'</div>'+
      '<section class="panel sis-analytics-panel">'+sectionTitle('පන්ති කාර්ය සාධනය','කොළ: පන්ති සාමාන්‍යය 60 හෝ වැඩි · රතු: 60ට අඩු · අළු: ප්‍රමාණවත් ලකුණු දත්ත නැත.')+'<div class="sis-class-performance-grid">'+performanceRows+'</div></section>'+
      classComparisonHtml(classRows)+
      '<section class="panel sis-analytics-panel">'+sectionTitle('සතියෙන් සතියට පාසලේ පැමිණීම','Daily attendance සහ saved weekly attendance දෙකම එකම වාර්තාවකට එකතු කර ඇත; එකම සතිය දෙවරක් ගණනය නොවේ.')+'<div class="sis-week-list">'+weekBars+'</div><p class="muted">සමස්ත පැමිණීම: '+(schoolRate == null ? 'දත්ත නැත' : schoolRate.toFixed(1)+'%')+' · පැමිණි '+present+' · නොපැමිණි '+absent+' · සති '+weekly.length+'</p></section>'+
      '<div class="sis-analytics-two">'+
        '<section class="panel sis-analytics-panel">'+sectionTitle('ස්ත්‍රී / පුරුෂ විශ්ලේෂණය','Student records හි Gender field අනුව.')+tableHtml(['Gender','සිසුන් ගණන'],genderRows)+'</section>'+
        '<section class="panel sis-analytics-panel">'+sectionTitle('ආගම අනුව සිසුන්','Religion field සටහන් කර ඇති සිසුන්ගේ ගණන; සඳහන් නැති දත්ත වෙනම පෙන්වයි.')+tableHtml(['ආගම','සිසුන් ගණන'],religionRows)+'</section>'+
      '</div>'+
      '<section class="panel sis-analytics-panel">'+sectionTitle('විෂය කාර්ය සාධන සාරාංශය','සියලු පන්තිවල තෝරාගත් වාරයේ විෂය ලකුණු මත පදනම් වේ.')+tableHtml(['විෂය','තහවුරු කළ තේරීම්','අසමත් ලකුණු','සමත් %','සාමාන්‍යය'],subjectRows)+'</section>';
  }
  function optionList(values, selected, allLabel) {
    return '<option value="all">'+esc(allLabel || 'සියල්ල')+'</option>'+values.map(x=>'<option value="'+esc(x)+'" '+(x===selected?'selected':'')+'>'+esc(x)+'</option>').join('');
  }
  function subjectList() {
    const values = [];
    for (const c of classes) for (const s of (group(c).subjects || [])) if (!values.some(x=>norm(x)===norm(s))) values.push(s);
    return values.sort((a,b)=>a.localeCompare(b));
  }
  function subjectCountTable(scope) {
    let targetClasses = classes;
    let subjects = [];
    if (scope === 'aesthetic') {
      targetClasses = classes.filter(c=>{const grade=parseInt(c,10);return grade>=6&&grade<=11;});
      subjects = ['Art','Dancing','Music'];
    } else if (scope === 'advanced') {
      targetClasses = classes.filter(c=>parseInt(c,10)>=10);
      for (const c of targetClasses) for (const s of (group(c).subjects || [])) if (!subjects.some(x=>norm(x)===norm(s))) subjects.push(s);
      subjects.sort((a,b)=>a.localeCompare(b));
    } else {
      for (const c of targetClasses) for (const s of (group(c).subjects || [])) if (!subjects.some(x=>norm(x)===norm(s))) subjects.push(s);
      subjects.sort((a,b)=>a.localeCompare(b));
    }
    const totals = {selected:0,notSelected:0,unconfirmed:0};
    const rows = subjects.map(subject=>{
      const counts = targetClasses.map(c=>{
        const g=group(c), actual=(g.subjects||[]).find(s=>norm(s)===norm(subject));
        if(!actual)return {selected:null,notSelected:null,unconfirmed:null};
        return core.subjectSelection(g,actual,term);
      });
      const selected=counts.reduce((n,x)=>n+(x.selected||0),0);
      const notSelected=counts.reduce((n,x)=>n+(x.notSelected||0),0);
      const unconfirmed=counts.reduce((n,x)=>n+(x.unconfirmed||0),0);
      totals.selected+=selected;totals.notSelected+=notSelected;totals.unconfirmed+=unconfirmed;
      return [esc(subject),...counts.map(x=>x.selected==null?'—':x.selected+' <small class="muted">('+x.unconfirmed+' pending)</small>'),selected,notSelected,unconfirmed];
    });
    const head=['විෂය',...targetClasses,'සමස්ත තෝරාගත්','NS','සටහන් නොමැති'];
    return '<div class="sis-subject-summary"><div><b>තෝරාගත් විෂය සංඛ්‍යාව</b><span>'+totals.selected+'</span></div><div><b>තෝරා නොගත් (NS)</b><span>'+totals.notSelected+'</span></div><div><b>තහවුරු කිරීමට ඉතිරි</b><span>'+totals.unconfirmed+'</span></div></div>'+
      tableHtml(head,rows)+'<p class="muted">තෝරාගත් = සංඛ්‍යාත්මක ලකුණක් හෝ AB ඇති අය. NS = තෝරා නොගත් ලෙස පැහැදිලිව සටහන් කළ අය. Pending = හිස් ලකුණු කොටුව; එය තෝරාගත් බවක් හෝ නොගත් බවක් තහවුරු නොකරයි. දත්ත තෝරාගත් Term '+term+' සඳහාය.</p>';
  }
  function searchControls() {
    const religions = [...new Set(allStudentRows().map(x=>religionOf(x.student)).filter(Boolean))].sort();
    const subjects = subjectList();
    const genders = [...new Set(allStudentRows().map(x => String(x.student.gender || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    return '<section class="panel sis-analytics-panel"><div class="sis-analytics-section-title"><div><h3>පාසල් දත්ත සෙවීම · Advanced Search</h3><p>සිසුන්, ගුරුවරුන් සහ අනධ්‍යයන කාර්ය මණ්ඩලය සඳහා අවශ්‍ය filter තෝරන්න.</p></div></div>'+
      '<div class="sis-analytics-filter-grid">'+
        '<label>දත්ත වර්ගය<select id="sisSearchKind" onchange="SISAnalytics.refreshSearch()"><option value="students">සිසුන්</option><option value="teachers">ගුරුවරුන්</option><option value="nonacademic">අනධ්‍යයන කාර්ය මණ්ඩලය</option><option value="allStaff">සියලු Staff</option></select></label>'+
        '<label>නම / අංකය / දුරකථනය<input id="sisSearchQuery" type="search" placeholder="Search..." oninput="SISAnalytics.refreshSearch()"></label>'+
        '<label>පන්තිය<select id="sisSearchClass" onchange="SISAnalytics.refreshSearch()">'+optionList(classes,searchState.className,'සියලු පන්ති')+'</select></label>'+
        '<label class="sis-student-filter">ස්ත්‍රී / පුරුෂ<select id="sisSearchGender" onchange="SISAnalytics.refreshSearch()">'+optionList(genders,'all','සියල්ල')+'</select></label>'+
        '<label class="sis-student-filter">ආගම<select id="sisSearchReligion" onchange="SISAnalytics.refreshSearch()">'+optionList(religions,'all','සියලු ආගම්')+'</select></label>'+
        '<label class="sis-student-filter">විෂය කාණ්ඩය<select id="sisSearchSubjectCategory" onchange="SISAnalytics.refreshSearch()"><option value="all">සියලු කාණ්ඩ</option><option value="aesthetic">සෞන්දර්ය</option><option value="languages">භාෂා</option><option value="commerce">වාණිජ</option><option value="scienceTech">විද්‍යා / තාක්ෂණ</option><option value="humanities">මානව ශාස්ත්‍ර</option><option value="other">වෙනත්</option></select></label>'+
        '<label class="sis-student-filter">විෂය<select id="sisSearchSubject" onchange="SISAnalytics.refreshSearch()">'+optionList(subjects,'all','සියලු විෂය')+'</select></label>'+
        '<label class="sis-staff-filter">Staff Role<select id="sisSearchRole" onchange="SISAnalytics.refreshSearch()">'+optionList(['principal','class_teacher','teacher','assistant'],'all','සියලු තනතුරු')+'</select></label>'+
      '</div><div class="tools"><button class="secondary" onclick="SISAnalytics.resetSearch()">Reset Filters</button><button onclick="SISAnalytics.exportSearch()">Download Filtered CSV</button></div><div id="sisAnalyticsResults" aria-live="polite"></div></section>';
  }
  function refreshSearch() {
    if (!isManager()) return;
    searchState.kind=$('sisSearchKind')?.value||'students';
    searchState.query=$('sisSearchQuery')?.value?.trim()||'';
    searchState.className=$('sisSearchClass')?.value||'all';
    searchState.gender=$('sisSearchGender')?.value||'all';
    searchState.religion=$('sisSearchReligion')?.value||'all';
    searchState.subjectCategory=$('sisSearchSubjectCategory')?.value||'all';
    searchState.subject=$('sisSearchSubject')?.value||'all';
    searchState.staffRole=$('sisSearchRole')?.value||'all';
    document.querySelectorAll('.sis-student-filter').forEach(el=>el.style.display=searchState.kind==='students'?'':'none');
    document.querySelectorAll('.sis-staff-filter').forEach(el=>el.style.display=searchState.kind==='students'?'none':'');
    const out=$('sisAnalyticsResults');if(!out)return;
    const q=norm(searchState.query);
    if(searchState.kind==='students'){
      const found=[];
      for(const row of allStudentRows()){
        const s=row.student,subjects=(row.group.subjects||[]).filter(sub=>core.isSelected(row.group.marks?.[term]?.[s.id]?.[sub]));
        const religion=religionOf(s);
        if(searchState.className!=='all'&&row.className!==searchState.className)continue;
        if(searchState.gender!=='all'&&norm(s.gender)!==norm(searchState.gender))continue;
        if(searchState.religion!=='all'&&religion!==searchState.religion)continue;
        if(searchState.subjectCategory!=='all'&&!subjects.some(sub=>core.subjectCategory(sub)===searchState.subjectCategory))continue;
        if(searchState.subject!=='all'&&!subjects.some(sub=>norm(sub)===norm(searchState.subject)))continue;
        const searchable=[s.id,s.name,s.studentPhone,s.parentPhone,s.whatsappNumber,s.parentName].join(' ').toLowerCase();
        if(q&&!searchable.includes(q))continue;
        found.push({row,subjects,religion});
      }
      lastSearchRows=[['Admission No','Student Name','Class','Gender','Religion','Parent / Guardian','Student Phone','Parent Phone','Selected Subjects'],...found.map(x=>[x.row.student.id,x.row.student.name,x.row.className,x.row.student.gender||'',x.religion,x.row.student.parentName||'',x.row.student.studentPhone||'',x.row.student.parentPhone||'',x.subjects.join('; ')])];
      out.innerHTML='<p><b>'+found.length+'</b> සිසුන් හමු විය.</p>'+tableHtml(['Admission No','Student Name','Class','Gender','Religion','Parent / Guardian','Student Phone','Parent Phone','තෝරාගත් විෂය'],found.map(x=>[esc(x.row.student.id),esc(x.row.student.name),esc(x.row.className),esc(x.row.student.gender||'—'),esc(x.religion||'සඳහන් නැත'),esc(x.row.student.parentName||'—'),esc(x.row.student.studentPhone||'—'),esc(x.row.student.parentPhone||'—'),esc(x.subjects.join(', ')||'—')]));
    } else {
      const found=allStaffRows().filter(staff=>{
        if(searchState.kind==='teachers'&&(!['teacher','class_teacher'].includes(staff.role)||staff.staffCategory!=='teaching'))return false;
        if(searchState.kind==='nonacademic'&&staff.staffCategory!=='non_academic')return false;
        if(searchState.className!=='all'&&!(staff.classes||[]).includes(searchState.className))return false;
        if(searchState.staffRole!=='all'&&staff.role!==searchState.staffRole)return false;
        const searchable=[staff.staffId,staff.fullName,staff.name,staff.designation,staff.phone,staff.email,(staff.subjects||[]).join(' '),(staff.classes||[]).join(' ')].join(' ').toLowerCase();
        return !q||searchable.includes(q);
      });
      lastSearchRows=[['Staff ID','Name','Username','Category','Role','Designation','Subjects','Classes','Phone','Email'],...found.map(x=>[x.staffId||'',x.fullName||x.name,x.name,x.staffCategory||'unclassified',x.role,x.designation||'',(x.subjects||[]).join('; '),(x.classes||[]).join('; '),x.phone||'',x.email||''])];
      out.innerHTML='<p><b>'+found.length+'</b> staff records found.</p>'+tableHtml(['Staff ID','Name','Category','Role','Designation','Subjects','Classes','Phone','Email'],found.map(x=>[esc(x.staffId||'—'),esc(x.fullName||x.name),esc(x.staffCategory||'unclassified'),esc(x.role),esc(x.designation||'—'),esc((x.subjects||[]).join(', ')||'—'),esc((x.classes||[]).join(', ')||'—'),esc(x.phone||'—'),esc(x.email||'—')]));
    }
  }
  function resetSearch() {
    searchState={kind:'students',query:'',className:'all',gender:'all',religion:'all',subjectCategory:'all',subject:'all',staffRole:'all'};
    const ids={sisSearchKind:'students',sisSearchQuery:'',sisSearchClass:'all',sisSearchGender:'all',sisSearchReligion:'all',sisSearchSubjectCategory:'all',sisSearchSubject:'all',sisSearchRole:'all'};
    Object.entries(ids).forEach(([id,value])=>{if($(id))$(id).value=value;});
    refreshSearch();
  }
  function exportSearch() {
    if (!isManager()) return;
    if (!lastSearchRows.length) return alert('Search first; there are no results to export.');
    const csv=lastSearchRows.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
    download('SIS_Filtered_Search_'+db.year+'.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
  }
  function render() {
    if (!isManager()) return '<section class="panel"><p>Only Principal / Admin can open School Analytics.</p></section>';
    const religions=[...new Set(allStudentRows().map(x=>religionOf(x.student)).filter(Boolean))].sort();
    return '<section class="sis-analytics-hero"><div><small>SCHOOL INTELLIGENCE CENTRE</small><h2>School Analytics & Search</h2><p>Academic Year '+esc(db.year)+' · Term '+term+' · Data filters and subject selection analysis</p></div><button class="secondary" onclick="SISExport.printCurrent()">Print / PDF</button></section>'+
      searchControls()+
      '<section class="panel sis-analytics-panel">'+sectionTitle('විෂය තේරීම් විශ්ලේෂණය','පන්ති වශයෙන් සහ සමස්තයක් වශයෙන් විෂය තෝරාගෙන ඇති සංඛ්‍යාව.')+
        '<div class="sis-analytics-filter-grid"><label>විශ්ලේෂණ කාණ්ඩය<select id="sisSubjectScope" onchange="SISAnalytics.refreshSubjectTable()"><option value="aesthetic" '+(subjectScope==='aesthetic'?'selected':'')+'>සෞන්දර්ය විෂයන් · 6–11</option><option value="advanced" '+(subjectScope==='advanced'?'selected':'')+'>10–13 සියලු විෂය</option><option value="all" '+(subjectScope==='all'?'selected':'')+'>පාසලේ සියලු විෂය</option></select></label></div>'+
        '<div id="sisSubjectCountTable">'+subjectCountTable(subjectScope)+'</div></section>'+
      '<section class="panel sis-analytics-panel">'+sectionTitle('විෂය කාණ්ඩ අනුව','Subject category breakdown based on recorded selected subjects.')+
        tableHtml(['කාණ්ඩය','විෂය ගණන'],Object.entries(categoryLabels).map(([key,label])=>[esc(label),subjectList().filter(s=>core.subjectCategory(s)===key).length]))+'</section>';
  }
  function refreshSubjectTable() {
    subjectScope=$('sisSubjectScope')?.value||'aesthetic';
    const out=$('sisSubjectCountTable');if(out)out.innerHTML=subjectCountTable(subjectScope);
  }
  root.SISAnalytics = { dashboard, render, refreshSearch, resetSearch, exportSearch, refreshSubjectTable };
  if (typeof dashboard === 'function') {
    const baseDashboard = dashboard;
    dashboard = function () { return isManager() ? root.SISAnalytics.dashboard() : baseDashboard(); };
  }
})(window);
