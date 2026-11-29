/* =========================================================
   ZOMBIE HUNT — TELEGRAM-STYLE DM ENGINE (v21 - Ultimate Edit/Seconds/Bugs Fixed)
   Location: public/messages/messages.js
========================================================= */

const $ = id => document.getElementById(id);
const AVATAR_FOLDER = "../profile/avatars/";
const DM_STORAGE_KEY = "zh_dm_threads_v12"; 

function showToast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2400);
}

function escapeHTML(str) {
  const d = document.createElement("div");
  d.textContent = String(str ?? "");
  return d.innerHTML;
}

let activeFolder = "primary";
let selectedPartnerHandle = null;
let contextTargetHandle = null; // Sidebar Chat
let contextMsgId = null; // Inside Chat Message
let searchFilterText = "";
let socket = null;
let typingTimeout = null;
let privacySettings = JSON.parse(localStorage.getItem('zh_dm_privacy') || '{"hideTyping": false, "hideReceipts": false}');

function savePrivacy() {
  localStorage.setItem('zh_dm_privacy', JSON.stringify(privacySettings));
}

function loadAllThreads() {
  try {
    const saved = JSON.parse(localStorage.getItem(DM_STORAGE_KEY));
    if (saved && typeof saved === "object" && Object.keys(saved).length > 0) return saved;
  } catch {}
  return {};
}

let threadsDB = loadAllThreads();
function saveThreads() { localStorage.setItem(DM_STORAGE_KEY, JSON.stringify(threadsDB)); }

// 🔥 FIX: Added Seconds to the Timestamp
function formatTimeOnly(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  let m = d.getMinutes();
  let s = d.getSeconds(); // Add Seconds
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; h = h ? h : 12; 
  m = m < 10 ? '0'+m : m;
  s = s < 10 ? '0'+s : s; // Format Seconds
  return `${h}:${m}:${s} ${ampm}`; // Include Seconds
}

function formatFullDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getPartnerGender(handle, partnerProfile) {
  const clean = String(handle || "").trim().toUpperCase();
  const threadGender = threadsDB[clean]?.gender;
  if (threadGender === "female" || threadGender === "male") return threadGender;
  if (partnerProfile && (partnerProfile.gender === "female" || partnerProfile.gender === "male")) {
    return partnerProfile.gender;
  }
  const femaleHandles = ["SHADOW_QUEEN", "VALKYRIE_99", "LUNA_99"];
  const femaleAvatars = ["char10.jpg", "char11.jpg", "char12.jpg"];
  if (femaleHandles.includes(clean) || (partnerProfile && femaleAvatars.includes(partnerProfile.avatar))) return "female";
  return "male";
}

/* ---------------------------------------------------------
   🔥 REUSABLE LONG PRESS LOGIC (For Mobile & Desktop)
--------------------------------------------------------- */
function addLongPressListener(element, callback) {
  let pressTimer;
  const start = (e) => {
    if (e.type === 'mousedown' && e.button !== 0) return;
    pressTimer = setTimeout(() => { callback(e); }, 500);
  };
  const cancel = () => { clearTimeout(pressTimer); };
  
  element.addEventListener('mousedown', start);
  element.addEventListener('touchstart', start, {passive: true});
  element.addEventListener('mouseup', cancel);
  element.addEventListener('mouseleave', cancel);
  element.addEventListener('touchend', cancel);
  element.addEventListener('touchmove', cancel, {passive: true});
  element.addEventListener('contextmenu', (e) => { e.preventDefault(); callback(e); });
}

