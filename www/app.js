'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), subjects=['Buddhisam','Sinhala','English','Science','Maths','History','Geography','Civics','Health','PTS','Tamil','Art','Dancing','Music'], classes=[...Array.from({length:6},(_,i)=>[`${i+6}-A`,`${i+6}-B`]).flat(),'12-Arts','12-Commerce','13-Arts','13-Commerce'];
function fresh(){return {version:1,year:new Date().getFullYear(),years:{},users:[{name:'admin',pass:'admin123',role:'admin',classes:[]}],notes:{}}}let db;try{db=JSON.parse(localStorage.getItem('smmv-v1'))||fresh()}catch{db=fresh()}let user=null,cls=classes[0],term=1,page='dashboard',folder=null;const year=()=>db.years[db.year]??=( {classes:{}} );const grade10Subjects=['Buddhism','Sinhala','History','Art','Dancing','Music','Sinhala Lit','English','Science','Mathematics','IT','Agriculture','Design Tec','Home Science','Health Science','Civics','Geography','Business & Accounts','Tamil'];const grade12Subjects=['Economics','Business Studies','Accounts','IT','Geography','Arts','Sinhala','Political Science','Home Science','Buddhist Civilization','Media','Dancing'];function presetSubjects(c){const grade=parseInt(c,10);return grade===10||grade===11?[...grade10Subjects]:grade===12||grade===13?[...grade12Subjects]:grade<=9?[...subjects]:[]}function group(c=cls){const classesForYear=year().classes;let g=classesForYear[c];if(!g){g=classesForYear[c]={subjects:presetSubjects(c),students:[],marks:{1:{},2:{},3:{}},attendance:{},active:1,notes:{}}}else{g.students??=[];g.marks??={1:{},2:{},3:{}};g.attendance??={};g.notes??={};g.subjects??=presetSubjects(c);const preset=presetSubjects(c);if(preset.length){if(!g.subjects.length)g.subjects=[...preset];else for(const s of preset)if(!g.subjects.includes(s))g.subjects.push(s)}const subjectAliases={'Mathamatics':'Mathematics','Maths':'Mathematics','Geograhpy':'Geography','Sinhala Literature':'Sinhala Lit','Design Technology':'Design Tec'};for(const [oldName,newName] of Object.entries(subjectAliases)){if(g.subjects.includes(oldName)){if(!g.subjects.includes(newName))g.subjects.push(newName);for(const t of [1,2,3])for(const marks of Object.values(g.marks[t]||{})){if(marks&&marks[oldName]!==undefined){if(marks[newName]===undefined)marks[newName]=marks[oldName];delete marks[oldName];}}g.subjects=g.subjects.filter(x=>x!==oldName);}}}return g}let allowed=()=>['admin','principal'].includes(user?.role)?classes:(user?.classes||[]); const admin=()=>user?.role==='admin';function save(){try{localStorage.setItem('smmv-v1',JSON.stringify(db))}catch(e){alert('Browser storage error: '+e.message)}if(folder)writeFolder().catch(e=>alert('Folder save failed: '+e.message))}async function writeFolder(){const f=await folder.getFileHandle('school-data.json',{create:true}),w=await f.createWritable();await w.write(JSON.stringify(db,null,2));await w.close()}function download(name,data,type='application/json'){const blob=data instanceof Blob?data:new Blob([data],{type});if(!blob.size)throw Error('File is empty');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return true}function backup(){download('school-data.json',JSON.stringify(db,null,2))}function restoreData(d){if(d.version!==1||!d.years||!Array.isArray(d.users)||!d.users.some(u=>u.role==='admin'))throw Error('Invalid backup');db=d;save();user=null;render()}async function connectFolder(){if(!window.showDirectoryPicker){alert('Use Chrome or Edge, or download and restore JSON manually.');return}try{folder=await showDirectoryPicker({mode:'readwrite'});try{const f=await folder.getFileHandle('school-data.json');if(confirm('Load existing folder data?'))restoreData(JSON.parse(await (await f.getFile()).text()));else await writeFolder()}catch(e){if(e.name==='NotFoundError')await writeFolder();else throw e}alert('Folder connected. Changes are saved to school-data.json.')}catch(e){alert(e.message)}}
function btn(text,action,style=''){return `<button class="${style}" onclick="${action}">${text}</button>`}function select(id,values,value,change=''){return `<select id="${id}" ${change?`onchange="${change}"`:''}>${values.map(v=>`<option value="${esc(v)}" ${v==value?'selected':''}>${esc(v)}</option>`).join('')}</select>`}function table(headers,rows){return `<div class="scroll"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x??''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}function panel(title,html){return `<section class="panel"><h2>${title}</h2>${html}</section>`}function go(p){page=p;render()}function login(){const u=db.users.find(u=>u.name===$('uname').value&&u.pass===$('pwd').value);if(!u){alert('ගිණුම හෝ මුරපදය වැරදියි');return}user=u;cls=allowed()[0]||'';term=1;go('dashboard')}function render(){if(!user){document.body.classList.remove('signed');document.body.dataset.page='login';$('nav').innerHTML='';$('main').innerHTML=`<div class="panel login"><h2>පද්ධතියට පිවිසෙන්න</h2><input id="uname" placeholder="Username"><input id="pwd" type="password" placeholder="Password" onkeydown="if(event.key==='Enter')login()">${btn('Login','login()')}<p class="muted">Initial account: admin / admin123</p><p>දත්ත ෆෝල්ඩරය විවෘත කිරීම සඳහා ${btn('Open data folder','connectFolder()','secondary')}</p></div>`;return}let tabs={dashboard:'Dashboard',marks:'ලකුණු / Excel',report:'ලකුණු වාර්තාව',charts:'විෂය විශ්ලේෂණය',individual:'ළමා වාර්තා',meeting:'Presentations',attendance:'පැමිණීම',students:'ළමුන්',subjects:'විෂයන්',settings:'Settings'};if(admin())Object.assign(tabs,{users:'ගිණුම්',teacherBulk:'ගුරු Bulk Upload',promotion:'ශ්‍රේණි උසස් කිරීම'});$('nav').innerHTML='<div class="navLabel">WORKSPACE</div>'+Object.entries(tabs).map(([k,v])=>btn(v,`go('${k}')`,k===page?'':'secondary')).join('')+btn('Logout','user=null;render()','danger');let top=`<div class="panel tools noPrint"><b>${esc(user.fullName||user.name)} · ${esc(user.role)}</b><span>වර්ෂය ${esc(db.year)}</span>${cls?select('class',allowed(),cls,'cls=this.value;render()')+select('term',[1,2,3],term,'term=Number(this.value);render()'):''}${cls?`<span>${locked(group(),term)?'Locked 🔒':'Open ●'}</span>`:''}</div>`;let body='';if(['users','teacherBulk','promotion','settings'].includes(page)){body=({users:usersPage,teacherBulk:teacherBulkPage,promotion:promotionPage,settings:settingsPage}[page])()}else if(cls){body=({dashboard,marks,report,charts,individual,meeting,attendance,students:studentsPage,subjects:subjectsPage}[page]||dashboard)()}else body=panel('පන්ති පවරා නැත','Administrator must assign a class.');$('main').innerHTML=top+body;document.body.dataset.page=page;document.body.classList.toggle('signed',!!user)}
const numeric=v=>typeof v==='number'&&Number.isFinite(v), val=(g,t,id,s)=>g.marks[t]?.[id]?.[s], fmt=n=>n==null?'—':Number(n).toFixed(1), pct=(a,b)=>b?100*a/b:null; let editable=()=>!!user&&allowed().includes(cls)&&!locked(group(),term); const norm=v=>{v=String(v??'').trim();if(!v)return undefined;if(/^ab$|^absent$/i.test(v))return 'AB';if(/^ns$|^-$|^n\/a$/i.test(v))return 'NS';let n=Number(v);if(!Number.isFinite(n)||n<0||n>100)throw Error('Invalid mark: '+v);return n};function calc(g,t,id){let a=g.subjects.map(s=>val(g,t,id,s)),n=a.filter(numeric),total=n.reduce((x,y)=>x+y,0);return {total:n.length?total:null,avg:n.length?total/n.length:null,count:n.length,pass:n.filter(x=>x>=40).length,fail:n.filter(x=>x<40).length,abs:a.filter(x=>x==='AB').length}}function ranks(g,t){let a=g.students.map(s=>({...s,...calc(g,t,s.id)})).filter(s=>s.avg!=null).sort((a,b)=>b.avg-a.avg);return Object.fromEntries(a.map((s,i)=>[s.id,a.findIndex(x=>x.avg===s.avg)+1]))}function stats(g,t,s){let a=g.students.map(x=>val(g,t,x.id,s)),n=a.filter(numeric);return {selected:a.filter(x=>numeric(x)||x==='AB').length,att:n.length,abs:a.filter(x=>x==='AB').length,fail:n.filter(x=>x<40).length,avg:n.length?n.reduce((a,b)=>a+b,0)/n.length:null,bands:[n.filter(x=>x<20).length,n.filter(x=>x>=20&&x<40).length,n.filter(x=>x>=40&&x<60).length,n.filter(x=>x>=60&&x<80).length,n.filter(x=>x>=80).length]}}function kpis(items){return `<div class="cards">${items.map(([a,b])=>`<div class="kpi">${a}<b>${b}</b></div>`).join('')}</div>`}function printBtn(){return `<div class="tools">${btn('Print / Save A4 PDF','window.print()')}</div>`}function legacyDashboard(){let g=group(),a=g.students.map(s=>calc(g,term,s.id)),n=a.filter(s=>s.avg!=null), all=allowed().map(c=>{let q=group(c),r=q.students.map(s=>calc(q,q.active,s.id)).filter(s=>s.avg!=null);return [esc(c),q.active,q.students.length,r.length,fmt(r.length?r.reduce((x,y)=>x+y.avg,0)/r.length:null),r.filter(x=>x.fail===0&&x.abs===0).length,fmt(attSummary(q).rate)]});return panel(`${cls} • වාරය ${term}`,kpis([['ළමුන්',g.students.length],['ලකුණු ඇති ළමුන්',n.length],['පන්ති සාමාන්‍යය',fmt(n.length?n.reduce((x,y)=>x+y.avg,0)/n.length:null)],['සියලු පෙනී සිටි විෂයන් සමත් / AB නැති',n.filter(x=>x.fail===0&&x.abs===0).length]])+`<p class="muted">සම්පූර්ණ විෂය තේරීම් තහවුරු නොකළහොත් සමත් තත්ත්වය තාවකාලික වේ.</p>`)+(admin()?panel('පාසල් මට්ටමේ සාරාංශය',table(['පන්තිය','වාරය','ළමුන්','ලකුණු ඇති','සාමාන්‍යය','සමත් (තාවකාලික)','පැමිණීම %'],all)):'')}
function legacyMarks(){let g=group();return panel('Excel ලකුණු ඇතුළත් කිරීම',`<p>AB = විභාගයට නොපැමිණි; NS = තෝරා නොගත් විෂය; හිස් = තහවුරු නොකළ ලකුණ. ලකුණු 0–100.</p><div class="tools">${btn('Excel template (.xlsx)','template()')}${['admin','principal'].includes(user?.role)?btn('Download All Marks','SISExport.exportAllMarks()','secondary'):''}${editable()?'<input type="file" id="upload" accept=".xlsx,.csv">'+btn('Bulk upload','importMarks()'):''}</div>${!editable()?'<p>මෙම වාරය අවසන් කර ඇත. Read only.</p>':''}`)+panel('අතින් ලකුණු ඇතුළත් කිරීම',table(['අංකය','නම',...g.subjects],g.students.map((s,i)=>[esc(s.id),esc(s.name),...g.subjects.map((sub,j)=>`<input ${editable()?'':'disabled'} value="${esc(val(g,term,s.id,sub)??'')}" onchange="setMark(${i},${j},this)">`)])))}function setMark(i,j,el){if(!editable())return;let g=group();try{let v=norm(el.value),row=g.marks[term][g.students[i].id]??={};if(v===undefined)delete row[g.subjects[j]];else row[g.subjects[j]]=v;save();refreshLive()}catch(e){alert(e.message);el.value=val(g,term,g.students[i].id,g.subjects[j])??''}}
function legacyReport(){let g=group(),r=ranks(g,term);return panel(`${cls} | ${db.year} | වාරය ${term} – ලකුණු වාර්තාව`,printBtn()+table(['අංකය','නම',...g.subjects,'මුළු','සාමාන්‍ය','ස්ථානය','සමත්','අසමත්'],g.students.map(s=>{let x=calc(g,term,s.id);return [esc(s.id),esc(s.name),...g.subjects.map(sub=>{let v=val(g,term,s.id,sub);return `<span class="${numeric(v)&&v<40?'warn':''}">${esc(v??'—')}</span>`}),x.total??'—',fmt(x.avg),r[s.id]??'—',x.pass,x.fail]}))+`<h3>විෂය සාරාංශය</h3>`+table(['විෂය','තහවුරු කළ තේරීම්','පෙනී සිටි','AB','40 ට අඩු','40 ට අඩු %','සාමාන්‍යය'],g.subjects.map(s=>{let x=stats(g,term,s);return [esc(s),x.selected,x.att,x.abs,x.fail,fmt(pct(x.fail,x.att)),fmt(x.avg)]}))+`<p class="muted">සාමාන්‍යය = ලබාගත් ලකුණු / පෙනී සිටි විෂය ගණන. ස්ථානය සාමාන්‍යය අනුව; සමාන ලකුණු සඳහා සමාන ස්ථාන. අසමත් % = 40 ට අඩු / පෙනී සිටි × 100.</p>`)}
const colors=['#a52b48','#e08232','#7794b5','#218caa','#19794e'],bandNames=['දුර්වල 0–19','අවදානම් 20–39','සාමාන්‍ය 40–59','හොඳ 60–79','දක්ෂ 80–100'];function legacyCharts(){let g=group();return panel(`${cls} | වාරය ${term} – විෂය කාර්ය සාධනය`,printBtn()+`<div class="tools">${bandNames.map((x,i)=>`<span style="color:${colors[i]}">■ ${x}</span>`).join('')}</div>`+table(['විෂය','ලකුණු ව්‍යාප්තිය',...bandNames,'40+ %','පෙර වාරයට වෙනස'],g.subjects.map(s=>{let x=stats(g,term,s),p=term>1?stats(g,term-1,s):null;return [esc(s),`<div class="bar">${x.bands.map((n,i)=>n?`<span style="width:${100*n/x.att}%;background:${colors[i]}">${n}</span>`:'').join('')}</div>`,...x.bands,fmt(pct(x.att-x.fail,x.att)),fmt(p&&p.avg!=null&&x.avg!=null?x.avg-p.avg:null)]})))}
let selectedStudent='';function individual(){let g=group();if(!g.students.length)return panel('ළමා වාර්තා','ළමුන් ඇතුළත් කරන්න.');let s=g.students.find(s=>s.id===selectedStudent)||g.students[0];selectedStudent=s.id;let x=calc(g,term,s.id),a=attendanceStudent(g,s.id),strong=g.subjects.filter(q=>numeric(val(g,term,s.id,q))&&val(g,term,s.id,q)>=60),weak=g.subjects.filter(q=>numeric(val(g,term,s.id,q))&&val(g,term,s.id,q)<40);return panel(`${esc(s.name)} | ${cls} | ${db.year}`,`<div class="tools"><select onchange="selectedStudent=this.value;render()">${g.students.map(q=>`<option value="${esc(q.id)}" ${q.id===s.id?'selected':''}>${esc(q.name)}</option>`).join('')}</select>${btn('Save PDF / Print','window.print()')}</div>`+kpis([['සාමාන්‍යය',fmt(x.avg)],['ස්ථානය',ranks(g,term)[s.id]??'—'],['සමත් / අසමත්',`${x.pass} / ${x.fail}`],['පැමිණීම %',fmt(a.rate)]])+table(['විෂය',...Array.from({length:term},(_,i)=>`වාරය ${i+1}`),'වෙනස','තත්ත්වය'],g.subjects.map(q=>{let v=val(g,term,s.id,q),p=val(g,term-1,s.id,q);return [esc(q),...Array.from({length:term},(_,i)=>esc(val(g,i+1,s.id,q)??'—')),fmt(numeric(v)&&numeric(p)?v-p:null),numeric(v)?(v>=40?'සමත්':'අසමත්'):esc(v??'Pending')]}))+`<h3>ශක්තිමත් විෂයන්</h3><p>${esc(strong.join(', ')||'—')}</p><h3>වැඩිදියුණු කළ යුතු විෂයන්</h3><p>${esc(weak.join(', ')||'—')}</p><h3>ගුරු සටහන්</h3>${editable()?`<textarea onchange="group().notes[selectedStudent+'-'+term]=this.value;save()">${esc(g.notes[s.id+'-'+term]||'')}</textarea>`:`<p class="muted">${esc(g.notes[s.id+'-'+term]||'No teacher note.')}</p>`}<p>නිර්දේශය: ${weak.length?'දුර්වල විෂයන් සඳහා අමතර අභ්‍යාස සහ ප්‍රගති අධීක්ෂණය.':'ලකුණු හා පැමිණීම අඛණ්ඩව අධීක්ෂණය කරන්න.'}</p>`)}
function attendanceStudent(g,id){let dates=Object.keys(g.attendance).sort(),p=0,a=0;for(let d of dates){let v=g.attendance[d][id];if(v==='P')p++;if(v==='A')a++}return {p,a,rate:pct(p,p+a)}}function attSummary(g){let a=g.students.map(s=>attendanceStudent(g,s.id)),p=a.reduce((n,x)=>n+x.p,0),abs=a.reduce((n,x)=>n+x.a,0);return {rate:pct(p,p+abs)}}let attDate=new Date().toISOString().slice(0,10);function attendance(){let g=group(),days=Object.keys(g.attendance).sort(),months=[...new Set(days.map(d=>d.slice(0,7)))],week=d=>{let x=new Date(d+'T12:00:00');x.setDate(x.getDate()-((x.getDay()+6)%7));return x.toISOString().slice(0,10)},weeks=[...new Set(days.map(week))],a=g.students.map(s=>({...s,...attendanceStudent(g,s.id)})),rank=a.filter(s=>s.rate!=null).sort((a,b)=>b.rate-a.rate);return panel('දෛනික පැමිණීම',`<div class="tools"><input type="date" value="${attDate}" onchange="attDate=this.value;render()">${btn('සියල්ල පැමිණි','allPresent()')}${btn('Print / PDF','window.print()')}</div><div class="noPrint">${table(['අංකය','නම','පැමිණීම'],g.students.map((s,i)=>[esc(s.id),esc(s.name),select('a'+i,['','P','A'],g.attendance[attDate]?.[s.id]||'',`setAttendance(${i},this.value)`)]))}</div>`)+panel(`${cls} | ${db.year} – වාර්ෂික පැමිණීම`,kpis([['පැමිණීම %',fmt(attSummary(g).rate)],['වැඩිම',rank.length?esc(rank[0].name)+' '+fmt(rank[0].rate)+'%':'—'],['අඩුම',rank.length?esc(rank.at(-1).name)+' '+fmt(rank.at(-1).rate)+'%':'—']])+table(['අංකය','නම',...months,'P','A','%'],a.map(s=>[esc(s.id),esc(s.name),...months.map(m=>period(g,s.id,days.filter(d=>d.startsWith(m)))),s.p,s.a,fmt(s.rate)]))+`<h3>සති වාර්තාව (සතිය ආරම්භ වන දිනය)</h3>`+table(['අංකය','නම',...weeks],a.map(s=>[esc(s.id),esc(s.name),...weeks.map(w=>period(g,s.id,days.filter(d=>week(d)===w)))]))+`<p>P = පැමිණි; A = නොපැමිණි; හිස් දින ගණනය නොවේ. සති/මාස වාර්තාව = පැමිණි / සටහන් කළ දින.</p>`)}function period(g,id,days){let v=days.map(d=>g.attendance[d][id]),p=v.filter(x=>x==='P').length,a=v.filter(x=>x==='A').length;return `${p}/${p+a}`}function setAttendance(i,v){let g=group();if(!attDate.startsWith(String(db.year)+'-')){alert('Select date in academic year');render();return}let r=g.attendance[attDate]??={};if(v)r[g.students[i].id]=v;else delete r[g.students[i].id];save();render()}function allPresent(){if(!attDate.startsWith(String(db.year)+'-'))return alert('Select date in academic year');if(!confirm('Mark all students present?'))return;let g=group();g.attendance[attDate]=Object.fromEntries(g.students.map(s=>[s.id,'P']));save();render()}
function studentsPage(){let g=group();return panel('ළමුන් ඇතුළත් කිරීම',`<div class="tools"><input id="sid" placeholder="Admission number"><input id="sname" placeholder="Student name">${btn('එකතු කරන්න','addStudent()')}</div>`+table(['අංකය','නම','ක්‍රියා'],g.students.map((s,i)=>[esc(s.id),esc(s.name),btn('Edit',`editStudent(${i})`,'secondary')+(admin()?btn('Delete',`deleteStudent(${i})`,'danger'):'')+` <span class="muted">${s.handover?'Prior year report available':''}</span>`]))+g.students.filter(s=>s.handover).map(s=>`<details><summary>${esc(s.name)} – පෙර වර්ෂ සාරාංශය</summary><p>${esc(s.handover)}</p></details>`).join(''))}function addStudent(){let id=$('sid').value.trim(),name=$('sname').value.trim();if(!id||!name||['__proto__','constructor','prototype'].includes(id)||group().students.some(s=>s.id===id))return alert('Unique admission number and name required');group().students.push({id,name});save();render()}function editStudent(i){let s=group().students[i],n=prompt('Student name',s.name);if(n?.trim()){s.name=n.trim();save();render()}}function deleteStudent(i){if(!admin())return;let g=group(),s=g.students[i];if(!s)return;let phrase=`DELETE STUDENT ${s.id}`,typed=prompt(`This permanently deletes ${s.name} and their marks, attendance and teacher notes for ${cls} (${db.year}).\n\nDownload a backup first.\nType exactly: ${phrase}`);if(typed!==phrase)return;if(!confirm(`Permanently delete ${s.name} (${s.id}) and all linked class records?`))return;g.students.splice(i,1);for(const t of [1,2,3])if(g.marks?.[t])delete g.marks[t][s.id];for(const d of Object.keys(g.attendance||{}))delete g.attendance[d]?.[s.id];for(const w of Object.values(g.weeklyAttendance||{}))if(w.counts)delete w.counts[s.id];for(const k of Object.keys(g.notes||{}))if(k.startsWith(`${s.id}-`))delete g.notes[k];save();render()}function subjectsPage(){let g=group();return panel('පන්තියේ විෂයන්',`<div class="tools"><input id="sub" placeholder="Subject name">${btn('විෂය එකතු කරන්න','addSubject()')}</div>`+table(['විෂය','ක්‍රියා'],g.subjects.map((s,i)=>[esc(s),btn('Remove',`removeSubject(${i})`,'danger')])))}function addSubject(){let s=$('sub').value.trim();if(!s||['__proto__','constructor','prototype'].includes(s)||group().subjects.includes(s))return alert('Unique subject required');group().subjects.push(s);save();render()}function removeSubject(i){let g=group(),s=g.subjects[i];if(Object.values(g.marks).some(t=>Object.values(t).some(r=>r[s]!==undefined)))return alert('Cannot remove subject with historical marks');if(confirm('Remove subject?')){g.subjects.splice(i,1);save();render()}}
function usersPage(){if(!admin())return '';return panel('ගුරුවරුන් හා ගිණුම්',`<div class="tools"><input id="newuser" placeholder="Username"><input id="newpass" type="password" placeholder="Password">${select('role',['teacher','assistant','admin'],'teacher')}</div><div class="tools">${classes.map(c=>`<label><input type="checkbox" class="assign" value="${c}">${c}</label>`).join('')}</div>${btn('Save account / assignment','addUser()')}<p class="muted">පවතින Username එකක් යොදා පැවරුම් හා මුරපදය වෙනස් කළ හැක.</p>`+table(['Username','Role','Classes'],db.users.map(u=>[esc(u.name),esc(u.role),esc(u.classes.join(', '))])))}function addUser(){if(!['admin','principal'].includes(user?.role))return alert('Only Admin or Principal can manage staff accounts.');let name=$('newuser')?.value.trim()||'',pass=$('newpass')?.value||'',role=$('role')?.value||'',cs=[...document.querySelectorAll('#sisAccountForm .assign:checked')].map(x=>x.value);if(!/^[a-z0-9._-]{1,48}$/i.test(name))return alert('Username must use English letters, numbers, dot, underscore or hyphen.');if(pass.length<6)return alert('Password must contain at least 6 characters.');if(name.toLowerCase()===String(user.name||'').toLowerCase())return alert('Use Settings to change your own password.');if(role==='class_teacher'&&!cs.length)return alert('Assign at least one class to a Class Teacher.');if(user.role==='principal'&&role==='admin')return alert('Only an Administrator can create an Administrator account.');const existing=db.users.find(x=>String(x.name||'').toLowerCase()===name.toLowerCase());if(existing&&!confirm('Update existing account?'))return;const record={name,pass,role,classes:cs,fullName:$('newfull')?.value.trim()||name,staffId:$('newstaff')?.value.trim()||'',phone:$('newphone')?.value.trim()||'',email:$('newemail')?.value.trim()||'',designation:$('newdesignation')?.value.trim()||'',subjects:($('newsubjects')?.value||'').split(/[;,|]+/).map(x=>x.trim()).filter(Boolean),address:$('newaddress')?.value.trim()||'',staffCategory:$('newstaffcategory')?.value||'unclassified'};if(existing)Object.assign(existing,record);else(db.users||=[]).push(record);save();const form=$('sisAccountForm');form?.reset();document.querySelectorAll('#sisAccountForm .assign').forEach(x=>x.checked=false);const status=$('cloudStatus');if(status){status.textContent='Local mode: this account is saved on this device only.';status.className='cloudStatus local'}render()}
const SIS_APP_VERSION = document.querySelector('meta[name="sis-version"]')?.content || '4.3.0';
const SIS_GITHUB_REPOSITORY = 'eregoda89/siddhartha-school-online';
const SIS_ANDROID_PACKAGE = 'lk.school.siddhartha.online';
const SIS_IOS_BUNDLE_ID = 'lk.school.siddhartha.online';

function sisCompareVersions(a, b) {
  const aa = String(a || '0').split('.').map(x => Number.parseInt(x, 10) || 0);
  const bb = String(b || '0').split('.').map(x => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(aa.length, bb.length); i += 1) {
    const difference = (aa[i] || 0) - (bb[i] || 0);
    if (difference) return difference > 0 ? 1 : -1;
  }
  return 0;
}

function sisUpdateStatus(message, kind = 'info') {
  const el = $('sisUpdateStatus');
  if (!el) return;
  el.textContent = message;
  el.className = `sis-update-status ${kind}`;
}

function sisUpdateCenterHtml() {
  const platform = window.SISDesktop ? 'Windows Desktop'
    : window.Capacitor?.getPlatform?.() === 'android' ? 'Android'
    : window.Capacitor?.getPlatform?.() === 'ios' ? 'iOS'
    : 'Web / PWA';
  return `<section class="panel sis-update-panel">
    <div class="sectionHead"><div><h3>යාවත්කාලීන මධ්‍යස්ථානය · Update Center</h3><p>Installed version: <b>${esc(SIS_APP_VERSION)}</b> · Platform: <b>${esc(platform)}</b></p></div><span class="badge">SIS Updates</span></div>
    <p>අලුත් Version තිබේදැයි පරීක්ෂා කර Download කරන්න. ඔබගේ පාසල් දත්ත මකා නොදමා දැනට ස්ථාපිත App එකම යාවත්කාලීන වේ.</p>
    <div class="tools"><button onclick="sisCheckForUpdates({manual:true})">Check for Updates</button><button class="secondary" onclick="sisCheckForUpdates({manual:true,storeOnly:true})">Store Update</button></div>
    <div id="sisUpdateStatus" class="sis-update-status" role="status" aria-live="polite">Automatic update check runs when the app starts. You can also check manually here.</div>
    <p class="muted">Android: Google Play in-app update / Live Update. Windows: automatic GitHub Release update. iOS: App Store update. Web: Service Worker update.</p>
  </section>`;
}

async function sisCheckAndroidStoreUpdate(options = {}) {
  const native = window.SchoolNative;
  if (!native?.AppUpdate) return { message: 'Android update component is not available in this build.' };
  const info = await native.AppUpdate.getAppUpdateInfo();
  if (info.updateAvailability !== native.AppUpdateAvailability.UPDATE_AVAILABLE) {
    return { message: 'Google Play Store තුළ අලුත් Android App update එකක් නැහැ.' };
  }
  const available = info.availableVersionName || info.availableVersionCode || info.availableVersion || 'new version';
  if (info.installStatus === native.FlexibleUpdateInstallStatus.DOWNLOADED) {
    if (confirm(`SIS ${available} update එක download කර අවසන්. දැන් Install කර App එක නැවත ආරම්භ කරන්නද?`)) {
      await native.AppUpdate.completeFlexibleUpdate();
      return { message: 'Update installation started.' };
    }
    return { message: `SIS ${available} update එක Install කිරීමට සූදානම්. පසුව නැවත උත්සාහ කරන්න.` };
  }
  if (info.updatePriority >= 4 && info.immediateUpdateAllowed) {
    if (!options.automatic || confirm(`වැදගත් SIS ${available} update එකක් තිබේ. දැන් update කරමුද?`)) {
      await native.AppUpdate.performImmediateUpdate();
      return { message: 'Google Play immediate update started.' };
    }
    return { message: `SIS ${available} update එක පසුව Install කළ හැක.` };
  }
  if (info.flexibleUpdateAllowed) {
    if (!options.automatic || confirm(`SIS ${available} update එකක් තිබේ. Download කිරීම ආරම්භ කරමුද? ඔබට Download වන අතරතුර App එක භාවිතා කළ හැක.`)) {
      let listener;
      listener = await native.AppUpdate.addListener('onFlexibleUpdateStateChange', async state => {
        if (state.installStatus === native.FlexibleUpdateInstallStatus.DOWNLOADED) {
          await listener?.remove?.();
          if (confirm(`SIS ${available} update එක download කර අවසන්. Install කිරීමට App එක restart කරන්නද?`)) {
            await native.AppUpdate.completeFlexibleUpdate();
          } else {
            sisUpdateStatus(`SIS ${available} update එක Install කිරීමට සූදානම්.`, 'success');
          }
        }
      });
      await native.AppUpdate.startFlexibleUpdate();
      return { message: `SIS ${available} update එක background එකේ download වෙමින් පවතී.` };
    }
    return { message: `SIS ${available} update එක පසුව Download කළ හැක.` };
  }
  return { message: `SIS ${available} update එක Play Store එකෙන් ලබාගන්න.`, store: true };
}

async function sisCheckIOSStoreUpdate(options = {}) {
  const native = window.SchoolNative;
  if (!native?.AppUpdate) return { message: 'iOS update component is not available in this build.' };
  const info = await native.AppUpdate.getAppUpdateInfo({ country: 'LK' });
  const availableVersion = info.availableVersionName || info.availableVersion || '';
  const currentVersion = info.currentVersionName || info.currentVersion || SIS_APP_VERSION;
  if (!availableVersion || sisCompareVersions(availableVersion, currentVersion) <= 0) {
    return { message: 'App Store තුළ අලුත් iOS App update එකක් හඳුනාගත්තේ නැහැ. iOS Automatic App Updates ඔබගේ App Store Settings මඟින් පාලනය වේ.' };
  }
  const lookupUrl = `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(SIS_IOS_BUNDLE_ID)}&country=lk`;
  const response = await fetch(lookupUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not check the App Store listing.');
  const lookup = await response.json();
  const listing = lookup.results?.[0];
  if (!listing?.trackId) {
    return { message: `iOS update ${availableVersion} is reported, but the App Store listing is not available yet. Publish the iOS app first.` };
  }
  if (!options.automatic || confirm(`SIS iOS ${availableVersion} update එක App Store එකෙන් ලබාගත හැක. App Store විවෘත කරන්නද?`)) {
    await native.AppUpdate.openAppStore({ appId: String(listing.trackId) });
  }
  return { message: `App Store version ${availableVersion} is available.` };
}

async function sisCheckMobileLiveUpdate(options = {}) {
  const live = window.SchoolNative?.LiveUpdate;
  if (!live || !window.Capacitor?.isNativePlatform?.()) return { message: 'Mobile Live Update is not available on this platform.' };
  await window.SchoolNative.liveUpdateReady;
  const releaseResponse = await fetch(`https://api.github.com/repos/${SIS_GITHUB_REPOSITORY}/releases/latest`, {
    cache: 'no-store', headers: { Accept: 'application/vnd.github+json' }
  });
  if (!releaseResponse.ok) throw new Error('Could not contact the SIS update server.');
  const release = await releaseResponse.json();
  const manifestAsset = (release.assets || []).find(asset => asset.name === 'sis-live-update.json');
  if (!manifestAsset) return { message: 'No mobile Live Update package has been published yet.' };
  const manifestResponse = await fetch(manifestAsset.browser_download_url, { cache: 'no-store' });
  if (!manifestResponse.ok) throw new Error('Could not download the SIS update information.');
  const manifest = await manifestResponse.json();
  const nativeVersion = await live.getVersionName();
  const currentBundle = await live.getCurrentBundle();
  const activeVersion = currentBundle.bundleId || nativeVersion;
  if (sisCompareVersions(nativeVersion, manifest.minimumNativeVersion || nativeVersion) < 0) {
    return { message: `This update needs native SIS ${manifest.minimumNativeVersion} or newer. Update the app through its store first.` };
  }
  if (sisCompareVersions(manifest.version, activeVersion) <= 0) {
    return { message: 'Android/iOS app files are up to date.' };
  }
  const downloaded = await live.getBundles();
  if (!(downloaded.bundleIds || []).includes(manifest.bundleId)) {
    await live.downloadBundle({
      url: manifest.bundleUrl,
      bundleId: manifest.bundleId,
      checksum: manifest.checksum
    });
  }
  await live.setNextBundle({ bundleId: manifest.bundleId });
  return { message: `SIS ${manifest.version} update package downloaded. It will apply the next time you close and reopen the app.`, ready: true };
}

