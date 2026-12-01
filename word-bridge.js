/**
 * BetterCite v2.0 Co-Author-Safe Office.js / Word.js Engine
 *
 * Designed specifically for multi-authored manuscripts across Windows, macOS, and Word on the Web:
 *  1. Discrete Custom XML Parts (WordApi 1.4+):
 *     - Each cited paper is stored in its own XML part (`urn:bettercite:paper:v2`)
 *     - Each citation cluster is stored in its own XML part (`urn:bettercite:cluster:v2`)
 *     - Document style & options live in (`urn:bettercite:config:v2`)
 *     => When Co-Author A and Co-Author B cite papers simultaneously on OneDrive/SharePoint,
 *        they write independent XML parts instead of clobbering a single shared JSON blob!
 *  2. Merge-Before-Write & v1 Fallback:
 *     - Reads and merges all Custom XML Parts + legacy `Office.context.document.settings` before every sync.
 *     - Zero external account or shared Mendeley group needed — everything travels inside the `.docx`.
 *  3. Cross-Document Copy/Paste Auto-Healing:
 *     - Content Control `title` stores a compact DOI/PMID hint (`BC|pmid:...` or `BC|doi:...`).
 *     - If a co-author pastes a cited paragraph from another manuscript, BetterCite auto-fetches
 *       missing metadata from OpenAlex/PubMed during Sync and heals the citation automatically!
 */