/* ---------------------------------------------------------
   2. RENDER SIDEBAR THREAD LIST
--------------------------------------------------------- */
function renderSidebarThreads() {
  const listEl = $("dmThreadList");
  if (!listEl) return;

  const allEntries = Object.values(threadsDB);
  const primaryThreads = allEntries.filter(t => t.folder === "primary");
  const requestThreads = allEntries.filter(t => t.folder === "requests");

 // 🔥 FIX: सिर्फ Unread (बिना पढ़े गए) चैट्स को ही गिनेगा
  const unreadPrimary = primaryThreads.filter(t => t.unreadCount > 0).length;
  if ($("primaryCountBadge")) $("primaryCountBadge").textContent = unreadPrimary > 0 ? unreadPrimary : "0";
  
  // रिक्वेस्ट वाले में तो टोटल ही दिखाएंगे, क्योंकि वो तो सारी अनरीड/पेंडिंग ही होती हैं
  if ($("requestsCountBadge")) $("requestsCountBadge").textContent = requestThreads.length;


  let visibleThreads = activeFolder === "primary" ? primaryThreads : requestThreads;
  
  if (searchFilterText.trim()) {
    const q = searchFilterText.trim().toLowerCase();
    visibleThreads = visibleThreads.filter(t => {
      const pInfo = window.ZHStats.getPublicProfileByHandle(t.handle);
      return t.handle.toLowerCase().includes(q) || pInfo.name.toLowerCase().includes(q);
    });
  }

  visibleThreads.sort((a, b) => (b.messages[b.messages.length - 1]?.time || 0) - (a.messages[a.messages.length - 1]?.time || 0));

  if (visibleThreads.length === 0) {
    listEl.innerHTML = `<div style="text-align:center;padding:32px 16px;color:#a0aab2;font-size:14px;">No chats found.</div>`;
    return;
  }

  listEl.innerHTML = visibleThreads.map(thread => {
    const p = window.ZHStats.getPublicProfileByHandle(thread.handle);
    const lastMsg = thread.messages[thread.messages.length - 1] || { text: "No messages", time: Date.now() };
    const isSelected = selectedPartnerHandle === thread.handle;
    const hasUnread = thread.unreadCount > 0;
    const isMuted = window.ZHMute?.isMessageMuted(thread.handle) || window.ZHMute?.isCallMuted(thread.handle);
    const muteIcon = isMuted ? `<span style="font-size:11px; margin-left:4px;" title="Muted">🔕</span>` : "";
    const blockedClass = thread.blocked ? "is-blocked" : ""; // Grayscale Class
    
    return `
      <div class="thread-item ${isSelected ? "active-thread" : ""} ${hasUnread ? "unread-thread" : ""} ${blockedClass}" data-thread-handle="${escapeHTML(thread.handle)}">
        <div class="thread-avatar-box"><img src="${AVATAR_FOLDER}${p.avatar}" alt="${escapeHTML(p.name)}"></div>
        <div class="thread-info">
          <div class="thread-top-line">
            <strong>${escapeHTML(p.name)} ${muteIcon}</strong>
            <span class="thread-time">${formatTimeOnly(lastMsg.time)}</span>
          </div>
          <div class="thread-preview-line">
            <p>${lastMsg.fromMe ? "You: " : ""}${escapeHTML(lastMsg.text)}</p>
            ${hasUnread ? `<span class="unread-badge">${thread.unreadCount}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("");

  // SIDEBAR CONTEXT MENU / LONG PRESS
  listEl.querySelectorAll("[data-thread-handle]").forEach(item => {
    item.addEventListener("click", () => {
      window.ZHSound?.play("click");
      openConversationThread(item.dataset.threadHandle);
    });

    addLongPressListener(item, (e) => {
      window.ZHSound?.play("lock");
      contextTargetHandle = item.dataset.threadHandle;
      const menu = $("rightClickMenu");
      if(menu) {
         menu.classList.remove("hidden");
         let x = e.pageX || e.changedTouches?.[0]?.pageX || window.innerWidth / 2;
         let y = e.pageY || e.changedTouches?.[0]?.pageY || window.innerHeight / 2;
         if (x + 180 > window.innerWidth) x = window.innerWidth - 190;
         if (y + 200 > window.innerHeight) y = window.innerHeight - 210;
         menu.style.left = `${x}px`;
         menu.style.top = `${y}px`;
         const isBlocked = threadsDB[contextTargetHandle]?.blocked;
         if($("rcBlockToggleBtn")) $("rcBlockToggleBtn").innerHTML = isBlocked ? "✅ Unblock User" : "🚫 Block User";
      }
    });
  });
}

// SAFE GLOBAL CLICK LISTENER (Closes all menus)
document.addEventListener("click", (e) => {
  if ($("rightClickMenu") && !e.target.closest("#rightClickMenu")) $("rightClickMenu").classList.add("hidden");
  if ($("msgContextMenu") && !e.target.closest("#msgContextMenu")) $("msgContextMenu").classList.add("hidden");
  if ($("privacyDropdown") && !e.target.closest("#headerPrivacyMenuBtn")) $("privacyDropdown").classList.remove("show");
  if ($("chatHeaderDropdown") && !e.target.closest(".header-menu-wrap")) $("chatHeaderDropdown").classList.remove("show");
});

/* ---------------------------------------------------------
   3. OPEN CONVERSATION THREAD 
--------------------------------------------------------- */
function openConversationThread(handle) {
  if (!handle) return;
  const cleanHandle = handle.trim().toUpperCase();
  const partnerProfile = window.ZHStats.getPublicProfileByHandle(cleanHandle);
  
  // 🔥 FIX: Whenever we open a new chat, completely clear the Right-Click memory!
  contextTargetHandle = null;

  if (!threadsDB[cleanHandle]) {
    threadsDB[cleanHandle] = {
      handle: cleanHandle,
      gender: getPartnerGender(cleanHandle, partnerProfile),
      folder: "primary",
      accepted: true,
      unreadCount: 0,
      messages: [],
      blocked: false
    };
    saveThreads();
  }

  selectedPartnerHandle = cleanHandle;
  const thread = threadsDB[cleanHandle];

  $("dmEmptyState")?.classList.add("hidden");
  $("dmActiveConversation")?.classList.remove("hidden");
  document.querySelector(".dm-page-shell")?.classList.add("mobile-chat-open");

  if (thread.accepted && thread.folder === "primary") {
    thread.unreadCount = 0;
    if (!privacySettings.hideReceipts) {
      thread.messages.forEach(m => { if (!m.fromMe) m.seen = true; });
      socket?.emit("mark_dm_seen", { fromHandle: window.ZHStats.getLocalPlayerStats().handle, toHandle: cleanHandle });
    }
    saveThreads();
  }

  if ($("partnerAvatarImg")) $("partnerAvatarImg").src = AVATAR_FOLDER + partnerProfile.avatar;
  
  const isMuted = window.ZHMute?.isMessageMuted(cleanHandle) || window.ZHMute?.isCallMuted(cleanHandle);
  const muteStr = isMuted ? `<span style="font-size:12px; margin-left:6px;" title="Muted">🔕</span>` : "";
  if ($("partnerDisplayName")) $("partnerDisplayName").innerHTML = `${partnerProfile.name} ${muteStr}`;

  const isUnacceptedRequest = (thread.folder === "requests" && !thread.accepted);
  const isBlocked = !!thread.blocked;
  
  $("dmRequestGateBanner")?.classList.toggle("hidden", !isUnacceptedRequest || isBlocked);
  $("dmComposerForm")?.classList.toggle("hidden", isUnacceptedRequest || isBlocked);
  $("dmBlockedBanner")?.classList.toggle("hidden", !isBlocked);
  
  const blockText = isBlocked ? "✅ Unblock User" : "🚫 Block User";
  if ($("menuBlockToggleBtn")) $("menuBlockToggleBtn").innerHTML = blockText;
  if ($("toggleTypingStatusBtn")) $("toggleTypingStatusBtn").innerHTML = privacySettings.hideTyping ? "👁️ Show Typing Status" : "👁️ Hide Typing Status";
  if ($("toggleReadReceiptsBtn")) $("toggleReadReceiptsBtn").innerHTML = privacySettings.hideReceipts ? "✓✓ Turn On Read Receipts" : "✓✓ Turn Off Read Receipts";

  renderMessagesStream(thread);
  renderSidebarThreads();
}

function renderMessagesStream(thread, highlightId = null) {
  const stream = $("dmMessagesStream");
  if (!stream) return;

  if (!thread.messages || thread.messages.length === 0) {
    stream.innerHTML = `<div style="margin:auto;background:rgba(0,0,0,0.25);padding:6px 16px;border-radius:16px;color:#fff;font-size:13px;backdrop-filter:blur(8px);">No messages here yet...</div>`;
    return;
  }

  stream.innerHTML = thread.messages.map(m => {
    let displayText = escapeHTML(m.text);
    const seenHTML = (m.fromMe && m.seen) ? `<span class="msg-seen-label">Seen</span>` : "";
    const isHigh = highlightId === m.id ? "box-shadow: 0 0 0 3px #f5c85b;" : "";
    
    // 🔥 FIX: EDITED TAG
    const editedTagHTML = m.isEdited ? `<div style="font-size:9.5px; color:#888; font-weight:700; margin-bottom:3px; text-align:${m.fromMe ? 'right' : 'left'};">Edited</div>` : "";
    
    return `
      <div class="msg-row ${m.fromMe ? "outgoing" : "incoming"}" id="${m.id}" data-msg-id="${m.id}" style="${isHigh}">
        ${editedTagHTML}
        <div class="msg-bubble">
          <span class="msg-text-content">${displayText}</span>
          <div class="msg-meta">
            ${formatTimeOnly(m.time)}
            ${seenHTML}
          </div>
        </div>
      </div>
    `;
  }).join("");
  
  if (highlightId) {
    const el = document.getElementById(highlightId);
    if(el) {
       el.scrollIntoView({behavior: 'smooth', block: 'center'});
       setTimeout(() => el.style.boxShadow = '', 2500);
    }
  } else {
    stream.scrollTop = stream.scrollHeight;
  }

  // 🔥 MESSAGE LONG PRESS / RIGHT CLICK (For Unsend, Edit & Delete)
  stream.querySelectorAll('.msg-row.outgoing').forEach(msgBox => {
    addLongPressListener(msgBox, (e) => {
      window.ZHSound?.play("click");
      contextMsgId = msgBox.dataset.msgId;
      const menu = $("msgContextMenu");
      if(menu) {
         menu.classList.remove("hidden");
         let x = e.pageX || e.changedTouches?.[0]?.pageX || window.innerWidth / 2;
         let y = e.pageY || e.changedTouches?.[0]?.pageY || window.innerHeight / 2;
         if (x + 200 > window.innerWidth) x = window.innerWidth - 210;
         if (y + 160 > window.innerHeight) y = window.innerHeight - 170;
         menu.style.left = `${x}px`;
         menu.style.top = `${y}px`;
         
         // 24 Hour Unsend & Edit Logic Check
         const msgData = thread.messages.find(m => m.id === contextMsgId);
         const isUnder24Hours = msgData && (Date.now() - msgData.time) < (24 * 60 * 60 * 1000);
         if($("mcUnsendBtn")) {
             $("mcUnsendBtn").style.display = isUnder24Hours ? "block" : "none";
         }
         if($("mcEditBtn")) {
             $("mcEditBtn").style.display = isUnder24Hours ? "block" : "none";
         }
      }
    });
  });
}

/* ---------------------------------------------------------
   🔥 MESSAGE CONTEXT MENU ACTIONS (Unsend, Stylish Edit, Delete)
--------------------------------------------------------- */

// 1. Stylish Custom Edit Modal
$("mcEditBtn")?.addEventListener("click", () => {
  $("msgContextMenu").classList.add("hidden");
  const thread = threadsDB[selectedPartnerHandle];
  const msgIndex = thread.messages.findIndex(m => m.id === contextMsgId);
  if(msgIndex > -1) {
    const msg = thread.messages[msgIndex];
    $("editMsgInput").value = msg.text; 
    $("customEditMsgModal")?.classList.remove("hidden");
  }
});

$("cancelEditMsgBtn")?.addEventListener("click", () => {
  $("customEditMsgModal")?.classList.add("hidden");
});
$("closeEditMsgBackdrop")?.addEventListener("click", () => {
  $("customEditMsgModal")?.classList.add("hidden");
});

$("saveEditedMsgBtn")?.addEventListener("click", () => {
  const newText = $("editMsgInput")?.value.trim();
  if(newText) {
    const thread = threadsDB[selectedPartnerHandle];
    const msgIndex = thread.messages.findIndex(m => m.id === contextMsgId);
    if(msgIndex > -1) {
      thread.messages[msgIndex].text = newText;
      thread.messages[msgIndex].isEdited = true; // 🔥 Set Edited Flag
      saveThreads();
      renderMessagesStream(thread);
      showToast("Message Edited Successfully");
    }
  }
  $("customEditMsgModal")?.classList.add("hidden");
});

// 2. Unsend (For Everyone)
$("mcUnsendBtn")?.addEventListener("click", () => {
  $("msgContextMenu").classList.add("hidden");
  const thread = threadsDB[selectedPartnerHandle];
  const msgIndex = thread.messages.findIndex(m => m.id === contextMsgId);
  if(msgIndex > -1) {
    thread.messages.splice(msgIndex, 1);
    saveThreads();
    renderMessagesStream(thread);
    showToast("Message Unsent");
  }
});

// 3. Delete For Me
$("mcDeleteBtn")?.addEventListener("click", () => {
  $("msgContextMenu").classList.add("hidden");
  $("confirmDeleteModal")?.classList.remove("hidden");
});
$("cancelDeleteBtn")?.addEventListener("click", () => {
  $("confirmDeleteModal")?.classList.add("hidden");
});
$("closeConfirmBackdrop")?.addEventListener("click", () => {
  $("confirmDeleteModal")?.classList.add("hidden");
});
$("confirmDeleteBtn")?.addEventListener("click", () => {
  $("confirmDeleteModal").classList.add("hidden");
  const thread = threadsDB[selectedPartnerHandle];
  const msgIndex = thread.messages.findIndex(m => m.id === contextMsgId);
  if(msgIndex > -1) {
    thread.messages.splice(msgIndex, 1);
    saveThreads();
    renderMessagesStream(thread);
    showToast("Deleted for you.");
  }
});

/* ---------------------------------------------------------
   4. COMPOSER: TYPING LOGIC
--------------------------------------------------------- */
const dmInput = $("dmMessageInput");
const micIcon = $("micIconSvg");
const sendIcon = $("sendIconSvg");

if (dmInput) {
  dmInput.addEventListener("input", () => {
    if (dmInput.value.trim().length > 0) {
      if (micIcon) micIcon.classList.add("hidden");
      if (sendIcon) sendIcon.classList.remove("hidden");
      
      if (socket && socket.connected && selectedPartnerHandle && !privacySettings.hideTyping) {
         socket.emit("dm_typing", {
           toSessionId: selectedPartnerHandle,
           fromName: window.ZHStats.getLocalPlayerStats().handle
         });
      }
    } else {
      if (micIcon) micIcon.classList.remove("hidden");
      if (sendIcon) sendIcon.classList.add("hidden");
    }
  });
}

$("dmActionBtn")?.addEventListener("click", (e) => {
  e.preventDefault();
  if (!dmInput.value.trim() || !selectedPartnerHandle) {
    showToast("🎤 Voice Notes feature coming soon!");
    return;
  }
  
  window.ZHSound?.play("click");
  const text = dmInput.value.trim();
  dmInput.value = "";
  if (micIcon) micIcon.classList.remove("hidden");
  if (sendIcon) sendIcon.classList.add("hidden");
  
  const thread = threadsDB[selectedPartnerHandle];
  thread.messages.push({ id: `msg_${Date.now()}`, fromMe: true, text, time: Date.now(), seen: false, isEdited: false });
  saveThreads();
  renderMessagesStream(thread);
  renderSidebarThreads();

  if (socket && socket.connected) {
    socket.emit("send_private_dm", {
      fromSessionId: localStorage.getItem("zh_player_session_id"),
      fromName: window.ZHStats.getLocalPlayerStats().handle,
      toSessionId: selectedPartnerHandle,
      text
    });
  }
});

/* ---------------------------------------------------------
   5. MENU ACTIONS (SAFE BINDS & INSTANT REFRESH)
--------------------------------------------------------- */
$("openPartnerProfileBtn")?.addEventListener("click", () => {
  if (selectedPartnerHandle) window.location.href = `../profile/profile.html?user=${encodeURIComponent(selectedPartnerHandle)}`;
});

$("headerPrivacyMenuBtn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  $("privacyDropdown")?.classList.toggle("show");
});

$("toggleTypingStatusBtn")?.addEventListener("click", (e) => {
   e.stopPropagation();
   privacySettings.hideTyping = !privacySettings.hideTyping;
   savePrivacy();
   $("toggleTypingStatusBtn").innerHTML = privacySettings.hideTyping ? "👁️ Show Typing Status" : "👁️ Hide Typing Status";
   $("privacyDropdown")?.classList.remove("show");
});

$("toggleReadReceiptsBtn")?.addEventListener("click", (e) => {
   e.stopPropagation();
   privacySettings.hideReceipts = !privacySettings.hideReceipts;
   savePrivacy();
   $("toggleReadReceiptsBtn").innerHTML = privacySettings.hideReceipts ? "✓✓ Turn On Read Receipts" : "✓✓ Turn Off Read Receipts";
   $("privacyDropdown")?.classList.remove("show");
});

const openMuteOptions = () => {
  const target = contextTargetHandle || selectedPartnerHandle;
  if (target && window.ZHMute) {
    if ($("muteMessagesToggle")) $("muteMessagesToggle").checked = window.ZHMute.isMessageMuted(target);
    if ($("muteCallsToggle")) $("muteCallsToggle").checked = window.ZHMute.isCallMuted(target);
  }
  $("muteSettingsModal")?.classList.remove("hidden");
  $("rightClickMenu")?.classList.add("hidden");
  $("chatHeaderDropdown")?.classList.remove("show");
};

const deleteChatPermanently = () => {
  const target = contextTargetHandle || selectedPartnerHandle;
  if (target && threadsDB[target]) {
    delete threadsDB[target]; // Removed entirely from Database!
    saveThreads();
    
    if (selectedPartnerHandle === target) {
       selectedPartnerHandle = null;
       $("dmActiveConversation")?.classList.add("hidden");
       $("dmEmptyState")?.classList.remove("hidden");
       document.querySelector(".dm-page-shell")?.classList.remove("mobile-chat-open");
    }
    renderSidebarThreads();
    showToast("Chat permanently deleted.");
  }
  $("rightClickMenu")?.classList.add("hidden");
  $("chatHeaderDropdown")?.classList.remove("show");
};

const toggleBlock = () => {
  const target = contextTargetHandle || selectedPartnerHandle;
  if (target && threadsDB[target]) {
    threadsDB[target].blocked = !threadsDB[target].blocked;
    saveThreads();
    
    if (selectedPartnerHandle === target) {
      openConversationThread(target);
    }
    
    showToast(threadsDB[target].blocked ? "User Blocked" : "User Unblocked");
    renderSidebarThreads();
  }
  $("rightClickMenu")?.classList.add("hidden");
  $("chatHeaderDropdown")?.classList.remove("show");
};

// 🔥 FIX: Explicitly clear right-click memory when clicking 3-dots on active chat!
$("openChatMenuBtn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  contextTargetHandle = null; // ALWAYS reset to active partner!
  $("chatHeaderDropdown")?.classList.toggle("show");
});

