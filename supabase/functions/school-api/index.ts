import { createClient } from 'npm:@supabase/supabase-js@2';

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
  };
}

function validateAccount(account: any, bulk = false) {
  const username = String(account?.username || '').trim().toLowerCase();
  const role = String(account?.role || '').toLowerCase();
  const classes = Array.isArray(account?.classes) ? account.classes.filter((x: unknown) => typeof x === 'string') : [];
  if (!/^[a-z0-9._-]{1,48}$/.test(username)) throw new Error('Invalid username. Use English letters, numbers, dot, underscore or hyphen.');
  if (!['admin', 'teacher', 'assistant'].includes(role)) throw new Error('Invalid account role.');
  if (bulk && role === 'admin') throw new Error('Administrator accounts cannot be bulk uploaded.');
  if (role !== 'admin' && classes.length === 0) throw new Error(`Assign at least one class to ${username}.`);
  if (classes.some((className: string) => !ALLOWED_CLASSES.includes(className))) throw new Error(`Invalid class assignment for ${username}.`);
  if (account.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(account.email))) throw new Error(`Invalid contact email for ${username}.`);
  if (account.password && String(account.password).length < 6) throw new Error(`Password for ${username} must contain at least 6 characters.`);
  if (!bulk && !account.password) throw new Error('A password is required for a new or updated account.');
  return {
    username,
    role,
    classes,
    full_name: String(account.fullName || username).trim(),
    staff_id: String(account.staffId || '').trim(),
    phone: String(account.phone || '').trim(),
    contact_email: String(account.email || '').trim(),
  };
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

    const listProfiles = async () => {
      const { data, error } = await service.from('school_profiles')
        .select('user_id,username,full_name,role,classes,staff_id,phone,contact_email,active')
        .eq('active', true).order('username');
      if (error) throw error;
      return (data || []).map(profileView);
    };

    if (action === 'load') {
      const { data: state, error } = await service.from('school_state').select('data,revision').eq('id', 'main').single();
      if (error) throw error;
      const schoolDb: any = structuredClone(state.data || {});
      if (!isAdmin) {
        const assigned = new Set<string>((profileRow.classes || []) as string[]);
        for (const [yearKey, yearData] of Object.entries(schoolDb.years || {})) {
          const classes = (yearData as any)?.classes || {};
          const filtered: Record<string, unknown> = {};
          for (const className of assigned) if (classes[className]) filtered[className] = classes[className];
          (schoolDb.years as any)[yearKey] = { ...(yearData as any), classes: filtered };
        }
        schoolDb.users = [profileView(profileRow)];
      } else {
        schoolDb.users = await listProfiles();
      }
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

      let nextData: any;
      if (isAdmin) {
        nextData = structuredClone(incoming);
        // Account credentials are never stored in the school JSON document.
        nextData.users = [];
      } else {
        nextData = structuredClone(current.data || {});
        nextData.years ||= {};
        const assigned = new Set<string>((profileRow.classes || []) as string[]);
        for (const [yearKey, yearData] of Object.entries(incoming.years || {})) {
          const incomingClasses = (yearData as any)?.classes || {};
          nextData.years[yearKey] ||= { classes: {} };
          nextData.years[yearKey].classes ||= {};
          for (const className of assigned) {
            if (incomingClasses[className]) nextData.years[yearKey].classes[className] = incomingClasses[className];
          }
        }
        // Teachers cannot change global school settings, accounts or the active year.
        nextData.year = current.data.year;
        nextData.version = current.data.version || 1;
        nextData.users = [];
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

    if (action === 'create-user') {
      if (!isAdmin) return json({ error: 'Only an administrator can manage accounts.' }, 403);
      const account = validateAccount(body.account, false);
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
      if (!isAdmin) return json({ error: 'Only an administrator can upload teacher accounts.' }, 403);
      const accounts = body.accounts;
      if (!Array.isArray(accounts) || accounts.length < 1 || accounts.length > 500) return json({ error: 'Upload must contain between 1 and 500 accounts.' }, 400);
      const validated = accounts.map((item: any) => ({ original: item, clean: validateAccount(item, true) }));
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

    return json({ error: 'Unknown action.' }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : 'Unexpected server error.' }, 500);
  }
});
