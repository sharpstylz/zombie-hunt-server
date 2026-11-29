/* =========================================================
   ZOMBIE HUNT — FULL-PAGE INSTAGRAM PROFILE CONTROLLER v9.0
   Location: public/profile/profile.js
========================================================= */

const $ = id => document.getElementById(id);
const PROFILE_KEY = "zh_profile";
const AVATAR_FOLDER = "avatars/";

function showToast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}

const urlParams = new URLSearchParams(window.location.search);
let viewedUserQuery = urlParams.get("user") || null;

let savedLocalProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{"username":"","name":"","avatar":"char1.jpg"}');
let tempEditAvatar = savedLocalProfile.avatar || "char1.jpg";
let activeProfileData = null;

function getAchievementFallbackSVG(idx) {
  const colors = ["#d63d2a", "#2e7d5b", "#16a34a", "#d49a1a", "#c94735", "#e5ae37"];
  const c = colors[idx % colors.length];
  return `<svg viewBox="0 0 64 64" style="width:46px;height:46px;">
    <polygon points="32 4 56 18 56 46 32 60 8 46 8 18" fill="${c}" stroke="#faf3df" stroke-width="3"/>
    <polygon points="32 15 37 25 48 27 40 35 42 46 32 40 22 46 24 35 16 27 27 25" fill="#faf3df"/>
  </svg>`;
}

function renderFullProfilePage() {
  activeProfileData = window.ZHStats.getPublicProfileByHandle(viewedUserQuery);
  const p = activeProfileData;
  const isOwn = p.isOwnProfile;

  if ($("headerTokenCount") && window.ZHWallet) {
    $("headerTokenCount").textContent = window.ZHWallet.getTokens().toLocaleString();
  }
  
  if ($("topWalletBtn")) {
    $("topWalletBtn").classList.toggle("hidden", !isOwn);
  }

  if ($("topHandleTitle")) {
    $("topHandleTitle").textContent = `@${p.handle.toLowerCase()}`;
  }
  
  if ($("backBtnText")) {
    $("backBtnText").textContent = "BACK";
  }

  if ($("topVerifiedSlot")) $("topVerifiedSlot").innerHTML = "";
  if ($("avatarPinnedTickSlot")) $("avatarPinnedTickSlot").innerHTML = "";
  if ($("nameInlineTickSlot")) $("nameInlineTickSlot").innerHTML = "";
  if ($("profileDisplayName")) {
    $("profileDisplayName").style.color = ""; 
    $("profileDisplayName").className = ""; 
  }
  if ($("instaAvatarCircle")) {
    $("instaAvatarCircle").style.borderColor = ""; 
    $("instaAvatarCircle").className = "insta-avatar-outer"; 
  }

  const avatarSrc = isOwn
    ? (window.ZHAuth ? window.ZHAuth.resolvePlayerAvatarSrc(AVATAR_FOLDER, p.avatar) : AVATAR_FOLDER + p.avatar)
    : AVATAR_FOLDER + p.avatar;

  if ($("profileMainAvatar")) $("profileMainAvatar").src = avatarSrc;
  
  if ($("profileDisplayName")) $("profileDisplayName").textContent = p.name.toUpperCase();
  
  const eq = window.ZHWallet?.getEquipped() || {};
  if ($("profileCallsignBadge")) {
    $("profileCallsignBadge").textContent = (isOwn && eq["KILL BANNER"] === "banner_stalker")
      ? "⚡ NIGHT STALKER"
      : p.rankTitle;
  }

  $("ownerActionsGroupDesktop")?.classList.toggle("hidden", !isOwn);
  $("ownerActionsGroupMobile")?.classList.toggle("hidden", !isOwn);
  $("visitorActionsGroup")?.classList.toggle("hidden", isOwn);

  if (!isOwn) {
    const amFollowing = window.ZHStats.isFollowing(p.handle);
    const fBtn = $("visitorFollowBtn");
    if (fBtn) {
      fBtn.textContent = amFollowing ? "UNFOLLOW" : "FOLLOW";
      fBtn.classList.toggle("is-following", amFollowing);
    }
  }

  if ($("bigRankNumber")) $("bigRankNumber").textContent = `#${p.globalRankNumber}`;
  if ($("bigFollowersCount")) $("bigFollowersCount").textContent = Number(p.followers || 0).toLocaleString();
  if ($("bigFollowingCount")) {
    const fCount = isOwn ? p.followingCount : (p.following || 45);
    $("bigFollowingCount").textContent = Number(fCount).toLocaleString();
  }

  if ($("profileBioParagraph")) $("profileBioParagraph").textContent = p.bio;
  
  if ($("subStatMatches")) $("subStatMatches").textContent = p.matches;
  if ($("subStatKills")) $("subStatKills").textContent = p.kills;
  if ($("subStatCures")) $("subStatCures").textContent = p.cures;
  if ($("subStatTokens")) $("subStatTokens").textContent = `${Number(p.tokens || 5000).toLocaleString()} TOKENS`;

  if ($("cardBigCP")) $("cardBigCP").textContent = `${p.cp.toLocaleString()} CP`;
  if ($("cardBigHX")) $("cardBigHX").textContent = `${p.hx.toFixed(2)} HX`;

  renderAchievementsShowcase(p);
}