$("menuViewProfileBtn")?.addEventListener("click", () => {
   if (selectedPartnerHandle) window.location.href = `../profile/profile.html?user=${encodeURIComponent(selectedPartnerHandle)}`;
});
$("menuMuteToggleBtn")?.addEventListener("click", openMuteOptions);
$("menuClearChatBtn")?.addEventListener("click", deleteChatPermanently); 
$("menuBlockToggleBtn")?.addEventListener("click", toggleBlock);

$("rcViewProfileBtn")?.addEventListener("click", () => {
   if (contextTargetHandle) window.location.href = `../profile/profile.html?user=${encodeURIComponent(contextTargetHandle)}`;
});
$("rcMuteOptionsBtn")?.addEventListener("click", openMuteOptions);
$("rcClearChatBtn")?.addEventListener("click", deleteChatPermanently); 
$("rcBlockToggleBtn")?.addEventListener("click", toggleBlock);

$("muteMessagesToggle")?.addEventListener("change", () => {
  const target = contextTargetHandle || selectedPartnerHandle;
  if (target) window.ZHMute.toggleMuteMessages(target);
  renderSidebarThreads(); 
  if(selectedPartnerHandle === target) openConversationThread(target); 
});
$("muteCallsToggle")?.addEventListener("change", () => {
  const target = contextTargetHandle || selectedPartnerHandle;
  if (target) window.ZHMute.toggleMuteCalls(target);
  renderSidebarThreads();
  if(selectedPartnerHandle === target) openConversationThread(target);
});
$("closeMuteBtn")?.addEventListener("click", () => $("muteSettingsModal")?.classList.add("hidden"));
$("closeMuteBackdrop")?.addEventListener("click", () => $("muteSettingsModal")?.classList.add("hidden"));

