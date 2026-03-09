
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js';
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js';
import {
  getFirestore, doc, setDoc, getDoc, updateDoc, serverTimestamp,
  collection, query, where, getDocs, onSnapshot, orderBy, addDoc,
  limit, writeBatch, arrayUnion, runTransaction
} from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js';
import {
  getStorage, ref, uploadBytes, getDownloadURL
} from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-storage.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const els = {
  app: q('#app'), authScreen: q('#authScreen'), authError: q('#authError'),
  tabLogin: q('#tabLogin'), tabRegister: q('#tabRegister'),
  loginForm: q('#loginForm'), registerForm: q('#registerForm'),
  loginEmail: q('#loginEmail'), loginPassword: q('#loginPassword'),
  registerEmail: q('#registerEmail'), registerUsername: q('#registerUsername'),
  registerNickname: q('#registerNickname'), registerPassword: q('#registerPassword'),
  userSearch: q('#userSearch'), searchResults: q('#searchResults'), chatList: q('#chatList'),
  emptyState: q('#emptyState'), chatScreen: q('#chatScreen'), messagesWrap: q('#messagesWrap'), messages: q('#messages'),
  messageForm: q('#messageForm'), messageInput: q('#messageInput'),
  chatProfileBtn: q('#chatProfileBtn'), chatHeaderAvatar: q('#chatHeaderAvatar'), chatHeaderAvatarFallback: q('#chatHeaderAvatarFallback'),
  chatHeaderName: q('#chatHeaderName'), chatHeaderUsername: q('#chatHeaderUsername'),
  topUserName: q('#topUserName'), topUserUsername: q('#topUserUsername'),
  globalAvatarBtn: q('#globalAvatarBtn'), globalAvatarImg: q('#globalAvatarImg'), globalAvatarFallback: q('#globalAvatarFallback'),
  profileModal: q('#profileModal'), profileBg: q('#profileBg'), profileAvatarImg: q('#profileAvatarImg'), profileAvatarFallback: q('#profileAvatarFallback'),
  profileName: q('#profileName'), profileUsername: q('#profileUsername'), profileOwnerActions: q('#profileOwnerActions'),
  avatarInput: q('#avatarInput'), profileBgInput: q('#profileBgInput'),
  settingsModal: q('#settingsModal'), openSettingsBtn: q('#openSettingsBtn'), logoutBtn: q('#logoutBtn'),
  themeSelect: q('#themeSelect'), chatListBgInput: q('#chatListBgInput'), chatWallpaperInput: q('#chatWallpaperInput')
};

let me = null;
let meProfile = null;
let activeChat = null;
let unsubMessages = null;
let unsubChatList = null;
let searchTimer = null;
let profileCache = new Map();
let openProfileUid = null;

boot();

function boot() {
  bindTabs();
  bindEyes();
  bindForms();
  bindSearch();
  bindModals();
  bindSettings();
  bindUploads();
  bindComposer();
  bindProfileButtons();

  onAuthStateChanged(auth, async (user) => {
    try {
      if (!user) {
        cleanupSession();
        showAuth();
        return;
      }
      me = user;
      await ensureUserDoc(user);
      meProfile = await getUserProfile(user.uid, true);
      applyMyProfile();
      showApp();
      subscribeChatList();
    } catch (err) {
      console.error(err);
      showError(err.message || 'Ошибка инициализации');
      showAuth();
    }
  });
}

function bindTabs() {
  els.tabLogin.addEventListener('click', () => switchAuthTab('login'));
  els.tabRegister.addEventListener('click', () => switchAuthTab('register'));
}

function bindEyes() {
  document.querySelectorAll('[data-eye-for]').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.eyeFor);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.style.transform = 'translateY(-50%) scale(1.08)';
      setTimeout(() => { btn.style.transform = ''; }, 120);
    });
  });
}