async function sisCheckWebUpdate() {
  if (!('serviceWorker' in navigator)) return { message: 'This browser does not support automatic web updates.' };
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return { message: 'Web update service is not registered yet.' };
  await registration.update();
  if (registration.waiting) {
    if (confirm('නව SIS Web Update එකක් සූදානම්. දැන් Refresh කරමුද?')) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      return { message: 'New web update is applying. The page will refresh.' };
    }
    return { message: 'New web update is ready. Refresh the page when convenient.' };
  }
  return { message: 'Web app එකේ නව Update එකක් දැනට හමු නොවීය. Browser එක පසුවත් update පරීක්ෂා කරයි.' };
}

async function sisCheckForUpdates(options = {}) {
  const manual = !!options.manual;
  sisUpdateStatus('යාවත්කාලීන තිබේදැයි පරීක්ෂා කරමින්…', 'loading');
  try {
    if (window.SISDesktop) {
      const result = await window.SISDesktop.checkForUpdates();
      const message = result?.status === 'unsupported'
        ? 'Windows Auto Update භාවිතා කිරීමට Packaged Windows App එක විවෘත කරන්න.'
        : 'Windows Update Check ආරම්භ විය. Update එක තිබේ නම් background එකේ download වේ.';
      sisUpdateStatus(message, 'success');
      return;
    }
    const platform = window.Capacitor?.getPlatform?.() || 'web';
    if (platform === 'android') {
      let storeResult = { message: '' };
      if (!options.storeOnly) {
        try { storeResult = await sisCheckMobileLiveUpdate(options); }
        catch (error) { storeResult = { message: `Live Update: ${error.message}` }; }
      }
      let nativeResult = { message: '' };
      try { nativeResult = await sisCheckAndroidStoreUpdate(options); }
      catch (error) { nativeResult = { message: `Play Store update check unavailable (App must be installed from Google Play): ${error.message}` }; }
      sisUpdateStatus([storeResult.message, nativeResult.message].filter(Boolean).join(' '), 'success');
      return;
    }
    if (platform === 'ios') {
      let liveResult = { message: '' };
      if (!options.storeOnly) {
        try { liveResult = await sisCheckMobileLiveUpdate(options); }
        catch (error) { liveResult = { message: `Live Update: ${error.message}` }; }
      }
      let storeResult = { message: '' };
      try { storeResult = await sisCheckIOSStoreUpdate(options); }
      catch (error) { storeResult = { message: `App Store update check unavailable: ${error.message}` }; }
      sisUpdateStatus([liveResult.message, storeResult.message].filter(Boolean).join(' '), 'success');
      return;
    }
    const webResult = await sisCheckWebUpdate();
    sisUpdateStatus(webResult.message, 'success');
  } catch (error) {
    sisUpdateStatus(`Update check failed: ${error.message}`, 'error');
  }
}