/* ---------------------------------------------------------
   6. 🔥 ADVANCED POP-UP SEARCH (Partner Gender Theme)
--------------------------------------------------------- */
$("threadSearchInput")?.addEventListener("input", (e) => {
  searchFilterText = e.target.value.trim().toLowerCase();
  renderSidebarThreads();
});

$("openAdvancedSearchBtn")?.addEventListener("click", () => {
  if (!selectedPartnerHandle) return;

  const partnerProfile = window.ZHStats.getPublicProfileByHandle(selectedPartnerHandle);
  const partnerGender = getPartnerGender(selectedPartnerHandle, partnerProfile);
  const isFemale = (partnerGender === "female");

  const femaleBgColor = "#fcc7cf";    
  const femaleHoverColor = "#f2acb9"; 
  const maleBgColor = "#b8e2f2";      
  const maleHoverColor = "#89cff0";   

  const bgColor = isFemale ? femaleBgColor : maleBgColor;
  const hoverColor = isFemale ? femaleHoverColor : maleHoverColor;

  const modalBox = $("advancedSearchModal").querySelector(".modal-box");
  if (modalBox) modalBox.style.setProperty("background-color", bgColor, "important");
  if ($("advSearchHeader")) $("advSearchHeader").style.setProperty("background-color", bgColor, "important");
  if ($("advSearchResults")) $("advSearchResults").style.setProperty("background-color", bgColor, "important");
  document.documentElement.style.setProperty('--adv-search-hover', hoverColor);

  if ($("advSearchInput")) $("advSearchInput").value = "";
  if ($("advSearchResults")) $("advSearchResults").innerHTML = `<div style="text-align:center; padding: 40px 20px; color:#a0aab2; font-size:14px; font-weight:500;">Type a word to find older messages.</div>`;
  $("advancedSearchModal")?.classList.remove("hidden");
  $("advSearchInput")?.focus();
});

