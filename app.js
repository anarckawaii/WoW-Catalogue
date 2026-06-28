/* ============================================================
   app.js — main application logic
   ============================================================ */

const STORAGE_KEY = "ledger_books_v1";
const SETTINGS_KEY = "ledger_settings_v1";

const ALL_COLUMNS = [
  { key: "title",      label: "Title",        default: true },
  { key: "authors",    label: "Author",        default: true },
  { key: "isbn",       label: "ISBN",          default: true },
  { key: "category",   label: "Category",      default: true },
  { key: "publisher",  label: "Publisher",     default: true },
  { key: "year",       label: "Year",          default: true },
  { key: "edition",    label: "Edition",       default: false },
  { key: "series",     label: "Series",        default: false },
  { key: "pages",      label: "Pages",         default: false },
  { key: "language",   label: "Language",      default: false },
  { key: "location",   label: "Shelf / Location", default: true },
  { key: "condition",  label: "Condition",     default: false },
  { key: "notes",      label: "Notes",         default: true },
  { key: "dateAdded",  label: "Date Added",    default: true },
  { key: "coverUrl",   label: "Cover URL",     default: false },
];

let state = {
  books: [],
  view: "flat", // "flat" | "group"
  search: "",
  categoryFilter: "",
  settings: {
    theme: "light",
    sourcePref: "auto",
    columns: ALL_COLUMNS.filter(c => c.default).map(c => c.key),
  }
};

/* ---------------- Persistence ---------------- */
function loadState() {
  try {
    const books = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    state.books = books;
  } catch (e) { state.books = []; }
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if (settings) state.settings = Object.assign(state.settings, settings);
  } catch (e) {}
}
function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.books));
}
function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

/* ---------------- Toast ---------------- */
let toastTimer = null;
function showToast(msg, kind) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "toast show" + (kind ? " " + kind : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = "toast"; }, 2800);
}

/* ---------------- Theme ---------------- */
function applyTheme() {
  const t = state.settings.theme;
  if (t === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else if (t === "sepia") document.documentElement.setAttribute("data-theme", "sepia");
  else document.documentElement.removeAttribute("data-theme");

  document.querySelectorAll(".swatch").forEach(s => {
    s.classList.toggle("active", s.dataset.themeOpt === t);
  });
}
// sepia uses light tokens but with a warmer paper override
const sepiaStyleTag = document.createElement("style");
sepiaStyleTag.textContent = `[data-theme="sepia"]{ --paper:#F4ECD8; --paper-dim:#EDE0C3; --ink:#3B2F1E; --ink-soft:#7A6A4F; --hairline:#D9C7A0; --green:#6B7A3F; --green-dim:#E5E6CF; }`;
document.head.appendChild(sepiaStyleTag);

/* ---------------- Category select population ---------------- */
function populateCategorySelects() {
  const cats = loadCategories();
  const filterSel = document.getElementById("categoryFilter");
  const editSel = document.getElementById("editCategory");
  const currentFilter = filterSel.value;
  filterSel.innerHTML = '<option value="">All categories</option>' +
    cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  filterSel.value = currentFilter;
  editSel.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
}

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

/* ---------------- Rendering the book list ---------------- */
function getFilteredBooks() {
  let list = state.books.slice();
  if (state.categoryFilter) list = list.filter(b => b.category === state.categoryFilter);
  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter(b =>
      (b.title || "").toLowerCase().includes(q) ||
      (b.authors || "").toLowerCase().includes(q) ||
      (b.isbn || "").toLowerCase().includes(q)
    );
  }
  return list;
}

