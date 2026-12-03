/* ============================================================
   LPU Lost and Found — Application State & Interactive Workflows
   Uses browser localStorage (no external backend or paid APIs)
   ============================================================ */

(function () {
  "use strict";

  const STORAGE_KEY = "lpu_lost_found_items_v1";
  const COUNTER_KEY = "lpu_lost_found_next_num_v1";

  const STATUS = {
    AVAILABLE: "Available",
    PENDING: "Claim Pending Verification",
    VERIFIED: "Verified - Ready for Pickup",
    RETURNED: "Returned"
  };

  const CATEGORY_FALLBACK_IMAGES = {
    "ID Card": "assets/item-idcard.svg",
    "Wallet": "assets/item-wallet.svg",
    "Mobile Phone": "assets/item-phone.svg",
    "Earphones": "assets/item-earphones.svg",
    "Water Bottle": "assets/item-bottle.svg",
    "Keys": "assets/item-keys.svg",
    "Books": "assets/item-notebook.svg",
    "Other": "assets/item-placeholder.svg"
  };

  /**
   * Deterministic non-cryptographic hash for normalized verification clues
   * so expected demo answers are never stored or exposed in plaintext UI.
   */
  function normalizeClue(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function hashClue(value) {
    const str = normalizeClue(value);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "h_" + (h >>> 0).toString(16);
  }

  function buildSeedItems() {
    return [
      {
        id: "LPU-018",
        name: "Black Wallet",
        category: "Wallet",
        location: "Block 34",
        foundAt: "2026-12-03T10:15",
        description: "Bi-fold black wallet handed in near Block 34 reception desk.",
        image: "assets/item-wallet.svg",
        status: STATUS.AVAILABLE,
        hiddenQuestion: "What bank card or pass is visible inside the front slot?",
        clueHashes: [
          hashClue("SBI"),
          hashClue("SBI Card"),
          hashClue("SBI Debit Card"),
          hashClue("Metro Card")
        ],
        verificationMode: "clue",
        claim: null,
        receipt: null
      },
      {
        id: "LPU-019",
        name: "Student ID Card",
        category: "ID Card",
        location: "Library",
        foundAt: "2026-12-03T11:40",
        description: "LPU Student ID card on navy lanyard found on Central Library 2nd floor.",
        image: "assets/item-idcard.svg",
        status: STATUS.AVAILABLE,
        hiddenQuestion: "What are the last 4 digits of the Registration Number on the card?",
        clueHashes: [hashClue("4829")],
        verificationMode: "clue",
        claim: null,
        receipt: null
      },
      {
        id: "LPU-020",
        name: "Blue Water Bottle",
        category: "Water Bottle",
        location: "Academic Block",
        foundAt: "2026-12-03T12:30",
        description: "Insulated blue steel bottle found outside Academic Block Room 302.",
        image: "assets/item-bottle.svg",
        status: STATUS.PENDING,
        hiddenQuestion: "What brand name is printed near the base of the bottle?",
        clueHashes: [hashClue("Milton"), hashClue("Milton Thermosteel")],
        verificationMode: "clue",
        claim: {
          passId: "PASS-LPU-020",
          claimantName: "Aarav Sharma",
          claimantContact: "12204511",
          submittedClue: "Milton",
          matchType: "Auto-Matched Clue",
          claimedAt: "2026-12-03T14:20"
        },
        receipt: null
      },
      {
        id: "LPU-021",
        name: "Wireless Earphones",
        category: "Earphones",
        location: "Cafeteria",
        foundAt: "2026-12-03T13:50",
        description: "White wireless charging case left on table near Central Cafeteria.",
        image: "assets/item-earphones.svg",
        status: STATUS.AVAILABLE,
        hiddenQuestion: "What sticker is placed on the front of the charging case?",
        clueHashes: [
          hashClue("Blue Star"),
          hashClue("Star"),
          hashClue("Star Sticker"),
          hashClue("Blue Star Sticker")
        ],
        verificationMode: "clue",
        claim: null,
        receipt: null
      },
      {
        id: "LPU-022",
        name: "Notebook",
        category: "Books",
        location: "Hostel",
        foundAt: "2026-12-02T18:10",
        description: "Navy spiral-bound notebook left in Hostel common study area.",
        image: "assets/item-notebook.svg",
        status: STATUS.RETURNED,
        hiddenQuestion: "Which subject name is written on the front cover label?",
        clueHashes: [hashClue("Design Thinking"), hashClue("DT")],
        verificationMode: "clue",
        claim: {
          passId: "PASS-LPU-022",
          claimantName: "Ananya Verma",
          claimantContact: "12203190",
          submittedClue: "Design Thinking",
          matchType: "Auto-Matched Clue",
          claimedAt: "2026-12-03T09:45"
        },
        receipt: {
          receiptId: "RCP-LPU-022",
          returnedAt: "2026-12-03T16:15",
          collectionDesk: "Hostel Security Desk"
        }
      },
      {
        id: "LPU-023",
        name: "Keys",
        category: "Keys",
        location: "Block 34",
        foundAt: "2026-12-03T15:05",
        description: "Two silver keys on a lanyard found near Block 34 bicycle stand.",
        image: "assets/item-keys.svg",
        status: STATUS.AVAILABLE,
        hiddenQuestion: "What color is the keychain tag attached to the keys?",
        clueHashes: [hashClue("Navy"), hashClue("Navy Blue"), hashClue("Blue"), hashClue("Teal")],
        verificationMode: "clue",
        claim: null,
        receipt: null
      }
    ];
  }

  /* -------------------- State & Storage Helpers -------------------- */
  let items = [];
  let nextRefNumber = 24;
  let currentView = "home";
  let currentSecTab = "reported";
  let activeClaimItemId = null;
  let uploadedPhotoDataUrl = "";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const rawCounter = localStorage.getItem(COUNTER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          items = parsed;
          nextRefNumber = rawCounter ? Math.max(24, parseInt(rawCounter, 10) || 24) : 24;
          return;
        }
      }
    } catch (err) {
      console.warn("Could not read localStorage; loading demo defaults.", err);
    }
    resetDemoState(false);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      localStorage.setItem(COUNTER_KEY, String(nextRefNumber));
    } catch (err) {
      showToast("Browser storage limit reached. Try smaller photos or reset demo data.", "error");
    }
  }

  function resetDemoState(notify = true) {
    items = buildSeedItems();
    nextRefNumber = 24;
    saveState();
    renderAll();
    if (notify) {
      showToast("Demo data restored to original 6 LPU sample items.", "success");
    }
  }

  function generateNextRef() {
    const existingIds = new Set(items.map((it) => it.id));
    let num = nextRefNumber;
    let candidate = formatRef(num);
    while (existingIds.has(candidate)) {
      num += 1;
      candidate = formatRef(num);
    }
    nextRefNumber = num + 1;
    return candidate;
  }

  function formatRef(num) {
    return "LPU-" + String(num).padStart(3, "0");
  }

  /* -------------------- Utility Helpers -------------------- */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getNowLocalInputValue() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  function formatDisplayDate(isoStr) {
    if (!isoStr) return "—";
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return isoStr;
    return dt.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  }

  function getStatusClass(status) {
    switch (status) {
      case STATUS.AVAILABLE:
        return "status-available";
      case STATUS.PENDING:
        return "status-pending";
      case STATUS.VERIFIED:
        return "status-verified";
      case STATUS.RETURNED:
        return "status-returned";
      default:
        return "status-available";
    }
  }

  function getItemImage(item) {
    return item.image || CATEGORY_FALLBACK_IMAGES[item.category] || CATEGORY_FALLBACK_IMAGES.Other;
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type === "success" ? "toast-success" : type === "error" ? "toast-error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  /* -------------------- Navigation & Routing -------------------- */
  function navigateTo(viewName, options = {}) {
    const validViews = ["home", "finder", "owner", "security"];
    const target = validViews.includes(viewName) ? viewName : "home";
    currentView = target;

    document.querySelectorAll(".view").forEach((el) => {
      const isMatch = el.id === `view-${target}`;
      el.hidden = !isMatch;
      el.classList.toggle("active", isMatch);
    });

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === target);
    });

    if (window.location.hash !== `#${target}`) {
      history.replaceState(null, "", `#${target}`);
    }

    if (target === "finder") {
      prepareFinderForm(options);
    } else if (target === "owner") {
      renderOwnerGrid();
    } else if (target === "security") {
      if (options.secTab) {
        setSecurityTab(options.secTab);
      } else {
        renderSecurityDashboard();
      }
    } else {
      renderHomeStats();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function prepareFinderForm(options = {}) {
    const dtInput = document.getElementById("finder-datetime");
    if (!dtInput.value) {
      dtInput.value = getNowLocalInputValue();
    }
    const qrBanner = document.getElementById("finder-qr-banner");
    const locationSelect = document.getElementById("finder-location");

    if (options.fromQR) {
      locationSelect.value = "Block 34";
      qrBanner.hidden = false;
    } else if (!options.keepBanner) {
      qrBanner.hidden = true;
    }
  }

  /* -------------------- Home Stats -------------------- */
  function renderHomeStats() {
    const reportedCount = items.length;
    const pendingCount = items.filter(
      (it) => it.status === STATUS.PENDING || it.status === STATUS.VERIFIED
    ).length;
    const returnedCount = items.filter((it) => it.status === STATUS.RETURNED).length;

    document.getElementById("stat-reported").textContent = String(reportedCount);
    document.getElementById("stat-pending").textContent = String(pendingCount);
    document.getElementById("stat-returned").textContent = String(returnedCount);

    const badge = document.getElementById("nav-security-badge");
    const actionableClaims = items.filter(
      (it) => it.status === STATUS.PENDING || it.status === STATUS.VERIFIED
    ).length;
    badge.textContent = String(actionableClaims);
  }

  /* -------------------- Finder Workflow -------------------- */
  function setupFinderEvents() {
    const form = document.getElementById("finder-form");
    const photoInput = document.getElementById("finder-photo");
    const previewWrap = document.getElementById("upload-preview-wrap");
    const previewImg = document.getElementById("upload-preview-img");
    const placeholder = document.getElementById("upload-placeholder");
    const removePhotoBtn = document.getElementById("btn-remove-photo");
    const confirmBox = document.getElementById("finder-confirmation");
    const errorBox = document.getElementById("finder-error");

    photoInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      resizeImageToDataUrl(file, 640, 0.78)
        .then((dataUrl) => {
          uploadedPhotoDataUrl = dataUrl;
          previewImg.src = dataUrl;
          previewWrap.hidden = false;
          placeholder.hidden = true;
        })
        .catch(() => {
          showToast("Could not preview image; using category placeholder instead.", "error");
        });
    });

    removePhotoBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearUploadedPhoto();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      errorBox.hidden = true;

      const itemName = document.getElementById("finder-item-name").value.trim();
      const category = document.getElementById("finder-category").value;
      const location = document.getElementById("finder-location").value;
      const foundAt = document.getElementById("finder-datetime").value;
      const description = document.getElementById("finder-description").value.trim();
      const hiddenQuestion = document.getElementById("finder-hidden-question").value.trim();
      const hiddenAnswer = document.getElementById("finder-hidden-answer").value.trim();

      if (!itemName || !category || !location || !foundAt) {
        errorBox.textContent = "Please fill in Item Name, Category, Location Found, and Date/Time.";
        errorBox.hidden = false;
        return;
      }

      const refId = generateNextRef();
      const hasCustomClue = Boolean(hiddenAnswer);

      const newItem = {
        id: refId,
        name: itemName,
        category,
        location,
        foundAt,
        description: description || `Found at ${location} and logged via LPU Lost and Found.`,
        image: uploadedPhotoDataUrl || CATEGORY_FALLBACK_IMAGES[category] || CATEGORY_FALLBACK_IMAGES.Other,
        status: STATUS.AVAILABLE,
        hiddenQuestion: hasCustomClue
          ? (hiddenQuestion || "Provide the private identifying detail for this item.")
          : "Describe one specific identifying detail (e.g. color, sticker, brand, or mark):",
        clueHashes: hasCustomClue ? [hashClue(hiddenAnswer)] : [],
        verificationMode: hasCustomClue ? "clue" : "manual",
        claim: null,
        receipt: null
      };

      items.unshift(newItem);
      saveState();
      renderAll();

      document.getElementById("confirmed-ref").textContent = refId;
      confirmBox.hidden = false;
      form.reset();
      clearUploadedPhoto();
      document.getElementById("finder-datetime").value = getNowLocalInputValue();
      document.getElementById("finder-qr-banner").hidden = true;

      showToast(`Found item saved as ${refId}.`, "success");
    });

    document.getElementById("btn-report-another").addEventListener("click", () => {
      confirmBox.hidden = true;
      document.getElementById("finder-datetime").value = getNowLocalInputValue();
      document.getElementById("finder-item-name").focus();
    });
  }

  function clearUploadedPhoto() {
    uploadedPhotoDataUrl = "";
    document.getElementById("finder-photo").value = "";
    document.getElementById("upload-preview-img").src = "";
    document.getElementById("upload-preview-wrap").hidden = true;
    document.getElementById("upload-placeholder").hidden = false;
  }

  function resizeImageToDataUrl(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* -------------------- Owner Search & Claim Workflow -------------------- */
  function renderOwnerGrid() {
    const searchVal = normalizeClue(document.getElementById("owner-search").value);
    const catVal = document.getElementById("owner-filter-category").value;
    const locVal = document.getElementById("owner-filter-location").value;
    const statusVal = document.getElementById("owner-filter-status").value;

    const filtered = items.filter((it) => {
      if (catVal !== "All" && it.category !== catVal) return false;
      if (locVal !== "All" && it.location !== locVal) return false;
      if (statusVal !== "All" && it.status !== statusVal) return false;
      if (searchVal) {
        const hay = normalizeClue(`${it.id} ${it.name} ${it.category} ${it.location} ${it.description}`);
        if (!hay.includes(searchVal)) return false;
      }
      return true;
    });

    const meta = document.getElementById("owner-results-meta");
    meta.textContent = `Showing ${filtered.length} of ${items.length} campus items`;

    const grid = document.getElementById("owner-items-grid");
    const empty = document.getElementById("owner-empty-state");

    if (filtered.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = filtered
      .map((it) => {
        const isAvailable = it.status === STATUS.AVAILABLE;
        const hasPass =
          it.claim && (it.status === STATUS.PENDING || it.status === STATUS.VERIFIED);

        let actionHtml = "";
        if (isAvailable) {
          actionHtml = `<button type="button" class="btn btn-teal btn-block" data-claim-id="${escapeHtml(it.id)}">Claim Item</button>`;
        } else if (hasPass) {
          actionHtml = `<button type="button" class="btn btn-outline btn-block" data-view-pass-id="${escapeHtml(it.id)}">View Claim Pass (${escapeHtml(it.claim.passId)})</button>`;
        } else {
          actionHtml = `<button type="button" class="btn btn-outline btn-block" data-view-receipt-id="${escapeHtml(it.id)}">Returned • View Receipt</button>`;
        }

        return `
          <article class="item-card">
            <div class="item-card-media">
              <img src="${escapeHtml(getItemImage(it))}" alt="${escapeHtml(it.name)}" />
              <span class="item-ref-badge">${escapeHtml(it.id)}</span>
            </div>
            <div class="item-card-body">
              <div class="item-badges">
                <span class="cat-pill">${escapeHtml(it.category)}</span>
                <span class="status-pill ${getStatusClass(it.status)}">${escapeHtml(it.status)}</span>
              </div>
              <h3 class="item-card-title">${escapeHtml(it.name)}</h3>
              <div class="item-meta-list">
                <span><strong>Location:</strong> ${escapeHtml(it.location)}</span>
                <span><strong>Found:</strong> ${escapeHtml(formatDisplayDate(it.foundAt))}</span>
              </div>
              <p class="item-desc">${escapeHtml(it.description)}</p>
              <div class="item-card-actions">${actionHtml}</div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function setupOwnerEvents() {
    ["owner-search", "owner-filter-category", "owner-filter-location", "owner-filter-status"].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener("input", renderOwnerGrid);
      el.addEventListener("change", renderOwnerGrid);
    });

    const clearFilters = () => {
      document.getElementById("owner-search").value = "";
      document.getElementById("owner-filter-category").value = "All";
      document.getElementById("owner-filter-location").value = "All";
      document.getElementById("owner-filter-status").value = "All";
      renderOwnerGrid();
    };

    document.getElementById("btn-clear-filters").addEventListener("click", clearFilters);
    document.getElementById("btn-empty-clear").addEventListener("click", clearFilters);

    document.getElementById("owner-items-grid").addEventListener("click", (e) => {
      const claimBtn = e.target.closest("[data-claim-id]");
      if (claimBtn) {
        openClaimModal(claimBtn.dataset.claimId);
        return;
      }
      const passBtn = e.target.closest("[data-view-pass-id]");
      if (passBtn) {
        openExistingPassModal(passBtn.dataset.viewPassId);
        return;
      }
      const receiptBtn = e.target.closest("[data-view-receipt-id]");
      if (receiptBtn) {
        openReceiptModal(receiptBtn.dataset.viewReceiptId);
      }
    });
  }

  function openClaimModal(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || item.status !== STATUS.AVAILABLE) return;

    activeClaimItemId = item.id;
    document.getElementById("claim-modal-ref").textContent = item.id;
    document.getElementById("claim-modal-title").textContent = "Verify Ownership to Claim Item";
    document.getElementById("claim-item-img").src = getItemImage(item);
    document.getElementById("claim-item-img").alt = item.name;
    document.getElementById("claim-item-name").textContent = item.name;
    document.getElementById("claim-item-meta").textContent = `${item.category} • Found at ${item.location}`;
    document.getElementById("claim-question-text").textContent = item.hiddenQuestion;

    const form = document.getElementById("claim-form");
    form.reset();
    form.hidden = false;
    document.getElementById("claim-pass-view").hidden = true;
    document.getElementById("claim-error").hidden = true;
    openModal("modal-claim");
  }

  function openExistingPassModal(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || !item.claim) return;
    activeClaimItemId = item.id;
    showClaimPassInModal(item);
    openModal("modal-claim");
  }

  function showClaimPassInModal(item) {
    document.getElementById("claim-modal-ref").textContent = item.id;
    document.getElementById("claim-modal-title").textContent = "Official Campus Claim Pass";
    document.getElementById("claim-form").hidden = true;
    document.getElementById("claim-pass-view").hidden = false;

    document.getElementById("pass-id").textContent = item.claim.passId;
    document.getElementById("pass-item-name").textContent = `${item.name} (${item.category})`;
    document.querySelector(".pass-status-note").innerHTML = `Status: <strong>${escapeHtml(item.status)}</strong>`;
    document.getElementById("pass-ref").textContent = item.id;
    document.getElementById("pass-claimant").textContent = `${item.claim.claimantName} (${item.claim.claimantContact})`;
    document.getElementById("pass-location").textContent = `${item.location} Security Desk`;
    document.getElementById("pass-time").textContent = formatDisplayDate(item.claim.claimedAt);
  }

  function setupClaimModalEvents() {
    const form = document.getElementById("claim-form");
    const errBox = document.getElementById("claim-error");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      errBox.hidden = true;

      const item = items.find((it) => it.id === activeClaimItemId);
      if (!item) return;

      const name = document.getElementById("claimant-name").value.trim();
      const contact = document.getElementById("claimant-contact").value.trim();
      const answer = document.getElementById("claimant-answer").value.trim();

      if (!name || !contact || !answer) {
        errBox.textContent = "Please fill in your name, registration number/phone, and the identifying detail.";
        errBox.hidden = false;
        return;
      }

      if (item.verificationMode === "clue" && item.clueHashes && item.clueHashes.length > 0) {
        const candidateHash = hashClue(answer);
        if (!item.clueHashes.includes(candidateHash)) {
          errBox.textContent =
            "Incorrect identifying detail. It does not match our security record. Please try again or visit the Security Desk with valid ID.";
          errBox.hidden = false;
          showToast("Verification failed — identifying detail did not match.", "error");
          return;
        }
      } else if (answer.length < 2) {
        errBox.textContent = "Please enter a clear identifying detail (at least 2 characters).";
        errBox.hidden = false;
        return;
      }

      item.status = STATUS.PENDING;
      item.claim = {
        passId: `PASS-${item.id}`,
        claimantName: name,
        claimantContact: contact,
        submittedClue: answer,
        matchType: item.verificationMode === "clue" ? "Auto-Matched Clue" : "Manual Desk Check",
        claimedAt: getNowLocalInputValue()
      };

      saveState();
      renderAll();
      showClaimPassInModal(item);
      showToast(`Claim Pass ${item.claim.passId} generated!`, "success");
    });

    document.getElementById("btn-pass-to-security").addEventListener("click", () => {
      closeModal("modal-claim");
      navigateTo("security", { secTab: "pending" });
    });
  }

  /* -------------------- Security Staff Dashboard -------------------- */
  function setSecurityTab(tabName) {
    currentSecTab = tabName;
    document.querySelectorAll(".sec-tab").forEach((tab) => {
      const active = tab.dataset.secTab === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderSecurityDashboard();
  }

  function renderSecurityDashboard() {
    const reportedItems = items.filter((it) => it.status === STATUS.AVAILABLE);
    const pendingItems = items.filter((it) => it.status === STATUS.PENDING);
    const verifiedItems = items.filter((it) => it.status === STATUS.VERIFIED);
    const returnedItems = items.filter((it) => it.status === STATUS.RETURNED);

    document.getElementById("count-tab-reported").textContent = String(reportedItems.length);
    document.getElementById("count-tab-pending").textContent = String(pendingItems.length);
    document.getElementById("count-tab-verified").textContent = String(verifiedItems.length);
    document.getElementById("count-tab-returned").textContent = String(returnedItems.length);

    const map = {
      reported: reportedItems,
      pending: pendingItems,
      verified: verifiedItems,
      returned: returnedItems
    };

    const query = normalizeClue(document.getElementById("security-search").value);
    const list = (map[currentSecTab] || reportedItems).filter((it) => {
      if (!query) return true;
      const claimantText = it.claim ? `${it.claim.claimantName} ${it.claim.claimantContact} ${it.claim.passId}` : "";
      const hay = normalizeClue(`${it.id} ${it.name} ${it.category} ${it.location} ${claimantText}`);
      return hay.includes(query);
    });

    const container = document.getElementById("security-list");
    const empty = document.getElementById("security-empty-state");

    if (list.length === 0) {
      container.innerHTML = "";
      empty.hidden = false;
      const titles = {
        reported: "No unclaimed reported items",
        pending: "No pending claims to review",
        verified: "No verified claims awaiting handover",
        returned: "No returned items yet"
      };
      document.getElementById("security-empty-title").textContent = titles[currentSecTab] || "No items found";
      return;
    }

    empty.hidden = true;
    container.innerHTML = list
      .map((it) => {
        let claimantHtml = "";
        if (it.claim) {
          claimantHtml = `
            <div class="claimant-box">
              <span><strong>Claimant:</strong> ${escapeHtml(it.claim.claimantName)} (${escapeHtml(it.claim.claimantContact)})</span>
              <span><strong>Pass ID:</strong> ${escapeHtml(it.claim.passId)}</span>
              <span><strong>Submitted Detail:</strong> "${escapeHtml(it.claim.submittedClue)}" (${escapeHtml(it.claim.matchType)})</span>
            </div>
          `;
        }

        let actionsHtml = `<span class="cat-pill">Held at ${escapeHtml(it.location)} Desk</span>`;
        if (it.status === STATUS.PENDING) {
          actionsHtml = `
            <button type="button" class="btn btn-success btn-sm" data-approve-id="${escapeHtml(it.id)}">Approve Claim</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-reject-id="${escapeHtml(it.id)}">Reject Claim</button>
          `;
        } else if (it.status === STATUS.VERIFIED) {
          actionsHtml = `
            <button type="button" class="btn btn-primary btn-sm" data-handover-id="${escapeHtml(it.id)}">Confirm Handover</button>
          `;
        } else if (it.status === STATUS.RETURNED) {
          actionsHtml = `
            <button type="button" class="btn btn-teal btn-sm" data-receipt-id="${escapeHtml(it.id)}">View Digital Receipt</button>
          `;
        }

        return `
          <article class="security-card">
            <img src="${escapeHtml(getItemImage(it))}" alt="${escapeHtml(it.name)}" class="security-thumb" />
            <div class="security-info">
              <div class="security-top-row">
                <span class="ref-code">${escapeHtml(it.id)}</span>
                <span class="cat-pill">${escapeHtml(it.category)}</span>
                <span class="status-pill ${getStatusClass(it.status)}">${escapeHtml(it.status)}</span>
              </div>
              <h3>${escapeHtml(it.name)}</h3>
              <div class="security-meta">
                <span><strong>Location:</strong> ${escapeHtml(it.location)}</span>
                <span><strong>Reported:</strong> ${escapeHtml(formatDisplayDate(it.foundAt))}</span>
                ${it.receipt ? `<span><strong>Returned:</strong> ${escapeHtml(formatDisplayDate(it.receipt.returnedAt))}</span>` : ""}
              </div>
              ${claimantHtml}
            </div>
            <div class="security-actions">${actionsHtml}</div>
          </article>
        `;
      })
      .join("");
  }

  function setupSecurityEvents() {
    document.querySelectorAll(".sec-tab").forEach((tab) => {
      tab.addEventListener("click", () => setSecurityTab(tab.dataset.secTab));
    });

    document.getElementById("security-search").addEventListener("input", renderSecurityDashboard);

    document.getElementById("security-list").addEventListener("click", (e) => {
      const approveBtn = e.target.closest("[data-approve-id]");
      if (approveBtn) {
        approveClaim(approveBtn.dataset.approveId);
        return;
      }

      const rejectBtn = e.target.closest("[data-reject-id]");
      if (rejectBtn) {
        rejectClaim(rejectBtn.dataset.rejectId);
        return;
      }

      const handoverBtn = e.target.closest("[data-handover-id]");
      if (handoverBtn) {
        confirmHandover(handoverBtn.dataset.handoverId);
        return;
      }

      const receiptBtn = e.target.closest("[data-receipt-id]");
      if (receiptBtn) {
        openReceiptModal(receiptBtn.dataset.receiptId);
      }
    });
  }

  function approveClaim(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || item.status !== STATUS.PENDING) return;

    item.status = STATUS.VERIFIED;
    saveState();
    renderAll();
    showToast(`Claim approved for ${item.id}. Ready for physical handover.`, "success");
  }

  function rejectClaim(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || item.status !== STATUS.PENDING) return;

    item.status = STATUS.AVAILABLE;
    item.claim = null;
    saveState();
    renderAll();
    showToast(`Claim rejected for ${item.id}. Item returned to Available listing.`, "info");
  }

  function confirmHandover(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || item.status !== STATUS.VERIFIED) return;

    item.status = STATUS.RETURNED;
    item.receipt = {
      receiptId: `RCP-${item.id}`,
      returnedAt: getNowLocalInputValue(),
      collectionDesk: `${item.location} Security Desk`
    };

    saveState();
    renderAll();
    openReceiptModal(item.id);
    showToast(`Handover confirmed! Digital receipt generated for ${item.id}.`, "success");
  }

  /* -------------------- Digital Receipt & QR Modals -------------------- */
  function openReceiptModal(itemId) {
    const item = items.find((it) => it.id === itemId);
    if (!item || item.status !== STATUS.RETURNED || !item.receipt) return;

    document.getElementById("receipt-id").textContent = item.receipt.receiptId;
    document.getElementById("receipt-ref").textContent = item.id;
    document.getElementById("receipt-category").textContent = item.category;
    document.getElementById("receipt-item-name").textContent = item.name;
    document.getElementById("receipt-location").textContent = item.receipt.collectionDesk;
    document.getElementById("receipt-datetime").textContent = formatDisplayDate(item.receipt.returnedAt);
    document.getElementById("receipt-claimant").textContent = item.claim
      ? `${item.claim.claimantName} (${item.claim.claimantContact})`
      : "Verified LPU Student";

    openModal("modal-receipt");
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = true;
  }

  function setupGlobalAndModalEvents() {
    // Navigation buttons
    document.addEventListener("click", (e) => {
      const navTrigger = e.target.closest("[data-nav]");
      if (navTrigger) {
        navigateTo(navTrigger.dataset.nav);
        return;
      }

      const closeTrigger = e.target.closest("[data-close-modal]");
      if (closeTrigger) {
        closeModal(closeTrigger.dataset.closeModal);
      }
    });

    // Click backdrop to close modal
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          backdrop.hidden = true;
        }
      });
    });

    // Escape key closes open modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => {
          m.hidden = true;
        });
      }
    });

    // QR Entry Buttons
    document.getElementById("btn-scan-qr").addEventListener("click", () => openModal("modal-qr"));
    document.getElementById("btn-qr-preview").addEventListener("click", () => openModal("modal-qr"));
    document.getElementById("btn-qr-proceed").addEventListener("click", () => {
      closeModal("modal-qr");
      navigateTo("finder", { fromQR: true });
      showToast("Block 34 QR scanned — location pre-filled!", "success");
    });

    // Print Receipt
    document.getElementById("btn-print-receipt").addEventListener("click", () => {
      window.print();
    });

    // Reset Demo Data
    document.getElementById("btn-reset-demo").addEventListener("click", () => {
      resetDemoState(true);
    });

    // Hash change support (browser back/forward)
    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace("#", "") || "home";
      if (hashView !== currentView) {
        navigateTo(hashView);
      }
    });
  }

  function renderAll() {
    renderHomeStats();
    renderOwnerGrid();
    renderSecurityDashboard();
  }

  /* -------------------- Bootstrap -------------------- */
  function init() {
    loadState();
    setupFinderEvents();
    setupOwnerEvents();
    setupClaimModalEvents();
    setupSecurityEvents();
    setupGlobalAndModalEvents();

    document.getElementById("finder-datetime").value = getNowLocalInputValue();
    renderAll();

    const initialHash = window.location.hash.replace("#", "") || "home";
    navigateTo(initialHash);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