$("closeSearchBtn")?.addEventListener("click", () => {
  $("advancedSearchModal")?.classList.add("hidden");
});
$("closeSearchBackdrop")?.addEventListener("click", () => {
  $("advancedSearchModal")?.classList.add("hidden");
});

$("advSearchInput")?.addEventListener("input", (e) => {
  const q = e.target.value.trim().toLowerCase();
  const resBox = $("advSearchResults");
  if (!resBox) return;
  
  if (!q) {
     resBox.innerHTML = `<div style="text-align:center; padding: 40px 20px; color:#a0aab2; font-size:14px; font-weight:500;">Type a word to find older messages.</div>`;
     return;
  }
  
  const thread = threadsDB[selectedPartnerHandle];
  const hits = thread.messages.filter(m => m.text.toLowerCase().includes(q));
  
  if (hits.length === 0) {
     resBox.innerHTML = `<div style="text-align:center; padding: 40px 20px; color:#a0aab2; font-size:14px; font-weight:500;">No messages found for "${escapeHTML(q)}"</div>`;
     return;
  }
  
  const profileInfo = window.ZHStats.getPublicProfileByHandle(selectedPartnerHandle);
  const myStats = window.ZHStats.getLocalPlayerStats();
  
  resBox.innerHTML = hits.map(m => {
    let t = escapeHTML(m.text);
    t = t.replace(new RegExp(q, "gi"), match => `<span class="msg-highlight">${match}</span>`);
    
    const senderName = m.fromMe ? myStats.name : profileInfo.name;
    const senderAvatar = m.fromMe ? myStats.avatar : profileInfo.avatar;
    const dateFormatted = formatFullDate(m.time); 

    return `
      <div class="adv-search-item" data-msg-id="${m.id}">
        <img src="${AVATAR_FOLDER}${senderAvatar}" class="adv-search-avatar" alt="Avatar">
        <div class="adv-search-content">
          <h4 class="adv-search-name">${escapeHTML(senderName)}</h4>
          <div class="adv-search-text-row">
            <span style="color:#000; font-weight:500;">${t}</span> • <span>${dateFormatted}</span>
          </div>
        </div>
      </div>
    `;
  }).reverse().join("");
  
  resBox.querySelectorAll(".adv-search-item").forEach(item => {
    item.addEventListener("click", () => {
       $("advancedSearchModal").classList.add("hidden");
       renderMessagesStream(thread, item.dataset.msgId);
    });
  });
});