function bindForms() {
  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    try {
      await signInWithEmailAndPassword(auth, els.loginEmail.value.trim(), els.loginPassword.value);
      els.loginPassword.value = '';
    } catch (err) {
      showError(humanAuthError(err));
    }
  });

  els.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    const email = els.registerEmail.value.trim();
    const username = normalizeUsername(els.registerUsername.value);
    const nickname = els.registerNickname.value.trim();
    const password = els.registerPassword.value;
    if (!/^@[a-z0-9_]{3,20}$/.test(username)) {
      showError('Username должен быть 3–20 символов: латиница, цифры, _.');
      return;
    }
    if (!nickname) {
      showError('Введите nickname.');
      return;
    }
    try {
      await ensureUsernameFree(username.slice(1));
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: nickname });
      await createInitialUserDocs(cred.user, username.slice(1), nickname);
      els.registerPassword.value = '';
    } catch (err) {
      showError(humanAuthError(err));
    }
  });
}

function bindSearch() {
  els.userSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const raw = els.userSearch.value.trim();
    if (!raw) {
      els.searchResults.classList.add('hidden');
      els.searchResults.innerHTML = '';
      renderChatListFilter('');
      return;
    }
    renderChatListFilter(raw);
    searchTimer = setTimeout(() => doSearch(raw), 180);
  });
}

function bindModals() {
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
}

function bindSettings() {
  els.openSettingsBtn.addEventListener('click', () => openModal('settingsModal'));
  els.logoutBtn.addEventListener('click', async () => {
    await signOut(auth);
  });
  els.themeSelect.addEventListener('change', async () => {
    if (!me) return;
    const theme = els.themeSelect.value;
    setTheme(theme);
    await saveMySettings({ theme });
  });
}

function bindUploads() {
  els.avatarInput.addEventListener('change', () => uploadAsset(els.avatarInput, 'avatarUrl', 'avatars'));
  els.profileBgInput.addEventListener('change', () => uploadAsset(els.profileBgInput, 'profileBgUrl', 'profile-bg'));
  els.chatListBgInput.addEventListener('change', () => uploadAsset(els.chatListBgInput, 'chatListBgUrl', 'chat-list-bg'));
  els.chatWallpaperInput.addEventListener('change', () => uploadAsset(els.chatWallpaperInput, 'chatWallpaperUrl', 'chat-wallpaper'));
}

function bindComposer() {
  els.messageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = els.messageInput.value.trim();
    if (!text || !activeChat || !me) return;
    els.messageInput.value = '';
    const messagesRef = collection(db, 'directChats', activeChat.id, 'messages');
    await addDoc(messagesRef, {
      text,
      senderUid: me.uid,
      createdAt: serverTimestamp(),
      type: 'text'
    });
    await updateDoc(doc(db, 'directChats', activeChat.id), {
      lastMessageText: text,
      lastMessageAt: serverTimestamp(),
      lastMessageSenderUid: me.uid,
      members: arrayUnion(me.uid, activeChat.otherUid)
    });
  });
}

function bindProfileButtons() {
  els.globalAvatarBtn.addEventListener('click', () => me && openProfile(me.uid));
  els.chatProfileBtn.addEventListener('click', () => activeChat && openProfile(activeChat.otherUid));
}

function switchAuthTab(tab) {
  const login = tab === 'login';
  els.tabLogin.classList.toggle('active', login);
  els.tabRegister.classList.toggle('active', !login);
  els.loginForm.classList.toggle('hidden', !login);
  els.registerForm.classList.toggle('hidden', login);
  hideError();
}

async function ensureUsernameFree(usernameLower) {
  const snap = await getDoc(doc(db, 'usernames', usernameLower));
  if (snap.exists()) throw new Error('Этот username уже занят.');
}