function renderAchievementsShowcase(p) {
  const grid = $("achievementsGrid");
  if (!grid) return;

  let unlockedTotal = 0;
  const achConfig = window.ZH_CONFIG.ACHIEVEMENTS;
  const isOwn = p.isOwnProfile;

  grid.innerHTML = achConfig.map((ach, idx) => {
    const currentVal = Number(p[ach.statKey] || 0);
    const isCompleted = currentVal >= ach.target;
    if (isCompleted) unlockedTotal++;
    const isClaimed = isOwn ? window.ZHStats.isAchievementClaimed(ach.id) : isCompleted;
    const canClaimNow = isOwn && isCompleted && !isClaimed;

    const pct = Math.min(100, Math.round((currentVal / ach.target) * 100));
    const fallbackSvg = getAchievementFallbackSVG(idx).replace(/"/g, "'");

    return `
      <article class="ach-card ${isCompleted ? "unlocked" : "locked"}" style="${canClaimNow ? 'border:2.5px solid #d49a1a;box-shadow:0 0 28px rgba(212,154,26,0.35);' : ''}">
        <div class="ach-emblem-wrap">
          <img src="../icons/${ach.iconFile}" alt="${ach.name}" onerror="this.outerHTML=&quot;${fallbackSvg}&quot;">
        </div>
        <span class="ach-status-tag">
          ${isClaimed ? "✓ REWARD CLAIMED" : canClaimNow ? "🔥 READY TO CLAIM!" : `PROGRESS: ${currentVal} / ${ach.target}`}
        </span>
        <h3>${ach.name}</h3>
        <p>${ach.ruleText}</p>
        <div style="font-family:'Oswald',sans-serif;font-size:11px;font-weight:800;color:#b38618;background:rgba(212,154,26,0.12);padding:4px 10px;border-radius:10px;width:100%;">
          REWARD: +${ach.rewardTokens.toLocaleString()} TOKENS • +${ach.rewardCP} CP • +${ach.rewardHxPercent}% HX
        </div>

        ${canClaimNow ? `
          <button type="button" data-claim-ach="${ach.id}" style="width:100%;margin-top:6px;padding:10px;border:0;border-radius:11px;background:linear-gradient(135deg,#f5c85b,#d49a1a);color:#141c18;font-family:'Oswald',sans-serif;font-size:12px;font-weight:900;letter-spacing:0.8px;cursor:pointer;box-shadow:0 6px 16px rgba(212,154,26,0.35);">
            🎁 CLAIM REWARD NOW →
          </button>
        ` : `
          <div class="ach-progress-bar">
            <div class="ach-progress-fill" style="width:${pct}%;"></div>
          </div>
        `}
      </article>
    `;
  }).join("");

  if ($("unlockedAchCount")) {
    $("unlockedAchCount").textContent = `${unlockedTotal}/${achConfig.length}`;
  }

  grid.querySelectorAll("[data-claim-ach]").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = window.ZHStats.claimAchievementReward(btn.dataset.claimAch);
      if (res.ok) {
        renderFullProfilePage();
        showToast(`CLAIMED: +${res.tokensAdded.toLocaleString()} TOKENS, +${res.cpAdded} CP & +${res.hxPctAdded}% HX!`);
      }
    });
  });
}