/* ---------------------------------------------------------
   7. FOLDER TABS
--------------------------------------------------------- */
document.querySelectorAll(".folder-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    window.ZHSound?.play("click");
    document.querySelectorAll(".folder-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    activeFolder = tab.dataset.folder || "primary";
    renderSidebarThreads();
  });
});

/* ---------------------------------------------------------
   8. NAVIGATION & NEW CHAT
--------------------------------------------------------- */
$("mobileBackThreadsBtn")?.addEventListener("click", () => { 
  document.querySelector(".dm-page-shell")?.classList.remove("mobile-chat-open"); 
});

$("backHubBtn")?.addEventListener("click", (e) => { 
  e.preventDefault();
  window.ZHSound?.play("click");
  if (window.history && window.history.length > 1) {
    window.history.back();
  } else {
    window.location.href = "../index.html"; 
  }
});

// 3. New Chat Directory: Only Real Players
function renderNewChatList(query = "") {
  const list = $("quickDirectoryList");
  if (!list) return;
  
  const botHandles = ["VIKRAM_APEX", "SHADOW_QUEEN", "RAVEN_X", "BLAZE_HUNTER", "NIGHT_WOLF", "ZOMBIE_SLAYER", "CYBER_MONK", "VALKYRIE_99", "GHOST_RECON", "KAI_STALKER", "MASON_PRO", "LUNA_99", "BLAKE_AI"];
  
  // सिर्फ वो प्लेयर्स जो बॉट लिस्ट में नहीं हैं
  let roster = (window.ZH_CONFIG.TOP_HUNTERS_ROSTER || []).filter(r => !botHandles.includes(r.handle.toUpperCase()));
  
  if (query) {
     roster = roster.filter(r => r.handle.toLowerCase().includes(query) || r.name.toLowerCase().includes(query));
  }
  
  if(roster.length === 0) {
     list.innerHTML = `<div style="text-align:center;padding:20px;color:#999;font-size:12px;">No operatives found.</div>`;
     return;
  }

  list.innerHTML = roster.map(r => {
    const p = window.ZHStats.getPublicProfileByHandle(r.handle);
    return `<div style="display:flex;align-items:center;gap:12px;padding:10px;background:#f9f9f9;border-radius:10px;cursor:pointer;" onclick="startNewChat('${p.handle}')"><img src="${AVATAR_FOLDER}${p.avatar}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;"><strong style="font-size:13px;flex:1;color:#000;">${p.name}</strong><span style="color:#b38618;font-size:11px;font-weight:bold;">CHAT</span></div>`;
  }).join("");
}