async function createInitialUserDocs(user, usernameLower, nickname) {
  const userRef = doc(db, 'users', user.uid);
  const usernameRef = doc(db, 'usernames', usernameLower);
  const batch = writeBatch(db);
  batch.set(userRef, {
    uid: user.uid,
    email: user.email || '',
    username: usernameLower,
    usernameSearch: usernameLower,
    nickname,
    avatarUrl: '',
    profileBgUrl: '',
    theme: 'обычная',
    chatListBgUrl: '',
    chatWallpaperUrl: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  batch.set(usernameRef, {
    uid: user.uid,
    username: usernameLower,
    nickname,
    createdAt: serverTimestamp()
  });
  await batch.commit();
}

async function ensureUserDoc(user) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  const username = (user.email || user.uid).split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase().slice(0,20) || `user${Date.now().toString().slice(-6)}`;
  let finalName = username;
  let suffix = 0;
  while ((await getDoc(doc(db, 'usernames', finalName))).exists()) {
    suffix += 1;
    finalName = `${username.slice(0, 18)}${suffix}`;
  }
  await createInitialUserDocs(user, finalName, user.displayName || finalName);
}

async function getUserProfile(uid, bust = false) {
  if (!bust && profileCache.has(uid)) return profileCache.get(uid);
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = { uid, ...snap.data() };
  profileCache.set(uid, data);
  return data;
}

function showAuth() {
  els.authScreen.classList.remove('hidden');
  els.app.classList.add('hidden');
}

function showApp() {
  els.authScreen.classList.add('hidden');
  els.app.classList.remove('hidden');
}

function cleanupSession() {
  me = null;
  meProfile = null;
  activeChat = null;
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
  if (unsubChatList) { unsubChatList(); unsubChatList = null; }
  els.messages.innerHTML = '';
  els.chatList.innerHTML = '';
  els.userSearch.value = '';
  els.searchResults.innerHTML = '';
  els.searchResults.classList.add('hidden');
  hideActiveChat();
}

function applyMyProfile() {
  if (!meProfile) return;
  els.topUserName.textContent = meProfile.nickname || 'Без имени';
  els.topUserUsername.textContent = '@' + (meProfile.username || 'user');
  applyImg(els.globalAvatarImg, els.globalAvatarFallback, meProfile.avatarUrl);
  setTheme(meProfile.theme || 'обычная');
  document.documentElement.style.setProperty('--chat-list-bg', meProfile.chatListBgUrl ? `url(${meProfile.chatListBgUrl})` : 'none');
  document.documentElement.style.setProperty('--chat-wallpaper', meProfile.chatWallpaperUrl ? `url(${meProfile.chatWallpaperUrl})` : 'none');
  els.themeSelect.value = meProfile.theme || 'обычная';
}

function setTheme(theme) {
  document.body.className = `theme-${theme}`;
  const border = theme === 'обычная' ? '#fff' : (theme === 'темная' ? '#000' : (theme === 'светлая' ? '#000' : '#000'));
  document.documentElement.style.setProperty('--theme-avatar-border', border);
}

function subscribeChatList() {
  if (!me) return;
  if (unsubChatList) unsubChatList();
  const qChats = query(collection(db, 'directChats'), where('members', 'array-contains', me.uid));
  unsubChatList = onSnapshot(qChats, async (snap) => {
    const docs = await Promise.all(snap.docs.map(async d => {
      const data = d.data();
      const otherUid = (data.members || []).find(uid => uid !== me.uid) || me.uid;
      const other = await getUserProfile(otherUid);
      return {
        id: d.id,
        otherUid,
        other,
        lastMessageText: data.lastMessageText || '',
        lastMessageAt: data.lastMessageAt?.toMillis?.() || 0
      };
    }));
    docs.sort((a,b) => b.lastMessageAt - a.lastMessageAt);
    window.__lastChats = docs;
    renderChatListFilter(els.userSearch.value.trim());
    if (activeChat) {
      const fresh = docs.find(x => x.id === activeChat.id);
      if (fresh) activeChat = fresh;
    }
  });
}

function renderChatListFilter(filter) {
  const list = Array.isArray(window.__lastChats) ? [...window.__lastChats] : [];
  const f = filter.trim().toLowerCase();
  const filtered = !f ? list : list.filter(c => {
    const name = (c.other?.nickname || '').toLowerCase();
    const username = (c.other?.username || '').toLowerCase();
    return name.includes(f) || username.includes(f.replace(/^@/, ''));
  });
  els.chatList.innerHTML = '';
  if (!filtered.length) {
    els.chatList.innerHTML = `<div class="chat-item"><div class="chat-item-meta"><div class="chat-item-title">Пока нет чатов</div><div class="chat-item-sub">Найди пользователя выше и начни диалог.</div></div></div>`;
    return;
  }
  for (const chat of filtered) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'chat-item' + (activeChat?.id === chat.id ? ' active' : '');
    item.innerHTML = `
      <div class="chat-item-avatar"><img alt="avatar"><span>👤</span></div>
      <div class="chat-item-meta">
        <div class="chat-item-title"></div>
        <div class="chat-item-sub"></div>
      </div>`;
    applyImg(item.querySelector('img'), item.querySelector('span'), chat.other?.avatarUrl || '');
    item.querySelector('.chat-item-title').textContent = chat.other?.nickname || 'Без имени';
    item.querySelector('.chat-item-sub').textContent = chat.lastMessageText || '@' + (chat.other?.username || 'user');
    item.addEventListener('click', () => openChat(chat));
    els.chatList.appendChild(item);
  }
}