function bookCardHtml(book, isNew) {
  const coverHtml = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('no-cover'); this.remove();">`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;

  const tags = [];
  if (book.year) tags.push(`<span class="tag">${escapeHtml(book.year)}</span>`);
  if (book.publisher) tags.push(`<span class="tag">${escapeHtml(book.publisher)}</span>`);
  if (book.location) tags.push(`<span class="tag">📍 ${escapeHtml(book.location)}</span>`);
  const catTag = `<span class="tag cat-tag" data-cat-click="${book.id}">${escapeHtml(book.category || "Uncategorized")}</span>`;

  return `
  <div class="book-card ${isNew ? "new-add" : ""}" data-id="${book.id}">
    <div class="book-cover-frame ${book.coverUrl ? "" : "no-cover"}">${coverHtml}</div>
    <div class="book-info">
      <div class="book-title">${escapeHtml(book.title || "Untitled")}</div>
      <div class="book-author">${escapeHtml(book.authors || "Unknown author")} ${book.isbn ? `· <span style="font-family:var(--mono)">${escapeHtml(book.isbn)}</span>` : ""}</div>
      <div class="book-meta-row">${catTag}${tags.join("")}</div>
      <div class="book-card-actions">
        <button class="mini-btn" data-edit="${book.id}">Edit</button>
        <button class="mini-btn danger" data-delete="${book.id}">Delete</button>
      </div>
    </div>
  </div>`;
}

function renderBookList(highlightId) {
  const listEl = document.getElementById("bookList");
  const emptyState = document.getElementById("emptyState");
  const books = getFilteredBooks();

  document.getElementById("bookCountMark").textContent = state.books.length + (state.books.length === 1 ? " vol." : " vols.");
  document.getElementById("countPill").textContent = books.length;

  if (state.books.length === 0) {
    listEl.innerHTML = "";
    listEl.appendChild(emptyState);
    return;
  }

  if (books.length === 0) {
    listEl.innerHTML = `<div class="empty-state"><strong>No matches</strong><p>Try a different search term or clear the category filter.</p></div>`;
    return;
  }

  if (state.view === "flat") {
    listEl.innerHTML = books
      .slice().reverse()
      .map(b => bookCardHtml(b, b.id === highlightId))
      .join("");
  } else {
    const groups = {};
    books.forEach(b => {
      const c = b.category || "Uncategorized";
      (groups[c] = groups[c] || []).push(b);
    });
    const sortedCats = Object.keys(groups).sort();
    listEl.innerHTML = sortedCats.map(cat => `
      <div class="category-group">
        <div class="category-label"><span>${escapeHtml(cat)}</span><span>${groups[cat].length}</span></div>
        ${groups[cat].slice().reverse().map(b => bookCardHtml(b, b.id === highlightId)).join("")}
      </div>
    `).join("");
  }

  bindCardEvents();
}

function bindCardEvents() {
  document.querySelectorAll("[data-edit]").forEach(btn => {
    btn.onclick = () => openEditSheet(btn.dataset.edit);
  });
  document.querySelectorAll("[data-delete]").forEach(btn => {
    btn.onclick = () => {
      if (confirm("Delete this entry from your catalogue?")) {
        state.books = state.books.filter(b => b.id !== btn.dataset.delete);
        saveBooks();
        renderBookList();
      }
    };
  });
  document.querySelectorAll("[data-cat-click]").forEach(tagEl => {
    tagEl.onclick = () => openEditSheet(tagEl.dataset.catClick);
  });
}

/* ---------------- Scan → Lookup → Categorize → Insert pipeline ---------------- */
async function processIsbn(isbnRaw) {
  const status = document.getElementById("scanStatus");
  status.classList.remove("hidden");
  status.textContent = `Looking up ${isbnRaw}…`;
  showToast("Looking up ISBN…");

  try {
    const data = await lookupIsbn(isbnRaw, state.settings.sourcePref);
    const category = categorize(data.subjects, loadRules());

    const book = {
      id: "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      title: data.title,
      authors: data.authors,
      isbn: data.isbn,
      publisher: data.publisher,
      year: data.year,
      edition: data.edition || "",
      series: data.series || "",
      pages: data.pages || "",
      language: data.language || "",
      category: category,
      coverUrl: data.coverUrl || "",
      location: "",
      condition: "",
      notes: "",
      dateAdded: new Date().toISOString().slice(0, 10),
      sourceUsed: data.source
    };

    // duplicate check
    const dupe = state.books.find(b => b.isbn === book.isbn);
    if (dupe) {
      showToast(`Already catalogued: "${dupe.title}"`, "error");
      status.classList.add("hidden");
      return;
    }

    state.books.push(book);
    saveBooks();
    populateCategorySelects();
    renderBookList(book.id);
    showToast(`Added "${book.title}" → ${category}`, "success");
    status.classList.add("hidden");
  } catch (err) {
    showToast(err.message || "Lookup failed.", "error");
    status.classList.add("hidden");
  }
}