$("newMessageModalBtn")?.addEventListener("click", () => {
  window.ZHSound?.play("click");
  if($("customTargetHandleInput")) $("customTargetHandleInput").value = "";
  renderNewChatList();
  $("newDmModal")?.classList.remove("hidden");
});

$("customTargetHandleInput")?.addEventListener("input", (e) => {
  const q = e.target.value.trim().toLowerCase();
  renderNewChatList(q);
});

$("closeNewDmBtn")?.addEventListener("click", () => $("newDmModal")?.classList.add("hidden"));
$("closeNewDmBackdrop")?.addEventListener("click", () => $("newDmModal")?.classList.add("hidden"));

window.startNewChat = (handle) => {
  window.ZHSound?.play("lock");
  $("newDmModal")?.classList.add("hidden");
  openConversationThread(handle);
};

$("startAudioCallBtn")?.addEventListener("click", () => {
  if (!selectedPartnerHandle) return;
  window.ZHSound?.play("click");
  const p = window.ZHStats.getPublicProfileByHandle(selectedPartnerHandle);
  if ($("callTargetName")) $("callTargetName").textContent = p.name.toUpperCase();
  if ($("callAvatarImg")) $("callAvatarImg").src = AVATAR_FOLDER + p.avatar;
  $("activeCallOverlay")?.classList.remove("hidden");
});
$("endCallBtn")?.addEventListener("click", () => {
  $("activeCallOverlay")?.classList.add("hidden");
});