async function doSearch(raw) {
  if (!me) return;
  const term = raw.trim().toLowerCase().replace(/^@/, '');
  if (!term) return;
  const qUsers = query(
    collection(db, 'users'),
    where('usernameSearch', '>=', term),
    where('usernameSearch', '<=', term + '\uf8ff'),
    limit(8)
  );
  const snap = await getDocs(qUsers);
  const items = [];
  snap.forEach(docSnap => {
    const data = docSnap.data();
    if (docSnap.id === me.uid) return;
    items.push({ uid: docSnap.id, ...data });
    profileCache.set(docSnap.id, { uid: docSnap.id, ...data });
  });
  renderSearch(items);
}

function renderSearch(items) {
  els.searchResults.innerHTML = '';
  if (!items.length) {
    els.searchResults.innerHTML = '<div class="search-item">Ничего не найдено</div>';
    els.searchResults.classList.remove('hidden');
    return;
  }
  for (const user of items) {
    const row = document.createElement('div');
    row.className = 'search-item';
    row.innerHTML = `
      <div class="search-item-avatar"><img alt="avatar"><span>👤</span></div>
      <div>
        <div style="font-weight:700"></div>
        <div style="font-size:13px;color:var(--muted)"></div>
      </div>`;
    applyImg(row.querySelector('img'), row.querySelector('span'), user.avatarUrl || '');
    row.children[1].children[0].textContent = user.nickname || 'Без имени';
    row.children[1].children[1].textContent = '@' + user.username;
    row.addEventListener('click', async () => {
      els.searchResults.classList.add('hidden');
      els.userSearch.value = '';
      const chat = await getOrCreateDirectChat(user.uid);
      await openChat(chat, true);
    });
    els.searchResults.appendChild(row);
  }
  els.searchResults.classList.remove('hidden');
}

async function getOrCreateDirectChat(otherUid) {
  const ids = [me.uid, otherUid].sort();
  const chatId = ids.join('__');
  const ref = doc(db, 'directChats', chatId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        members: ids,
        lastMessageText: '',
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp()
      });
    }
  });
  const other = await getUserProfile(otherUid, true);
  return { id: chatId, otherUid, other, lastMessageText: '' };
}

async function openChat(chat, forceOpen = false) {
  activeChat = chat;
  renderChatListFilter(els.userSearch.value.trim());
  els.emptyState.classList.add('hidden');
  els.chatScreen.classList.remove('hidden');
  applyImg(els.chatHeaderAvatar, els.chatHeaderAvatarFallback, chat.other?.avatarUrl || '');
  els.chatHeaderName.textContent = chat.other?.nickname || 'Без имени';
  els.chatHeaderUsername.textContent = '@' + (chat.other?.username || 'user');
  if (unsubMessages) unsubMessages();
  const qMessages = query(collection(db, 'directChats', chat.id, 'messages'), orderBy('createdAt', 'asc'));
  unsubMessages = onSnapshot(qMessages, async (snap) => {
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderMessages(rows);
    if (forceOpen) scrollBottom();
  });
}

