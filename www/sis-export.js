/* SIS 4.2.0 document preview, Excel export and A4 print centre. */
(function (root) {
  'use strict';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const xmlEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function columnName(index) { let value=''; for(index++;index;index=Math.floor((index-1)/26)) value=String.fromCharCode(65+(index-1)%26)+value; return value; }
  function safeSheetName(value,used=new Set()) { const base=String(value||'Report').replace(/[\[\]:*?\/\\]/g,'_').trim().slice(0,31)||'Report';let name=base,counter=2;while(used.has(name.toLowerCase())){const suffix=' '+counter++;name=base.slice(0,31-suffix.length)+suffix;}used.add(name.toLowerCase());return name; }
  function buildWorkbookParts(sheets) {
    if(!Array.isArray(sheets)||!sheets.length)throw new Error('There is no report data to export.');
    const used=new Set(),clean=sheets.map((sheet,index)=>({name:safeSheetName(sheet.name||'Report '+(index+1),used),rows:Array.isArray(sheet.rows)?sheet.rows:[]}));
    const overrides=clean.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('');
    const workbookSheets=clean.map((sheet,i)=>'<sheet name="'+xmlEscape(sheet.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('');
    const relationships=clean.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('');
    const parts={
      '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+overrides+'</Types>',
      '_rels/.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+workbookSheets+'</sheets></workbook>',
      'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships+'</Relationships>'
    };
    clean.forEach((sheet,si)=>{const rows=sheet.rows.map((row,ri)=>'<row r="'+(ri+1)+'">'+(Array.isArray(row)?row:[row]).map((value,ci)=>{if(value===null||value===undefined||value==='')return '';const ref=columnName(ci)+(ri+1);if(typeof value==='number'&&Number.isFinite(value))return '<c r="'+ref+'"><v>'+value+'</v></c>';if(typeof value==='boolean')return '<c r="'+ref+'" t="b"><v>'+(value?'1':'0')+'</v></c>';return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEscape(value)+'</t></is></c>';}).join('')+'</row>').join('');parts['xl/worksheets/sheet'+(si+1)+'.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows+'</sheetData></worksheet>';});
    return parts;
  }
  function cleanClone(element) {
    const clone=element.cloneNode(true);
    clone.querySelectorAll('#sisExportToolbar,#sisPrintHeader,.sis-topbar,.cloudStatus,.noPrint,.tools,button,script,style').forEach(node=>node.remove());
    clone.querySelectorAll('input,select,textarea').forEach(node=>{let value='';if(node.tagName==='SELECT')value=node.selectedOptions?.[0]?.textContent||'';else if(node.type==='checkbox')value=node.checked?'Yes':'No';else value=node.value||node.textContent||'';const span=document.createElement('span');span.className='sis-print-value';span.textContent=value;node.replaceWith(span);});
    return clone;
  }
  function plainText(element){const clone=element.cloneNode(true);clone.querySelectorAll('button,.noPrint,.sis-export-toolbar,input,select,textarea,script,style').forEach(n=>n.remove());return (clone.innerText||clone.textContent||'').replace(/\s+/g,' ').trim();}
  function collectSheets(){
    const main=document.getElementById('main');if(!main)return [];
    const clone=cleanClone(main),pageTitle=(document.body?.dataset?.page||'SIS Report').replace(/([A-Z])/g,' $1');
    if(typeof page!=='undefined'&&page==='chat'&&root.SISChat)return [{name:'Staff Chat',rows:root.SISChat.exportRows()}];
    const sheets=[];
    Array.from(clone.querySelectorAll('table')).forEach((table,index)=>{const rows=Array.from(table.querySelectorAll('tr')).map(tr=>Array.from(tr.querySelectorAll('th,td')).map(cell=>(cell.innerText||cell.textContent||'').replace(/\s+/g,' ').trim())).filter(row=>row.some(v=>v!==''));if(!rows.length)return;const panel=table.closest('.panel')||table.parentElement;const heading=panel?.querySelector('h2,h3,h4')?.textContent?.trim()||pageTitle+' '+(index+1);sheets.push({name:heading,rows});});
    const stats=Array.from(clone.querySelectorAll('.metric,.kpi,.sis-stat')).map(el=>{const label=el.querySelector('small,span')?.textContent?.trim()||'';const value=el.querySelector('strong,b')?.textContent?.trim()||'';return label||value?[label,value]:null;}).filter(Boolean);
    if(stats.length)sheets.unshift({name:'Summary',rows:[['Metric','Value'],...stats]});
    if(!sheets.length){const lines=Array.from(clone.querySelectorAll('h1,h2,h3,h4,p')).map(plainText).filter(Boolean);if(lines.length)sheets.push({name:pageTitle,rows:[['Information'],...lines.map(x=>[x])]});}
    return sheets;
  }
  function fileBase(){const pageName=typeof page!=='undefined'?String(page):'report',className=typeof cls!=='undefined'?String(cls):'',year=typeof db!=='undefined'?String(db.year||''):'',date=new Date().toISOString().slice(0,10);return ('SIS-'+pageName+'-'+className+'-'+year+'-'+date).replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-|-$/g,'');}
  function setStatus(message,error){const el=document.getElementById('sisExportStatus');if(el){el.textContent=message||'';el.classList.toggle('error',!!error);}}
  async function exportCurrent(){
    try{const sheets=collectSheets();if(!sheets.length)throw new Error('This page has no report data to export.');if(typeof JSZip==='undefined')throw new Error('Excel export library is not loaded. Refresh the app and try again.');if(typeof download!=='function')throw new Error('Download service is not available.');const zip=new JSZip();Object.entries(buildWorkbookParts(sheets)).forEach(([path,content])=>zip.file(path,content));const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});if(!blob||!blob.size)throw new Error('The Excel workbook is empty.');await download(fileBase()+'.xlsx',blob,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');setStatus('Excel workbook created successfully.');return true;}catch(error){setStatus(error.message||'Excel export failed.',true);alert('Excel export failed: '+error.message);return false;}
  }
  function cloneStyles(){const links=Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(link=>'<link rel="stylesheet" href="'+xmlEscape(link.href)+'">').join('');const styles=Array.from(document.querySelectorAll('style')).map(style=>'<style>'+String(style.textContent||'').replace(/<\/style/gi,'<\\/style')+'</style>').join('');return links+styles;}
  function openPreview(contentHtml,title,orientation,options){
    const opts=options||{},deck=!!opts.deck,logo=xmlEscape(new URL('./sis-logo.png',window.location.href).href);
    const docHeader=deck?'':'<header class="sis-document-header"><img src="'+logo+'" alt=""><div><b>SIDDHARTHA CENTRAL COLLEGE – UKUWELA</b><span>'+xmlEscape(title)+'</span><small>Academic Year '+xmlEscape(typeof db!=='undefined'?db.year:'')+' · Generated '+new Date().toLocaleString()+'</small></div></header>';
    const bodyContent=deck?contentHtml:'<main id="docRoot">'+contentHtml+'</main>';
    const w=window.open('about:blank','_blank');
    if(!w){
      const modal=document.createElement('div');
      modal.id='sisDocumentPreviewModal';
      modal.className='docPreview'+(deck?' deckPrinting':'');
      modal.innerHTML='<div class="previewToolbar"><button onclick="SISExport.printModal()">Print / Save PDF</button><button class="close" onclick="SISExport.closePreview()">Close Preview</button></div>'+docHeader+bodyContent;
      document.body.appendChild(modal);
      if(opts.autoPrint)setTimeout(()=>{try{printModal();}catch(error){console.error('SIS print failed:',error);}},700);
      return modal;
    }
    const pageSize=orientation==='portrait'?'portrait':'landscape';
    const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="'+xmlEscape(window.location.href)+'"><title>'+xmlEscape(title)+'</title>'+cloneStyles()+
      '<style>body.docPreview{display:block!important;min-height:100vh;background:#edf3f9;color:#172743;padding:18px;font-family:"Nirmala UI","Iskoola Pota",system-ui,sans-serif}.previewToolbar{position:sticky;top:0;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:flex-end;background:#fff;border:1px solid #dce6f0;border-radius:10px;padding:10px;margin:0 auto 14px;max-width:1500px}.previewToolbar button{padding:9px 14px;border:0;border-radius:7px;background:#173b70;color:#fff;cursor:pointer}.previewToolbar .close{background:#e5edf7;color:#173b70}.sis-document-header{display:flex;align-items:center;gap:14px;max-width:1500px;margin:0 auto 12px;padding:12px 16px;background:#fff;border-bottom:3px solid #26b6a8}.sis-document-header img{width:58px;height:58px;object-fit:contain}.sis-document-header div{display:flex;flex-direction:column;gap:3px}.sis-document-header b{font-size:16px;color:#173b70}.sis-document-header span{font-size:14px;font-weight:700}.sis-document-header small{font-size:11px;color:#64748b}#docRoot{max-width:1500px;margin:0 auto;padding:0;background:#fff;border-radius:10px}#docRoot .panel{break-inside:auto}#docRoot .scroll,#docRoot .matrixWrap{overflow:visible!important}.sis-print-value{display:inline-block;white-space:pre-wrap;overflow-wrap:anywhere}.docPreview #printDeck{display:block!important}.docPreview .slide{margin:0 auto 10px}.docPreview .slide:last-child{page-break-after:auto}@page{size:A4 '+pageSize+';margin:8mm}@media print{body.docPreview{padding:0!important;background:#fff!important}.previewToolbar{display:none!important}.sis-document-header{margin:0 0 5mm;padding:0 0 3mm;background:#fff;box-shadow:none}#docRoot{max-width:none!important;border-radius:0}.panel{box-shadow:none!important}#docRoot .scroll,#docRoot .matrixWrap{overflow:visible!important}table{break-inside:auto}tr{break-inside:avoid}.slide{break-after:page}.slide:last-child{break-after:auto}}</style></head><body class="docPreview'+(deck?' deckPrinting':'')+'"><div class="previewToolbar"><button onclick="window.print()">Print / Save PDF</button><button class="close" onclick="window.close()">Close Preview</button></div>'+docHeader+bodyContent+'</body></html>';
    w.document.open();w.document.write(html);w.document.close();
    if(opts.autoPrint){let started=false;const trigger=()=>{if(started)return;started=true;try{w.focus();w.print();}catch(error){console.error('SIS print failed:',error);}};w.addEventListener('load',()=>setTimeout(trigger,500),{once:true});setTimeout(trigger,1200);}
    return w;
  }
  function printModal(){const modal=document.getElementById('sisDocumentPreviewModal');if(!modal)return false;document.body.classList.add('sis-printing-modal');window.addEventListener('afterprint',()=>document.body.classList.remove('sis-printing-modal'),{once:true});window.print();return true;}
  function closePreview(){const modal=document.getElementById('sisDocumentPreviewModal');if(modal)modal.remove();}
  function previewCurrent(){const main=document.getElementById('main');if(!main)return alert('The current report is not available.');const clone=cleanClone(main),content=clone.innerHTML;if(!content.trim())return alert('There is no document content to preview.');return openPreview(content,'SIS '+(typeof page!=='undefined'?page:'Report'),document.getElementById('sisPrintOrientation')?.value||'landscape',{autoPrint:false});}
  function printCurrent(options){const main=document.getElementById('main');if(!main)return alert('The current report is not available.');const clone=cleanClone(main),content=clone.innerHTML;if(!content.trim())return alert('There is no document content to print.');const opts=options||{};return openPreview(content,opts.title||('SIS '+(typeof page!=='undefined'?page:'Report')),opts.orientation||document.getElementById('sisPrintOrientation')?.value||'landscape',{autoPrint:true});}
  function previewHtml(contentHtml,title,orientation,options){return openPreview(contentHtml,title||'SIS Report',orientation||'landscape',options||{});}
  function printHtml(contentHtml,title,orientation,options){return openPreview(contentHtml,title||'SIS Report',orientation||'landscape',Object.assign({},options||{},{autoPrint:true}));}
  
  async function downloadSheets(sheets,filename){
    if(!sheets.length)throw new Error('There is no report data to export.');
    if(typeof JSZip==='undefined')throw new Error('Excel export library is not loaded. Refresh the app and try again.');
    if(typeof download!=='function')throw new Error('Download service is not available.');
    const zip=new JSZip();
    Object.entries(buildWorkbookParts(sheets)).forEach(([path,content])=>zip.file(path,content));
    const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
    if(!blob||!blob.size)throw new Error('The Excel workbook is empty.');
    await download(filename,blob,MIME);
    return true;
  }
  function studentFields(){return Array.isArray(db.customFields?.students)?db.customFields.students:[];}
  function studentRows(g){
    const fields=studentFields();
    const includeReligion=typeof user!=='undefined'&&['admin','principal'].includes(user?.role);
    return [['Admission No','Student Name','Date of Birth','Gender',...(includeReligion?['Religion']:[]),'Parent / Guardian','Student Phone','Parent Phone','Secondary Contact','WhatsApp Number','Address','Parent Email',...fields.map(f=>f.label)],
      ...g.students.map(s=>[s.id,s.name,s.dob||'',s.gender||'',...(includeReligion?[s.religion||'']:[]),s.parentName||'',s.studentPhone||'',s.parentPhone||'',s.secondaryContact||'',s.whatsappNumber||'',s.address||'',s.parentEmail||'',...fields.map(f=>s.customFields?.[f.key]??'')])];
  }
  async function exportCurrentStudents(){
    try{if(!user||(!['admin','principal'].includes(user.role)&&!allowed().includes(cls)))throw new Error('You do not have access to this class.');const g=group();await downloadSheets([{name:cls+' Students',rows:studentRows(g)}],'SIS-Class-'+cls+'-Students-'+db.year+'-'+new Date().toISOString().slice(0,10)+'.xlsx');setStatus('Class student register downloaded.');return true;}
    catch(error){alert('Student export failed: '+error.message);return false;}
  }
  async function exportAllStudents(){
    try{
      if(!user||!['admin','principal'].includes(user.role))throw new Error('Only Principal/Admin can download the whole-school student register.');
      const sheets=Object.entries(year().classes||{}).filter(([,g])=>(g.students||[]).length).map(([className,g])=>({name:className+' Students',rows:studentRows(g)}));
      await downloadSheets(sheets,'SIS-All-Students-'+db.year+'-'+new Date().toISOString().slice(0,10)+'.xlsx');
      setStatus('Whole-school student register downloaded.');return true;
    }catch(error){alert('Whole-school student export failed: '+error.message);return false;}
  }
  async function exportAllMarks(){
    try{
      if(!user||!['admin','principal'].includes(user.role))throw new Error('Only Principal/Admin can download all classes marks.');
      const sheets=Object.keys(year().classes||{}).map(className=>[className,group(className)]).filter(([,g])=>(g.students||[]).length).map(([className,g])=>({
        name:className+' T'+term+' Marks',
        rows:[['Admission No','Student Name',...(g.subjects||[])],...(g.students||[]).map(s=>[s.id,s.name,...(g.subjects||[]).map(subject=>val(g,term,s.id,subject)??'')])]
      }));
      save();await downloadSheets(sheets,'SIS-All-Marks-'+db.year+'-T'+term+'-'+new Date().toISOString().slice(0,10)+'.xlsx');
      setStatus('Whole-school marks workbook downloaded.');return true;
    }catch(error){alert('All marks export failed: '+error.message);return false;}
  }
  function studentReportData(encodedId){
    const id=decodeURIComponent(encodedId),g=group(),s=g.students.find(x=>String(x.id)===id);
    if(!s)throw new Error('Student not found in the selected class.');
    if(!user||(!['admin','principal'].includes(user.role)&&!allowed().includes(cls)))throw new Error('You do not have access to this student.');
    const marks=(g.subjects||[]).map(subject=>[subject,val(g,1,id,subject)??'',val(g,2,id,subject)??'',val(g,3,id,subject)??'',val(g,term,id,subject)??'']);
    const values=marks.map(row=>row[4]).filter(v=>typeof v==='number'&&Number.isFinite(v));
    const avg=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
    const pass=values.filter(v=>v>=40).length,fail=values.filter(v=>v<40).length;
    const rank=typeof ranks==='function'?ranks(g,term)[id]:'—';
    const saved=s.attendanceSummaries?.[term];
    const attendance=saved?{p:saved.present,a:saved.absent,rate:saved.rate}:null;
    return {id,g,s,marks,avg,pass,fail,rank,attendance,saved};
  }
  function studentReportHtml(encodedId){
    const d=studentReportData(encodedId);
    const summary=[['Admission No',d.id],['Student Name',d.s.name],['Class',cls],['Academic Year',db.year],['Term',term],['Average',d.avg===null?'—':d.avg.toFixed(2)],['Rank',d.rank],['Pass / Fail',d.pass+' / '+d.fail],['Attendance',d.attendance?.rate==null?'—':Number(d.attendance.rate).toFixed(1)+'%']];
    const summaryHtml=summary.map(row=>'<tr><th>'+xmlEscape(row[0])+'</th><td>'+xmlEscape(row[1])+'</td></tr>').join('');
    const marksHtml=d.marks.map(row=>'<tr>'+row.map(value=>'<td>'+xmlEscape(value)+'</td>').join('')+'</tr>').join('');
    return '<section class="panel"><h2>Student Academic Report</h2><p>'+xmlEscape(d.s.name)+' · '+xmlEscape(cls)+' · Academic Year '+xmlEscape(db.year)+' · Term '+xmlEscape(term)+'</p><table><tbody>'+summaryHtml+'</tbody></table><h3>Subject-wise Marks</h3><table><thead><tr><th>Subject</th><th>Term 1</th><th>Term 2</th><th>Term 3</th><th>Selected Term</th></tr></thead><tbody>'+marksHtml+'</tbody></table><p>AB = Absent · NS = Not Selected · Blank = Not entered. Attendance summary is based on saved term attendance data when available.</p></section>';
  }
  async function exportStudentReport(encodedId){
    try{
      const d=studentReportData(encodedId);
      const summary=[['Metric','Value'],['Admission No',d.id],['Student Name',d.s.name],['Class',cls],['Academic Year',db.year],['Term',term],['Average',d.avg===null?'':Number(d.avg.toFixed(2))],['Rank',d.rank],['Pass',d.pass],['Fail',d.fail],['Attendance %',d.attendance?.rate??'']];
      await downloadSheets([{name:'Summary',rows:summary},{name:'Subject Marks',rows:[['Subject','Term 1','Term 2','Term 3','Selected Term'],...d.marks]}],'SIS-Student-'+d.id+'-'+db.year+'-T'+term+'-Report.xlsx');
      setStatus('Individual student report downloaded.');return true;
    }catch(error){alert('Student report export failed: '+error.message);return false;}
  }
  function printStudentReport(encodedId){
    try{const d=studentReportData(encodedId);return previewHtml(studentReportHtml(encodedId),'Student Report – '+d.s.name,'portrait');}
    catch(error){alert('Student report preview failed: '+error.message);return null;}
  }

  function toolbarHtml(){return '<section class="panel sis-export-toolbar noPrint" id="sisExportToolbar"><div class="sis-export-label"><b>Export & Print</b><small>Preview the actual report before printing or saving as PDF.</small></div><label class="sis-print-select">Page layout <select id="sisPrintOrientation" onchange="SISExport.setOrientation(this.value)"><option value="landscape" selected>A4 Landscape</option><option value="portrait">A4 Portrait</option></select></label><button class="secondary" onclick="SISExport.exportCurrent()">Download Excel</button><button class="secondary" onclick="SISExport.previewCurrent()">Preview Document</button><button onclick="SISExport.printCurrent()">Print / Save PDF</button><span id="sisExportStatus" role="status"></span></section>';}
  function setOrientation(value){const orientation=value==='portrait'?'portrait':'landscape',select=document.getElementById('sisPrintOrientation');if(select&&select.value!==orientation)select.value=orientation;}
  function attach(){const main=document.getElementById('main');if(!main||typeof user==='undefined'||!user||document.getElementById('sisExportToolbar'))return;const header=document.createElement('div');header.id='sisPrintHeader';header.innerHTML='<div class="sis-print-brand"><b>SIDDHARTHA CENTRAL COLLEGE – UKUWELA</b><span>Siddhartha Information System · 4.3.0</span></div><div class="sis-print-meta">Academic Year: '+(typeof db!=='undefined'?xmlEscape(db.year||''):'')+(typeof cls!=='undefined'&&cls?' · Class: '+xmlEscape(cls):'')+(typeof term!=='undefined'?' · Term: '+xmlEscape(term):'')+'</div>';main.insertAdjacentElement('afterbegin',header);main.insertAdjacentHTML('afterbegin',toolbarHtml());}
  root.SISExportCore={xmlEscape,columnName,safeSheetName,buildWorkbookParts};
  root.SISExport={xmlEscape,columnName,safeSheetName,buildWorkbookParts,collectSheets,exportCurrent,previewCurrent,printCurrent,previewHtml,printHtml,setOrientation,attach,exportCurrentStudents,exportAllStudents,exportAllMarks,exportStudentReport,printStudentReport,printModal,closePreview};
  let observer=null;
  function observeMain(){if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;const main=document.getElementById('main');if(!main||observer)return;observer=new MutationObserver(()=>attach());observer.observe(main,{childList:true,subtree:true});attach();}
  observeMain();
})(window);