function initDmSocket() {
  if (typeof io === "undefined") return;
  socket = io(window.location.origin, { transports: ["websocket", "polling"] });
  const myId = localStorage.getItem("zh_player_session_id");
  const myHandle = window.ZHStats.getLocalPlayerStats().handle;
  socket.emit("join_dm_lobby", { sessionId: myId, handle: myHandle });

  socket.on("receive_private_dm", (data) => {
    const senderHandle = (data.fromName || "SURVIVOR").toUpperCase();
    if (senderHandle === myHandle) return;

    if (!threadsDB[senderHandle]) {
      threadsDB[senderHandle] = { handle: senderHandle, unreadCount: 0, messages: [], blocked: false };
    }

    const thread = threadsDB[senderHandle];
    thread.messages.push({ id: `live_${Date.now()}`, fromMe: false, text: data.text, time: Date.now(), seen: (selectedPartnerHandle === senderHandle && !privacySettings.hideReceipts) });

    if (selectedPartnerHandle !== senderHandle) {
      thread.unreadCount = (thread.unreadCount || 0) + 1;
    } else if(!privacySettings.hideReceipts) {
       socket.emit("mark_dm_seen", { fromHandle: myHandle, toHandle: senderHandle });
    }
    saveThreads();

    if (selectedPartnerHandle === senderHandle) {
       if ($("typingIndicator")) $("typingIndicator").classList.add("hidden");
       renderMessagesStream(thread);
    }
    renderSidebarThreads();
  });
  
  socket.on("dm_typing", (data) => {
    if (data.fromName === selectedPartnerHandle) {
      if ($("typingIndicator")) $("typingIndicator").classList.remove("hidden");
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        if ($("typingIndicator")) $("typingIndicator").classList.add("hidden");
      }, 3000);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initDmSocket();
  const params = new URLSearchParams(window.location.search);
  const directTarget = params.get("to");

  if (directTarget) {
    openConversationThread(directTarget);
  } else {
    $("dmActiveConversation")?.classList.add("hidden");
    $("dmEmptyState")?.classList.remove("hidden");
    renderSidebarThreads();
  }
});