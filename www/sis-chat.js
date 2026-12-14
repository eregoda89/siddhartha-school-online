/* SIS 4.1.0 staff chat UI. Groups are derived from active staff role/class assignments. */
(function (root) {
  'use strict';
  const state = {
    groups: [], selected: { groupType: 'school', className: null },
    messages: [], draft: '', searchMode: false, active: false, timer: null, busy: false, error: '', health: null, healthUserId: null
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
  const currentUser = () => typeof user !== 'undefined' ? user : null;
  const manager = () => ['admin','principal'].includes(currentUser()?.role);
  const canManage = group => manager() ||
    (currentUser()?.role === 'class_teacher' && group?.groupType === 'class' &&
      (currentUser()?.classes || []).includes(group.className));
  const groupKey = group => group.groupType === 'school' ? 'school' : 'class:' + group.className;
  const groupTitle = group => group.groupType === 'school' ? 'Whole-School Group' : group.className + ' Class Group';

  async function invoke(body) {
    if (typeof root.sisCloudInvoke !== 'function') throw new Error('Online service is not connected. Please sign in again.');
    return root.sisCloudInvoke(body);
  }
  function friendlyError(error) {
    const message=String(error?.message||error||'Could not refresh chat.');
    if(error?.status===404||/unknown action|chat-health|function not found/i.test(message))return 'The deployed Supabase school-api is older than this app or unavailable. Deploy the latest school-api Edge Function, then retry.';
    if(/sis_chat_messages|sis_chat_reads|bucket not found|sis-chat-attachments|schema cache/i.test(message))return 'The Staff Chat database setup is incomplete. Apply supabase/migrations/003_sis_410_chat.sql in Supabase SQL Editor, then retry.';
    if(/jwt|not authenticated|401/i.test(message))return 'Your online session has expired. Sign out and sign in again.';
    if(/permission|403|active staff/i.test(message))return 'This account does not have active Staff Chat permission. Check the staff account role and assigned classes.';
    if(/online service is not connected|cloud service is not configured/i.test(message))return 'The app is not connected to Supabase. Check the cloud configuration and sign in again.';
    return message;
  }
  function healthHtml() {
    if(!state.health)return '';
    const checks=state.health.checks||{};
    const rows=[['Active staff account','activeStaff'],['Messages table','messagesTable'],['Read receipts table','readReceiptsTable'],['Private attachment bucket','attachmentsBucket']];
    return '<section class="sis-chat-health '+(state.health.ok?'ready':'failed')+'"><b>Staff Chat system check · '+(state.health.ok?'Ready':'Needs setup')+'</b><ul>'+rows.map(([label,key])=>{const detailKey=key==='readReceiptsTable'?'readReceiptsTable':key;const detail=state.health.details?.[detailKey];return '<li class="'+(checks[key]?'ok':'bad')+'">'+(checks[key]?'✓ ':'✕ ')+esc(label)+(detail&&!checks[key]?' <small>('+esc(detail)+')</small>':'')+'</li>';}).join('')+'</ul>'+(state.health.ok?'':'<p>'+esc(state.health.hint||'Complete the missing Supabase setup and retry.')+'</p>')+'</section>';
  }
  function selectedGroup() {
    return state.groups.find(g => groupKey(g) === groupKey(state.selected)) || state.groups[0] || null;
  }
  function groupListHtml() {
    if (!state.groups.length) return '<p class="muted">No chat groups are available for this account.</p>';
    return state.groups.map(group => {
      const active = groupKey(group) === groupKey(state.selected);
      const type = group.groupType;
      const cls = encodeURIComponent(group.className || '');
      const click = "SISChat.selectGroup('" + type + "','" + cls + "')";
      return '<button class="sis-chat-group ' + (active ? 'active' : '') + '" onclick="' + click + '">' +
        '<span class="sis-chat-group-icon">' + (type === 'school' ? '🏫' : '💬') + '</span>' +
        '<span><b>' + esc(group.label) + '</b><small>' +
        (type === 'school' ? 'All active staff' : 'Assigned class staff') + '</small></span>' +
        (group.unreadCount ? '<strong class="sis-status pending">' + Number(group.unreadCount) + '</strong>' : '') +
        '</button>';
    }).join('');
  }
  function messagesHtml() {
    if (!state.messages.length) return '<div class="sis-chat-empty"><b>No messages yet</b><p class="muted">Start the conversation with your school staff.</p></div>';
    return state.messages.map(message => {
      const own = message.sender_id === currentUser()?.id;
      const mayDelete = own || canManage(selectedGroup());
      const attachment = message.attachment_path
        ? '<p><button class="secondary" onclick="SISChat.openAttachment(\'' + esc(message.id) + '\')">📎 ' +
          esc(message.attachment_name || 'Download attachment') + '</button></p>' : '';
      const body = message.message ? '<p>' + esc(message.message).replace(/\n/g, '<br>') + '</p>' : '';
      const announcement = message.is_announcement ? '<span class="sis-status approved">Announcement</span>' : '';
      const deleteButton = mayDelete
        ? '<div class="tools noPrint"><button class="danger" onclick="SISChat.deleteMessage(\'' + esc(message.id) + '\')">Delete</button></div>' : '';
      return '<article class="sis-chat-message ' + (own ? 'own' : '') + '">' +
        '<div class="sis-chat-message-meta"><b>' + esc(message.sender_full_name || message.sender_username || 'Staff') +
        '</b>' + announcement + '<time>' + esc(new Date(message.created_at).toLocaleString()) + '</time></div>' +
        body + attachment + deleteButton + '</article>';
    }).join('');
  }
  function layoutHtml() {
    const group = selectedGroup();
    const managerControls = group && canManage(group)
      ? '<label class="sis-chat-privacy"><input id="sisChatAnnouncement" type="checkbox"> Send as announcement</label>' : '';
    const groupType = group?.groupType === 'school' ? 'Messages for all active school staff' : 'Messages for staff assigned to this class';
    return healthHtml() + '<div class="sis-chat-layout">' +
      '<aside class="sis-chat-groups"><h3>Chat Groups</h3>' + groupListHtml() + '</aside>' +
      '<section class="sis-chat-conversation">' +
      '<div class="sis-chat-conversation-head"><h3>' + (group ? esc(groupTitle(group)) : 'Chat') + '</h3><small>' + groupType + '</small>' +
      '<div class="tools noPrint"><input id="sisChatSearch" type="search" maxlength="100" placeholder="Search messages">' +
      '<button class="secondary" onclick="SISChat.search()">Search</button>' +
      '<button class="secondary" onclick="SISChat.refresh()">Refresh</button>' +
      '<button class="secondary" onclick="SISExport.exportChat()">Download Chat</button></div></div>' +
      '<div class="sis-chat-messages" id="sisChatMessages">' + messagesHtml() + '</div>' +
      '<div class="sis-chat-compose noPrint"><textarea id="sisChatText" maxlength="4000" oninput="SISChat.updateDraft(this.value)" placeholder="Write a message (maximum 4000 characters)">' + esc(state.draft) + '</textarea>' +
      '<div class="sis-chat-compose-foot"><label><input id="sisChatFile" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.docx,.xlsx,.pptx"> <small>Attachment: max 5 MB</small></label>' +
      '<button id="sisChatSend" onclick="SISChat.send()">Send</button></div>' + managerControls + '</div>' +
      '</section></div>' +
      '<p class="muted sis-chat-privacy">Privacy: only authenticated staff with access to this group can read its messages. Student and parent phone numbers are not displayed in chat.</p>' +
      (state.error ? '<p class="notice bad">' + esc(state.error) + '</p>' : '');
  }
  function render() {
    return '<section class="panel sis-chat-shell"><div class="sectionHead"><div><h2>Staff Chat</h2>' +
      '<p>Class-wise groups and one whole-school group.</p></div><button class="secondary" onclick="SISChat.refresh()">Check connection / Retry</button></div>' +
      '<div id="sisChatRoot">' + layoutHtml() + '</div></section>';
  }
  function paint() {
    const rootEl = document.getElementById('sisChatRoot');
    if (!rootEl) return;
    rootEl.innerHTML = layoutHtml();
    const box = document.getElementById('sisChatMessages');
    if (box) box.scrollTop = box.scrollHeight;
  }
  async function loadGroups() {
    const result = await invoke({ action: 'chat-groups' });
    state.groups = Array.isArray(result.groups) ? result.groups : [];
    if (!state.groups.some(g => groupKey(g) === groupKey(state.selected))) {
      state.selected = state.groups[0]
        ? { groupType: state.groups[0].groupType, className: state.groups[0].className }
        : { groupType: 'school', className: null };
    }
  }
  async function loadMessages() {
    const group = selectedGroup();
    if (!group) { state.messages = []; paint(); return; }
    const result = await invoke({
      action: 'chat-list', groupType: group.groupType,
      className: group.className || null, limit: 100
    });
    state.messages = Array.isArray(result.messages) ? result.messages : [];
    state.searchMode = false;
    await loadGroups();
    paint();
  }
  async function refresh(quiet = false) {
    if (state.busy) return;
    state.busy = true;
    state.error = '';
    try {
      if (!state.health || !quiet) {
        const health = await invoke({ action: 'chat-health' });
        state.health = health;
      }
      if (!state.health?.ok) {
        state.groups = [];
        state.messages = [];
        state.error = state.health?.hint || 'Staff Chat setup is incomplete.';
      } else {
        await loadGroups();
        await loadMessages();
        state.error = '';
      }
    } catch (error) {
      state.health = null;
      state.error = friendlyError(error);
      if (!quiet) alert(state.error);
    } finally {
      state.busy = false;
      paint();
    }
  }
  async function selectGroup(type, encodedClass) {
    state.selected = {
      groupType: type,
      className: type === 'class' ? decodeURIComponent(encodedClass || '') : null
    };
    state.messages = [];
    state.searchMode = false;
    paint();
    try { await loadMessages(); }
    catch (error) { state.error = friendlyError(error); paint(); }
  }
  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error || new Error('Could not read attachment.'));
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.readAsDataURL(file);
    });
  }
  function updateDraft(value) { state.draft = String(value || '').slice(0, 4000); }
  async function send() {
    if (state.busy) return;
    const message = document.getElementById('sisChatText')?.value || '';
    const file = document.getElementById('sisChatFile')?.files?.[0] || null;
    const group = selectedGroup();
    if (!group) return alert('Choose a chat group first.');
    if (!message.trim() && !file) return alert('Write a message or attach a file.');
    if (file && file.size > 5 * 1024 * 1024) return alert('Attachments must be smaller than 5 MB.');
    const announcement = !!document.getElementById('sisChatAnnouncement')?.checked;
    state.busy = true; state.draft = message;
    const sendButton = document.getElementById('sisChatSend');
    if (sendButton) { sendButton.disabled = true; sendButton.textContent = 'Sending…'; }
    let sent = false;
    try {
      const payload = { action: 'chat-send', groupType: group.groupType, className: group.className || null, message, isAnnouncement: announcement };
      if (file) { payload.fileName = file.name; payload.fileMime = file.type || 'application/octet-stream'; payload.fileBase64 = await readFileAsBase64(file); }
      await invoke(payload);
      sent = true; state.draft = '';
      await loadMessages();
    } catch (error) {
      state.error = sent ? 'Message sent, but the conversation could not refresh. Press Refresh. ' + friendlyError(error) : 'Message could not be sent: ' + friendlyError(error);
      if (!sent) state.draft = message;
      alert(state.error);
    } finally { state.busy = false; paint(); }
  }
  async function search() {
    const query = document.getElementById('sisChatSearch')?.value?.trim() || '';
    const group = selectedGroup();
    if (query.length < 2) return alert('Enter at least two characters to search.');
    if (!group) return;
    try {
      const result = await invoke({
        action: 'chat-search', groupType: group.groupType,
        className: group.className || null, query
      });
      state.messages = Array.isArray(result.messages) ? result.messages : [];
      state.searchMode = true;
      paint();
    } catch (error) { alert('Message search failed: ' + friendlyError(error)); }
  }
  async function openAttachment(id) {
    try {
      const result = await invoke({ action: 'chat-attachment-url', id });
      if (!result.url) throw new Error('Attachment link was not returned.');
      window.open(result.url, '_blank', 'noopener');
    } catch (error) { alert('Could not open attachment: ' + friendlyError(error)); }
  }
  async function deleteMessage(id) {
    if (!confirm('Delete this message and its attachment?')) return;
    try {
      await invoke({ action: 'chat-delete', id });
      await refresh(true);
    } catch (error) { alert('Could not delete message: ' + friendlyError(error)); }
  }
  function mount() {
    const id=currentUser()?.id||null;
    if(state.healthUserId!==id){state.health=null;state.healthUserId=id;state.error='';}
    if (state.active) { refresh(true); return; }
    state.active = true;
    refresh(true);
    state.timer = window.setInterval(() => {
      if (typeof page !== 'undefined' && page === 'chat' && !state.searchMode) refresh(true);
    }, 15000);
  }
  function stop() {
    if (state.timer) window.clearInterval(state.timer);
    state.timer = null;
    state.active = false;
  }
  function stopIfNotChat(nextPage) { if (nextPage !== 'chat') stop(); }
  function exportRows() {
    return [
      ['Date and Time', 'Group', 'Sender', 'Announcement', 'Message', 'Attachment'],
      ...state.messages.map(message => [
        message.created_at || '',
        message.group_type === 'school' ? 'Whole School' : message.class_name || '',
        message.sender_full_name || message.sender_username || '',
        message.is_announcement ? 'Yes' : 'No',
        message.message || '',
        message.attachment_name || ''
      ])
    ];
  }
  root.SISChat = {
    render, mount, stop, stopIfNotChat,
    refresh: () => refresh(false), selectGroup, send, search, updateDraft,
    openAttachment, deleteMessage, exportRows
  };
})(window);