(function (global) {
  "use strict";

  const SETTINGS_KEY = "bettercite_doc_state_v1";
  const NS_PAPER = "urn:bettercite:paper:v2";
  const NS_CLUSTER = "urn:bettercite:cluster:v2";
  const NS_CONFIG = "urn:bettercite:config:v2";
  const CITE_TAG_PREFIX = "BC_CITE:";
  const BIB_TAG = "BC_BIB";

  let isWordHost = false;
  let supportsCustomXml = false;
  let storageMode = "Browser Preview";

  let state = {
    styleId: "nature",
    includeDoi: true,
    includePmid: false,
    papers: {},
    clusters: {}
  };

  function makeClusterId() {
    // High-entropy ID so two co-authors never collide
    const rand = Math.random().toString(36).slice(2, 8);
    const ts = Date.now().toString(36).slice(-4);
    return `c_${ts}${rand}`;
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function buildPaperXml(paper) {
    // Strip verbose abstract when embedding inside .docx XML to keep manuscript lightweight
    const compact = Object.assign({}, paper);
    delete compact.abstract;
    const json = JSON.stringify(compact);
    return `<BetterCitePaper xmlns="${NS_PAPER}" id="${escapeXml(paper.id)}"><Payload>${escapeXml(json)}</Payload></BetterCitePaper>`;
  }

  function buildClusterXml(clusterId, paperIds) {
    const json = JSON.stringify({ id: clusterId, paperIds });
    return `<BetterCiteCluster xmlns="${NS_CLUSTER}" id="${escapeXml(clusterId)}"><Payload>${escapeXml(json)}</Payload></BetterCiteCluster>`;
  }

  function buildConfigXml(cfg) {
    const json = JSON.stringify({
      styleId: cfg.styleId,
      includeDoi: Boolean(cfg.includeDoi),
      includePmid: Boolean(cfg.includePmid),
      updatedAt: Date.now()
    });
    return `<BetterCiteConfig xmlns="${NS_CONFIG}"><Payload>${escapeXml(json)}</Payload></BetterCiteConfig>`;
  }

  function parseXmlPayload(xmlStr) {
    try {
      const doc = new DOMParser().parseFromString(xmlStr, "application/xml");
      const payloadNode = doc.getElementsByTagName("Payload")[0];
      if (!payloadNode || !payloadNode.textContent) return null;
      return JSON.parse(payloadNode.textContent);
    } catch (_) {
      return null;
    }
  }

  function makeControlTitleHint(papers) {
    if (papers && papers.length === 1) {
      const p = papers[0];
      if (p.pmid) {
        const hint = `BC|pmid:${p.pmid}`;
        if (hint.length <= 64) return hint;
      }
      if (p.doi) {
        const hint = `BC|doi:${p.doi}`;
        if (hint.length <= 64) return hint;
      }
    }
    return "BetterCite";
  }

  function readLegacySettings() {
    if (!isWordHost || !global.Office || !Office.context || !Office.context.document) {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_) { return null; }
    }
    try {
      const raw = Office.context.document.settings.get(SETTINGS_KEY);
      if (!raw) return null;
      return typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch (_) {
      return null;
    }
  }

  function writeLegacySettings() {
    return new Promise((resolve) => {
      // Compact copy without abstracts
      const compactPapers = {};
      for (const [k, v] of Object.entries(state.papers)) {
        const c = Object.assign({}, v);
        delete c.abstract;
        compactPapers[k] = c;
      }
      const payload = JSON.stringify({
        styleId: state.styleId,
        includeDoi: state.includeDoi,
        includePmid: state.includePmid,
        papers: compactPapers,
        clusters: state.clusters
      });

      if (!isWordHost || !global.Office || !Office.context || !Office.context.document) {
        try { localStorage.setItem(SETTINGS_KEY, payload); } catch (_) {}
        return resolve(true);
      }
      try {
        Office.context.document.settings.set(SETTINGS_KEY, payload);
        Office.context.document.settings.saveAsync(() => resolve(true));
      } catch (_) {
        resolve(false);
      }
    });
  }

  /**
   * Loads & merges all Custom XML Parts (written by any co-author) plus legacy document.settings.
   */
  async function loadMergedStateFromWord(context) {
    const merged = {
      styleId: state.styleId || "nature",
      includeDoi: state.includeDoi,
      includePmid: state.includePmid,
      papers: {},
      clusters: {},
      xmlPaperIds: new Set(),
      xmlClusterMap: {},   // clusterId -> CustomXmlPart
      xmlConfigParts: []
    };

    // 1. Seed from legacy settings (backward compatibility with v1 docs / WordApi 1.3)
    const legacy = readLegacySettings();
    if (legacy) {
      if (legacy.styleId) merged.styleId = legacy.styleId;
      if (typeof legacy.includeDoi === "boolean") merged.includeDoi = legacy.includeDoi;
      if (typeof legacy.includePmid === "boolean") merged.includePmid = legacy.includePmid;
      if (legacy.papers) Object.assign(merged.papers, legacy.papers);
      if (legacy.clusters) Object.assign(merged.clusters, legacy.clusters);
    }

    if (!supportsCustomXml || !context) return merged;

    // 2. Load discrete Custom XML Parts (authoritative co-authoring store)
    const paperParts = context.document.customXmlParts.getByNamespace(NS_PAPER);
    const clusterParts = context.document.customXmlParts.getByNamespace(NS_CLUSTER);
    const configParts = context.document.customXmlParts.getByNamespace(NS_CONFIG);
    paperParts.load("items");
    clusterParts.load("items");
    configParts.load("items");
    await context.sync();

    const paperXmlResults = paperParts.items.map((part) => ({ part, xml: part.getXml() }));
    const clusterXmlResults = clusterParts.items.map((part) => ({ part, xml: part.getXml() }));
    const configXmlResults = configParts.items.map((part) => ({ part, xml: part.getXml() }));
    await context.sync();

    for (const item of paperXmlResults) {
      const p = parseXmlPayload(item.xml.value);
      if (p && p.id) {
        merged.papers[p.id] = p;
        merged.xmlPaperIds.add(p.id);
      }
    }

    for (const item of clusterXmlResults) {
      const c = parseXmlPayload(item.xml.value);
      if (c && c.id && Array.isArray(c.paperIds)) {
        // If duplicate cluster XML parts exist from concurrent co-authoring, union their paperIds
        const prev = merged.clusters[c.id] || [];
        merged.clusters[c.id] = Array.from(new Set(prev.concat(c.paperIds)));
        if (!merged.xmlClusterMap[c.id]) merged.xmlClusterMap[c.id] = [];
        merged.xmlClusterMap[c.id].push(item.part);
      }
    }

    let latestCfgTime = -1;
    for (const item of configXmlResults) {
      merged.xmlConfigParts.push(item.part);
      const cfg = parseXmlPayload(item.xml.value);
      if (cfg && (cfg.updatedAt || 0) >= latestCfgTime) {
        latestCfgTime = cfg.updatedAt || 0;
        if (cfg.styleId) merged.styleId = cfg.styleId;
        if (typeof cfg.includeDoi === "boolean") merged.includeDoi = cfg.includeDoi;
        if (typeof cfg.includePmid === "boolean") merged.includePmid = cfg.includePmid;
      }
    }

    return merged;
  }

  async function init() {
    return new Promise((resolve) => {
      if (global.Office && typeof Office.onReady === "function") {
        Office.onReady(async (info) => {
          isWordHost = Boolean(info && info.host === Office.HostType.Word);
          supportsCustomXml = Boolean(
            isWordHost &&
            Office.context &&
            Office.context.requirements &&
            Office.context.requirements.isSetSupported("WordApi", "1.4")
          );
          storageMode = isWordHost
            ? (supportsCustomXml ? "Co-Author Safe (Embedded XML)" : "Document Settings (Word 1.3)")
            : "Browser Preview Mode";

          if (isWordHost) {
            try {
              await Word.run(async (context) => {
                const merged = await loadMergedStateFromWord(context);
                state.styleId = merged.styleId;
                state.includeDoi = merged.includeDoi;
                state.includePmid = merged.includePmid;
                state.papers = merged.papers;
                state.clusters = merged.clusters;
              });
            } catch (_) {
              const legacy = readLegacySettings();
              if (legacy) state = Object.assign(state, legacy);
            }
          } else {
            const legacy = readLegacySettings();
            if (legacy) state = Object.assign(state, legacy);
          }

          resolve({ isWordHost, supportsCustomXml, storageMode, state });
        });
      } else {
        isWordHost = false;
        supportsCustomXml = false;
        storageMode = "Browser Preview Mode";
        const legacy = readLegacySettings();
        if (legacy) state = Object.assign(state, legacy);
        resolve({ isWordHost, supportsCustomXml, storageMode, state });
      }
    });
  }

  /**
   * Scans the Word document, merges any new co-author XML parts, auto-heals cross-document
   * pasted citations, updates all in-text citations (native superscript), and refreshes BC_BIB.
   */
  async function syncDocument(options) {
    const opts = options || {};
    const Styles = global.BetterCiteStyles;
    const API = global.BetterCiteAPI;

    if (!isWordHost) {
      const orderedIds = Object.values(state.clusters);
      const indexObj = Styles.buildDocumentIndex(orderedIds, state.papers, state.styleId);
      await writeLegacySettings();
      return { indexObj, activeClusterCount: orderedIds.length, hasBib: false, healedCount: 0 };
    }

    let result = { indexObj: null, activeClusterCount: 0, hasBib: false, healedCount: 0 };

    await Word.run(async (context) => {
      // 1. Always merge latest co-author XML parts first!
      const merged = await loadMergedStateFromWord(context);

      // Keep explicit style/option overrides when caller just changed them
      if (opts.overrideStyle) merged.styleId = state.styleId;
      if (opts.overrideOptions) {
        merged.includeDoi = state.includeDoi;
        merged.includePmid = state.includePmid;
      }

      // Merge any newly added in-memory papers/clusters from current action
      Object.assign(merged.papers, state.papers);
      if (opts.newClusters) {
        Object.assign(merged.clusters, opts.newClusters);
      }

      // 2. Read all Word Content Controls in document order
      const controls = context.document.body.contentControls;
      controls.load("items/tag,items/title,items/id");
      await context.sync();

      const citeControls = [];
      const missingHints = [];
      let bibControl = null;

      for (const cc of controls.items) {
        const tag = cc.tag || "";
        if (tag.startsWith(CITE_TAG_PREFIX)) {
          const cid = tag.slice(CITE_TAG_PREFIX.length);
          if (merged.clusters[cid] && merged.clusters[cid].length) {
            citeControls.push({ cc, cid });
          } else if ((cc.title || "").startsWith("BC|")) {
            missingHints.push({ cc, cid, hint: cc.title.slice(3) });
          }
        } else if (tag === BIB_TAG) {
          bibControl = cc;
        }
      }

      // 3. Auto-heal any citations pasted from another manuscript (via DOI/PMID hint in cc.title)
      if (missingHints.length && API && typeof API.lookupByIdentifier === "function") {
        for (const item of missingHints) {
          const paper = await API.lookupByIdentifier(item.hint);
          if (paper) {
            merged.papers[paper.id] = paper;
            merged.clusters[item.cid] = [paper.id];
            if (supportsCustomXml) {
              if (!merged.xmlPaperIds.has(paper.id)) {
                context.document.customXmlParts.add(buildPaperXml(paper));
                merged.xmlPaperIds.add(paper.id);
              }
              context.document.customXmlParts.add(buildClusterXml(item.cid, [paper.id]));
            }
            citeControls.push({ cc: item.cc, cid: item.cid });
            result.healedCount++;
          }
        }
      }

      // 4. Prune clusters whose content controls were deleted in Word
      const liveClusterIds = new Set(citeControls.map((x) => x.cid));
      for (const cid of Object.keys(merged.clusters)) {
        if (!liveClusterIds.has(cid)) {
          delete merged.clusters[cid];
          if (supportsCustomXml && merged.xmlClusterMap[cid]) {
            for (const part of merged.xmlClusterMap[cid]) part.delete();
          }
        }
      }

      // Persist config XML part if style or options were explicitly changed
      if (supportsCustomXml && (opts.overrideStyle || opts.overrideOptions)) {
        for (const part of merged.xmlConfigParts) part.delete();
        context.document.customXmlParts.add(buildConfigXml(merged));
      }

      // Update local state from merged truth
      state.styleId = merged.styleId;
      state.includeDoi = merged.includeDoi;
      state.includePmid = merged.includePmid;
      state.papers = merged.papers;
      state.clusters = merged.clusters;

      // 5. Build citation index in exact top-to-bottom Word document order
      const orderedClusterPaperIds = citeControls.map((x) => state.clusters[x.cid]);
      const indexObj = Styles.buildDocumentIndex(orderedClusterPaperIds, state.papers, state.styleId);

      // 6. Refresh every in-text Content Control using native Word text + font.superscript
      for (const item of citeControls) {
        const paperIds = state.clusters[item.cid];
        const formatted = Styles.formatInlineCluster(paperIds, state.papers, indexObj);
        const insertedRange = item.cc.insertText(formatted.text, Word.InsertLocation.replace);
        insertedRange.font.superscript = Boolean(formatted.superscript);
      }

      // 7. Refresh or create BC_BIB References block
      if (bibControl) {
        const bibHtml = Styles.buildBibliographyHtml(indexObj, {
          includeDoi: state.includeDoi,
          includePmid: state.includePmid
        });
        bibControl.insertHtml(bibHtml, Word.InsertLocation.replace);
        result.hasBib = true;
      } else if (opts.createBibIfMissing) {
        const body = context.document.body;
        const heading = body.insertParagraph("References", Word.InsertLocation.end);
        heading.styleBuiltIn = Word.BuiltInStyleName.heading1;
        const bibPara = body.insertParagraph("", Word.InsertLocation.end);
        const newBibCC = bibPara.insertContentControl();
        newBibCC.tag = BIB_TAG;
        newBibCC.title = "BetterCite References";
        newBibCC.appearance = Word.ContentControlAppearance.boundingBox;
        const bibHtml = Styles.buildBibliographyHtml(indexObj, {
          includeDoi: state.includeDoi,
          includePmid: state.includePmid
        });
        newBibCC.insertHtml(bibHtml, Word.InsertLocation.replace);
        result.hasBib = true;
      }

      await context.sync();
      result.indexObj = indexObj;
      result.activeClusterCount = citeControls.length;
    });

    await writeLegacySettings();
    return result;
  }

  /**
   * Inserts one or more papers at the Word cursor (or merges into the existing citation cluster
   * if the cursor is inside a BetterCite citation). Writes discrete Custom XML Parts so co-authors
   * never overwrite each other's citations.
   */
  async function insertCitation(papersArray) {
    const papers = (papersArray || []).filter(Boolean);
    if (!papers.length) return null;

    papers.forEach((p) => { state.papers[p.id] = p; });
    const newIds = papers.map((p) => p.id);

    if (!isWordHost) {
      const cid = makeClusterId();
      state.clusters[cid] = Array.from(new Set(newIds));
      return syncDocument();
    }

    const newClusters = {};

    await Word.run(async (context) => {
      const merged = await loadMergedStateFromWord(context);

      // Write discrete XML parts for any brand-new papers (append-only, co-author safe!)
      if (supportsCustomXml) {
        for (const p of papers) {
          if (!merged.xmlPaperIds.has(p.id)) {
            context.document.customXmlParts.add(buildPaperXml(p));
            merged.xmlPaperIds.add(p.id);
          }
        }
      }

      const sel = context.document.getSelection();
      const parentCC = sel.parentContentControlOrNullObject;
      parentCC.load("isNullObject,tag");
      await context.sync();

      if (!parentCC.isNullObject && (parentCC.tag || "").startsWith(CITE_TAG_PREFIX)) {
        const cid = parentCC.tag.slice(CITE_TAG_PREFIX.length);
        const existing = merged.clusters[cid] || state.clusters[cid] || [];
        const updatedIds = Array.from(new Set(existing.concat(newIds)));
        newClusters[cid] = updatedIds;
        if (supportsCustomXml) {
          if (merged.xmlClusterMap[cid]) {
            for (const part of merged.xmlClusterMap[cid]) part.delete();
          }
          context.document.customXmlParts.add(buildClusterXml(cid, updatedIds));
        }
      } else {
        const cid = makeClusterId();
        const uniqueIds = Array.from(new Set(newIds));
        newClusters[cid] = uniqueIds;
        const cc = sel.insertContentControl();
        cc.tag = CITE_TAG_PREFIX + cid;
        cc.title = makeControlTitleHint(papers);
        cc.appearance = Word.ContentControlAppearance.boundingBox;
        cc.insertText("[...]", Word.InsertLocation.replace);
        if (supportsCustomXml) {
          context.document.customXmlParts.add(buildClusterXml(cid, uniqueIds));
        }
      }

      await context.sync();
    });

    return syncDocument({ newClusters });
  }

  async function insertOrUpdateBibliography() {
    return syncDocument({ createBibIfMissing: true });
  }

  async function removePaperFromDocument(paperId) {
    if (!isWordHost) {
      for (const [cid, ids] of Object.entries(state.clusters)) {
        const filtered = ids.filter((id) => id !== paperId);
        if (!filtered.length) delete state.clusters[cid];
        else state.clusters[cid] = filtered;
      }
      delete state.papers[paperId];
      return syncDocument();
    }

    await Word.run(async (context) => {
      const merged = await loadMergedStateFromWord(context);
      const emptyClusterIds = [];

      for (const [cid, ids] of Object.entries(merged.clusters)) {
        if (!ids.includes(paperId)) continue;
        const filtered = ids.filter((id) => id !== paperId);
        if (supportsCustomXml && merged.xmlClusterMap[cid]) {
          for (const part of merged.xmlClusterMap[cid]) part.delete();
        }
        if (!filtered.length) {
          emptyClusterIds.push(cid);
          delete merged.clusters[cid];
        } else {
          merged.clusters[cid] = filtered;
          if (supportsCustomXml) {
            context.document.customXmlParts.add(buildClusterXml(cid, filtered));
          }
        }
      }

      state.clusters = merged.clusters;
      delete state.papers[paperId];

      if (emptyClusterIds.length) {
        const controls = context.document.body.contentControls;
        controls.load("items/tag");
        await context.sync();
        for (const cc of controls.items) {
          const tag = cc.tag || "";
          if (tag.startsWith(CITE_TAG_PREFIX)) {
            const cid = tag.slice(CITE_TAG_PREFIX.length);
            if (emptyClusterIds.includes(cid)) cc.delete(false);
          }
        }
      }
      await context.sync();
    });

    return syncDocument();
  }

  async function jumpToPaper(paperId) {
    if (!isWordHost) return false;
    let jumped = false;
    await Word.run(async (context) => {
      const controls = context.document.body.contentControls;
      controls.load("items/tag");
      await context.sync();
      for (const cc of controls.items) {
        const tag = cc.tag || "";
        if (tag.startsWith(CITE_TAG_PREFIX)) {
          const cid = tag.slice(CITE_TAG_PREFIX.length);
          if ((state.clusters[cid] || []).includes(paperId)) {
            cc.select(Word.SelectionMode.select);
            jumped = true;
            break;
          }
        }
      }
      await context.sync();
    });
    return jumped;
  }

  function getState() { return state; }
  function getHostInfo() { return { isWordHost, supportsCustomXml, storageMode }; }

  async function setStyle(styleId) {
    state.styleId = styleId;
    return syncDocument({ overrideStyle: true });
  }

  async function setFormatOptions({ includeDoi, includePmid }) {
    if (typeof includeDoi === "boolean") state.includeDoi = includeDoi;
    if (typeof includePmid === "boolean") state.includePmid = includePmid;
    return syncDocument({ overrideOptions: true });
  }

  global.BetterCiteWord = {
    init,
    syncDocument,
    insertCitation,
    insertOrUpdateBibliography,
    removePaperFromDocument,
    jumpToPaper,
    getState,
    getHostInfo,
    setStyle,
    setFormatOptions
  };
})(window);