function renderMessages(rows) {
  els.messages.innerHTML = '';
  for (const msg of rows) {
    const row = document.createElement('div');
    const mine = msg.senderUid === me.uid;
    row.className = 'message-row ' + (mine ? 'me' : 'them');
    const time = msg.createdAt?.toDate ? formatTime(msg.createdAt.toDate()) : '';
    row.innerHTML = `<div class="message-bubble"><div></div><div class="message-meta">${time}</div></div>`;
    row.querySelector('.message-bubble > div').textContent = msg.text || '';
    els.messages.appendChild(row);
  }
  scrollBottom();
}

function hideActiveChat() {
  els.emptyState.classList.remove('hidden');
  els.chatScreen.classList.add('hidden');
}

async function openProfile(uid) {
  const profile = await getUserProfile(uid, true);
  if (!profile) return;
  openProfileUid = uid;
  applyImg(els.profileAvatarImg, els.profileAvatarFallback, profile.avatarUrl || '');
  els.profileBg.style.backgroundImage = profile.profileBgUrl ? `url(${profile.profileBgUrl})` : 'linear-gradient(135deg, rgba(124,77,255,.4), rgba(124,77,255,.08))';
  els.profileName.textContent = profile.nickname || 'Без имени';
  els.profileUsername.textContent = '@' + (profile.username || 'user');
  els.profileOwnerActions.classList.toggle('hidden', uid !== me?.uid);
  openModal('profileModal');
}

async function uploadAsset(input, field, folder) {
  const file = input.files?.[0];
  if (!file || !me) return;
  try {
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
    const path = `users/${me.uid}/${folder}/${Date.now()}.${ext}`;
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, file, { contentType: file.type || 'application/octet-stream' });
    const url = await getDownloadURL(fileRef);
    const patch = { [field]: url };
    await saveMySettings(patch);
    meProfile = { ...(meProfile || {}), ...patch };
    profileCache.set(me.uid, meProfile);
    applyMyProfile();
    if (field === 'avatarUrl' || field === 'profileBgUrl') await openProfile(me.uid);
  } catch (err) {
    console.error(err);
    alert('Не удалось загрузить файл. Для Storage после февраля 2026 нужен Blaze-план Firebase.');
  } finally {
    input.value = '';
  }
}

async function saveMySettings(patch) {
  if (!me) return;
  await updateDoc(doc(db, 'users', me.uid), { ...patch, updatedAt: serverTimestamp() });
  if (patch.username && patch.username !== meProfile?.username) {
    // В этой сборке смена username через UI не делается.
  }
  meProfile = { ...(meProfile || {}), ...patch };
}

function openModal(id) { q('#' + id).classList.remove('hidden'); }
function closeModal(id) { q('#' + id).classList.add('hidden'); }
function showError(msg) { els.authError.textContent = msg; els.authError.classList.remove('hidden'); }
function hideError() { els.authError.classList.add('hidden'); els.authError.textContent = ''; }
function q(sel) { return document.querySelector(sel); }
function normalizeUsername(v) { return '@' + String(v || '').trim().replace(/^@+/, '').toLowerCase(); }
function formatTime(date) { return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function scrollBottom() { els.messagesWrap.scrollTop = els.messagesWrap.scrollHeight + 1000; }
function humanAuthError(err) {
  const code = err?.code || '';
  if (code.includes('email-already')) return 'Этот email уже занят.';
  if (code.includes('invalid-email')) return 'Неверный email.';
  if (code.includes('weak-password')) return 'Пароль слишком слабый.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Неверный email или пароль.';
  return err?.message || 'Ошибка.';
}
function applyImg(imgEl, fallbackEl, url) {
  if (!imgEl || !fallbackEl) return;
  if (url) {
    imgEl.src = url;
    imgEl.style.display = 'block';
    fallbackEl.style.display = 'none';
  } else {
    imgEl.removeAttribute('src');
    imgEl.style.display = 'none';
    fallbackEl.style.display = 'inline';
  }
}