/* ---------------- Camera scanning ---------------- */
let isScanning = false;
function startScan() {
  const video = document.getElementById("camera-video");
  const placeholder = document.getElementById("scanPlaceholder");
  const frame = document.getElementById("scanFrame");
  const line = document.getElementById("scanLine");

  video.classList.remove("hidden");
  placeholder.classList.add("hidden");
  frame.classList.remove("hidden");
  line.classList.remove("hidden");
  document.getElementById("startScanBtn").classList.add("hidden");
  document.getElementById("stopScanBtn").classList.remove("hidden");
  isScanning = true;

  BarcodeScanner.start(video, (text) => {
    if (!isScanning) return;
    isScanning = false; // debounce multiple detections
    stopScan();
    processIsbn(text).finally(() => { isScanning = false; });
  }, (err) => {
    showToast(err.message || "Camera error", "error");
    stopScan();
  });
}
function stopScan() {
  isScanning = false;
  BarcodeScanner.stop();
  const video = document.getElementById("camera-video");
  video.classList.add("hidden");
  document.getElementById("scanPlaceholder").classList.remove("hidden");
  document.getElementById("scanFrame").classList.add("hidden");
  document.getElementById("scanLine").classList.add("hidden");
  document.getElementById("startScanBtn").classList.remove("hidden");
  document.getElementById("stopScanBtn").classList.add("hidden");
}

/* ---------------- Edit sheet ---------------- */
let editingId = null;
function openEditSheet(id) {
  const book = state.books.find(b => b.id === id);
  if (!book) return;
  editingId = id;
  populateCategorySelects();

  document.getElementById("editTitle").value = book.title || "";
  document.getElementById("editAuthor").value = book.authors || "";
  document.getElementById("editIsbn").value = book.isbn || "";
  document.getElementById("editCategory").value = book.category || "Uncategorized";
  document.getElementById("editPublisher").value = book.publisher || "";
  document.getElementById("editYear").value = book.year || "";
  document.getElementById("editEdition").value = book.edition || "";
  document.getElementById("editSeries").value = book.series || "";
  document.getElementById("editPages").value = book.pages || "";
  document.getElementById("editLanguage").value = book.language || "";
  document.getElementById("editLocation").value = book.location || "";
  document.getElementById("editCondition").value = book.condition || "";
  document.getElementById("editNotes").value = book.notes || "";
  document.getElementById("editDateAdded").value = book.dateAdded || "";
  document.getElementById("editCoverUrl").value = book.coverUrl || "";

  const coverFrame = document.getElementById("editCoverFrame");
  if (book.coverUrl) {
    coverFrame.classList.remove("no-cover");
    coverFrame.innerHTML = `<img src="${escapeHtml(book.coverUrl)}" alt="">`;
  } else {
    coverFrame.classList.add("no-cover");
    coverFrame.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
  }

  document.getElementById("editOverlay").classList.add("show");
}
function closeEditSheet() {
  document.getElementById("editOverlay").classList.remove("show");
  editingId = null;
}
function saveEditSheet() {
  const book = state.books.find(b => b.id === editingId);
  if (!book) return;
  book.title = document.getElementById("editTitle").value.trim();
  book.authors = document.getElementById("editAuthor").value.trim();
  book.isbn = document.getElementById("editIsbn").value.trim();
  book.category = document.getElementById("editCategory").value;
  book.publisher = document.getElementById("editPublisher").value.trim();
  book.year = document.getElementById("editYear").value.trim();
  book.edition = document.getElementById("editEdition").value.trim();
  book.series = document.getElementById("editSeries").value.trim();
  book.pages = document.getElementById("editPages").value.trim();
  book.language = document.getElementById("editLanguage").value.trim();
  book.location = document.getElementById("editLocation").value.trim();
  book.condition = document.getElementById("editCondition").value;
  book.notes = document.getElementById("editNotes").value.trim();
  book.dateAdded = document.getElementById("editDateAdded").value;
  book.coverUrl = document.getElementById("editCoverUrl").value.trim();

  saveBooks();
  populateCategorySelects();
  renderBookList();
  closeEditSheet();
  showToast("Saved.", "success");
}
function deleteFromEditSheet() {
  if (!editingId) return;
  if (!confirm("Delete this entry from your catalogue?")) return;
  state.books = state.books.filter(b => b.id !== editingId);
  saveBooks();
  renderBookList();
  closeEditSheet();
}

