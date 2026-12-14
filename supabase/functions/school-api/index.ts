import { createClient } from 'npm:@supabase/supabase-js@2';
import { lockedTermEditError } from '../_shared/term-lock-core.mjs';
import { calculateShortLeaveHours } from '../_shared/leave-core.mjs';
import { normalizeChatGroup, canAccessChatGroup, canManageChatGroup, validateChatMessage, sanitizeAttachment, ALLOWED_CLASSES as CHAT_ALLOWED_CLASSES } from '../_shared/chat-core.mjs';

const ALLOWED_CLASSES = [
  '6-A','6-B','7-A','7-B','8-A','8-B','9-A','9-B',
  '10-A','10-B','11-A','11-B','12-Arts','12-Commerce','13-Arts','13-Commerce'
];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});


function defaultKeyFromEnv(name: string): string | null {
  const raw = Deno.env.get(name);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const key = parsed?.default;
    return typeof key === 'string' && key.length > 20 ? key : null;
  } catch {
    return null;
  }
}

function loginEmail(username: string) {
  const clean = String(username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{1,48}$/.test(clean)) throw new Error('Username must use English letters, numbers, dot, underscore or hyphen.');
  return `${clean}@login.siddhartha.local`;
}

function profileView(row: any) {
  return {
    id: row.user_id,
    name: row.username,
    fullName: row.full_name || row.username,
    role: row.role,
    classes: row.classes || [],
    staffId: row.staff_id || '',
    phone: row.phone || '',
    email: row.contact_email || '',
    designation: row.designation || '',
    subjects: row.subjects || [],
    address: row.address || '',
    staffCategory: row.staff_category || 'unclassified',
  };
}

function validateAccount(account: any, bulk = false) {
  const username = String(account?.username || '').trim().toLowerCase();
  const role = String(account?.role || '').toLowerCase();
  const staffCategory = String(account?.staffCategory || 'unclassified').trim().toLowerCase();
  const classes = Array.isArray(account?.classes) ? account.classes.filter((x: unknown) => typeof x === 'string') : [];
  if (!/^[a-z0-9._-]{1,48}$/.test(username)) throw new Error('Invalid username. Use English letters, numbers, dot, underscore or hyphen.');
  if (!['admin', 'principal', 'class_teacher', 'teacher', 'assistant'].includes(role)) throw new Error('Invalid account role.');
  if (!['teaching', 'non_academic', 'unclassified'].includes(staffCategory)) throw new Error('Invalid staff category.');
  if (bulk && role === 'admin') throw new Error('Administrator accounts cannot be bulk uploaded.');
  if (role === 'class_teacher' && classes.length === 0) throw new Error(`Assign at least one class to ${username}.`);
  if (classes.some((className: string) => !ALLOWED_CLASSES.includes(className))) throw new Error(`Invalid class assignment for ${username}.`);
  if (account.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(account.email))) throw new Error(`Invalid contact email for ${username}.`);
  if (account.password && String(account.password).length < 6) throw new Error(`Password for ${username} must contain at least 6 characters.`);
  if (!bulk && !account.password) throw new Error('A password is required for a new or updated account.');
  return {
    username,
    role,
    staff_category: staffCategory,
    classes,
    full_name: String(account.fullName || username).trim(),
    staff_id: String(account.staffId || '').trim(),
    phone: String(account.phone || '').trim(),
    contact_email: String(account.email || '').trim(),
    designation: String(account.designation || '').trim(),
    subjects: Array.isArray(account.subjects)
      ? account.subjects.map((x: unknown) => String(x).trim()).filter(Boolean)
      : String(account.subjects || '').split(/[;,|]+/).map((x: string) => x.trim()).filter(Boolean),
    address: String(account.address || '').trim(),
  };
}

function validISODate(value: unknown): string {
  const date = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Enter a valid date.');
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error('Enter a valid date.');
  return date;
}

function countCalendarDays(fromDate: string, toDate: string): number {
  const start = new Date(`${fromDate}T12:00:00Z`);
  const end = new Date(`${toDate}T12:00:00Z`);
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

function countWorkingDays(fromDate: string, toDate: string, holidays: Set<string>): number {
  const start = new Date(`${fromDate}T12:00:00Z`);
  const end = new Date(`${toDate}T12:00:00Z`);
  let count = 0;
  for (const day = new Date(start); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    const iso = day.toISOString().slice(0, 10);
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !holidays.has(iso)) count++;
  }
  return count;
}