window.sisCheckForUpdates = sisCheckForUpdates;
window.sisAutoCheckUpdates = async function () {
  if (window.SISDesktop) return; // Windows updater checks in the Electron main process.
  const platform = window.Capacitor?.getPlatform?.() || 'web';
  if (platform === 'android' || platform === 'ios') {
    await sisCheckForUpdates({ automatic: true, silent: true });
  }
};

function settingsPage(){return panel('Settings & data management',`${sisUpdateCenterHtml()}<div class="tools">${btn('Change password','changePass()')}${admin()?btn('Connect data folder','connectFolder()')+btn('Download backup','backup()'):' '}</div>${admin()?`<div class="tools"><input id="restore" type="file" accept=".json">${btn('Restore backup','restoreFile()','danger')}</div><div class="tools"><input id="year" type="number" min="2000" max="2100" value="${db.year}">${btn('Open academic year','switchYear()')}</div>${termSettings()}<section class="dangerZone"><h3>දත්ත මකා දැමීම · Data deletion</h3><p><b>අවවාදයයි:</b> මකා දැමූ දත්ත නැවත ලබාගත නොහැක. මුලින්ම <b>Download backup</b> කර ආරක්ෂිත ස්ථානයක තබාගන්න. පහත ක්‍රියා admin සඳහා පමණි.</p><div class="dangerGrid"><div class="dangerItem"><b>තෝරාගත් වාරයේ ලකුණු පමණක්</b><p>${esc(cls)} · ${db.year} · Term ${term}. සිසුන්, පැමිණීම සහ අනෙකුත් වාරවල ලකුණු ඉතිරි වේ.</p>${btn('Delete term marks','deleteCurrentTermMarks()','danger')}</div><div class="dangerItem"><b>තෝරාගත් පන්තියේ සියලු දත්ත</b><p>${esc(cls)} · ${db.year}. සිසුන්, වාර 3ක ලකුණු, පැමිණීම සහ සටහන් මැකේ.</p>${btn('Delete class data','deleteSelectedClassData()','danger')}</div><div class="dangerItem"><b>තෝරාගත් අධ්‍යයන වර්ෂය</b><p>${db.year} වර්ෂයේ සියලු පන්ති සහ අධ්‍යයන දත්ත මැකේ.</p>${btn('Delete this year','deleteSelectedYearData()','danger')}</div><div class="dangerItem"><b>සියලු අධ්‍යයන දත්ත</b><p>සියලු වර්ෂවල සිසුන්, ලකුණු, පැමිණීම සහ පන්ති දත්ත මැකේ. Admin සහ ගුරු ගිණුම් ඉතිරි වේ.</p>${btn('Delete all academic data','deleteAllAcademicData()','danger')}</div></div><p class="dangerFoot">මෙම බොත්තම් භාවිතයට පෙර ඔබෙන් නිශ්චිත තහවුරු වචනයක් ඉල්ලා සිටින අතර දෙවන තහවුරු කිරීමක්ද පෙන්වයි. ගිණුම් මකා නොදමයි.</p></section>`:''}<p>Offline local storage. Chrome/Edge folder connection saves school-data.json in selected folder. Reconnect after moving to another computer. JSON backup includes all personal information; store securely. Local account controls are not encryption.</p>`)}
function deletionApproved(action,phrase){if(!admin())return false;const typed=prompt(`${action}\n\nThis cannot be undone. Download a backup first.\nType exactly: ${phrase}`);if(typed!==phrase)return false;return confirm(`${action}\n\nPermanently delete this data?`)}function deleteCurrentTermMarks(){if(!admin())return;const g=db.years?.[db.year]?.classes?.[cls];if(!g)return alert('No data found for this class and year.');const phrase=`DELETE ${cls} T${term} ${db.year}`;if(!deletionApproved(`Delete all marks for ${cls}, ${db.year}, Term ${term}`,phrase))return;g.marks??={};g.marks[term]={};for(const k of Object.keys(g.notes||{}))if(k.endsWith(`-${term}`))delete g.notes[k];save();render();alert('Selected term marks deleted.')}function deleteSelectedClassData(){if(!admin())return;const classesForYear=db.years?.[db.year]?.classes;if(!classesForYear?.[cls])return alert('No data found for this class and year.');const phrase=`DELETE CLASS ${cls} ${db.year}`;if(!deletionApproved(`Delete all data in ${cls} for ${db.year}`,phrase))return;delete classesForYear[cls];save();render();alert('Selected class data deleted.')}function deleteSelectedYearData(){if(!admin())return;if(!db.years?.[db.year])return alert('No data found for this academic year.');const phrase=`DELETE YEAR ${db.year}`;if(!deletionApproved(`Delete all academic data for ${db.year}`,phrase))return;delete db.years[db.year];save();render();alert('Selected academic year data deleted.')}function deleteAllAcademicData(){if(!admin())return;if(!Object.keys(db.years||{}).length)return alert('No academic data found.');if(!deletionApproved('Delete all academic data from every year','DELETE ALL ACADEMIC DATA'))return;db.years={};save();render();alert('All academic data deleted. User accounts have been preserved.')}function changePass(){let old=prompt('Current password');if(old!==user.pass)return alert('Incorrect password');let p=prompt('New password (6+ characters)');if(p?.length>=6){user.pass=p;save();alert('Saved')}}async function restoreFile(){if(!admin())return;try{let f=$('restore').files[0];if(!f)return;let d=JSON.parse(await f.text());if(confirm('Replace all current school data?'))restoreData(d)}catch(e){alert(e.message)}}function switchYear(){if(!['admin','principal'].includes(user?.role))return;let y=Number($('year').value);if(y<2000||y>2100||!Number.isInteger(y))return;db.year=y;term=1;save();render()}function nextTerm(){if(!['admin','principal'].includes(user?.role))return;const current=Number(term);if(![1,2,3].includes(current))return alert('Choose a valid term.');const range=year().termDates?.[current];if(!range?.start||!range?.end)return alert('Set the official start and end dates for Term '+current+' in Academic Calendar before locking it.');const unlocked=classes.filter(className=>!locked(group(className),current));if(!unlocked.length)return alert('Term '+current+' is already locked for every class.');if(!confirm('Close and LOCK Term '+current+' for ALL '+classes.length+' classes? Marks and attendance in this term will become read-only.'))return;classes.forEach(className=>{const g=group(className);g.locks ||= {};g.locks[current]=true;g.active=Math.max(Number(g.active)||1,Math.min(3,current+1));});db.termLockHistory ||= [];db.termLockHistory.push({year:db.year,action:'LOCK',term:current,className:'ALL',at:new Date().toISOString(),by:user?.fullName||user?.name||'Principal/Admin',reason:'Closed and locked for all classes'});if(current<3)term=current+1;save();render();if(current===3)alert('Term 3 is now locked. The academic year is complete; open the next academic year when ready.')}
function promotionPage(){if(!['admin','principal'].includes(user?.role))return '';return panel('වාර්ෂික ශ්‍රේණි උසස් කිරීම',`<p>දැනට තෝරා ඇති ${cls} පන්තියේ ළමුන් ඊළඟ වර්ෂයේ තෝරාගත් පන්තියට යැවීම. පැරණි වාර්තා වෙනස් නොවේ.</p><div class="tools">${select('dest',classes,classes.find(c=>parseInt(c)===parseInt(cls)+1)||classes[0])}${btn('Promote selected students','promote()')}</div>`+table(['තෝරන්න','නම','අංකය'],group().students.map((s,i)=>[`<input type="checkbox" class="promote" value="${i}" checked>`,esc(s.name),esc(s.id)])))}function promote(){if(!['admin','principal'].includes(user?.role))return;let g=group(),dest=$('dest').value,ids=[...document.querySelectorAll('.promote:checked')].map(x=>Number(x.value));if(parseInt(dest)!==parseInt(cls)+1)return alert('Destination must be next grade');if(!confirm(`Promote ${ids.length} students to ${dest} in ${db.year+1}?`))return;let y=db.years[db.year+1]??={classes:{}},q=y.classes[dest]??={subjects:parseInt(dest)<=9?[...subjects]:[],students:[],marks:{1:{},2:{},3:{}},attendance:{},active:1,notes:{}};for(let i of ids){let s=g.students[i];if(q.students.some(x=>x.id===s.id))continue;let x=calc(g,3,s.id),a=attendanceStudent(g,s.id);q.students.push({id:s.id,name:s.name,handover:`${db.year} ${cls} | Term averages: ${[1,2,3].map(t=>fmt(calc(g,t,s.id).avg)).join(' / ')} | Term 3 rank: ${ranks(g,3)[s.id]??'—'} | Pass/fail: ${x.pass}/${x.fail} | Attendance: ${fmt(a.rate)}% | Weak: ${g.subjects.filter(z=>numeric(val(g,3,s.id,z))&&val(g,3,s.id,z)<40).join(', ')} | Notes: ${[1,2,3].map(t=>g.notes[s.id+'-'+t]||'').join(' / ')}`})}save();alert('Promotion saved. Open next year in Settings.');render()}
const xmlEsc=s=>esc(s), colName=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};async function template(){let g=group(),rows=[['Admission No','Name',...g.subjects],...g.students.map(s=>[s.id,s.name,...g.subjects.map(q=>val(g,term,s.id,q)??'')])],z=new JSZip();z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');z.file('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Marks" sheetId="1" r:id="rId1"/></sheets></workbook>');z.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');z.file('xl/worksheets/sheet1.xml',`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="35" customWidth="1"/><col min="3" max="${Math.max(3,rows[0].length)}" width="15" customWidth="1"/></cols><sheetData>${rows.map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>`<c r="${colName(j)}${i+1}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`);download(`${db.year}-${cls}-Term${term}.xlsx`,await z.generateAsync({type:'blob'}))}
async function readRows(f){if(f.name.toLowerCase().endsWith('.csv')){let t=(await f.text()).replace(/^\uFEFF/,'');let rows=[],row=[],cell='',quote=false;for(let i=0;i<t.length;i++){let c=t[i];if(c==='"'){if(quote&&t[i+1]==='"'){cell+='"';i++}else quote=!quote}else if(!quote&&c===','){row.push(cell);cell=''}else if(!quote&&c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}else cell+=c}if(cell||row.length){row.push(cell);rows.push(row)}return rows}let z=await JSZip.loadAsync(await f.arrayBuffer()),parser=new DOMParser(),parse=async path=>parser.parseFromString(await z.file(path).async('string'),'application/xml'),ss=z.file('xl/sharedStrings.xml')?Array.from((await parse('xl/sharedStrings.xml')).getElementsByTagName('si')).map(x=>Array.from(x.getElementsByTagName('t')).map(n=>n.textContent).join('')):[],path=Object.keys(z.files).find(p=>/^xl\/worksheets\/sheet\d+\.xml$/.test(p));if(!path)throw Error('No worksheet');let d=await parse(path);return Array.from(d.getElementsByTagName('row')).map(r=>{let a=[];for(let c of r.getElementsByTagName('c')){let letters=c.getAttribute('r').match(/^[A-Z]+/)[0],i=[...letters].reduce((n,l)=>n*26+l.charCodeAt(0)-64,0)-1,t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0]?.textContent??'';a[i]=t==='s'?ss[Number(v)]:t==='inlineStr'?Array.from(c.getElementsByTagName('t')).map(x=>x.textContent).join(''):v}return a})}
async function importMarks(){
  if(!editable())return;
  try{
    const file=$('upload').files[0];if(!file)return alert('Choose Excel file');
    const rows=await readRows(file);
    const header=rows.findIndex(r=>/^(i\.?no|admission no|admission number)$/i.test(String(r[0]??'').trim())&&/^name$/i.test(String(r[1]??'').trim()));
    if(header<0)throw Error('Expected Admission No / I.No and Name headers');
    const g=group(),aliases={'mathamatics':'mathematics','geograhpy':'geography','sinhala literature':'sinhala lit','design technology':'design tec'},h=rows[header].map(x=>{const raw=String(x??'').trim();return aliases[raw.toLowerCase()]||raw;}),subjectHeaders=h.slice(2).filter(Boolean);
    const normalized=subjectHeaders.map(x=>x.toLowerCase()),duplicates=normalized.filter((x,k)=>normalized.indexOf(x)!==k);
    if(duplicates.length)throw Error('Duplicate subject column: '+duplicates[0]);
    const unknown=subjectHeaders.filter(x=>!g.subjects.some(s=>s.toLowerCase()===x.toLowerCase()));
    if(unknown.length)throw Error('Unknown subject column(s) for '+cls+': '+unknown.join(', ')+'. Download the current class template and use its subject headings.');
    const cols=g.subjects.map(s=>h.findIndex(x=>x.toLowerCase()===s.toLowerCase()));
    if(!cols.some(x=>x>=0))throw Error('No matching subject columns. Configure subjects first.');
    const pending=[],seen=new Set();
    for(let rowIndex=header+1;rowIndex<rows.length;rowIndex++){
      const row=rows[rowIndex],id=String(row[0]??'').trim(),name=String(row[1]??'').trim();
      if(!id||!name)continue;
      if(['__proto__','constructor','prototype'].includes(id)||seen.has(id))throw Error('Duplicate or invalid ID: '+id);
      seen.add(id);
      const duplicateOtherClass=Object.entries(year().classes||{}).some(([className,classData])=>className!==cls&&(classData.students||[]).some(s=>String(s.id)===id));
      if(duplicateOtherClass)throw Error('Admission number '+id+' already exists in another class.');
      const marks={};
      cols.forEach((col,index)=>{
        if(col<0)return;
        const raw=row[col],value=norm(raw);
        if(String(raw??'').trim()!==''&&value===undefined)throw Error('Invalid mark for '+id+' / '+g.subjects[index]+' at Excel row '+(rowIndex+1));
        if(value!==undefined)marks[g.subjects[index]]=value;
      });
      pending.push({id,name,marks});
    }
    if(!pending.length)throw Error('No student rows');
    if(!confirm('Import '+pending.length+' students into '+cls+', term '+term+'? Existing marks in nonblank cells will be replaced. Blank cells are ignored.'))return;
    for(const item of pending){
      if(!g.students.some(s=>s.id===item.id))g.students.push({id:item.id,name:item.name});
      g.marks[term][item.id]={...g.marks[term][item.id],...item.marks};
    }
    save();render();alert('Imported '+pending.length+' students successfully.');
  }catch(error){alert('Import failed: '+error.message);}
}