/* ---------------- Settings sheet ---------------- */
function renderColumnChecklist() {
  const box = document.getElementById("columnChecklist");
  box.innerHTML = ALL_COLUMNS.map(col => `
    <label class="col-check-item">
      <input type="checkbox" data-col="${col.key}" ${state.settings.columns.includes(col.key) ? "checked" : ""}>
      ${col.label}
    </label>
  `).join("");
  box.querySelectorAll("input[type=checkbox]").forEach(cb => {
    cb.onchange = () => {
      const key = cb.dataset.col;
      if (cb.checked) {
        if (!state.settings.columns.includes(key)) state.settings.columns.push(key);
      } else {
        state.settings.columns = state.settings.columns.filter(k => k !== key);
      }
      saveSettings();
    };
  });
}

function renderRuleList() {
  const rules = loadRules();
  const cats = loadCategories();
  const box = document.getElementById("ruleList");
  box.innerHTML = rules.map((r, i) => `
    <div class="rule-row" data-idx="${i}">
      <input type="text" value="${escapeHtml(r.keyword)}" data-rule-keyword placeholder="keyword">
      <select data-rule-category>
        ${cats.map(c => `<option value="${escapeHtml(c)}" ${c === r.category ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
      </select>
      <button data-rule-delete title="Remove rule">✕</button>
    </div>
  `).join("");

  box.querySelectorAll(".rule-row").forEach(row => {
    const idx = parseInt(row.dataset.idx, 10);
    row.querySelector("[data-rule-keyword]").onchange = (e) => {
      const r = loadRules(); r[idx].keyword = e.target.value; saveRules(r);
    };
    row.querySelector("[data-rule-category]").onchange = (e) => {
      const r = loadRules(); r[idx].category = e.target.value; saveRules(r);
    };
    row.querySelector("[data-rule-delete]").onclick = () => {
      const r = loadRules(); r.splice(idx, 1); saveRules(r); renderRuleList();
    };
  });
}

function addRule() {
  const rules = loadRules();
  rules.unshift({ keyword: "", category: loadCategories()[0] });
  saveRules(rules);
  renderRuleList();
}

function openSettings() {
  document.getElementById("sourcePreference").value = state.settings.sourcePref;
  renderColumnChecklist();
  renderRuleList();
  applyTheme();
  document.getElementById("settingsOverlay").classList.add("show");
}
function closeSettings() {
  document.getElementById("settingsOverlay").classList.remove("show");
}

/* ---------------- Export to .xlsx ---------------- */
function exportXlsx() {
  if (state.books.length === 0) {
    showToast("Nothing to export yet.", "error");
    return;
  }
  const cols = ALL_COLUMNS.filter(c => state.settings.columns.includes(c.key));
  const header = cols.map(c => c.label);
  const rows = state.books.map(b => cols.map(c => b[c.key] || ""));

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws["!cols"] = cols.map(c => ({ wch: Math.max(12, c.label.length + 4) }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Catalogue");

  // Also add a by-category summary sheet
  const byCat = {};
  state.books.forEach(b => { const c = b.category || "Uncategorized"; byCat[c] = (byCat[c] || 0) + 1; });
  const summaryRows = [["Category", "Count"], ...Object.entries(byCat).sort((a,b)=>b[1]-a[1])];
  const ws2 = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, ws2, "By Category");

  const filename = `ledger-catalogue-${new Date().toISOString().slice(0,10)}.xlsx`;
  XLSX.writeFile(wb, filename);
  showToast("Exported " + filename, "success");
}

async function shareFile() {
  if (state.books.length === 0) {
    showToast("Nothing to share yet.", "error");
    return;
  }
  const cols = ALL_COLUMNS.filter(c => state.settings.columns.includes(c.key));
  const header = cols.map(c => c.label);
  const rows = state.books.map(b => cols.map(c => b[c.key] || ""));
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Catalogue");

  const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const filename = `ledger-catalogue-${new Date().toISOString().slice(0,10)}.xlsx`;
  const file = new File([wbout], filename, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Book catalogue" });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  // Fallback: just trigger download
  exportXlsx();
  showToast("Sharing isn't supported here — file downloaded instead.", "");
}

/* ---------------- Wiring ---------------- */
function bindGlobalEvents() {
  document.getElementById("startScanBtn").onclick = startScan;
  document.getElementById("stopScanBtn").onclick = stopScan;
  document.getElementById("manualLookupBtn").onclick = () => {
    const v = document.getElementById("manualIsbn").value.trim();
    if (!v) { showToast("Type an ISBN first.", "error"); return; }
    processIsbn(v);
    document.getElementById("manualIsbn").value = "";
  };
  document.getElementById("manualIsbn").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("manualLookupBtn").click();
  });

  document.getElementById("viewFlatBtn").onclick = () => { state.view = "flat"; updateViewToggle(); renderBookList(); };
  document.getElementById("viewGroupBtn").onclick = () => { state.view = "group"; updateViewToggle(); renderBookList(); };
  document.getElementById("searchInput").oninput = (e) => { state.search = e.target.value; renderBookList(); };
  document.getElementById("categoryFilter").onchange = (e) => { state.categoryFilter = e.target.value; renderBookList(); };

  document.getElementById("exportBtn").onclick = exportXlsx;
  document.getElementById("shareBtn").onclick = shareFile;

  document.getElementById("openSettingsBtn").onclick = openSettings;
  document.getElementById("closeSettingsBtn").onclick = closeSettings;
  document.getElementById("settingsOverlay").addEventListener("click", (e) => {
    if (e.target.id === "settingsOverlay") closeSettings();
  });

  document.getElementById("closeEditBtn").onclick = closeEditSheet;
  document.getElementById("saveEntryBtn").onclick = saveEditSheet;
  document.getElementById("deleteEntryBtn").onclick = deleteFromEditSheet;
  document.getElementById("editOverlay").addEventListener("click", (e) => {
    if (e.target.id === "editOverlay") closeEditSheet();
  });
  document.getElementById("editCoverUrl").addEventListener("input", (e) => {
    const frame = document.getElementById("editCoverFrame");
    if (e.target.value.trim()) {
      frame.classList.remove("no-cover");
      frame.innerHTML = `<img src="${escapeHtml(e.target.value.trim())}" alt="">`;
    }
  });

  document.querySelectorAll(".swatch").forEach(s => {
    s.onclick = () => {
      state.settings.theme = s.dataset.themeOpt;
      saveSettings();
      applyTheme();
    };
  });

  document.getElementById("sourcePreference").onchange = (e) => {
    state.settings.sourcePref = e.target.value;
    saveSettings();
  };

  document.getElementById("addRuleBtn").onclick = addRule;

  document.getElementById("clearAllBtn").onclick = () => {
    if (confirm("This will permanently delete every entry in your catalogue. Continue?")) {
      state.books = [];
      saveBooks();
      renderBookList();
      showToast("Catalogue cleared.", "");
    }
  };
}

function updateViewToggle() {
  document.getElementById("viewFlatBtn").classList.toggle("active", state.view === "flat");
  document.getElementById("viewGroupBtn").classList.toggle("active", state.view === "group");
}

/* ---------------- Init ---------------- */
function init() {
  loadState();
  applyTheme();
  populateCategorySelects();
  bindGlobalEvents();
  renderBookList();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
document.addEventListener("DOMContentLoaded", init);