function timeMinutes(value: unknown): number {
  const time = String(value || '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Enter a valid start and end time.');
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL');
    // Supabase forwards the caller's publishable/anon key in the apikey header.
    // The environment fallbacks support both current and legacy project key formats.
    const publicKey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || defaultKeyFromEnv('SUPABASE_PUBLISHABLE_KEYS');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || defaultKeyFromEnv('SUPABASE_SECRET_KEYS');
    const authHeader = req.headers.get('Authorization');
    if (!url || !publicKey || !serviceKey) {
      console.error('Missing Supabase Edge Function environment configuration.');
      return json({ error: 'The online service is not configured correctly. Contact the administrator.' }, 500);
    }
    if (!authHeader) return json({ error: 'Sign in is required.' }, 401);

    const userClient = createClient(url, publicKey, { global: { headers: { Authorization: authHeader } } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: 'Your session is invalid. Sign in again.' }, 401);

    const service = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: profileRow, error: profileError } = await service
      .from('school_profiles').select('*').eq('user_id', authData.user.id).eq('active', true).maybeSingle();
    if (profileError || !profileRow) return json({ error: 'This account is not active in the school system. Contact the administrator.' }, 403);

    const body = await req.json();
    const action = String(body?.action || '');
    const isAdmin = profileRow.role === 'admin';
    const isPrincipal = profileRow.role === 'principal';
    const isManager = isAdmin || isPrincipal;

    const notifyRecipients = async (recipientIds: string[], title: string, message: string, kind = 'info', relatedId: string | null = null) => {
      const ids=[...new Set(recipientIds.filter((x:string)=>typeof x==='string'&&x.length>10))];
      if(!ids.length)return;
      const rows=ids.map(recipient_id=>({recipient_id,title:String(title).slice(0,160),body:String(message).slice(0,1000),kind:String(kind).slice(0,40),related_id:relatedId}));
      const {error}=await service.from('sis_notifications').insert(rows);
      if(error)console.error('Could not create SIS notifications:',error.message);
    };


    const chatProfile = {
      role: profileRow.role,
      active: profileRow.active,
      classes: Array.isArray(profileRow.classes) ? profileRow.classes : [],
    };
    const chatGroup = () => normalizeChatGroup(body?.groupType, body?.className, CHAT_ALLOWED_CLASSES);
    const requireChatGroup = () => {
      const group = chatGroup();
      if (!canAccessChatGroup(chatProfile, group)) {
        throw new Error('You do not have permission to access this chat group.');
      }
      return group;
    };
    const mapChatMessage = (row: any) => ({
      id: row.id,
      group_type: row.group_type,
      class_name: row.class_name,
      sender_id: row.sender_id,
      sender_username: row.sender_username,
      sender_full_name: row.sender_full_name,
      message: row.message,
      is_announcement: row.is_announcement,
      attachment_path: row.attachment_path,
      attachment_name: row.attachment_name,
      attachment_mime: row.attachment_mime,
      created_at: row.created_at,
    });


    if (action === 'chat-health') {
      const [messagesResult, readsResult, bucketResult] = await Promise.all([
        service.from('sis_chat_messages').select('id').limit(1),
        service.from('sis_chat_reads').select('id').limit(1),
        service.storage.getBucket('sis-chat-attachments'),
      ]);
      const staffRole = ['admin','principal','class_teacher','teacher','assistant'].includes(profileRow.role);
      const checks = {
        activeStaff: profileRow.active === true && staffRole,
        messagesTable: !messagesResult.error,
        readReceiptsTable: !readsResult.error,
        attachmentsBucket: !bucketResult.error && !!bucketResult.data,
      };
      const hints = [];
      if (!checks.messagesTable || !checks.readReceiptsTable) hints.push('Run supabase/migrations/003_sis_410_chat.sql in the Supabase SQL Editor.');
      if (!checks.attachmentsBucket) hints.push('The private sis-chat-attachments Storage bucket is missing. Apply migration 003.');
      if (!checks.activeStaff) hints.push('Sign in with an active staff account and check its staff role.');
      return json({
        ok: Object.values(checks).every(Boolean),
        checks,
        details: {
          messagesTable: messagesResult.error?.message || null,
          readReceiptsTable: readsResult.error?.message || null,
          attachmentsBucket: bucketResult.error?.message || null,
        },
        hint: hints.join(' ') || 'Chat backend is ready.',
      });
    }

    if (action === 'backup-create') {
      if(!isManager)return json({error:'Only Principal or Admin can create school backups.'},403);
      if(body?.automatic){
        const since=new Date(Date.now()-24*60*60*1000).toISOString();
        const {data:recent,error:recentError}=await service.from('sis_backup_history').select('id,created_at,file_size_bytes,format_version')
          .eq('created_by',authData.user.id).gte('created_at',since).order('created_at',{ascending:false}).limit(1);
        if(recentError)throw recentError;
        if(recent?.length)return json({backup:recent[0],alreadyCreatedToday:true});
      }
      const [stateResult,leaveResult,settingsResult,holidayResult,profilesResult,chatResult,readsResult]=await Promise.all([
        service.from('school_state').select('data,revision').eq('id','main').single(),
        service.from('leave_applications').select('*').order('created_at',{ascending:true}).limit(10000),
        service.from('school_leave_settings').select('*').eq('id','main').maybeSingle(),
        service.from('school_holidays').select('*').order('holiday_date').limit(2000),
        service.from('school_profiles').select('*').order('username').limit(2000),
        service.from('sis_chat_messages').select('*').order('created_at',{ascending:true}).limit(10000),
        service.from('sis_chat_reads').select('*').limit(10000)
      ]);
      for(const result of [stateResult,leaveResult,settingsResult,holidayResult,profilesResult,chatResult,readsResult])if(result.error)throw result.error;
      if(!stateResult.data)throw new Error('School state record is missing.');
      const snapshot={
        format:'SIS_BACKUP_V1',
        created_at:new Date().toISOString(),
        created_by:{id:authData.user.id,username:profileRow.username,full_name:profileRow.full_name||profileRow.username},
        school_state:{data:stateResult.data.data,revision:stateResult.data.revision},
        leave_applications:leaveResult.data||[],
        leave_settings:settingsResult.data||null,
        school_holidays:holidayResult.data||[],
        staff_profiles:(profilesResult.data||[]).map((x:any)=>profileView(x)),
        chat_messages:chatResult.data||[],
        chat_reads:readsResult.data||[]
      };
      const bytes=new TextEncoder().encode(JSON.stringify(snapshot));
      if(bytes.byteLength>25*1024*1024)return json({error:'This school backup exceeds the 25 MB storage limit. Create an archive or contact the system administrator.'},413);
      const storagePath=authData.user.id+'/'+Date.now()+'.json';
      const {error:uploadError}=await service.storage.from('sis-school-backups').upload(storagePath,bytes,{contentType:'application/json',upsert:false});
      if(uploadError)throw uploadError;
      const {data:backup,error:historyError}=await service.from('sis_backup_history').insert({
        storage_path:storagePath,created_by:authData.user.id,file_size_bytes:bytes.byteLength,format_version:'SIS_BACKUP_V1'
      }).select('id,created_at,file_size_bytes,format_version').single();
      if(historyError)throw historyError;
      return json({backup});
    }
    if (action === 'backup-list') {
      if(!isManager)return json({error:'Only Principal or Admin can view school backups.'},403);
      const {data,error}=await service.from('sis_backup_history').select('id,created_at,file_size_bytes,format_version').order('created_at',{ascending:false}).limit(30);
      if(error)throw error;
      return json({backups:data||[]});
    }
    if (action === 'backup-download') {
      if(!isManager)return json({error:'Only Principal or Admin can download school backups.'},403);
      const id=String(body?.id||'');if(!id)return json({error:'Backup ID is required.'},400);
      const {data:backup,error}=await service.from('sis_backup_history').select('storage_path').eq('id',id).maybeSingle();
      if(error)throw error;if(!backup)return json({error:'Backup not found.'},404);
      const {data,error:signedError}=await service.storage.from('sis-school-backups').createSignedUrl(backup.storage_path,300);
      if(signedError)throw signedError;
      return json({signedUrl:data.signedUrl});
    }
    if (action === 'backup-restore') {
      if(!isManager)return json({error:'Only Principal or Admin can restore school backups.'},403);
      const id=String(body?.id||'');if(!id)return json({error:'Backup ID is required.'},400);
      const {data:backup,error:backupError}=await service.from('sis_backup_history').select('storage_path').eq('id',id).maybeSingle();
      if(backupError)throw backupError;if(!backup)return json({error:'Backup not found.'},404);
      const {data:file,error:downloadError}=await service.storage.from('sis-school-backups').download(backup.storage_path);
      if(downloadError)throw downloadError;
      let snapshot:any;
      try{snapshot=JSON.parse(await file.text());}catch{return json({error:'The selected backup file is not valid JSON.'},400);}
      if(snapshot?.format!=='SIS_BACKUP_V1'||!snapshot?.school_state?.data?.years||typeof snapshot.school_state.data.years!=='object'){
        return json({error:'The selected file is not a supported SIS backup.'},400);
      }
      if(Array.isArray(snapshot.leave_applications)&&snapshot.leave_applications.length){
        const {error}=await service.from('leave_applications').upsert(snapshot.leave_applications,{onConflict:'id'});if(error)throw error;
      }
      if(snapshot.leave_settings){
        const {error}=await service.from('school_leave_settings').upsert(snapshot.leave_settings,{onConflict:'id'});if(error)throw error;
      }
      if(Array.isArray(snapshot.school_holidays)&&snapshot.school_holidays.length){
        const {error}=await service.from('school_holidays').upsert(snapshot.school_holidays,{onConflict:'holiday_date'});if(error)throw error;
      }
      if(Array.isArray(snapshot.chat_messages)&&snapshot.chat_messages.length){
        const {error}=await service.from('sis_chat_messages').upsert(snapshot.chat_messages,{onConflict:'id'});if(error)throw error;
      }
      if(Array.isArray(snapshot.chat_reads)&&snapshot.chat_reads.length){
        const {error}=await service.from('sis_chat_reads').upsert(snapshot.chat_reads,{onConflict:'user_id,group_key'});if(error)throw error;
      }
      const schoolData=structuredClone(snapshot.school_state.data);
      schoolData.users=[];
      const {data:current,error:currentError}=await service.from('school_state').select('revision').eq('id','main').single();
      if(currentError)throw currentError;
      const revision=Number(current.revision)+1;
      const {data:updated,error:updateError}=await service.from('school_state').update({data:schoolData,revision,updated_at:new Date().toISOString()})
        .eq('id','main').eq('revision',current.revision).select('revision').maybeSingle();
      if(updateError)throw updateError;
      if(!updated)return json({error:'School data changed during restore. Refresh and retry.'},409);
      await service.from('school_events').insert({revision,updated_by:authData.user.id});
      return json({ok:true,revision,restored:{academicData:true,leaveApplications:(snapshot.leave_applications||[]).length,holidays:(snapshot.school_holidays||[]).length,chatMessages:(snapshot.chat_messages||[]).length,accountsPreserved:true}});
    }

    if (action === 'notifications-list') {
      const {data,error}=await service.from('sis_notifications').select('id,title,body,kind,related_id,read_at,created_at')
        .eq('recipient_id',authData.user.id).order('created_at',{ascending:false}).limit(100);
      if(error)throw error;
      return json({notifications:data||[]});
    }
    if (action === 'notifications-read') {
      const id=String(body?.id||'');
      if(!id)return json({error:'Notification ID is required.'},400);
      const {error}=await service.from('sis_notifications').update({read_at:new Date().toISOString()})
        .eq('id',id).eq('recipient_id',authData.user.id).is('read_at',null);
      if(error)throw error;
      return json({ok:true});
    }
    if (action === 'notifications-read-all') {
      const {error}=await service.from('sis_notifications').update({read_at:new Date().toISOString()})
        .eq('recipient_id',authData.user.id).is('read_at',null);
      if(error)throw error;
      return json({ok:true});
    }

    if (action === 'chat-groups') {
      const groups: any[] = [];
      const { data: schoolRead } = await service.from('sis_chat_reads')
        .select('last_read_at').eq('user_id', authData.user.id).eq('group_key', 'school').maybeSingle();
      const schoolLastRead = schoolRead?.last_read_at || '1970-01-01T00:00:00.000Z';
      const { count: schoolUnread, error: schoolUnreadError } = await service.from('sis_chat_messages')
        .select('id', { count: 'exact', head: true }).eq('group_type', 'school')
        .gt('created_at', schoolLastRead).neq('sender_id', authData.user.id);
      if (schoolUnreadError) throw schoolUnreadError;
      groups.push({ groupType: 'school', className: null, groupKey: 'school', label: 'Whole School', unreadCount: schoolUnread || 0 });

      const visibleClasses = isManager
        ? CHAT_ALLOWED_CLASSES
        : (Array.isArray(profileRow.classes) ? profileRow.classes.filter((x: string) => CHAT_ALLOWED_CLASSES.includes(x)) : []);
      for (const className of visibleClasses) {
        const key = 'class:' + className;
        const { data: read } = await service.from('sis_chat_reads')
          .select('last_read_at').eq('user_id', authData.user.id).eq('group_key', key).maybeSingle();
        const { count, error } = await service.from('sis_chat_messages')
          .select('id', { count: 'exact', head: true }).eq('group_type', 'class')
          .eq('class_name', className).gt('created_at', read?.last_read_at || '1970-01-01T00:00:00.000Z')
          .neq('sender_id', authData.user.id);
        if (error) throw error;
        groups.push({ groupType: 'class', className, groupKey: key, label: className, unreadCount: count || 0 });
      }
      return json({ groups });
    }

    if (action === 'chat-list' || action === 'chat-search') {
      const group = requireChatGroup();
      const limit = Math.max(1, Math.min(200, Number(body?.limit) || 100));
      let query = service.from('sis_chat_messages').select('*')
        .eq('group_type', group.groupType)
        .order('created_at', { ascending: true }).limit(limit);
      if (group.groupType === 'class') query = query.eq('class_name', group.className);
      if (action === 'chat-search') {
        const term = String(body?.query || '').trim();
        if (term.length < 2 || term.length > 100) return json({ error: 'Search must contain 2 to 100 characters.' }, 400);
        query = query.ilike('message', '%' + term.replace(/[%_,]/g, ' ') + '%');
      }
      const { data, error } = await query;
      if (error) throw error;
      const now = new Date().toISOString();
      await service.from('sis_chat_reads').upsert({
        user_id: authData.user.id, group_key: group.groupKey,
        group_type: group.groupType, class_name: group.className,
        last_read_at: now, updated_at: now
      }, { onConflict: 'user_id,group_key' });
      return json({ messages: (data || []).map(mapChatMessage) });
    }

    if (action === 'chat-send') {
      const group = requireChatGroup();
      const message = validateChatMessage(body?.message, !!body?.fileBase64);
      const isAnnouncement = !!body?.isAnnouncement;
      if (isAnnouncement && !canManageChatGroup(chatProfile, group)) {
        return json({ error: 'Only Principal/Admin, or the assigned Class Teacher in a class group, can send announcements.' }, 403);
      }
      let attachmentPath: string | null = null;
      let attachment: ReturnType<typeof sanitizeAttachment> | null = null;
      if (body?.fileBase64) {
        const raw = String(body.fileBase64);
        if (raw.length > 7_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
          return json({ error: 'Invalid or oversized attachment data.' }, 400);
        }
        const bytes = Uint8Array.from(atob(raw), c => c.charCodeAt(0));
        attachment = sanitizeAttachment(body.fileName, body.fileMime, bytes.byteLength);
        const extension = attachment.fileName.split('.').pop() || 'bin';
        attachmentPath = (group.groupType === 'school' ? 'school' : 'class-' + group.className) +
          '/' + authData.user.id + '/' + crypto.randomUUID() + '.' + extension;
        const { error: uploadError } = await service.storage.from('sis-chat-attachments')
          .upload(attachmentPath, bytes, { contentType: attachment.mimeType, upsert: false });
        if (uploadError) throw uploadError;
      }
      const { data: inserted, error } = await service.from('sis_chat_messages').insert({
        group_type: group.groupType, class_name: group.className,
        sender_id: authData.user.id, sender_username: profileRow.username,
        sender_full_name: profileRow.full_name || profileRow.username,
        message, is_announcement: isAnnouncement,
        attachment_path: attachmentPath,
        attachment_name: attachment?.fileName || null,
        attachment_mime: attachment?.mimeType || null
      }).select('*').single();
      if (error) {
        if (attachmentPath) await service.storage.from('sis-chat-attachments').remove([attachmentPath]);
        throw error;
      }
      return json({ message: mapChatMessage(inserted) });
    }

    if (action === 'chat-attachment-url') {
      const id = String(body?.id || '');
      const { data: message, error } = await service.from('sis_chat_messages')
        .select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!message?.attachment_path) return json({ error: 'Attachment not found.' }, 404);
      const group = normalizeChatGroup(message.group_type, message.class_name, CHAT_ALLOWED_CLASSES);
      if (!canAccessChatGroup(chatProfile, group)) return json({ error: 'You do not have permission to access this attachment.' }, 403);
      const { data, error: signedError } = await service.storage.from('sis-chat-attachments')
        .createSignedUrl(message.attachment_path, 120, { download: message.attachment_name || true });
      if (signedError) throw signedError;
      return json({ url: data.signedUrl });
    }

    if (action === 'chat-delete') {
      const id = String(body?.id || '');
      const { data: message, error } = await service.from('sis_chat_messages')
        .select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!message) return json({ error: 'Message not found.' }, 404);
      const group = normalizeChatGroup(message.group_type, message.class_name, CHAT_ALLOWED_CLASSES);
      if (!canAccessChatGroup(chatProfile, group)) return json({ error: 'You do not have permission to access this message.' }, 403);
      if (message.sender_id !== authData.user.id && !canManageChatGroup(chatProfile, group)) {
        return json({ error: 'Only the sender or an authorised group manager can delete this message.' }, 403);
      }
      const { error: deleteError } = await service.from('sis_chat_messages').delete().eq('id', id);
      if (deleteError) throw deleteError;
      if (message.attachment_path) {
        const { error: storageError } = await service.storage.from('sis-chat-attachments').remove([message.attachment_path]);
        if (storageError) console.error('Chat attachment cleanup failed:', storageError.message);
      }
      return json({ ok: true });
    }


    const listProfiles = async () => {
      const { data, error } = await service.from('school_profiles')
        .select('user_id,username,full_name,role,classes,staff_id,phone,contact_email,designation,subjects,address,staff_category,active')
        .eq('active', true).order('username');
      if (error) throw error;
      return (data || []).map(profileView);
    };

    if (action === 'load') {
      const { data: state, error } = await service.from('school_state').select('data,revision').eq('id', 'main').single();
      if (error) throw error;
      const schoolDb: any = structuredClone(state.data || {});
      // Staff can view all classes. Only Admin/Principal receive the staff directory.
      // Class editing is restricted separately by the save action below.
      schoolDb.users = isManager ? await listProfiles() : [profileView(profileRow)];
      return json({ db: schoolDb, profile: profileView(profileRow), revision: state.revision });
    }

    if (action === 'save') {
      const incoming = body?.db;
      const expectedRevision = Number(body?.revision);
      if (!incoming || typeof incoming !== 'object' || !incoming.years || !Number.isFinite(expectedRevision)) {
        return json({ error: 'Invalid save request.' }, 400);
      }
      const { data: current, error: readError } = await service.from('school_state')
        .select('data,revision').eq('id', 'main').single();
      if (readError) throw readError;
      if (Number(current.revision) !== expectedRevision) {
        return json({ error: 'The school data changed on another device. Download a backup if needed, then refresh from the server before editing again.', revision: current.revision }, 409);
      }

      for (const [yearKey, oldYearValue] of Object.entries((current.data as any)?.years || {})) {
        const oldYear: any = oldYearValue;
        const newYear: any = (incoming.years as any)?.[yearKey];
        if (!newYear) continue;
        const oldClasses = oldYear?.classes || {};
        const newClasses = newYear?.classes || {};
        for (const [className, oldClass] of Object.entries(oldClasses)) {
          const lockedEdit = lockedTermEditError(oldClass as any, newClasses[className] as any, oldYear?.termDates || {}, newYear?.termDates || {}, String(className));
          if (lockedEdit) return json({ error: lockedEdit }, 423);
        }
      }

      let nextData: any;
      if (isManager) {
        nextData = structuredClone(incoming);
        // Account credentials are never stored in the school JSON document.
        nextData.users = [];
      } else if (profileRow.role === 'class_teacher') {
        nextData = structuredClone(current.data || {});
        nextData.years ||= {};
        const assigned = new Set<string>((profileRow.classes || []) as string[]);
        if (!assigned.size) return json({ error: 'No class has been assigned to this account.' }, 403);
        for (const [yearKey, yearData] of Object.entries(incoming.years || {})) {
          const incomingClasses = (yearData as any)?.classes || {};
          nextData.years[yearKey] ||= { classes: {} };
          nextData.years[yearKey].classes ||= {};
          for (const className of assigned) {
            if (incomingClasses[className]) nextData.years[yearKey].classes[className] = incomingClasses[className];
          }
        }
        // Class teachers cannot change global school settings, accounts or the active year.
        nextData.year = current.data.year;
        nextData.version = current.data.version || 1;
        nextData.users = [];
      } else {
        return json({ error: 'This account has view-only access to academic records.' }, 403);
      }

      const newRevision = expectedRevision + 1;
      const { data: updated, error: updateError } = await service.from('school_state')
        .update({ data: nextData, revision: newRevision, updated_at: new Date().toISOString() })
        .eq('id', 'main').eq('revision', expectedRevision).select('revision').maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return json({ error: 'Another device saved changes first. Refresh from the server before continuing.' }, 409);

      const { error: eventError } = await service.from('school_events').insert({ revision: newRevision, updated_by: authData.user.id });
      if (eventError) console.error('Could not write realtime event:', eventError.message);
      return json({ revision: newRevision });
    }

    
    if (action === 'staff-profile-update') {
      if(!isManager)return json({error:'Only Principal or Admin can edit staff information.'},403);
      const username=String(body?.username||'').trim().toLowerCase();
      if(!/^[a-z0-9._-]{1,48}$/.test(username))return json({error:'Invalid staff username.'},400);
      const {data:target,error:targetError}=await service.from('school_profiles').select('user_id,role,username').eq('username',username).maybeSingle();
      if(targetError)throw targetError;
      if(!target)return json({error:'Staff account not found.'},404);
      if(isPrincipal&&['admin','principal'].includes(target.role))return json({error:'A Principal can edit teaching staff profiles, not administrator or Principal accounts.'},403);
      const email=String(body?.email||'').trim();
      if(email&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return json({error:'Enter a valid email address.'},400);
      const subjects=Array.isArray(body?.subjects)?body.subjects.map((x:unknown)=>String(x).trim()).filter(Boolean):String(body?.subjects||'').split(/[;,|]+/).map((x:string)=>x.trim()).filter(Boolean);
      const staffCategory=String(body?.staffCategory||'unclassified').trim().toLowerCase();
      if(!['teaching','non_academic','unclassified'].includes(staffCategory))return json({error:'Invalid staff category.'},400);
      const updates={
        full_name:String(body?.fullName||username).trim().slice(0,160),
        staff_id:String(body?.staffId||'').trim().slice(0,80),
        designation:String(body?.designation||'').trim().slice(0,120),
        phone:String(body?.phone||'').trim().slice(0,40),
        contact_email:email.slice(0,180),
        subjects,
        staff_category:staffCategory,
        address:String(body?.address||'').trim().slice(0,500),
        updated_at:new Date().toISOString()
      };
      const {data:updated,error}=await service.from('school_profiles').update(updates).eq('user_id',target.user_id).select('*').single();
      if(error)throw error;
      return json({user:profileView(updated)});
    }

    if (action === 'create-user') {
      if (!isManager) return json({ error: 'Only Admin or Principal can manage accounts.' }, 403);
      const account = validateAccount(body.account, false);
      if (isPrincipal && account.role === 'admin') return json({ error: 'A Principal cannot create an Administrator account.' }, 403);
      if (account.username === profileRow.username) return json({ error: 'Use Settings to change your own password.' }, 400);
      const { data: existing, error: findError } = await service.from('school_profiles')
        .select('user_id,role').eq('username', account.username).maybeSingle();
      if (findError) throw findError;
      let authUserId: string;
      if (existing) {
        if (!body.account.update) return json({ error: 'This username already exists. Confirm that you want to update it.' }, 409);
        const { error: passwordError } = await service.auth.admin.updateUserById(existing.user_id, { password: String(body.account.password) });
        if (passwordError) throw passwordError;
        authUserId = existing.user_id;
        const { error: profileUpdateError } = await service.from('school_profiles').update({ ...account, updated_at: new Date().toISOString() }).eq('user_id', authUserId);
        if (profileUpdateError) throw profileUpdateError;
      } else {
        const { data: created, error: createError } = await service.auth.admin.createUser({
          email: loginEmail(account.username), password: String(body.account.password), email_confirm: true,
          user_metadata: { username: account.username },
        });
        if (createError || !created.user) throw createError || new Error('Could not create authentication account.');
        authUserId = created.user.id;
        const { error: insertError } = await service.from('school_profiles').insert({ user_id: authUserId, ...account });
        if (insertError) {
          await service.auth.admin.deleteUser(authUserId);
          throw insertError;
        }
      }
      return json({ users: await listProfiles() });
    }

    if (action === 'bulk-users') {
      if (!isManager) return json({ error: 'Only Admin or Principal can upload staff accounts.' }, 403);
      const accounts = body.accounts;
      if (!Array.isArray(accounts) || accounts.length < 1 || accounts.length > 500) return json({ error: 'Upload must contain between 1 and 500 accounts.' }, 400);
      const validated = accounts.map((item: any) => ({ original: item, clean: validateAccount(item, true) }));
      if (isPrincipal && validated.some(x => x.clean.role === 'principal')) {
        return json({ error: 'Only Admin can create Principal accounts.' }, 403);
      }
      const usernames = validated.map(x => x.clean.username);
      if (new Set(usernames).size !== usernames.length) return json({ error: 'Duplicate usernames in upload.' }, 400);
      for (const item of validated) {
        const { original, clean } = item;
        const { data: existing, error: findError } = await service.from('school_profiles')
          .select('user_id').eq('username', clean.username).maybeSingle();
        if (findError) throw findError;
        if (existing && !original.update) return json({ error: `Username ${clean.username} already exists. Enable update in the preview first.` }, 409);
        if (!existing && (!original.password || String(original.password).length < 6)) return json({ error: `New account ${clean.username} needs a password of at least 6 characters.` }, 400);
        if (original.password && String(original.password).length < 6) return json({ error: `Password for ${clean.username} must contain at least 6 characters.` }, 400);
      }
      for (const item of validated) {
        const { original, clean } = item;
        const { data: existing, error: findError } = await service.from('school_profiles')
          .select('user_id').eq('username', clean.username).maybeSingle();
        if (findError) throw findError;
        if (existing) {
          if (original.password) {
            const { error: passwordError } = await service.auth.admin.updateUserById(existing.user_id, { password: String(original.password) });
            if (passwordError) throw passwordError;
          }
          const { error: updateError } = await service.from('school_profiles')
            .update({ ...clean, updated_at: new Date().toISOString() }).eq('user_id', existing.user_id);
          if (updateError) throw updateError;
        } else {
          const { data: created, error: createError } = await service.auth.admin.createUser({
            email: loginEmail(clean.username), password: String(original.password), email_confirm: true,
            user_metadata: { username: clean.username },
          });
          if (createError || !created.user) throw createError || new Error(`Could not create ${clean.username}.`);
          const { error: insertError } = await service.from('school_profiles').insert({ user_id: created.user.id, ...clean });
          if (insertError) {
            await service.auth.admin.deleteUser(created.user.id);
            throw insertError;
          }
        }
      }
      return json({ users: await listProfiles() });
    }

    if (action === 'leave-settings-get') {
      const [{ data: settings, error: settingsError }, { data: holidays, error: holidaysError }] = await Promise.all([
        service.from('school_leave_settings').select('day_count_mode').eq('id', 'main').maybeSingle(),
        service.from('school_holidays').select('holiday_date,label').order('holiday_date'),
      ]);
      if (settingsError) throw settingsError;
      if (holidaysError) throw holidaysError;
      return json({ settings: settings || { day_count_mode: null }, holidays: holidays || [] });
    }

    if (action === 'leave-settings-update') {
      if (!isManager) return json({ error: 'Only Admin or Principal can change leave settings.' }, 403);
      const mode = String(body?.dayCountMode || '');
      if (!['calendar_days', 'working_days'].includes(mode)) return json({ error: 'Choose Calendar Days or Working Days.' }, 400);
      const { error } = await service.from('school_leave_settings').upsert({
        id: 'main', day_count_mode: mode, updated_by: authData.user.id, updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (error) throw error;
      return json({ settings: { day_count_mode: mode } });
    }

    if (action === 'leave-holiday-add') {
      if (!isManager) return json({ error: 'Only Admin or Principal can manage school holidays.' }, 403);
      const holidayDate = validISODate(body?.holidayDate);
      const label = String(body?.label || '').trim().slice(0, 120);
      const { error } = await service.from('school_holidays').upsert({
        holiday_date: holidayDate, label, created_by: authData.user.id,
      }, { onConflict: 'holiday_date' });
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'leave-holiday-delete') {
      if (!isManager) return json({ error: 'Only Admin or Principal can manage school holidays.' }, 403);
      const holidayDate = validISODate(body?.holidayDate);
      const { error } = await service.from('school_holidays').delete().eq('holiday_date', holidayDate);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'leave-list') {
      let query = service.from('leave_applications').select('*').order('created_at', { ascending: false }).limit(1000);
      if (!isManager) query = query.eq('user_id', authData.user.id);
      const { data, error } = await query;
      if (error) throw error;
      return json({ applications: data || [] });
    }

    if (action === 'leave-submit') {
      if (!['teacher', 'class_teacher', 'assistant'].includes(profileRow.role) && profileRow.staff_category !== 'non_academic') {
        return json({ error: 'Only active teaching or non-academic staff can submit a leave application.' }, 403);
      }
      const leaveType = String(body?.leaveType || '');
      const category = String(body?.category || '');
      const fromDate = validISODate(body?.fromDate);
      const toDate = validISODate(body?.toDate || body?.fromDate);
      const reason = String(body?.reason || '').trim();
      if (!['full_day', 'half_day', 'short_leave'].includes(leaveType)) return json({ error: 'Choose a valid leave type.' }, 400);
      if (!['casual', 'medical', 'duty', 'other'].includes(category)) return json({ error: 'Choose a valid leave category.' }, 400);
      if (!reason || reason.length > 1000) return json({ error: 'Enter a reason (maximum 1000 characters).' }, 400);
      if (toDate < fromDate) return json({ error: 'The ending date cannot be before the starting date.' }, 400);

      let durationDays = 0;
      let durationHours = 0;
      let halfDaySession: string | null = null;
      let startTime: string | null = null;
      let endTime: string | null = null;
      let shortLeaveMonth: string | null = null;
      let shortLeaveSlot: number | null = null;

      if (leaveType === 'full_day') {
        const { data: settings, error: settingsError } = await service.from('school_leave_settings')
          .select('day_count_mode').eq('id', 'main').maybeSingle();
        if (settingsError) throw settingsError;
        const mode = settings?.day_count_mode;
        if (!['calendar_days', 'working_days'].includes(mode)) {
          return json({ error: 'The Principal must first select Calendar Days or Working Days in Leave Settings.' }, 400);
        }
        if (countCalendarDays(fromDate, toDate) > 62) return json({ error: 'A single leave application cannot exceed 62 calendar days.' }, 400);
        if (mode === 'calendar_days') {
          durationDays = countCalendarDays(fromDate, toDate);
        } else {
          const { data: holidayRows, error: holidayError } = await service.from('school_holidays')
            .select('holiday_date').gte('holiday_date', fromDate).lte('holiday_date', toDate);
          if (holidayError) throw holidayError;
          durationDays = countWorkingDays(fromDate, toDate, new Set((holidayRows || []).map((x: any) => x.holiday_date)));
        }
        if (durationDays < 1) return json({ error: 'The selected date range contains no chargeable leave days.' }, 400);
      } else if (leaveType === 'half_day') {
        if (fromDate !== toDate) return json({ error: 'Half Day must be for one date only.' }, 400);
        halfDaySession = String(body?.halfDaySession || '');
        if (!['morning', 'afternoon'].includes(halfDaySession)) return json({ error: 'Choose Morning or Afternoon for Half Day.' }, 400);
        durationDays = 0.5;
      } else {
        if (fromDate !== toDate) return json({ error: 'Short Leave must be for one date only.' }, 400);
        startTime = String(body?.startTime || '');
        endTime = String(body?.endTime || '');
        try { durationHours = calculateShortLeaveHours(startTime, endTime); }
        catch (error) { return json({ error: error instanceof Error ? error.message : String(error) }, 400); }
        if (durationHours <= 0) return json({ error: 'The end time must be later than the start time.' }, 400);
        if (durationHours > 1) return json({ error: 'Short Leave is limited to a maximum of 1 hour.' }, 400);
        shortLeaveMonth = `${fromDate.slice(0, 7)}-01`;
        const { data: usedSlots, error: countError } = await service.from('leave_applications')
          .select('short_leave_slot')
          .eq('user_id', authData.user.id).eq('leave_type', 'short_leave')
          .eq('short_leave_month', shortLeaveMonth).in('status', ['pending', 'approved']);
        if (countError) throw countError;
        const used = new Set((usedSlots || []).map((x: any) => Number(x.short_leave_slot)));
        shortLeaveSlot = [1, 2].find(slot => !used.has(slot)) || null;
        if (!shortLeaveSlot) return json({ error: 'You have already used or requested your two Short Leave occasions for this month.' }, 409);
      }

      const { data: inserted, error: insertError } = await service.from('leave_applications').insert({
        user_id: authData.user.id,
        username: profileRow.username,
        full_name: profileRow.full_name || profileRow.username,
        leave_type: leaveType,
        leave_category: category,
        from_date: fromDate,
        to_date: toDate,
        half_day_session: halfDaySession,
        start_time: startTime,
        end_time: endTime,
        duration_days: durationDays,
        duration_hours: durationHours,
        short_leave_month: shortLeaveMonth,
        short_leave_slot: shortLeaveSlot,
        reason,
      }).select('*').single();
      if (insertError?.code === '23505') return json({ error: 'Both monthly Short Leave occasions have already been requested or approved.' }, 409);
      if (insertError) throw insertError;
      const { data: managers } = await service.from('school_profiles').select('user_id').eq('active',true).in('role',['admin','principal']);
      await notifyRecipients((managers||[]).map((x:any)=>x.user_id),'New leave application',(profileRow.full_name||profileRow.username)+' submitted a '+leaveType.replace('_',' ')+' request for '+fromDate+'.','leave',inserted.id);
      const { data: state } = await service.from('school_state').select('revision').eq('id', 'main').maybeSingle();
      await service.from('school_events').insert({ revision: Number(state?.revision || 1), updated_by: authData.user.id });
      return json({ application: inserted });
    }

    
    if (action === 'leave-admin-upsert') {
      if(!isManager)return json({error:'Only Principal or Admin can manage leave records.'},403);
      const id=String(body?.id||'');
      let existing:any=null;
      if(id){const {data,error}=await service.from('leave_applications').select('*').eq('id',id).maybeSingle();if(error)throw error;if(!data)return json({error:'Leave record not found.'},404);existing=data;}
      const username=String(body?.username||existing?.username||'').trim().toLowerCase();
      const {data:target,error:targetError}=await service.from('school_profiles').select('user_id,username,full_name').eq('username',username).maybeSingle();
      if(targetError)throw targetError;
      if(!target)return json({error:'Select a staff account.'},404);
      const leaveType=String(body?.leaveType||existing?.leave_type||'full_day');
      const category=String(body?.category||existing?.leave_category||'casual');
      const fromDate=validISODate(body?.fromDate||existing?.from_date);
      const toDate=validISODate(body?.toDate||existing?.to_date||fromDate);
      const reason=String(body?.reason??existing?.reason??'').trim();
      if(!['full_day','half_day','short_leave'].includes(leaveType))return json({error:'Invalid leave type.'},400);
      if(!['casual','medical','duty','other'].includes(category))return json({error:'Invalid leave category.'},400);
      if(!reason||reason.length>1000)return json({error:'Enter a reason (maximum 1000 characters).'},400);
      if(toDate<fromDate)return json({error:'The ending date cannot be before the starting date.'},400);
      let durationDays=0,durationHours=0,halfDaySession:string|null=null,startTime:string|null=null,endTime:string|null=null,shortLeaveMonth:string|null=null,shortLeaveSlot:number|null=null;
      if(leaveType==='full_day'){
        const {data:settings,error}=await service.from('school_leave_settings').select('day_count_mode').eq('id','main').maybeSingle();if(error)throw error;
        const mode=settings?.day_count_mode;if(!['calendar_days','working_days'].includes(mode))return json({error:'Set Calendar Days or Working Days in Leave Settings first.'},400);
        if(countCalendarDays(fromDate,toDate)>62)return json({error:'A single leave record cannot exceed 62 calendar days.'},400);
        if(mode==='calendar_days')durationDays=countCalendarDays(fromDate,toDate);
        else{const {data:holidays,error:holidayError}=await service.from('school_holidays').select('holiday_date').gte('holiday_date',fromDate).lte('holiday_date',toDate);if(holidayError)throw holidayError;durationDays=countWorkingDays(fromDate,toDate,new Set((holidays||[]).map((x:any)=>x.holiday_date)));}
        if(durationDays<1)return json({error:'The selected date range contains no chargeable leave days.'},400);
      }else if(leaveType==='half_day'){
        if(fromDate!==toDate)return json({error:'Half Day must be for one date only.'},400);
        halfDaySession=String(body?.halfDaySession||existing?.half_day_session||'morning');if(!['morning','afternoon'].includes(halfDaySession))return json({error:'Choose Morning or Afternoon.'},400);durationDays=0.5;
      }else{
        if(fromDate!==toDate)return json({error:'Short Leave must be for one date only.'},400);
        startTime=String(body?.startTime||existing?.start_time||'');endTime=String(body?.endTime||existing?.end_time||'');
        try{durationHours=calculateShortLeaveHours(startTime,endTime);}catch(error){return json({error:error instanceof Error?error.message:String(error)},400);}
        if(durationHours<=0||durationHours>1)return json({error:'Short Leave must be greater than 0 and no more than 1 hour.'},400);
        shortLeaveMonth=fromDate.slice(0,7)+'-01';
        const {data:used,error:usedError}=await service.from('leave_applications').select('id,short_leave_slot').eq('user_id',target.user_id).eq('leave_type','short_leave').eq('short_leave_month',shortLeaveMonth).in('status',['pending','approved']);
        if(usedError)throw usedError;
        const usedSlots=new Set((used||[]).filter((x:any)=>x.id!==id).map((x:any)=>Number(x.short_leave_slot)));
        shortLeaveSlot=existing?.short_leave_month===shortLeaveMonth&&existing?.short_leave_slot&&!usedSlots.has(Number(existing.short_leave_slot))?Number(existing.short_leave_slot):([1,2].find(slot=>!usedSlots.has(slot))||null);
        if(!shortLeaveSlot)return json({error:'This staff member already has two pending/approved Short Leave occasions this month.'},409);
      }
      const status=String(body?.status||existing?.status||'pending');
      if(!['pending','approved','rejected'].includes(status))return json({error:'Invalid leave status.'},400);
      const payload:any={user_id:target.user_id,username:target.username,full_name:target.full_name||target.username,leave_type:leaveType,leave_category:category,from_date:fromDate,to_date:toDate,half_day_session:halfDaySession,start_time:startTime,end_time:endTime,duration_days:durationDays,duration_hours:durationHours,short_leave_month:shortLeaveMonth,short_leave_slot:shortLeaveSlot,reason,status,principal_comment:String(body?.comment||existing?.principal_comment||'').trim().slice(0,1000),reviewed_by:status==='pending'?null:authData.user.id,reviewed_at:status==='pending'?null:new Date().toISOString(),updated_at:new Date().toISOString()};
      let result:any;
      if(existing){const {data,error}=await service.from('leave_applications').update(payload).eq('id',id).select('*').single();if(error?.code==='23505')return json({error:'This Short Leave slot is already in use.'},409);if(error)throw error;result=data;}
      else{const {data,error}=await service.from('leave_applications').insert(payload).select('*').single();if(error?.code==='23505')return json({error:'Both monthly Short Leave occasions are already used.'},409);if(error)throw error;result=data;}
      await notifyRecipients([target.user_id],'Leave record '+(existing?'updated':'added'),'A leave record for '+fromDate+' to '+toDate+' was '+status+'.','leave',result.id);
      return json({application:result});
    }
    if (action === 'leave-admin-delete') {
      if(!isManager)return json({error:'Only Principal or Admin can delete leave records.'},403);
      const id=String(body?.id||'');if(!id)return json({error:'Leave record ID is required.'},400);
      const {data:row,error:readError}=await service.from('leave_applications').select('id,user_id').eq('id',id).maybeSingle();if(readError)throw readError;if(!row)return json({error:'Leave record not found.'},404);
      const {error}=await service.from('leave_applications').delete().eq('id',id);if(error)throw error;
      await notifyRecipients([row.user_id],'Leave record deleted','A leave record was removed by the Principal/Admin.','leave',id);
      return json({ok:true});
    }

    if (action === 'leave-review') {
      if (!isManager) return json({ error: 'Only Principal or Admin can approve/reject leave.' }, 403);
      const id = String(body?.id || '');
      const status = String(body?.status || '');
      const comment = String(body?.comment || '').trim().slice(0, 1000);
      if (!id || !['approved', 'rejected'].includes(status)) return json({ error: 'Invalid leave review request.' }, 400);
      const { data: updated, error } = await service.from('leave_applications').update({
        status, principal_comment: comment, reviewed_by: authData.user.id,
        reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq('id', id).eq('status', 'pending').select('*').maybeSingle();
      if (error) throw error;
      if (!updated) return json({ error: 'This application has already been reviewed or does not exist.' }, 409);
      await notifyRecipients([updated.user_id],'Leave request '+status,'Your leave request for '+updated.from_date+' to '+updated.to_date+' was '+status+'.'+(comment?' Principal comment: '+comment:''),'leave',updated.id);
      const { data: state } = await service.from('school_state').select('revision').eq('id', 'main').maybeSingle();
      await service.from('school_events').insert({ revision: Number(state?.revision || 1), updated_by: authData.user.id });
      return json({ application: updated });
    }

    return json({ error: 'Unknown action.' }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : 'Unexpected server error.' }, 500);
  }
});