function openTop10LeaderboardModal() {
  window.ZHSound?.play("lock");
  const me = window.ZHStats.getLocalPlayerStats();
  const top10 = window.ZHStats.getTop10LeaderboardList();

  if ($("myRankBannerNote")) {
    $("myRankBannerNote").innerHTML = me.isInTop10
      ? `🔥 You are currently ranked <b>#${me.globalRankNumber} in the Top 10</b> (${me.cp.toLocaleString()} CP • ${me.hx.toFixed(2)} HX)!`
      : `Your Global Rank: <b>#${me.globalRankNumber}</b> (${me.cp.toLocaleString()} CP • ${me.hx.toFixed(2)} HX) • Showing Top 10 Apex Hunters:`;
  }

  const container = $("top10LeaderboardContainer");
  if (container) {
    container.innerHTML = top10.map(player => {
      const isMe = player.isMe;
      const isFollowed = window.ZHStats.isFollowing(player.handle);
      const avSrc = isMe
        ? (window.ZHAuth ? window.ZHAuth.resolvePlayerAvatarSrc(AVATAR_FOLDER, player.avatar) : AVATAR_FOLDER + player.avatar)
        : AVATAR_FOLDER + player.avatar;

      return `
        <div class="person-row ${isMe ? "me-highlighted-row" : ""}">
          <div class="person-left" data-open-handle="${player.handle}">
            <span class="rank-num-badge">#${player.rankPos}</span>
            <div class="person-avatar-wrap">
              <img src="${avSrc}" alt="${player.name}">
            </div>
            <div class="person-meta">
              <strong>${player.name.toUpperCase()} ${isMe ? "(YOU)" : ""}</strong>
              <small>@${player.handle.toLowerCase()} • CP: <b>${player.cp.toLocaleString()}</b> • HX: <b style="color:#d63d2a;">${player.hx.toFixed(2)}</b></small>
            </div>
          </div>
          ${!isMe ? `
            <button type="button" class="follow-toggle-btn ${isFollowed ? "following" : ""}" data-toggle-follow="${player.handle}">
              ${isFollowed ? "UNFOLLOW" : "FOLLOW"}
            </button>
          ` : `<span class="callsign-pill">RANK #${player.rankPos}</span>`}
        </div>
      `;
    }).join("");

    bindPersonRowEvents(container);
  }

  $("rankLeaderboardModal")?.classList.remove("hidden");
}

$("openRankLeaderboardBtn")?.addEventListener("click", openTop10LeaderboardModal);
$("closeRankModalBtn")?.addEventListener("click", () => $("rankLeaderboardModal")?.classList.add("hidden"));
$("closeRankModalBackdrop")?.addEventListener("click", () => $("rankLeaderboardModal")?.classList.add("hidden"));

function openNetworkModal(mode = "following") {
  window.ZHSound?.play("click");
  const container = $("networkListContainer");
  const heading = $("networkModalHeading");
  if (!container) return;

  const roster = window.ZH_CONFIG.TOP_HUNTERS_ROSTER;
  let displayList = [];

  if (mode === "following") {
    const handles = window.ZHStats.getFollowingHandles();
    if (heading) heading.textContent = `FOLLOWING (${handles.length})`;
    displayList = handles.map(h => window.ZHStats.getPublicProfileByHandle(h));
  } else {
    if (heading) heading.textContent = `FOLLOWERS (${activeProfileData.followers.toLocaleString()})`;
    // डमी बॉट्स को फॉलोवर्स में रेंडर होने से रोक दिया (अब ये असली फॉलोवर्स के लिए खाली रहेगा)
    displayList = []; 
  }

  if (displayList.length === 0) {
    container.innerHTML = `<p style="text-align:center;padding:18px;font-size:12px;color:#5c665f;">Not following any operatives yet. Open the Top 10 Leaderboard to follow hunters!</p>`;
  } else {
    container.innerHTML = displayList.map(person => {
      const isFollowed = window.ZHStats.isFollowing(person.handle);
      return `
        <div class="person-row">
          <div class="person-left" data-open-handle="${person.handle}">
            <div class="person-avatar-wrap">
              <img src="${AVATAR_FOLDER}${person.avatar}" alt="${person.name}">
            </div>
            <div class="person-meta">
              <strong>${person.name.toUpperCase()}</strong>
              <small>@${person.handle.toLowerCase()} • RANK #${person.globalRankNumber} • ${person.hx.toFixed(2)} HX</small>
            </div>
          </div>
          <button type="button" class="follow-toggle-btn ${isFollowed ? "following" : ""}" data-toggle-follow="${person.handle}">
            ${isFollowed ? "UNFOLLOW" : "FOLLOW"}
          </button>
        </div>
      `;
    }).join("");

    bindPersonRowEvents(container);
  }

  $("networkListModal")?.classList.remove("hidden");
}

function bindPersonRowEvents(container) {
  container.querySelectorAll("[data-open-handle]").forEach(row => {
    row.addEventListener("click", () => {
      window.ZHSound?.play("click");
      const targetHandle = row.dataset.openHandle;
      $("rankLeaderboardModal")?.classList.add("hidden");
      $("networkListModal")?.classList.add("hidden");
      
      viewedUserQuery = targetHandle;
      window.history.pushState({}, "", `profile.html?user=${encodeURIComponent(targetHandle)}`);
      renderFullProfilePage();
    });
  });

  container.querySelectorAll("[data-toggle-follow]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      window.ZHSound?.play("lock");
      const handle = btn.dataset.toggleFollow;
      const nowFollowing = window.ZHStats.toggleFollow(handle);
      btn.textContent = nowFollowing ? "UNFOLLOW" : "FOLLOW";
      btn.classList.toggle("following", nowFollowing);
      showToast(nowFollowing ? `FOLLOWED @${handle.toLowerCase()}` : `UNFOLLOWED @${handle.toLowerCase()}`);
      renderFullProfilePage();
    });
  });
}

$("openFollowersModalBtn")?.addEventListener("click", () => openNetworkModal("followers"));
$("openFollowingModalBtn")?.addEventListener("click", () => openNetworkModal("following"));
$("closeNetworkModalBtn")?.addEventListener("click", () => $("networkListModal")?.classList.add("hidden"));
$("closeNetworkModalBackdrop")?.addEventListener("click", () => $("networkListModal")?.classList.add("hidden"));

$("visitorFollowBtn")?.addEventListener("click", () => {
  if (!activeProfileData) return;
  window.ZHSound?.play("lock");
  const nowFollowing = window.ZHStats.toggleFollow(activeProfileData.handle);
  if (nowFollowing) activeProfileData.followers += 1;
  else activeProfileData.followers = Math.max(0, activeProfileData.followers - 1);
  renderFullProfilePage();
  showToast(nowFollowing ? `NOW FOLLOWING @${activeProfileData.handle.toLowerCase()}` : `UNFOLLOWED @${activeProfileData.handle.toLowerCase()}`);
});

$("visitorMessageBtn")?.addEventListener("click", () => {
  if (!activeProfileData) return;
  window.ZHSound?.play("click");
  window.location.href = `../messages/messages.html?to=${encodeURIComponent(activeProfileData.handle)}`;
});

$("visitorInviteRoomBtn")?.addEventListener("click", () => {
  if (!activeProfileData) return;
  const code = window.ZHNotify.sendRoomInviteToPlayer(activeProfileData.handle);
  showToast(`SQUAD ROOM INVITE (${code}) SENT TO @${activeProfileData.handle.toLowerCase()}!`);
  setTimeout(() => {
    window.location.href = `../messages/messages.html?to=${encodeURIComponent(activeProfileData.handle)}`;
  }, 700);
});

// 🔥 OPEN EDIT MODAL LOGIC (AUTO-OPEN FOR FIRST TIME USERS)
function openEditModal(isFirstTime = false) {
  window.ZHSound?.play("click");
  const me = window.ZHStats.getLocalPlayerStats();
  
  // Generating a suggested username based on random numbers
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  const suggestedUsername = `user_${randomSuffix}`;

  if ($("usernameInput")) {
     $("usernameInput").value = (me.handle === "SURVIVOR_01" || isFirstTime) ? suggestedUsername : me.handle.toLowerCase();
  }
  if ($("nameInput")) {
     $("nameInput").value = (me.name === "Survivor" || isFirstTime) ? "New Operative" : me.name;
  }
  if ($("bioInput")) $("bioInput").value = me.bio;

  // 🔥 IMPORTANT: Always start with NO gender selected on first setup!
  $("btnMale")?.classList.remove("selected");
  $("btnFemale")?.classList.remove("selected");
  
  // If editing an existing profile, pre-select the saved gender
  if (!isFirstTime) {
      const savedGender = localStorage.getItem("zh_user_gender");
      tempEditGender = savedGender; // 🔥 FIX: पॉप-अप खुलते ही असली डेटा को टेम्परेरी में डाल दिया
      if (savedGender === "male") $("btnMale")?.classList.add("selected");
      if (savedGender === "female") $("btnFemale")?.classList.add("selected");
  } else {
      tempEditGender = null; // फर्स्ट टाइम यूज़र के लिए खाली
  }

  // Lock UI if First Time
  if (isFirstTime) {
    if ($("editProfileMainHeading")) $("editProfileMainHeading").textContent = "CREATE YOUR OPERATIVE PROFILE";
    if ($("saveProfileBtn")) $("saveProfileBtn").textContent = "ENTER GAME";
    if ($("closeEditModalBtn")) $("closeEditModalBtn").style.display = "none";
    if ($("closeEditModalBackdrop")) $("closeEditModalBackdrop").style.pointerEvents = "none";
  } else {
    if ($("editProfileMainHeading")) $("editProfileMainHeading").textContent = "EDIT PROFILE & @USERNAME";
    if ($("saveProfileBtn")) $("saveProfileBtn").textContent = "SAVE PROFILE";
    if ($("closeEditModalBtn")) $("closeEditModalBtn").style.display = "";
    if ($("closeEditModalBackdrop")) $("closeEditModalBackdrop").style.pointerEvents = "auto";
  }

  renderEditAvatarsGrid();
  $("editProfileModal")?.classList.remove("hidden");
}

function renderEditAvatarsGrid() {
  const grid = $("avatarsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const isGoogle = window.ZHAuth?.isGoogleLoggedIn();

  for (let i = 1; i <= 17; i++) {
    const file = `char${i}.jpg`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `av-slot ${isGoogle && tempEditAvatar === file ? "selected" : ""} ${!isGoogle ? "locked" : ""}`;
    btn.innerHTML = `
      <img src="${AVATAR_FOLDER}${file}" alt="Avatar ${i}">
      ${!isGoogle ? `<span class="lock-tag">🔒</span>` : ""}
    `;
    btn.onclick = () => {
      window.ZHSound?.play("click");
      if (!isGoogle) return showToast("SIGN IN WITH GOOGLE ABOVE TO UNLOCK ALL 17 AVATARS!");
      tempEditAvatar = file;
      renderEditAvatarsGrid();
    };
    grid.appendChild(btn);
  }
}

$("openEditDrawerBtnDesktop")?.addEventListener("click", () => openEditModal(false));
$("openEditDrawerBtnMobile")?.addEventListener("click", () => openEditModal(false));

$("closeEditModalBtn")?.addEventListener("click", () => $("editProfileModal")?.classList.add("hidden"));
$("closeEditModalBackdrop")?.addEventListener("click", () => $("editProfileModal")?.classList.add("hidden"));

// 🔥 FIX: टेम्परेरी जेंडर मेमोरी
let tempEditGender = localStorage.getItem("zh_user_gender") || null;

$("btnMale")?.addEventListener("click", () => {
  window.ZHSound?.play("click");
  tempEditGender = "male"; // 🔥 सिर्फ टेम्परेरी मेमोरी में डाला
  $("btnMale")?.classList.add("selected");
  $("btnFemale")?.classList.remove("selected");
});

$("btnFemale")?.addEventListener("click", () => {
  window.ZHSound?.play("click");
  tempEditGender = "female"; // 🔥 सिर्फ टेम्परेरी मेमोरी में डाला
  $("btnFemale")?.classList.add("selected");
  $("btnMale")?.classList.remove("selected");
});

// 🔥 SAVE PROFILE LOGIC (COMPULSORY GENDER CHECK)
$("saveProfileBtn")?.addEventListener("click", () => {
  // Checking if gender is selected (टेम्परेरी मेमोरी से)
  if (!tempEditGender) {
     window.ZHSound?.play("error");
     if(navigator.vibrate) navigator.vibrate([100, 50, 100]); // Vibrate
     
     const switchBox = $("genderSwitchContainer");
     if(switchBox) {
         switchBox.style.backgroundColor = "rgba(220, 38, 38, 0.15)";
         switchBox.style.border = "2px solid #ef4444";
         setTimeout(() => {
            switchBox.style.backgroundColor = "";
            switchBox.style.border = "";
         }, 600);
     }
     
     showToast("PLEASE SELECT YOUR GENDER FIRST!");
     return;
  }

  window.ZHSound?.play("lock");
  
  // 🔥 FIX: SAVE बटन दबने पर ही असली डेटाबेस/सिस्टम में जेंडर सेव होगा
  localStorage.setItem("zh_user_gender", tempEditGender);
  
  const rawUser = ($("usernameInput")?.value.trim() || "user_01").replace(/^@+/, "").replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase();
  const newName = $("nameInput")?.value.trim() || "New Operative";
  const newBio = $("bioInput")?.value.trim() || "Tactical Survivor • Read the cards, outbluff the room.";

  savedLocalProfile = { username: rawUser, name: newName, avatar: tempEditAvatar };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(savedLocalProfile));
  localStorage.setItem("zh_player_username", rawUser);
  localStorage.setItem("zh_player_bio", newBio);

  const isFirstTime = !localStorage.getItem("zh_profile_setup_done");
  localStorage.setItem("zh_profile_setup_done", "true");

  $("editProfileModal")?.classList.add("hidden");
  
  // 🔥 Redirect to Home if it's their very first setup
  if (isFirstTime && !viewedUserQuery) {
     window.location.href = "../index.html"; 
  } else {
     renderFullProfilePage();
     showToast(`PROFILE SAVED! (@${rawUser.toLowerCase()})`);
  }
});


document.querySelectorAll(".sec-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    window.ZHSound?.play("click");
    document.querySelectorAll(".sec-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const sec = tab.dataset.sec;
    $("achievementsSection")?.classList.toggle("hidden", sec !== "achievementsSection");
    $("combatDossierSection")?.classList.toggle("hidden", sec !== "combatDossierSection");
  });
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

$("openInboxPageBtn")?.addEventListener("click", () => {
  window.ZHSound?.play("click");
  window.location.href = "../messages/messages.html";
});

window.addEventListener("popstate", () => {
  const params = new URLSearchParams(window.location.search);
  viewedUserQuery = params.get("user") || null;
  renderFullProfilePage();
});

window.addEventListener("zh_profile_changed", () => {
  savedLocalProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{"username":"survivor_01","name":"Survivor","avatar":"char1.jpg"}');
  renderEditAvatarsGrid();
  renderFullProfilePage();
});

// 🔥 FIRST TIME USER CHECK ON LOAD
document.addEventListener("DOMContentLoaded", () => {
  if (!localStorage.getItem("zh_profile_setup_done") && !viewedUserQuery) {
     // If setup not done, immediately open the modal and prevent closing it
     setTimeout(() => openEditModal(true), 300);
  } else {
     renderFullProfilePage();
  }
});