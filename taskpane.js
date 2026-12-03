/**
 * BetterCite v1.0 Task Pane Controller (Cross-OS & Co-Authoring Ready)
 */
(function () {
  "use strict";

  const API = window.BetterCiteAPI;
  const Styles = window.BetterCiteStyles;
  const WordBridge = window.BetterCiteWord;
  const CURRENT_YEAR = new Date().getFullYear();

  const ui = {
    source: "openalex",
    results: [],
    selectedIds: new Set(),
    favorites: new Set(["nature", "cell", "lancet", "nejm", "gut", "apa7", "vancouver"]),
    lastDebugQuery: "",
    lastDocIndex: null,
    serpApiKey: "",
    filters: {
      yearFrom: "", yearTo: "", journalId: "", journalName: "",
      minCites: "", maxCites: "", impactTier: "all", extraAuthor: "",
      articleType: "all", openAccess: false, hasAbstract: false, excludePreprints: false
    }
  };

  const $ = (id) => document.getElementById(id);

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("btnTheme").textContent = theme === "dark" ? "☀️" : "🌙";
    try { localStorage.setItem("bettercite_theme", theme); } catch (_) {}
  }

  function loadLocalPrefs() {
    try {
      const savedTheme = localStorage.getItem("bettercite_theme");
      if (savedTheme === "dark" || savedTheme === "light") applyTheme(savedTheme);
      const savedFavs = localStorage.getItem("bettercite_fav_styles");
      if (savedFavs) ui.favorites = new Set(JSON.parse(savedFavs));
      const savedSerp = localStorage.getItem("bettercite_serpapi_key");
      if (savedSerp) { ui.serpApiKey = savedSerp; $("serpApiInput").value = savedSerp; }
    } catch (_) {}
  }

  function saveFavorites() {
    try { localStorage.setItem("bettercite_fav_styles", JSON.stringify(Array.from(ui.favorites))); } catch (_) {}
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    if (tabName === "styles") renderStylesList();
    if (tabName === "doc") refreshDocTab(true);
  }

  function showMetricTooltip(targetEl, metricType, paperId) {
    const paper = ui.results.find((p) => p.id === paperId);
    if (!paper) return;
    const data = API.buildMetricTooltip(metricType, paper);
    if (!data) return;

    const tip = $("metricTooltip");
    $("tooltipTitle").textContent = data.title;
    const badgeEl = $("tooltipBadge");
    badgeEl.textContent = data.badge;
    badgeEl.className = "tooltip-badge " + (data.badgeClass || "badge-neutral");
    $("tooltipBody").textContent = data.body;
    $("tooltipBreakdown").textContent = data.breakdown;
    $("tooltipFormula").textContent = data.formula;

    tip.classList.remove("hidden");
    const rect = targetEl.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const pad = 8;

    let left = rect.left;
    if (left + tipRect.width > window.innerWidth - pad) left = window.innerWidth - tipRect.width - pad;
    if (left < pad) left = pad;

    let top = rect.bottom + 6;
    if (top + tipRect.height > window.innerHeight - pad) top = rect.top - tipRect.height - 6;
    if (top < pad) top = pad;

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideMetricTooltip() { $("metricTooltip").classList.add("hidden"); }

  function readFiltersFromInputs() {
    ui.filters.yearFrom = $("filterYearFrom").value.trim();
    ui.filters.yearTo = $("filterYearTo").value.trim();
    const jVal = $("filterJournalInput").value.trim();
    if (jVal !== ui.filters.journalName) { ui.filters.journalName = jVal; ui.filters.journalId = ""; }
    ui.filters.minCites = $("filterMinCites").value.trim();
    ui.filters.maxCites = $("filterMaxCites").value.trim();
    ui.filters.impactTier = $("filterImpactTier").value;
    ui.filters.extraAuthor = $("filterExtraAuthor").value.trim();
    ui.filters.articleType = $("filterArticleType").value;
    ui.filters.openAccess = $("filterOA").checked;
    ui.filters.hasAbstract = $("filterHasAbstract").checked;
    ui.filters.excludePreprints = $("filterNoPreprints").checked;
  }

  function writeFiltersToInputs() {
    $("filterYearFrom").value = ui.filters.yearFrom;
    $("filterYearTo").value = ui.filters.yearTo;
    $("filterJournalInput").value = ui.filters.journalName;
    $("filterMinCites").value = ui.filters.minCites;
    $("filterMaxCites").value = ui.filters.maxCites;
    $("filterImpactTier").value = ui.filters.impactTier;
    $("filterExtraAuthor").value = ui.filters.extraAuthor;
    $("filterArticleType").value = ui.filters.articleType;
    $("filterOA").checked = ui.filters.openAccess;
    $("filterHasAbstract").checked = ui.filters.hasAbstract;
    $("filterNoPreprints").checked = ui.filters.excludePreprints;
  }

  function resetFilters() {
    ui.filters = {
      yearFrom: "", yearTo: "", journalId: "", journalName: "",
      minCites: "", maxCites: "", impactTier: "all", extraAuthor: "",
      articleType: "all", openAccess: false, hasAbstract: false, excludePreprints: false
    };
    writeFiltersToInputs();
    renderActivePills();
  }

  function renderActivePills() {
    const f = ui.filters;
    const pills = [];
    if (f.yearFrom || f.yearTo) pills.push({ key: "year", label: `Year: ${f.yearFrom || "…"}–${f.yearTo || "…"}` });
    if (f.journalName) pills.push({ key: "journal", label: `Journal: ${f.journalName}` });
    if (f.minCites || f.maxCites) pills.push({ key: "cites", label: `Cites: ${f.minCites || 0}–${f.maxCites || "∞"}` });
    if (f.impactTier !== "all") pills.push({ key: "tier", label: `Tier: ${f.impactTier}` });
    if (f.extraAuthor) pills.push({ key: "author", label: `Author: ${f.extraAuthor}` });
    if (f.articleType !== "all") pills.push({ key: "type", label: `Type: ${f.articleType}` });
    if (f.openAccess) pills.push({ key: "oa", label: "Open Access" });
    if (f.hasAbstract) pills.push({ key: "abs", label: "Has Abstract" });
    if (f.excludePreprints) pills.push({ key: "nopre", label: "No Preprints" });

    const countEl = $("filterCountPill");
    countEl.textContent = String(pills.length);
    countEl.classList.toggle("hidden", !pills.length);

    const container = $("activePills");
    container.classList.toggle("hidden", !pills.length);
    container.innerHTML = pills
      .map((p) => `<span class="active-pill">${Styles.escapeHtml(p.label)} <button data-remove-pill="${p.key}" title="Remove filter">×</button></span>`)
      .join("");
  }

  function removeFilterPill(key) {
    if (key === "year") { ui.filters.yearFrom = ""; ui.filters.yearTo = ""; }
    else if (key === "journal") { ui.filters.journalId = ""; ui.filters.journalName = ""; }
    else if (key === "cites") { ui.filters.minCites = ""; ui.filters.maxCites = ""; }
    else if (key === "tier") ui.filters.impactTier = "all";
    else if (key === "author") ui.filters.extraAuthor = "";
    else if (key === "type") ui.filters.articleType = "all";
    else if (key === "oa") ui.filters.openAccess = false;
    else if (key === "abs") ui.filters.hasAbstract = false;
    else if (key === "nopre") ui.filters.excludePreprints = false;
    writeFiltersToInputs();
    renderActivePills();
    runSearch();
  }

  function updateBatchBar() {
    const n = ui.selectedIds.size;
    $("batchBar").classList.toggle("hidden", n === 0);
    if (n > 0) $("batchCountText").textContent = `${n} paper${n > 1 ? "s" : ""} selected`;
  }

  function getDocCitedPaperIds() {
    const set = new Set();
    if (ui.lastDocIndex && ui.lastDocIndex.orderedPapers) {
      ui.lastDocIndex.orderedPapers.forEach((p) => set.add(p.id));
    }
    return set;
  }

  async function runSearch() {
    readFiltersFromInputs();
    renderActivePills();
    const query = $("searchInput").value.trim();
    const param = $("paramSelect").value;
    const sortBy = $("sortSelect").value;
    $("btnOpenGoogleScholar").href = `https://scholar.google.com/scholar?q=${encodeURIComponent(query || "microbiome")}`;

    if (!query && !ui.filters.journalName && !ui.filters.extraAuthor) {
      $("resultsMeta").textContent = "Enter a search query, author, PMID, or DOI.";
      return;
    }

    $("resultsMeta").textContent = "Searching live database…";
    $("resultsList").innerHTML = `<div class="empty-state">Fetching articles &amp; impact metrics…</div>`;
    ui.selectedIds.clear();
    updateBatchBar();

    try {
      const res = await API.searchLiterature({
        source: ui.source, query, param, filters: ui.filters, sortBy, serpApiKey: ui.serpApiKey
      });
      ui.results = res.papers;
      ui.lastDebugQuery = res.debugQuery || "";
      $("queryDebugBox").textContent = ui.lastDebugQuery;
      $("btnToggleQueryDebug").classList.toggle("hidden", !ui.lastDebugQuery);

      const autoTag = res.detected && res.detected.autoDetected ? ` · Auto-detected ${res.detected.param.toUpperCase()}` : "";
      const noteTag = res.note ? ` · ${res.note}` : "";
      $("resultsMeta").textContent = `Showing ${res.papers.length} of ${Number(res.totalCount || 0).toLocaleString()} results${autoTag}${noteTag}`;
      renderResults();
    } catch (err) {
      $("resultsMeta").textContent = "Search error";
      $("resultsList").innerHTML = `<div class="empty-state">Could not reach source API.<br/><small>${Styles.escapeHtml(err.message)}</small></div>`;
    }
  }

  function formatShortAuthors(authors) {
    if (!authors || !authors.length) return "Unknown authors";
    if (authors.length === 1) return authors[0].family;
    if (authors.length === 2) return `${authors[0].family} & ${authors[1].family}`;
    return `${authors[0].family} et al.`;
  }

  function renderResults() {
    const listEl = $("resultsList");
    if (!ui.results.length) {
      listEl.innerHTML = `<div class="empty-state">No matching papers found. Try broadening your filters or switching sources.</div>`;
      return;
    }
    const citedSet = getDocCitedPaperIds();

    listEl.innerHTML = ui.results.map((p) => {
      const checked = ui.selectedIds.has(p.id) ? "checked" : "";
      const imp = p.impact;
      const inDoc = citedSet.has(p.id);
      const scholarVerifyUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(p.title)}`;
      const pmidUrl = p.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/` : "";
      const doiUrl = p.doi ? `https://doi.org/${p.doi}` : p.url;

      return `
      <article class="paper-card" data-paper-id="${Styles.escapeHtml(p.id)}">
        <div class="paper-top">
          <input type="checkbox" class="paper-checkbox" data-select-id="${Styles.escapeHtml(p.id)}" ${checked} title="Select for multi-citation" />
          <div style="min-width:0;flex:1;">
            <div class="paper-title">${Styles.escapeHtml(p.title)}</div>
            <div class="paper-meta">
              ${Styles.escapeHtml(formatShortAuthors(p.authors))} · <strong>${p.year || "n.d."}</strong>
              ${p.journal ? ` · <span class="paper-journal">${Styles.escapeHtml(p.journal)}</span>` : ""}
              ${inDoc ? ` <span class="badge-indoc">✓ In Doc</span>` : ""}
            </div>
          </div>
        </div>

        <div class="metrics-row">
          <span tabindex="0" class="metric-pill tier-${imp.tier}" data-metric="tier" data-pid="${Styles.escapeHtml(p.id)}">★ ${imp.label}</span>
          <span tabindex="0" class="metric-pill badge-neutral" data-metric="citations" data-pid="${Styles.escapeHtml(p.id)}">${Number(p.citations || 0).toLocaleString()} cites</span>
          <span tabindex="0" class="metric-pill badge-neutral" data-metric="velocity" data-pid="${Styles.escapeHtml(p.id)}">${imp.citesPerYear}/yr</span>
          ${imp.fwci !== null ? `<span tabindex="0" class="metric-pill badge-fwci" data-metric="fwci" data-pid="${Styles.escapeHtml(p.id)}">FWCI ${imp.fwci}</span>` : ""}
          ${p.isOa ? `<span tabindex="0" class="metric-pill badge-oa" data-metric="oa" data-pid="${Styles.escapeHtml(p.id)}">OA</span>` : ""}
        </div>

        <div class="paper-actions">
          <div class="paper-links">
            <button class="paper-link" data-toggle-abs="${Styles.escapeHtml(p.id)}">Abstract ▾</button>
            ${doiUrl ? `<a class="paper-link" href="${Styles.escapeHtml(doiUrl)}" target="_blank" rel="noopener">Article ↗</a>` : ""}
            ${pmidUrl ? `<a class="paper-link" href="${Styles.escapeHtml(pmidUrl)}" target="_blank" rel="noopener">PMID ↗</a>` : ""}
            ${ui.source === "scholar" ? `<a class="paper-link" href="${Styles.escapeHtml(scholarVerifyUrl)}" target="_blank" rel="noopener">Scholar ↗</a>` : ""}
          </div>
          <button class="btn-primary-xs" data-cite-id="${Styles.escapeHtml(p.id)}">${inDoc ? "+ Cite Again" : "+ Cite"}</button>
        </div>

        <div class="paper-abstract hidden" id="abs-${CSS.escape(p.id)}">
          ${p.abstract ? Styles.escapeHtml(p.abstract) : "<em>Loading or no abstract available…</em>"}
        </div>
      </article>`;
    }).join("");
  }

  async function citePapers(papers) {
    if (!papers.length) return;
    try {
      const res = await WordBridge.insertCitation(papers);
      ui.lastDocIndex = res.indexObj;
      updateDocBadges();
      renderResults();
      showToast(`Cited ${papers.length} paper${papers.length > 1 ? "s" : ""} (${Styles.getStyle(WordBridge.getState().styleId).name})`);
    } catch (err) {
      showToast("Word insert error: " + err.message);
    }
  }

  function updateStylePreview(styleId) {
    const st = WordBridge.getState();
    const styleObj = Styles.getStyle(styleId);
    const prev = Styles.getStylePreview(styleId, { includeDoi: st.includeDoi, includePmid: st.includePmid });
    $("previewStyleName").textContent = styleObj.name;
    $("previewInlineSample").innerHTML = prev.inline.html;
    $("previewBibSample").innerHTML = prev.bib.html;
  }

  function renderStylesList() {
    const q = $("styleSearchInput").value.trim().toLowerCase();
    const cat = $("styleCategoryFilter").value;
    const type = $("styleTypeFilter").value;
    const activeId = WordBridge.getState().styleId;

    const filtered = Styles.STYLES.filter((s) => {
      if (q && !`${s.name} ${s.category} ${s.id}`.toLowerCase().includes(q)) return false;
      if (cat === "favorites" && !ui.favorites.has(s.id)) return false;
      if (cat !== "all" && cat !== "favorites" && s.category !== cat) return false;
      if (type !== "all" && s.type !== type) return false;
      return true;
    });

    const container = $("stylesList");
    if (!filtered.length) {
      container.innerHTML = `<div class="empty-state">No citation styles match your filter.</div>`;
      return;
    }

    container.innerHTML = filtered.map((s) => {
      const isActive = s.id === activeId;
      const isFav = ui.favorites.has(s.id);
      return `
      <div class="style-row ${isActive ? "active" : ""}" data-style-id="${s.id}">
        <div class="style-row-main">
          <div class="style-row-name">${Styles.escapeHtml(s.name)}</div>
          <div class="style-row-sub">${Styles.escapeHtml(s.category)} · ${s.type === "numbered" ? "Numbered" : "Author-Year"}</div>
        </div>
        <button class="star-btn ${isFav ? "starred" : ""}" data-star-style="${s.id}" title="Toggle favorite">${isFav ? "★" : "☆"}</button>
      </div>`;
    }).join("");
    updateStylePreview(activeId);
  }

  function updateDocBadges() {
    const st = WordBridge.getState();
    $("btnActiveStyle").textContent = Styles.getStyle(st.styleId).name;
    const count = ui.lastDocIndex ? ui.lastDocIndex.orderedPapers.length : Object.keys(st.papers || {}).length;
    $("docCountBadge").textContent = String(count);
  }

  async function refreshDocTab(triggerSync) {
    try {
      const res = triggerSync ? await WordBridge.syncDocument() : (ui.lastDocIndex ? { indexObj: ui.lastDocIndex, healedCount: 0 } : await WordBridge.syncDocument());
      ui.lastDocIndex = res.indexObj;
      updateDocBadges();

      const st = WordBridge.getState();
      $("toggleDoi").checked = Boolean(st.includeDoi);
      $("togglePmid").checked = Boolean(st.includePmid);

      const papers = ui.lastDocIndex ? ui.lastDocIndex.orderedPapers : [];
      const styleObj = Styles.getStyle(st.styleId);

      $("docSummaryText").textContent = papers.length
        ? `${papers.length} unique reference${papers.length > 1 ? "s" : ""} formatted in ${styleObj.name}`
        : "No citations in this document yet. Search and click + Cite to begin.";

      const listEl = $("docCitedList");
      if (!papers.length) {
        listEl.innerHTML = `<div class="empty-state">Cited papers appear here in document order (or alphabetical order for Author-Year styles).</div>`;
      } else {
        listEl.innerHTML = papers.map((p) => {
          const entry = Styles.formatBibEntry(p, ui.lastDocIndex, { includeDoi: st.includeDoi, includePmid: st.includePmid });
          return `
          <div class="doc-ref-card">
            <div class="doc-ref-html">${entry.html}</div>
            <div class="doc-ref-actions">
              <button class="btn-ghost-xs" data-jump-pid="${Styles.escapeHtml(p.id)}">Locate in Word</button>
              <button class="btn-danger-xs" data-remove-pid="${Styles.escapeHtml(p.id)}">Remove</button>
            </div>
          </div>`;
        }).join("");
      }

      if (res.healedCount > 0) {
        showToast(`Auto-healed ${res.healedCount} pasted citation${res.healedCount > 1 ? "s" : ""} from another document!`);
      }
      return res;
    } catch (err) {
      showToast("Sync error: " + err.message);
      return null;
    }
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
    $("btnActiveStyle").addEventListener("click", () => switchTab("styles"));
    $("btnTheme").addEventListener("click", () => {
      applyTheme((document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "light" : "dark");
    });

    $("btnSync").addEventListener("click", async () => {
      const res = await refreshDocTab(true);
      renderResults();
      if (res && !res.healedCount) showToast("Co-author citations synced & renumbered.");
    });

    $("btnQuickBib").addEventListener("click", async () => {
      try {
        const res = await WordBridge.insertOrUpdateBibliography();
        ui.lastDocIndex = res.indexObj;
        updateDocBadges();
        showToast("References section inserted / updated in Word.");
      } catch (err) {
        showToast("Could not insert bibliography: " + err.message);
      }
    });

    document.querySelectorAll(".source-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.source = btn.dataset.source;
        document.querySelectorAll(".source-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $("scholarBanner").classList.toggle("hidden", ui.source !== "scholar");
        if ($("searchInput").value.trim()) runSearch();
      });
    });

    $("btnSaveSerpKey").addEventListener("click", () => {
      ui.serpApiKey = $("serpApiInput").value.trim();
      try { localStorage.setItem("bettercite_serpapi_key", ui.serpApiKey); } catch (_) {}
      showToast(ui.serpApiKey ? "SerpApi key saved locally." : "SerpApi key cleared.");
      if (ui.source === "scholar" && $("searchInput").value.trim()) runSearch();
    });

    $("btnSearch").addEventListener("click", runSearch);
    $("searchInput").addEventListener("keydown", (e) => { if (e.key === "Enter") runSearch(); });
    $("sortSelect").addEventListener("change", runSearch);

    document.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("paramSelect").value = btn.dataset.param;
        $("searchInput").value = btn.dataset.q;
        runSearch();
      });
    });

    $("btnToggleFilters").addEventListener("click", () => $("filterDrawer").classList.toggle("hidden"));
    $("btnApplyFilters").addEventListener("click", () => { $("filterDrawer").classList.add("hidden"); runSearch(); });
    $("btnClearFilters").addEventListener("click", () => { resetFilters(); runSearch(); });

    document.querySelectorAll("[data-year-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("filterYearFrom").value = String(CURRENT_YEAR - Number(btn.dataset.yearPreset));
        $("filterYearTo").value = String(CURRENT_YEAR);
      });
    });
    document.querySelectorAll(".cite-preset").forEach((btn) => {
      btn.addEventListener("click", () => { $("filterMinCites").value = btn.dataset.mincites; });
    });
    document.querySelectorAll(".journal-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.filters.journalName = btn.dataset.jname;
        ui.filters.journalId = "";
        $("filterJournalInput").value = btn.dataset.jname;
        $("journalDropdown").classList.add("hidden");
      });
    });

    let jTimer = null;
    $("filterJournalInput").addEventListener("input", () => {
      clearTimeout(jTimer);
      const val = $("filterJournalInput").value.trim();
      const dd = $("journalDropdown");
      if (val.length < 2) { dd.classList.add("hidden"); return; }
      jTimer = setTimeout(async () => {
        try {
          const items = await API.searchJournals(val);
          if (!items.length) { dd.classList.add("hidden"); return; }
          dd.innerHTML = items.map((j) => `<div class="autocomplete-item" data-jid="${Styles.escapeHtml(j.id)}" data-jname="${Styles.escapeHtml(j.name)}">${Styles.escapeHtml(j.name)}</div>`).join("");
          dd.classList.remove("hidden");
        } catch (_) { dd.classList.add("hidden"); }
      }, 280);
    });

    $("journalDropdown").addEventListener("click", (e) => {
      const item = e.target.closest(".autocomplete-item");
      if (!item) return;
      ui.filters.journalId = item.dataset.jid;
      ui.filters.journalName = item.dataset.jname;
      $("filterJournalInput").value = item.dataset.jname;
      $("journalDropdown").classList.add("hidden");
    });

    $("activePills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-pill]");
      if (btn) removeFilterPill(btn.dataset.removePill);
    });

    $("btnToggleQueryDebug").addEventListener("click", () => $("queryDebugBox").classList.toggle("hidden"));

    $("btnClearSelection").addEventListener("click", () => {
      ui.selectedIds.clear();
      document.querySelectorAll(".paper-checkbox").forEach((cb) => (cb.checked = false));
      updateBatchBar();
    });

    $("btnCiteBatch").addEventListener("click", () => {
      const chosen = ui.results.filter((p) => ui.selectedIds.has(p.id));
      citePapers(chosen);
      ui.selectedIds.clear();
      document.querySelectorAll(".paper-checkbox").forEach((cb) => (cb.checked = false));
      updateBatchBar();
    });

    const resultsEl = $("resultsList");
    resultsEl.addEventListener("click", async (e) => {
      const citeBtn = e.target.closest("[data-cite-id]");
      if (citeBtn) {
        const paper = ui.results.find((p) => p.id === citeBtn.dataset.citeId);
        if (paper) citePapers([paper]);
        return;
      }
      const absBtn = e.target.closest("[data-toggle-abs]");
      if (absBtn) {
        const pid = absBtn.dataset.toggleAbs;
        const box = document.getElementById("abs-" + CSS.escape(pid));
        if (!box) return;
        const willOpen = box.classList.contains("hidden");
        box.classList.toggle("hidden");
        absBtn.textContent = willOpen ? "Abstract ▴" : "Abstract ▾";
        const paper = ui.results.find((p) => p.id === pid);
        if (willOpen && paper && !paper.abstract && paper.pmid) {
          box.innerHTML = "<em>Fetching abstract from PubMed…</em>";
          try {
            const absText = await API.fetchPubMedAbstract(paper.pmid);
            paper.abstract = absText || "No abstract available on PubMed.";
            box.textContent = paper.abstract;
          } catch (_) { box.textContent = "Could not fetch abstract from PubMed."; }
        }
      }
    });

    resultsEl.addEventListener("change", (e) => {
      const cb = e.target.closest(".paper-checkbox");
      if (!cb) return;
      if (cb.checked) ui.selectedIds.add(cb.dataset.selectId);
      else ui.selectedIds.delete(cb.dataset.selectId);
      updateBatchBar();
    });

    resultsEl.addEventListener("mouseover", (e) => {
      const pill = e.target.closest(".metric-pill");
      if (pill) showMetricTooltip(pill, pill.dataset.metric, pill.dataset.pid);
    });
    resultsEl.addEventListener("mouseout", (e) => { if (e.target.closest(".metric-pill")) hideMetricTooltip(); });
    resultsEl.addEventListener("focusin", (e) => {
      const pill = e.target.closest(".metric-pill");
      if (pill) showMetricTooltip(pill, pill.dataset.metric, pill.dataset.pid);
    });
    resultsEl.addEventListener("focusout", (e) => { if (e.target.closest(".metric-pill")) hideMetricTooltip(); });
    resultsEl.addEventListener("scroll", hideMetricTooltip, true);

    $("styleSearchInput").addEventListener("input", renderStylesList);
    $("styleCategoryFilter").addEventListener("change", renderStylesList);
    $("styleTypeFilter").addEventListener("change", renderStylesList);

    $("toggleDoi").addEventListener("change", async () => {
      const res = await WordBridge.setFormatOptions({ includeDoi: $("toggleDoi").checked });
      ui.lastDocIndex = res.indexObj;
      updateStylePreview(WordBridge.getState().styleId);
      showToast("Updated DOI formatting in document.");
    });

    $("togglePmid").addEventListener("change", async () => {
      const res = await WordBridge.setFormatOptions({ includePmid: $("togglePmid").checked });
      ui.lastDocIndex = res.indexObj;
      updateStylePreview(WordBridge.getState().styleId);
      showToast("Updated PMID formatting in document.");
    });

    $("stylesList").addEventListener("mouseover", (e) => {
      const row = e.target.closest(".style-row");
      if (row) updateStylePreview(row.dataset.styleId);
    });

    $("stylesList").addEventListener("click", async (e) => {
      const starBtn = e.target.closest("[data-star-style]");
      if (starBtn) {
        const sid = starBtn.dataset.starStyle;
        if (ui.favorites.has(sid)) ui.favorites.delete(sid);
        else ui.favorites.add(sid);
        saveFavorites();
        renderStylesList();
        return;
      }
      const row = e.target.closest(".style-row");
      if (row) {
        const sid = row.dataset.styleId;
        try {
          const res = await WordBridge.setStyle(sid);
          ui.lastDocIndex = res.indexObj;
          updateDocBadges();
          renderStylesList();
          showToast(`Switched style to ${Styles.getStyle(sid).name}`);
        } catch (err) { showToast("Style update failed: " + err.message); }
      }
    });

    $("btnInsertBib").addEventListener("click", async () => {
      try {
        const res = await WordBridge.insertOrUpdateBibliography();
        ui.lastDocIndex = res.indexObj;
        refreshDocTab(false);
        showToast("References section inserted / updated.");
      } catch (err) { showToast("Bibliography error: " + err.message); }
    });

    $("btnSyncDocTab").addEventListener("click", async () => {
      const res = await refreshDocTab(true);
      renderResults();
      if (res && !res.healedCount) showToast("Co-author citations synced & renumbered.");
    });

    $("btnCopyBib").addEventListener("click", async () => {
      if (!ui.lastDocIndex || !ui.lastDocIndex.orderedPapers.length) return showToast("No cited papers to copy.");
      const st = WordBridge.getState();
      const text = ui.lastDocIndex.orderedPapers
        .map((p) => Styles.formatBibEntry(p, ui.lastDocIndex, { includeDoi: st.includeDoi, includePmid: st.includePmid }).text)
        .join("\n\n");
      try { await navigator.clipboard.writeText(text); showToast("Formatted references copied to clipboard."); }
      catch (_) { showToast("Clipboard blocked — try BibTeX or RIS export."); }
    });

    $("btnExportBibtex").addEventListener("click", () => {
      const papers = ui.lastDocIndex ? ui.lastDocIndex.orderedPapers : [];
      if (!papers.length) return showToast("No cited papers to export.");
      downloadTextFile("bettercite-references.bib", Styles.exportBibTeX(papers), "application/x-bibtex");
      showToast("Downloaded bettercite-references.bib");
    });

    $("btnExportRis").addEventListener("click", () => {
      const papers = ui.lastDocIndex ? ui.lastDocIndex.orderedPapers : [];
      if (!papers.length) return showToast("No cited papers to export.");
      downloadTextFile("bettercite-references.ris", Styles.exportRIS(papers), "application/x-research-info-systems");
      showToast("Downloaded bettercite-references.ris");
    });

    $("docCitedList").addEventListener("click", async (e) => {
      const jumpBtn = e.target.closest("[data-jump-pid]");
      if (jumpBtn) {
        const ok = await WordBridge.jumpToPaper(jumpBtn.dataset.jumpPid);
        showToast(ok ? "Jumped to citation in Word." : "Citation control not found in Word.");
        return;
      }
      const remBtn = e.target.closest("[data-remove-pid]");
      if (remBtn) {
        const res = await WordBridge.removePaperFromDocument(remBtn.dataset.removePid);
        ui.lastDocIndex = res.indexObj;
        refreshDocTab(false);
        renderResults();
        showToast("Removed paper and renumbered citations.");
      }
    });
  }

  async function bootstrap() {
    loadLocalPrefs();
    bindEvents();

    const { isWordHost, storageMode, state } = await WordBridge.init();
    $("toggleDoi").checked = Boolean(state.includeDoi);
    $("togglePmid").checked = Boolean(state.includePmid);
    $("storageModeLabel").textContent = storageMode;

    if (isWordHost) {
      $("hostStatus").textContent = storageMode;
      $("browserBanner").classList.add("hidden");
    } else {
      $("hostStatus").textContent = "Browser Preview Mode";
      $("browserBanner").classList.remove("hidden");
    }

    await refreshDocTab(true);
    renderStylesList();

    $("searchInput").value = "semaglutide gut microbiome";
    runSearch();
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
