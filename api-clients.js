/**
 * BetterCite Live Academic Search, Auto-Heal Lookup & Impact Metrics Engine (v2.0)
 * Sources: OpenAlex, PubMed (NCBI E-utilities + OpenAlex enrichment),
 * Europe PMC, and Google Scholar (Broad Open Index + optional serverless SerpApi proxy).
 */
(function (global) {
  "use strict";

  const CURRENT_YEAR = new Date().getFullYear();
  const POLITE_MAILTO = "bettercite-addin@users.noreply.github.com";

  function cleanDoi(raw) {
    if (!raw) return "";
    return String(raw).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "").trim();
  }

  function detectQueryParam(rawQuery, selectedParam) {
    const q = (rawQuery || "").trim();
    if (!q) return { param: selectedParam, cleaned: "", autoDetected: false };
    if (selectedParam !== "all") {
      return {
        param: selectedParam,
        cleaned: selectedParam === "doi" ? cleanDoi(q) : q.replace(/^PMID:\s*/i, "").trim(),
        autoDetected: false
      };
    }
    if (/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)?10\.\d{4,9}\/\S+$/i.test(q)) {
      return { param: "doi", cleaned: cleanDoi(q), autoDetected: true };
    }
    if (/^(PMID:\s*)?\d{7,9}$/i.test(q)) {
      return { param: "pmid", cleaned: q.replace(/^PMID:\s*/i, "").trim(), autoDetected: true };
    }
    return { param: "all", cleaned: q, autoDetected: false };
  }

  function reconstructAbstract(invertedIndex) {
    if (!invertedIndex || typeof invertedIndex !== "object") return "";
    const words = [];
    for (const [word, positions] of Object.entries(invertedIndex)) {
      for (const pos of positions) words[pos] = word;
    }
    return words.filter(Boolean).join(" ").trim();
  }

  function parseAuthorName(fullName) {
    const s = String(fullName || "").trim();
    if (!s) return { family: "Unknown", given: "" };
    if (s.includes(",")) {
      const [fam, giv] = s.split(",").map((x) => x.trim());
      return { family: fam || "Unknown", given: giv || "" };
    }
    const parts = s.split(/\s+/);
    if (parts.length === 1) return { family: parts[0], given: "" };
    const last = parts[parts.length - 1];
    if (/^[A-Z]{1,3}$/.test(last) && parts.length >= 2) {
      return { family: parts.slice(0, -1).join(" "), given: last };
    }
    return { family: last, given: parts.slice(0, -1).join(" ") };
  }

  function abbreviateJournal(name) {
    if (!name) return "";
    const map = {
      "Nature Medicine": "Nat Med",
      "Nature Microbiology": "Nat Microbiol",
      "Nature Communications": "Nat Commun",
      "Nature Reviews Microbiology": "Nat Rev Microbiol",
      "New England Journal of Medicine": "N Engl J Med",
      "The New England Journal of Medicine": "N Engl J Med",
      "The Lancet": "Lancet",
      "Cell Metabolism": "Cell Metab",
      "Cell Host & Microbe": "Cell Host Microbe",
      "Science Translational Medicine": "Sci Transl Med",
      "Science Advances": "Sci Adv",
      "Proceedings of the National Academy of Sciences": "Proc Natl Acad Sci U S A",
      "Journal of Clinical Investigation": "J Clin Invest",
      "The ISME Journal": "ISME J",
      "PLOS ONE": "PLoS One"
    };
    return map[name] || name;
  }

  function classifyImpact(citations, year, fwci) {
    const c = Number(citations || 0);
    const y = Number(year || CURRENT_YEAR);
    const ageYears = Math.max(1, CURRENT_YEAR - y + 0.5);
    const citesPerYear = Number((c / ageYears).toFixed(1));
    const f = fwci !== null && fwci !== undefined && !isNaN(Number(fwci)) ? Number(Number(fwci).toFixed(2)) : null;
    const isRecent = y >= CURRENT_YEAR - 3;

    let tier = "emerging", label = "Emerging";
    if (c >= 500 || (citesPerYear >= 100 && c >= 200)) { tier = "landmark"; label = "Landmark"; }
    else if (isRecent && (citesPerYear >= 15 || c >= 30 || (f !== null && f >= 2.0))) { tier = "rising"; label = "Rising Star"; }
    else if (c >= 100 || citesPerYear >= 25 || (f !== null && f >= 3.0)) { tier = "high"; label = "High Impact"; }
    else if (c >= 25 || citesPerYear >= 8 || (f !== null && f >= 1.2)) { tier = "notable"; label = "Notable"; }

    return { tier, label, citesPerYear, ageYears: Number(ageYears.toFixed(1)), fwci: f };
  }

  function buildMetricTooltip(type, paper) {
    const imp = paper.impact || classifyImpact(paper.citations, paper.year, paper.fwci);
    const c = Number(paper.citations || 0);
    const y = paper.year || CURRENT_YEAR;

    if (type === "tier") {
      const desc = {
        landmark: "Foundational, heavily cited work that shaped its research field.",
        high: "Strongly influential publication cited well above typical benchmarks.",
        rising: "Recent publication (≤3 years old) rapidly accumulating citations.",
        notable: "Solidly cited article showing steady scholarly uptake.",
        emerging: "Newer or niche publication with early-stage citation activity."
      }[imp.tier];
      return {
        title: `Impact Assessment: ${imp.label}`,
        badge: imp.label,
        badgeClass: `tier-${imp.tier}`,
        body: desc,
        formula: "Landmark: ≥500 cites (or ≥100/yr & ≥200) · High Impact: ≥100 cites, ≥25/yr, or FWCI ≥3.0 · Rising Star: ≤3 yrs old & ≥15/yr or ≥30 cites · Notable: ≥25 cites, ≥8/yr, or FWCI ≥1.2",
        breakdown: `This paper (${y}): ${c.toLocaleString()} citations · ${imp.citesPerYear}/yr${imp.fwci !== null ? ` · FWCI ${imp.fwci}` : ""}`
      };
    }
    if (type === "citations") {
      return {
        title: "Total Citation Count",
        badge: `${c.toLocaleString()} cites`,
        badgeClass: "badge-neutral",
        body: "Total number of subsequent scholarly works referencing this publication across indexed academic literature.",
        formula: "Raw cumulative citations indexed by OpenAlex / Europe PMC / Google Scholar.",
        breakdown: `Published in ${y} (${imp.ageYears} yrs elapsed) → avg ${imp.citesPerYear} citations/year.`
      };
    }
    if (type === "velocity") {
      return {
        title: "Citation Velocity (Citations / Year)",
        badge: `${imp.citesPerYear}/yr`,
        badgeClass: "badge-neutral",
        body: "Measures how fast a paper is being cited per year since publication, enabling fair comparison between recent papers and older classics.",
        formula: "Citations ÷ max(1, Current Year − Publication Year + 0.5)",
        breakdown: `${c.toLocaleString()} citations ÷ ${imp.ageYears} yrs = ${imp.citesPerYear} cites/yr.`
      };
    }
    if (type === "fwci") {
      const val = imp.fwci;
      let interp = "Matches the global field average (1.00).";
      if (val >= 3) interp = `${val}× the global average — top-tier citation impact for its field and year.`;
      else if (val >= 1.5) interp = `${val}× the global average — notably above field expectations.`;
      else if (val < 0.8) interp = `${val}× the global average — below average for its field/year (or very recently published).`;
      return {
        title: "FWCI (Field-Weighted Citation Impact)",
        badge: `FWCI ${val}`,
        badgeClass: "badge-fwci",
        body: "Ratio of this paper's actual citations to the average expected for papers of the same subject field, publication year, and document type.",
        formula: "FWCI = 1.00 equals world average · >1.00 is above average · 2.00 = 2× expected citations.",
        breakdown: interp
      };
    }
    if (type === "oa") {
      return {
        title: "Open Access (OA)",
        badge: "Free Full Text",
        badgeClass: "badge-oa",
        body: "Full-text manuscript is legally and freely readable online (Gold, Green, Bronze, or Hybrid OA) without a paywall.",
        formula: "Verified via OpenAlex / Unpaywall / PMC open-access metadata.",
        breakdown: paper.oaUrl ? "Direct full-text link available." : "Open-access version indexed."
      };
    }
    return null;
  }

  function normalizeOpenAlexWork(w, sourceTag) {
    const authors = (w.authorships || []).slice(0, 25).map((a) => {
      const name = (a.author && a.author.display_name) || a.raw_author_name || "Unknown";
      return parseAuthorName(name);
    });
    const doi = cleanDoi(w.doi || (w.ids && w.ids.doi) || "");
    const pmidRaw = (w.ids && w.ids.pmid) || "";
    const pmid = pmidRaw ? String(pmidRaw).replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, "").replace(/\D/g, "") : "";
    const journal = (w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || "";
    const biblio = w.biblio || {};
    const pages = biblio.first_page
      ? (biblio.last_page && biblio.last_page !== biblio.first_page ? `${biblio.first_page}-${biblio.last_page}` : String(biblio.first_page))
      : "";
    const citations = Number(w.cited_by_count || 0);
    const year = w.publication_year || null;
    const fwci = w.fwci !== undefined && w.fwci !== null ? Number(w.fwci) : null;
    const impact = classifyImpact(citations, year, fwci);
    const isOa = Boolean(w.open_access && w.open_access.is_oa);
    const oaUrl = (w.open_access && w.open_access.oa_url) || (w.primary_location && w.primary_location.landing_page_url) || (doi ? `https://doi.org/${doi}` : "");
    const abstractText = reconstructAbstract(w.abstract_inverted_index);

    return {
      id: doi ? `doi:${doi.toLowerCase()}` : (pmid ? `pmid:${pmid}` : `oa:${(w.id || "").split("/").pop()}`),
      source: sourceTag || "openalex",
      title: (w.display_name || w.title || "Untitled").replace(/<[^>]+>/g, ""),
      authors,
      year,
      journal,
      journalAbbr: abbreviateJournal(journal),
      volume: biblio.volume || "",
      issue: biblio.issue || "",
      pages,
      doi,
      pmid,
      citations,
      fwci,
      impact,
      isOa,
      oaUrl,
      url: doi ? `https://doi.org/${doi}` : (pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : oaUrl),
      type: w.type || "article",
      abstract: abstractText
    };
  }

  /**
   * Auto-heal lookup for cross-document copy/pasted citations (resolves `doi:...` or `pmid:...`)
   */
  async function lookupByIdentifier(hint) {
    try {
      if (!hint) return null;
      if (hint.startsWith("doi:")) {
        const doi = cleanDoi(hint.slice(4));
        const res = await fetch(`https://api.openalex.org/works?filter=doi:${encodeURIComponent(doi)}&per-page=1&mailto=${POLITE_MAILTO}`);
        if (res.ok) {
          const d = await res.json();
          if (d.results && d.results[0]) return normalizeOpenAlexWork(d.results[0], "openalex");
        }
      } else if (hint.startsWith("pmid:")) {
        const pmid = hint.slice(5).replace(/\D/g, "");
        const res = await fetch(`https://api.openalex.org/works?filter=ids.pmid:${encodeURIComponent(pmid)}&per-page=1&mailto=${POLITE_MAILTO}`);
        if (res.ok) {
          const d = await res.json();
          if (d.results && d.results[0]) return normalizeOpenAlexWork(d.results[0], "openalex");
        }
      }
    } catch (_) {}
    return null;
  }

  function applyClientSideFilters(papers, filters) {
    return papers.filter((p) => {
      if (filters.yearFrom && p.year && p.year < Number(filters.yearFrom)) return false;
      if (filters.yearTo && p.year && p.year > Number(filters.yearTo)) return false;
      if (filters.minCites !== "" && filters.minCites !== null && Number(p.citations || 0) < Number(filters.minCites)) return false;
      if (filters.maxCites !== "" && filters.maxCites !== null && Number(p.citations || 0) > Number(filters.maxCites)) return false;
      if (filters.impactTier && filters.impactTier !== "all") {
        if (filters.impactTier === "landmark" && p.impact.tier !== "landmark") return false;
        if (filters.impactTier === "high_plus" && !["landmark", "high"].includes(p.impact.tier)) return false;
        if (filters.impactTier === "rising" && p.impact.tier !== "rising") return false;
        if (filters.impactTier === "notable_plus" && !["landmark", "high", "rising", "notable"].includes(p.impact.tier)) return false;
      }
      if (filters.openAccess && !p.isOa) return false;
      if (filters.hasAbstract && !p.abstract) return false;
      if (filters.excludePreprints && /preprint/i.test(p.type || "")) return false;
      if (filters.extraAuthor) {
        const needle = filters.extraAuthor.toLowerCase().trim();
        const match = (p.authors || []).some((a) => `${a.family} ${a.given}`.toLowerCase().includes(needle));
        if (!match) return false;
      }
      return true;
    });
  }

  function sortPapers(papers, sortBy) {
    const arr = papers.slice();
    if (sortBy === "citations") arr.sort((a, b) => (b.citations || 0) - (a.citations || 0));
    else if (sortBy === "newest") arr.sort((a, b) => (b.year || 0) - (a.year || 0));
    else if (sortBy === "velocity") arr.sort((a, b) => (b.impact.citesPerYear || 0) - (a.impact.citesPerYear || 0));
    return arr;
  }

  async function searchJournals(query) {
    if (!query || query.trim().length < 2) return [];
    const url = `https://api.openalex.org/sources?search=${encodeURIComponent(query.trim())}&per-page=6&mailto=${POLITE_MAILTO}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((s) => ({
      id: (s.id || "").split("/").pop(),
      name: s.display_name,
      worksCount: s.works_count || 0
    }));
  }

  async function searchOpenAlex(rawQuery, param, filters, sortBy, broadScholarMode) {
    const detected = detectQueryParam(rawQuery, param);
    const q = detected.cleaned;
    const filterParts = [];

    if (detected.param === "doi" && q) filterParts.push(`doi:${q}`);
    else if (detected.param === "pmid" && q) filterParts.push(`ids.pmid:${q}`);
    else if (detected.param === "title" && q) filterParts.push(`title.search:${q}`);
    else if (detected.param === "author" && q) filterParts.push(`raw_author_name.search:${q}`);

    if (filters.extraAuthor) filterParts.push(`raw_author_name.search:${filters.extraAuthor.trim()}`);
    if (filters.journalId) filterParts.push(`primary_location.source.id:${filters.journalId}`);
    if (filters.yearFrom && filters.yearTo) filterParts.push(`publication_year:${filters.yearFrom}-${filters.yearTo}`);
    else if (filters.yearFrom) filterParts.push(`from_publication_date:${filters.yearFrom}-01-01`);
    else if (filters.yearTo) filterParts.push(`to_publication_date:${filters.yearTo}-12-31`);
    if (filters.minCites !== "" && filters.minCites !== null) filterParts.push(`cited_by_count:>${Math.max(0, Number(filters.minCites) - 1)}`);
    if (filters.openAccess) filterParts.push("open_access.is_oa:true");
    if (filters.hasAbstract) filterParts.push("has_abstract:true");
    if (filters.articleType && filters.articleType !== "all") filterParts.push(`type:${filters.articleType}`);
    else if (!broadScholarMode && filters.excludePreprints) filterParts.push("type:!preprint");

    const params = new URLSearchParams();
    params.set("per-page", "25");
    params.set("mailto", POLITE_MAILTO);
    if (detected.param === "all" && q) params.set("search", q);
    if (filterParts.length) params.set("filter", filterParts.join(","));
    if (sortBy === "citations") params.set("sort", "cited_by_count:desc");
    else if (sortBy === "newest") params.set("sort", "publication_date:desc");

    const url = `https://api.openalex.org/works?${params.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OpenAlex returned HTTP ${res.status}`);
    const data = await res.json();

    let papers = (data.results || []).map((w) => normalizeOpenAlexWork(w, broadScholarMode ? "scholar" : "openalex"));
    if (filters.journalName && !filters.journalId) {
      const jn = filters.journalName.toLowerCase();
      papers = papers.filter((p) => (p.journal || "").toLowerCase().includes(jn));
    }
    papers = sortPapers(applyClientSideFilters(papers, filters), sortBy);

    return {
      papers,
      totalCount: (data.meta && data.meta.count) || papers.length,
      detected,
      debugQuery: url,
      note: broadScholarMode ? "Scholar-Broad Open Index (articles, preprints, books & theses)" : ""
    };
  }

  async function enrichPmidsWithOpenAlex(pmids) {
    if (!pmids.length) return {};
    try {
      const url = `https://api.openalex.org/works?filter=ids.pmid:${pmids.slice(0, 25).join("|")}&per-page=25&mailto=${POLITE_MAILTO}`;
      const res = await fetch(url);
      if (!res.ok) return {};
      const data = await res.json();
      const map = {};
      (data.results || []).forEach((w) => {
        const clean = String((w.ids && w.ids.pmid) || "").replace(/\D/g, "");
        if (clean) {
          map[clean] = {
            citations: Number(w.cited_by_count || 0),
            fwci: w.fwci !== undefined && w.fwci !== null ? Number(w.fwci) : null,
            isOa: Boolean(w.open_access && w.open_access.is_oa),
            oaUrl: (w.open_access && w.open_access.oa_url) || "",
            abstract: reconstructAbstract(w.abstract_inverted_index)
          };
        }
      });
      return map;
    } catch (_) { return {}; }
  }

  async function fetchPubMedAbstract(pmid) {
    const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${encodeURIComponent(pmid)}&retmode=xml`;
    const res = await fetch(url);
    if (!res.ok) return "";
    const xmlText = await res.text();
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const nodes = Array.from(doc.querySelectorAll("AbstractText"));
    return nodes.map((n) => (n.getAttribute("Label") ? `${n.getAttribute("Label")}: ` : "") + (n.textContent || "").trim()).join(" ");
  }

  async function searchPubMed(rawQuery, param, filters, sortBy) {
    const detected = detectQueryParam(rawQuery, param);
    const q = detected.cleaned;
    const termParts = [];

    if (q) {
      if (detected.param === "pmid") termParts.push(`${q}[PMID]`);
      else if (detected.param === "doi") termParts.push(`"${q}"[AID]`);
      else if (detected.param === "title") termParts.push(`${q}[Title]`);
      else if (detected.param === "author") termParts.push(`${q}[Author]`);
      else termParts.push(q);
    }
    if (filters.extraAuthor) termParts.push(`${filters.extraAuthor.trim()}[Author]`);
    if (filters.journalName) termParts.push(`"${filters.journalName.trim()}"[Journal]`);
    if (filters.yearFrom || filters.yearTo) termParts.push(`${filters.yearFrom || "1900"}:${filters.yearTo || CURRENT_YEAR}[PDAT]`);
    if (filters.articleType === "review") termParts.push("Review[PT]");
    if (filters.openAccess) termParts.push("free full text[sb]");
    if (filters.hasAbstract) termParts.push("hasabstract[text]");

    const term = termParts.join(" AND ") || "microbiome";
    const pubSort = sortBy === "newest" ? "pub_date" : "relevance";
    const sRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=20&sort=${pubSort}&term=${encodeURIComponent(term)}`);
    if (!sRes.ok) throw new Error(`PubMed ESearch returned HTTP ${sRes.status}`);
    const sData = await sRes.json();
    const idList = (sData.esearchresult && sData.esearchresult.idlist) || [];
    const totalCount = Number((sData.esearchresult && sData.esearchresult.count) || 0);
    if (!idList.length) return { papers: [], totalCount: 0, detected, debugQuery: term, note: "" };

    const [sumRes, oaMap] = await Promise.all([
      fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${idList.join(",")}`),
      enrichPmidsWithOpenAlex(idList)
    ]);
    if (!sumRes.ok) throw new Error(`PubMed ESummary returned HTTP ${sumRes.status}`);
    const resultObj = (await sumRes.json()).result || {};

    let papers = idList.map((pmid) => {
      const rec = resultObj[pmid];
      if (!rec) return null;
      const authors = (rec.authors || []).map((a) => parseAuthorName(a.name));
      const ym = String(rec.pubdate || "").match(/\b(19|20)\d{2}\b/);
      const year = ym ? Number(ym[0]) : null;
      const doiObj = (rec.articleids || []).find((x) => x.idtype === "doi");
      const doi = doiObj ? cleanDoi(doiObj.value) : "";
      const enriched = oaMap[pmid] || {};
      const citations = enriched.citations !== undefined ? enriched.citations : 0;
      const fwci = enriched.fwci !== undefined ? enriched.fwci : null;
      return {
        id: doi ? `doi:${doi.toLowerCase()}` : `pmid:${pmid}`,
        source: "pubmed",
        title: (rec.title || "Untitled").replace(/<[^>]+>/g, "").replace(/\.$/, ""),
        authors,
        year,
        journal: rec.fulljournalname || rec.source || "",
        journalAbbr: rec.source || abbreviateJournal(rec.fulljournalname || ""),
        volume: rec.volume || "",
        issue: rec.issue || "",
        pages: rec.pages || "",
        doi,
        pmid,
        citations,
        fwci,
        impact: classifyImpact(citations, year, fwci),
        isOa: Boolean(enriched.isOa),
        oaUrl: enriched.oaUrl || `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        type: "article",
        abstract: enriched.abstract || ""
      };
    }).filter(Boolean);

    papers = sortPapers(applyClientSideFilters(papers, filters), sortBy);
    return {
      papers,
      totalCount,
      detected,
      debugQuery: `PubMed term: ${term} (+ batch OpenAlex citation enrichment)`,
      note: "Citation counts & FWCI enriched live via OpenAlex"
    };
  }

  async function searchEuropePMC(rawQuery, param, filters, sortBy) {
    const detected = detectQueryParam(rawQuery, param);
    const q = detected.cleaned;
    const parts = [];
    if (q) {
      if (detected.param === "pmid") parts.push(`EXT_ID:${q}`);
      else if (detected.param === "doi") parts.push(`DOI:"${q}"`);
      else if (detected.param === "title") parts.push(`TITLE:"${q}"`);
      else if (detected.param === "author") parts.push(`AUTH:"${q}"`);
      else parts.push(q);
    }
    if (filters.extraAuthor) parts.push(`AUTH:"${filters.extraAuthor.trim()}"`);
    if (filters.journalName) parts.push(`JOURNAL:"${filters.journalName.trim()}"`);
    if (filters.yearFrom || filters.yearTo) parts.push(`PUB_YEAR:[${filters.yearFrom || 1900} TO ${filters.yearTo || CURRENT_YEAR}]`);
    if (filters.openAccess) parts.push("OPEN_ACCESS:Y");
    if (filters.excludePreprints) parts.push("NOT SRC:PPR");

    let queryStr = parts.join(" AND ") || "microbiome";
    if (sortBy === "citations") queryStr += " sort_cited:y";
    else if (sortBy === "newest") queryStr += " sort_date:y";

    const res = await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(queryStr)}&format=json&resultType=core&pageSize=25`);
    if (!res.ok) throw new Error(`Europe PMC returned HTTP ${res.status}`);
    const data = await res.json();
    const list = (data.resultList && data.resultList.result) || [];

    let papers = list.map((r) => {
      const authors = ((r.authorList && r.authorList.author) || []).map((a) => ({
        family: a.lastName || a.collectiveName || "Unknown",
        given: a.firstName || a.initials || ""
      }));
      const doi = cleanDoi(r.doi || "");
      const pmid = r.pmid || "";
      const year = r.pubYear ? Number(r.pubYear) : null;
      const citations = Number(r.citedByCount || 0);
      const jInfo = (r.journalInfo && r.journalInfo.journal) || {};
      const journal = jInfo.title || r.journalTitle || "";
      return {
        id: doi ? `doi:${doi.toLowerCase()}` : (pmid ? `pmid:${pmid}` : `epmc:${r.id}`),
        source: "epmc",
        title: (r.title || "Untitled").replace(/<[^>]+>/g, "").replace(/\.$/, ""),
        authors,
        year,
        journal,
        journalAbbr: jInfo.medlineAbbreviation || abbreviateJournal(journal),
        volume: (r.journalInfo && r.journalInfo.volume) || "",
        issue: (r.journalInfo && r.journalInfo.issue) || "",
        pages: r.pageInfo || "",
        doi,
        pmid,
        citations,
        fwci: null,
        impact: classifyImpact(citations, year, null),
        isOa: r.isOpenAccess === "Y",
        oaUrl: doi ? `https://doi.org/${doi}` : `https://europepmc.org/article/${r.source || "MED"}/${r.id}`,
        url: doi ? `https://doi.org/${doi}` : `https://europepmc.org/article/${r.source || "MED"}/${r.id}`,
        type: r.pubTypeList && r.pubTypeList.pubType ? r.pubTypeList.pubType[0] : "article",
        abstract: (r.abstractText || "").replace(/<[^>]+>/g, "")
      };
    });

    papers = sortPapers(applyClientSideFilters(papers, filters), sortBy);
    return { papers, totalCount: Number(data.hitCount || papers.length), detected, debugQuery: `Europe PMC: ${queryStr}`, note: "" };
  }

  async function searchGoogleScholar(rawQuery, param, filters, sortBy, serpApiKey) {
    const detected = detectQueryParam(rawQuery, param);
    const q = detected.cleaned || rawQuery.trim();

    if (serpApiKey && serpApiKey.trim()) {
      try {
        let gsQuery = q;
        if (detected.param === "title") gsQuery = `intitle:"${q}"`;
        else if (detected.param === "author") gsQuery = `author:"${q}"`;
        if (filters.extraAuthor) gsQuery += ` author:"${filters.extraAuthor.trim()}"`;
        if (filters.journalName) gsQuery += ` source:"${filters.journalName.trim()}"`;

        const proxyParams = new URLSearchParams({ q: gsQuery, api_key: serpApiKey.trim(), num: "20" });
        if (filters.yearFrom) proxyParams.set("as_ylo", String(filters.yearFrom));
        if (filters.yearTo) proxyParams.set("as_yhi", String(filters.yearTo));

        const res = await fetch(`/api/serpapi?${proxyParams.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (!data.error && Array.isArray(data.organic_results)) {
            let papers = data.organic_results.map((item, idx) => {
              const summary = (item.publication_info && item.publication_info.summary) || "";
              const ym = summary.match(/\b(19|20)\d{2}\b/);
              const year = ym ? Number(ym[0]) : null;
              const authObjs = (item.publication_info && item.publication_info.authors) || [];
              const authors = authObjs.length
                ? authObjs.map((a) => parseAuthorName(a.name))
                : summary.split(" - ")[0].split(",").map((s) => parseAuthorName(s));
              const citations = Number((item.inline_links && item.inline_links.cited_by && item.inline_links.cited_by.total) || 0);
              const parts = summary.split(" - ");
              const journal = parts.length >= 2 ? parts[1].replace(/,?\s*\b(19|20)\d{2}\b.*/, "").trim() : "";
              return {
                id: `gs:${item.result_id || idx}_${year || 0}`,
                source: "scholar",
                title: item.title || "Untitled",
                authors,
                year,
                journal,
                journalAbbr: abbreviateJournal(journal),
                volume: "",
                issue: "",
                pages: "",
                doi: "",
                pmid: "",
                citations,
                fwci: null,
                impact: classifyImpact(citations, year, null),
                isOa: Boolean(item.resources && item.resources.length),
                oaUrl: (item.resources && item.resources[0] && item.resources[0].link) || item.link || "",
                url: item.link || "",
                type: "article",
                abstract: item.snippet || ""
              };
            });
            papers = sortPapers(applyClientSideFilters(papers, filters), sortBy);
            return {
              papers,
              totalCount: (data.search_information && data.search_information.total_results) || papers.length,
              detected,
              debugQuery: `SerpApi Google Scholar: ${gsQuery}`,
              note: "Live Google Scholar results via SerpApi"
            };
          }
        }
      } catch (_) {}
    }

    const fallback = await searchOpenAlex(rawQuery, param, filters, sortBy, true);
    if (serpApiKey && serpApiKey.trim()) {
      fallback.note = "SerpApi proxy unavailable on static host — using Scholar-Broad Open Index";
    }
    return fallback;
  }

  async function searchLiterature({ source, query, param, filters, sortBy, serpApiKey }) {
    if (source === "pubmed") return searchPubMed(query, param, filters, sortBy);
    if (source === "epmc") return searchEuropePMC(query, param, filters, sortBy);
    if (source === "scholar") return searchGoogleScholar(query, param, filters, sortBy, serpApiKey);
    return searchOpenAlex(query, param, filters, sortBy, false);
  }

  global.BetterCiteAPI = {
    searchLiterature,
    searchJournals,
    fetchPubMedAbstract,
    lookupByIdentifier,
    classifyImpact,
    buildMetricTooltip,
    detectQueryParam
  };
})(window);
