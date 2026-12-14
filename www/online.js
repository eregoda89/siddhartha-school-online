/* Siddhartha School App - cloud bridge
   Keeps the supplied V3.1 application logic and connects its data model to a
   secured Supabase Edge Function. The Edge Function is the only path to school data.
*/
(function () {
  'use strict';

  const cfg = window.SCHOOL_CLOUD_CONFIG || {};
  const publicApiKey = cfg.supabasePublishableKey || cfg.supabaseAnonKey || '';
  const configured = /^https:\/\//.test(cfg.supabaseUrl || '') &&
    !String(cfg.supabaseUrl).includes('YOUR-PROJECT') &&
    String(publicApiKey).length > 20 &&
    !String(publicApiKey).includes('YOUR_SUPABASE');

  let cloudClient = null;
  let cloudSession = false;
  let cloudRevision = 0;
  let cloudUserId = null;
  let cloudTimer = null;
  let cloudBusy = false;
  let cloudAgain = false;
  let cloudDirty = false;
  let cloudSubscription = null;
  let cloudStatusText = configured ? 'Cloud is ready. Sign in to connect.' : 'Local mode — cloud setup is not complete.';
  let cloudStatusType = configured ? 'pending' : 'local';

  const originalLogin = login;
  const originalSave = save;
  const originalRender = render;
  const originalDownload = download;
  const originalAddUser = addUser;
  const originalChangePass = changePass;
  const originalCommitTeachers = typeof commitTeachers === 'function' ? commitTeachers : null;
  const originalRestoreData = restoreData;
  const originalRestoreFile = restoreFile;
  const originalConnectFolder = connectFolder;

  function loginEmail(username) {
    const name = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{1,48}$/.test(name)) {
      throw new Error('Username must use English letters, numbers, dot, underscore or hyphen.');
    }
    return `${name}@login.siddhartha.local`;
  }

  function setCloudStatus(message, type = 'pending') {
    cloudStatusText = message;
    cloudStatusType = type;
    const el = document.getElementById('cloudStatus');
    if (el) {
      el.className = `cloudStatus ${type}`;
      el.innerHTML = `<span>${escapeHtml(message)}</span>${type === 'error' && cloudSession ? ' <button class="cloudRefresh" onclick="cloudReloadFromServer()">Refresh from server</button>' : ''}`;
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  async function invokeCloud(body) {
    if (!cloudClient) throw new Error('Cloud service is not configured.');
    const { data, error } = await cloudClient.functions.invoke('school-api', { body });
    if (error) {
      let message = error.message || 'Cloud request failed.';
      let status = error.context && error.context.status;
      try {
        if (error.context && typeof error.context.json === 'function') {
          const detail = await error.context.json();
          if (detail && detail.error) message = detail.error;
        }
      } catch (_) {}
      const e = new Error(message);
      e.status = status;
      throw e;
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }
  window.sisCloudInvoke = invokeCloud;

  function applyCloudData(result) {
    if (!result || !result.db || !result.profile) throw new Error('Cloud response is incomplete.');
    db = result.db;
    user = result.profile;
    cloudRevision = Number(result.revision || 0);
    cloudUserId = result.profile.id || null;
    cloudSession = true;
    cloudDirty = false;
    try { localStorage.setItem('smmv-v1', JSON.stringify(db)); } catch (_) {}
    const assigned = allowed();
    if (!assigned.includes(cls)) cls = assigned[0] || '';
    if (!Number.isFinite(Number(term))) term = 1;
  }

  async function loadCloudData() {
    const result = await invokeCloud({ action: 'load' });
    applyCloudData(result);
    return result;
  }

  function stopRealtime() {
    if (cloudSubscription && cloudClient) {
      cloudClient.removeChannel(cloudSubscription);
      cloudSubscription = null;
    }
  }

  function startRealtime() {
    stopRealtime();
    if (!cloudClient || !cloudSession) return;
    cloudSubscription = cloudClient
      .channel('siddhartha-school-live-sync')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'school_events' }, payload => {
        if (!cloudSession || payload?.new?.updated_by === cloudUserId) return;
        if (cloudDirty || cloudBusy || cloudTimer) {
          setCloudStatus('Another device has updated data. Your unsynced changes are protected; refresh after saving.', 'pending');
          return;
        }
        cloudReloadFromServer(false);
      })
      .subscribe();
  }

  async function cloudReloadFromServer(confirmDiscard = true) {
    if (!cloudSession) return;
    if (cloudDirty && confirmDiscard && !confirm('There are unsynced changes on this device. Reloading will discard them. Continue?')) return;
    try {
      const oldPage = page;
      const oldClass = cls;
      const oldTerm = term;
      setCloudStatus('Refreshing data from the online database…', 'pending');
      await loadCloudData();
      page = oldPage;
      cls = allowed().includes(oldClass) ? oldClass : (allowed()[0] || '');
      term = oldTerm;
      setCloudStatus('Connected — latest school data loaded.', 'success');
      render();
    } catch (e) {
      setCloudStatus(`Refresh failed: ${e.message}`, 'error');
    }
  }
  window.cloudReloadFromServer = cloudReloadFromServer;

  async function cloudSyncNow() {
    if (!cloudSession || !user) return;
    if (cloudBusy) { cloudAgain = true; return; }
    cloudBusy = true;
    const snapshot = JSON.stringify(db);
    try {
      setCloudStatus('Uploading changes to the online database…', 'pending');
      const result = await invokeCloud({ action: 'save', db: JSON.parse(snapshot), revision: cloudRevision });
      cloudRevision = Number(result.revision || cloudRevision);
      cloudDirty = JSON.stringify(db) !== snapshot;
      setCloudStatus(cloudDirty ? 'Changes saved; syncing newer edits…' : 'All changes saved online.', 'success');
      if (cloudDirty) cloudAgain = true;
    } catch (e) {
      cloudDirty = true;
      setCloudStatus(`Cloud sync failed: ${e.message}`, 'error');
    } finally {
      cloudBusy = false;
      if (cloudAgain) {
        cloudAgain = false;
        queueCloudSync();
      }
    }
  }

  function queueCloudSync() {
    if (!cloudSession) return;
    cloudDirty = true;
    if (cloudTimer) clearTimeout(cloudTimer);
    setCloudStatus('Changes made — waiting to sync…', 'pending');
    cloudTimer = setTimeout(() => {
      cloudTimer = null;
      cloudSyncNow();
    }, 850);
  }

  async function finishCloudLogin() {
    const result = await loadCloudData();
    cls = allowed()[0] || '';
    term = 1;
    page = 'dashboard';
    setCloudStatus('Connected — school data is online.', 'success');
    startRealtime();
    render();
  }

  login = async function () {
    if (!configured) return originalLogin();
    if (!cloudClient) return alert('Online service is not available. Check your internet connection and Supabase setup.');
    const username = document.getElementById('uname')?.value || '';
    const password = document.getElementById('pwd')?.value || '';
    if (!username.trim() || !password) return alert('Enter your username and password.');
    try {
      setCloudStatus('Signing in securely…', 'pending');
      const { error } = await cloudClient.auth.signInWithPassword({ email: loginEmail(username), password });
      if (error) throw error;
      await finishCloudLogin();
    } catch (e) {
      cloudSession = false;
      try { await cloudClient.auth.signOut(); } catch (_) {}
      setCloudStatus(`Login failed: ${e.message}`, 'error');
      alert(`Login failed: ${e.message}`);
    }
  };

  save = function () {
    originalSave();
    if (cloudSession) queueCloudSync();
  };

  render = function () {
    originalRender();
    const nav = document.getElementById('nav');
    if (nav) nav.innerHTML = nav.innerHTML.replace('onclick="user=null;render()"', 'onclick="logoutCloud()"');
    if (configured) {
      document.querySelectorAll('button').forEach(button => {
        if (button.textContent.trim() === 'Connect data folder' || button.textContent.trim() === 'Open data folder') button.style.display = 'none';
      });
    }
    const main = document.getElementById('main');
    if (!user && configured && main) {
      main.innerHTML = main.innerHTML.replace('Initial account: admin / admin123. Change password in Settings.', 'Online login: use your school username and password. Admin username: admin.');
      main.innerHTML = main.innerHTML.replace('Initial account: admin / admin123', 'Online login required. Admin username: admin.');
    }
    if (configured && main && !document.getElementById('cloudStatus')) {
      main.insertAdjacentHTML('afterbegin', '<div id="cloudStatus" class="cloudStatus"></div>');
    }
    const status = document.getElementById('cloudStatus');
    if (status) {
      status.className = `cloudStatus ${cloudStatusType}`;
      status.innerHTML = `<span>${escapeHtml(cloudStatusText)}</span>${cloudStatusType === 'error' && cloudSession ? ' <button class="cloudRefresh" onclick="cloudReloadFromServer()">Refresh from server</button>' : ''}`;
    }
  };

  window.logoutCloud = async function () {
    if (cloudDirty && cloudSession) {
      await cloudSyncNow();
      if (cloudDirty) return alert('Your changes are not yet synced. Resolve the sync issue before logging out.');
    }
    stopRealtime();
    if (cloudClient) await cloudClient.auth.signOut();
    cloudSession = false;
    cloudUserId = null;
    user = null;
    render();
  };

  addUser = async function () {
    if (!cloudSession) return originalAddUser();
    if (!user || !['admin', 'principal'].includes(user.role)) return;
    const username = $('newuser').value.trim();
    const password = $('newpass').value;
    const role = $('role').value;
    const classesAssigned = [...document.querySelectorAll('.assign:checked')].map(x => x.value);
    if (!/^[a-z0-9._-]{1,48}$/i.test(username)) return alert('Username must use English letters, numbers, dot, underscore or hyphen.');
    if (password.length < 6) return alert('Password must contain at least 6 characters.');
    if (username.toLowerCase() === String(user.name||'').toLowerCase()) return alert('Use Settings to change your own password');
    if (role === 'class_teacher' && !classesAssigned.length) return alert('Assign at least one class to a Class Teacher.');
    if (user.role === 'principal' && role === 'admin') return alert('Only an Administrator can create an Administrator account.');
    const existing = db.users.find(x => String(x.name||'').toLowerCase() === username.toLowerCase());
    if (existing && !confirm('Update existing account?')) return;
    try {
      setCloudStatus('Saving account securely…', 'pending');
      const result = await invokeCloud({
        action: 'create-user',
        account: {
          username, password, role, classes: classesAssigned, staffCategory: $('newstaffcategory')?.value || 'unclassified',
          fullName: $('newfull')?.value.trim() || username,
          staffId: $('newstaff')?.value.trim() || '',
          phone: $('newphone')?.value.trim() || '',
          email: $('newemail')?.value.trim() || '',
          designation: $('newdesignation')?.value.trim() || '',
          subjects: $('newsubjects')?.value.split(/[;,|]+/).map(x => x.trim()).filter(Boolean) || [],
          address: $('newaddress')?.value.trim() || '',
          update: !!existing
        }
      });
      db.users = result.users || db.users;
      setCloudStatus('Account saved online.', 'success');
      document.getElementById('sisAccountForm')?.reset();
      document.querySelectorAll('#sisAccountForm .assign').forEach(x=>x.checked=false);
      render();
    } catch (e) {
      setCloudStatus(`Account save failed: ${e.message}`, 'error');
      alert(e.message);
    }
  };

  changePass = async function () {
    if (!cloudSession) return originalChangePass();
    const next = prompt('New password (at least 8 characters)');
    if (!next) return;
    if (next.length < 8) return alert('Use at least 8 characters for the new password.');
    const confirmNext = prompt('Re-enter the new password');
    if (confirmNext !== next) return alert('Passwords do not match.');
    try {
      const { error } = await cloudClient.auth.updateUser({ password: next });
      if (error) throw error;
      alert('Password changed successfully.');
    } catch (e) { alert(`Password change failed: ${e.message}`); }
  };

  if (originalCommitTeachers) {
    commitTeachers = async function () {
      if (!cloudSession) return originalCommitTeachers();
      if (!user || !['admin', 'principal'].includes(user.role) || !teacherPending) return;
      if (!confirm(`Save ${teacherPending.length} teacher accounts online?`)) return;
      const accounts = teacherPending.map(r => ({
        username: r.name,
        password: r.pass || null,
        role: r.role,
        staffCategory: r.staffCategory || 'unclassified',
        classes: r.classes || [],
        staffId: r.staffId || '',
        fullName: r.fullName || r.name,
        phone: r.phone || '',
        email: r.email || '',
        designation: r.designation || '',
        subjects: r.subjects || [],
        address: r.address || '',
        update: !!r.existing
      }));
      try {
        setCloudStatus('Uploading teacher accounts…', 'pending');
        const result = await invokeCloud({ action: 'bulk-users', accounts });
        db.users = result.users || db.users;
        teacherPending = null;
        setCloudStatus('Teacher accounts uploaded successfully.', 'success');
        render();
        alert(`${accounts.length} teacher accounts saved online.`);
      } catch (e) {
        setCloudStatus(`Teacher upload failed: ${e.message}`, 'error');
        alert(`Teacher upload failed: ${e.message}`);
      }
    };
  }

  restoreData = async function (d) {
    if (!d || d.version !== 1 || !d.years || !Array.isArray(d.users) || !d.users.some(u => u.role === 'admin')) {
      throw new Error('Invalid backup');
    }
    if (!cloudSession) return originalRestoreData(d);
    if (!admin()) throw new Error('Only the administrator can restore the school backup.');
    const existingUsers = db.users;
    db = d;
    db.users = existingUsers;
    cloudDirty = true;
    try { localStorage.setItem('smmv-v1', JSON.stringify(db)); } catch (_) {}
    await cloudSyncNow();
    if (cloudDirty) throw new Error('Backup is not synced. Resolve the cloud sync issue before continuing.');
    setCloudStatus('Backup restored to the online database.', 'success');
    render();
  };

  connectFolder = function () {
    if (configured) return alert('Online mode uses the shared cloud database. Sign in and use Download backup / Restore backup instead of connecting a local data folder.');
    return originalConnectFolder();
  };

  restoreFile = async function () {
    if (!admin()) return;
    try {
      const file = $('restore').files[0];
      if (!file) return;
      const data = JSON.parse(await file.text());
      if (!confirm('Replace the current school academic data with this backup?')) return;
      await restoreData(data);
      alert('Backup restored.');
    } catch (e) { alert(`Restore failed: ${e.message}`); }
  };

  async function nativeDownload(name, data, type) {
    const native = window.SchoolNative;
    if (!native?.Filesystem || !native?.Share) throw new Error('Native file support is not loaded.');
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error || new Error('Could not prepare file.'));
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.readAsDataURL(blob);
    });
    const result = await native.Filesystem.writeFile({
      path: name,
      data: base64,
      directory: native.Directory.Cache,
      recursive: true
    });
    await native.Share.share({ title: name, text: 'File exported from Siddhartha School App', url: result.uri, dialogTitle: 'Save or share file' });
  }

  download = function (name, data, type = 'application/json') {
    if (window.Capacitor?.isNativePlatform?.() && window.SchoolNative) {
      return nativeDownload(name, data, type).catch(e => { alert(`Download failed: ${e.message}`); throw e; });
    }
    return originalDownload(name, data, type);
  };

  window.addEventListener('online', () => {
    if (cloudSession && cloudDirty) queueCloudSync();
  });
  window.addEventListener('offline', () => {
    if (cloudSession) setCloudStatus('Internet connection lost. Changes remain on this device until connection returns.', 'error');
  });

  async function initCloud() {
    if (!configured) {
      setCloudStatus('Local mode — edit www/cloud-config.js to connect the online database.', 'local');
      return;
    }
    if (!window.supabase?.createClient) {
      setCloudStatus('Cloud library could not load. Check your internet connection.', 'error');
      return;
    }
    cloudClient = window.supabase.createClient(cfg.supabaseUrl, publicApiKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    try {
      const { data: { session } } = await cloudClient.auth.getSession();
      if (session) {
        await finishCloudLogin();
      } else {
        setCloudStatus('Online login ready — enter your school account.', 'pending');
        render();
      }
    } catch (e) {
      try { await cloudClient.auth.signOut(); } catch (_) {}
      cloudSession = false;
      setCloudStatus(`Cloud connection error: ${e.message}`, 'error');
      render();
    }
  }

  initCloud();
})();
