/**
 * BetterCite Citation & Bibliography Formatting Engine (v2.0)
 * 34 major journal & academic citation styles, range collapsing,
 * author-year disambiguation (a/b/c), Word-native superscript metadata,
 * formatted HTML bibliography output, and BibTeX/RIS export.
 */
(function (global) {
  "use strict";

  const STYLES = [
    // --- Top Multidisciplinary ---
    { id: "nature", name: "Nature", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 5, etAlAfter: 1, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "science", name: "Science", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "parens", sep: ", ", rangeDash: "–", maxAuthors: 5, etAlAfter: 5, authorFmt: "init_dots_surname", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "doi:" },
    { id: "cell", name: "Cell", category: "Top Multidisciplinary", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "italic", yearPos: "after_authors_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "pnas", name: "PNAS", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "parens", sep: ", ", rangeDash: "–", maxAuthors: 5, etAlAfter: 5, authorFmt: "init_dots_surname", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "nat_comms", name: "Nature Communications", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 5, etAlAfter: 1, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "sci_adv", name: "Science Advances", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "parens", sep: ", ", rangeDash: "–", maxAuthors: 5, etAlAfter: 5, authorFmt: "init_dots_surname", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "doi:" },
    { id: "plos_one", name: "PLOS ONE", category: "Top Multidisciplinary", type: "numbered", inlineFormat: "brackets", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: true, doiPrefix: "https://doi.org/" },
    { id: "elife", name: "eLife", category: "Top Multidisciplinary", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "full_italic", volFmt: "bold", yearPos: "after_authors_plain", showIssue: false, doiPrefix: "https://doi.org/" },

    // --- Medical & Clinical ---
    { id: "lancet", name: "The Lancet", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 3, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "nejm", name: "New England Journal of Medicine (NEJM)", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "DOI: " },
    { id: "jama", name: "JAMA", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "-", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "plain", yearPos: "after_journal_semi", showIssue: true, doiPrefix: "doi:" },
    { id: "bmj", name: "BMJ", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "doi:" },
    { id: "nat_med", name: "Nature Medicine", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 5, etAlAfter: 1, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "ama", name: "AMA 11th Edition", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "-", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "plain", yearPos: "after_journal_semi", showIssue: true, doiPrefix: "doi:" },
    { id: "vancouver", name: "Vancouver (ICMJE)", category: "Medical & Clinical", type: "numbered", inlineFormat: "parens", sep: ",", rangeDash: "-", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: true, doiPrefix: "doi:" },
    { id: "circulation", name: "Circulation (AHA)", category: "Medical & Clinical", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "doi: " },
    { id: "diabetes", name: "Diabetes / Diabetes Care (ADA)", category: "Medical & Clinical", type: "numbered", inlineFormat: "parens", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "cell_metab", name: "Cell Metabolism", category: "Medical & Clinical", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "italic", yearPos: "after_authors_parens", showIssue: false, doiPrefix: "https://doi.org/" },

    // --- Microbiology & Life Sciences ---
    { id: "gut", name: "Gut (BMJ)", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "doi:" },
    { id: "gastroenterology", name: "Gastroenterology", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 3, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "nat_microbiol", name: "Nature Microbiology", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 5, etAlAfter: 1, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "end_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "cell_host_microbe", name: "Cell Host & Microbe", category: "Microbiology & Life Sciences", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "italic", yearPos: "after_authors_parens", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "microbiome", name: "Microbiome (BMC)", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "brackets", sep: ", ", rangeDash: "–", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "isme", name: "The ISME Journal", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "brackets", sep: ", ", rangeDash: "–", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "bold", yearPos: "after_journal_semi", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "gut_microbes", name: "Gut Microbes", category: "Microbiology & Life Sciences", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "plain", yearPos: "after_journal_semi", showIssue: true, doiPrefix: "doi:" },
    { id: "frontiers", name: "Frontiers Journals", category: "Microbiology & Life Sciences", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 6, etAlAfter: 6, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "plain", yearPos: "after_authors_parens", showIssue: false, doiPrefix: "doi: " },

    // --- General & STEM ---
    { id: "apa7", name: "APA 7th Edition", category: "General & STEM", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "&", maxAuthors: 20, etAlAfter: 19, authorFmt: "apa", titleCase: "sentence", journalFmt: "full_italic", volFmt: "italic", yearPos: "after_authors_parens", showIssue: true, doiPrefix: "https://doi.org/" },
    { id: "harvard", name: "Harvard", category: "General & STEM", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_dots", titleCase: "sentence", journalFmt: "full_italic", volFmt: "plain", yearPos: "after_authors_parens", showIssue: true, doiPrefix: "https://doi.org/" },
    { id: "chicago_ay", name: "Chicago 17th (Author-Date)", category: "General & STEM", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 10, etAlAfter: 7, authorFmt: "chicago", titleCase: "title", journalFmt: "full_italic", volFmt: "plain", yearPos: "after_authors_plain", showIssue: true, doiPrefix: "https://doi.org/" },
    { id: "mla9", name: "MLA 9th Edition", category: "General & STEM", type: "author-year", inlineParen: "()", multiSep: "; ", andWord: "and", maxAuthors: 2, etAlAfter: 1, authorFmt: "chicago", titleCase: "title", journalFmt: "full_italic", volFmt: "plain", yearPos: "end_plain", showIssue: true, doiPrefix: "https://doi.org/" },
    { id: "ieee", name: "IEEE", category: "General & STEM", type: "numbered", inlineFormat: "brackets_each", sep: ", ", rangeDash: "–", maxAuthors: 6, etAlAfter: 1, authorFmt: "init_dots_surname", titleCase: "quoted", journalFmt: "abbr_italic", volFmt: "vol_prefix", yearPos: "end_plain", showIssue: true, doiPrefix: "doi: " },
    { id: "acs", name: "ACS (American Chemical Society)", category: "General & STEM", type: "numbered", inlineFormat: "sup", sep: ",", rangeDash: "–", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_dots_semi", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "italic", yearPos: "after_journal_bold", showIssue: true, doiPrefix: "DOI: " },
    { id: "mdpi", name: "MDPI Journals", category: "General & STEM", type: "numbered", inlineFormat: "brackets", sep: ",", rangeDash: "–", maxAuthors: 10, etAlAfter: 10, authorFmt: "surname_init_dots_semi", titleCase: "sentence", journalFmt: "abbr_italic", volFmt: "italic", yearPos: "after_journal_bold", showIssue: false, doiPrefix: "https://doi.org/" },
    { id: "springer", name: "Springer Basic (Numbered)", category: "General & STEM", type: "numbered", inlineFormat: "brackets", sep: ", ", rangeDash: "–", maxAuthors: 6, etAlAfter: 3, authorFmt: "surname_init_nodots", titleCase: "sentence", journalFmt: "abbr_plain", volFmt: "bold", yearPos: "after_authors_parens", showIssue: false, doiPrefix: "https://doi.org/" }
  ];

  const SAMPLE_PAPER = {
    id: "sample_1",
    title: "Gut microbiome-mediated metabolic resilience following GLP-1 receptor agonism",
    authors: [
      { family: "Depommier", given: "Clara" },
      { family: "Everard", given: "Amandine" },
      { family: "Druart", given: "Céline" },
      { family: "Cani", given: "Patrice D." }
    ],
    year: 2024,
    journal: "Nature Medicine",
    journalAbbr: "Nat Med",
    volume: "30",
    issue: "4",
    pages: "1012-1024",
    doi: "10.1038/s41591-024-02901-x",
    pmid: "38512490"
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getStyle(styleId) {
    return STYLES.find((s) => s.id === styleId) || STYLES[0];
  }

  function getInitials(given, withDots, withSpaces) {
    if (!given) return "";
    const parts = given.replace(/\./g, " ").split(/[\s-]+/).filter(Boolean);
    return parts.map((p) => p[0].toUpperCase() + (withDots ? "." : "")).join(withSpaces ? " " : "");
  }

  function formatSingleAuthor(a, fmt, idx) {
    const fam = (a && a.family) ? a.family.trim() : "Unknown";
    const giv = (a && a.given) ? a.given.trim() : "";
    switch (fmt) {
      case "surname_init_dots":
      case "surname_init_dots_semi":
      case "apa":
        return giv ? `${fam}, ${getInitials(giv, true, true)}` : fam;
      case "surname_init_nodots":
        return giv ? `${fam} ${getInitials(giv, false, false)}` : fam;
      case "init_dots_surname":
        return giv ? `${getInitials(giv, true, true)} ${fam}` : fam;
      case "chicago":
        if (idx === 0) return giv ? `${fam}, ${giv}` : fam;
        return giv ? `${giv} ${fam}` : fam;
      default:
        return giv ? `${fam} ${getInitials(giv, false, false)}` : fam;
    }
  }

  function formatAuthorList(authors, style) {
    if (!authors || !authors.length) return "Anonymous";
    const list = authors.slice();
    const isSemi = style.authorFmt === "surname_init_dots_semi";
    const joiner = isSemi ? "; " : ", ";

    if (list.length > style.maxAuthors) {
      const kept = list.slice(0, style.etAlAfter).map((a, i) => formatSingleAuthor(a, style.authorFmt, i));
      if (style.id === "apa7" && list.length > 20) {
        const last = formatSingleAuthor(list[list.length - 1], style.authorFmt, list.length - 1);
        return kept.join(", ") + ", ... " + last;
      }
      return kept.join(joiner) + (isSemi ? "; et al." : ", et al.");
    }

    const formatted = list.map((a, i) => formatSingleAuthor(a, style.authorFmt, i));
    if (formatted.length === 1) return formatted[0];
    if (style.id === "apa7") return formatted.slice(0, -1).join(", ") + ", & " + formatted[formatted.length - 1];
    if (["nature", "nat_med", "nat_comms", "nat_microbiol"].includes(style.id)) {
      return formatted.slice(0, -1).join(", ") + " & " + formatted[formatted.length - 1];
    }
    if (["cell", "cell_metab", "cell_host_microbe", "chicago_ay"].includes(style.id)) {
      return formatted.slice(0, -1).join(", ") + ", and " + formatted[formatted.length - 1];
    }
    return formatted.join(joiner);
  }

  function collapseNumbers(nums, sep, rangeDash) {
    const sorted = Array.from(new Set(nums)).sort((a, b) => a - b);
    if (!sorted.length) return "";
    const ranges = [];
    let start = sorted[0], prev = sorted[0];
    for (let i = 1; i <= sorted.length; i++) {
      const curr = sorted[i];
      if (curr === prev + 1) {
        prev = curr;
      } else {
        if (prev - start >= 2) ranges.push(`${start}${rangeDash}${prev}`);
        else if (prev > start) ranges.push(`${start}${sep}${prev}`);
        else ranges.push(`${start}`);
        start = curr;
        prev = curr;
      }
    }
    return ranges.join(sep);
  }

  function collapseIEEE(nums) {
    const sorted = Array.from(new Set(nums)).sort((a, b) => a - b);
    if (!sorted.length) return "";
    const parts = [];
    let start = sorted[0], prev = sorted[0];
    for (let i = 1; i <= sorted.length; i++) {
      const curr = sorted[i];
      if (curr === prev + 1) {
        prev = curr;
      } else {
        if (prev - start >= 2) parts.push(`[${start}]–[${prev}]`);
        else if (prev > start) parts.push(`[${start}]`, `[${prev}]`);
        else parts.push(`[${start}]`);
        start = curr;
        prev = curr;
      }
    }
    return parts.join(", ");
  }

  function buildDocumentIndex(orderedClusterPaperIds, papersMap, styleId) {
    const style = getStyle(styleId);
    const seen = new Set();
    const appearanceOrder = [];

    for (const ids of orderedClusterPaperIds) {
      for (const pid of ids) {
        if (papersMap[pid] && !seen.has(pid)) {
          seen.add(pid);
          appearanceOrder.push(papersMap[pid]);
        }
      }
    }

    let orderedPapers = appearanceOrder.slice();
    if (style.type === "author-year") {
      orderedPapers.sort((a, b) => {
        const fa = (a.authors && a.authors[0] ? a.authors[0].family : "ZZZ").toLowerCase();
        const fb = (b.authors && b.authors[0] ? b.authors[0].family : "ZZZ").toLowerCase();
        if (fa !== fb) return fa.localeCompare(fb);
        const ya = Number(a.year || 0);
        const yb = Number(b.year || 0);
        if (ya !== yb) return ya - yb;
        return (a.title || "").localeCompare(b.title || "");
      });
    }

    const numMap = {};
    orderedPapers.forEach((p, i) => { numMap[p.id] = i + 1; });

    const yearSuffixMap = {};
    if (style.type === "author-year") {
      const grouped = {};
      orderedPapers.forEach((p) => {
        const firstFam = p.authors && p.authors[0] ? p.authors[0].family : "Anonymous";
        const key = `${firstFam.toLowerCase()}::${p.year || "n.d."}`;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(p.id);
      });
      Object.keys(grouped).forEach((k) => {
        if (grouped[k].length > 1) {
          grouped[k].forEach((pid, idx) => { yearSuffixMap[pid] = String.fromCharCode(97 + idx); });
        }
      });
    }

    return { style, orderedPapers, numMap, yearSuffixMap };
  }

  function formatInlineCluster(paperIds, papersMap, indexObj) {
    const { style, numMap, yearSuffixMap } = indexObj;
    const papers = paperIds.map((id) => papersMap[id]).filter(Boolean);
    if (!papers.length) return { text: "[Citation missing]", superscript: false, html: "[Citation missing]" };

    if (style.type === "numbered") {
      const nums = papers.map((p) => numMap[p.id]).filter(Boolean);
      if (style.inlineFormat === "brackets_each") {
        const t = collapseIEEE(nums);
        return { text: t, superscript: false, html: escapeHtml(t) };
      }
      const collapsed = collapseNumbers(nums, style.sep || ",", style.rangeDash || "–");
      if (style.inlineFormat === "sup") return { text: collapsed, superscript: true, html: `<sup>${escapeHtml(collapsed)}</sup>` };
      if (style.inlineFormat === "brackets") return { text: `[${collapsed}]`, superscript: false, html: escapeHtml(`[${collapsed}]`) };
      return { text: `(${collapsed})`, superscript: false, html: escapeHtml(`(${collapsed})`) };
    }

    const parts = papers.map((p) => {
      const auths = p.authors || [];
      let authText = "Anonymous";
      if (auths.length === 1) authText = auths[0].family || "Anonymous";
      else if (auths.length === 2) authText = `${auths[0].family} ${style.andWord || "and"} ${auths[1].family}`;
      else if (auths.length >= 3) authText = `${auths[0].family} et al.`;
      const yr = (p.year || "n.d.") + (yearSuffixMap[p.id] || "");
      if (style.id === "mla9") return authText;
      return style.id === "chicago_ay" ? `${authText} ${yr}` : `${authText}, ${yr}`;
    });
    const text = `(${parts.join(style.multiSep || "; ")})`;
    return { text, superscript: false, html: escapeHtml(text) };
  }

  function formatBibEntry(paper, indexObj, opts) {
    const options = Object.assign({ includeDoi: true, includePmid: false }, opts || {});
    const { style, numMap, yearSuffixMap } = indexObj;
    const num = numMap[paper.id] || 1;
    const yearStr = (paper.year ? String(paper.year) : "n.d.") + (yearSuffixMap[paper.id] || "");

    const authorsStr = escapeHtml(formatAuthorList(paper.authors, style));
    const rawTitle = (paper.title || "Untitled").replace(/\.$/, "");
    const titleStr = style.titleCase === "quoted" ? `“${escapeHtml(rawTitle)},”` : `${escapeHtml(rawTitle)}.`;

    const rawJournal = style.journalFmt.startsWith("abbr")
      ? (paper.journalAbbr || paper.journal || "")
      : (paper.journal || paper.journalAbbr || "");
    const journalHtml = rawJournal
      ? (style.journalFmt.includes("italic") ? `<i>${escapeHtml(rawJournal)}</i>` : escapeHtml(rawJournal))
      : "";

    const vol = paper.volume ? escapeHtml(String(paper.volume)) : "";
    const iss = paper.issue ? escapeHtml(String(paper.issue)) : "";
    const pgs = paper.pages ? escapeHtml(String(paper.pages)) : "";

    let volHtml = "";
    if (vol) {
      if (style.volFmt === "bold") volHtml = `<b>${vol}</b>`;
      else if (style.volFmt === "italic") volHtml = `<i>${vol}</i>`;
      else if (style.volFmt === "vol_prefix") volHtml = `vol. ${vol}`;
      else volHtml = vol;
    }

    const issHtml = (style.showIssue && iss)
      ? (style.volFmt === "vol_prefix" ? `, no. ${iss}` : `(${iss})`)
      : "";

    let body = "";
    if (style.id === "ieee") {
      const locParts = [journalHtml, volHtml + issHtml, pgs ? `pp. ${pgs}` : "", yearStr].filter(Boolean);
      body = `${authorsStr}, ${titleStr} ${locParts.join(", ")}.`;
    } else if (style.yearPos === "after_authors_parens") {
      let loc = journalHtml;
      if (volHtml) loc += (loc ? ", " : "") + volHtml + issHtml;
      if (pgs) loc += (volHtml ? ", " : " ") + pgs;
      body = `${authorsStr} (${yearStr}). ${titleStr} ${loc}${loc ? "." : ""}`;
    } else if (style.yearPos === "after_authors_plain") {
      let loc = journalHtml;
      if (volHtml) loc += (loc ? " " : "") + volHtml + issHtml;
      if (pgs) loc += (volHtml ? ": " : " ") + pgs;
      body = `${authorsStr}. ${yearStr}. ${titleStr} ${loc}${loc ? "." : ""}`;
    } else if (style.yearPos === "after_journal_semi") {
      let loc = `${journalHtml}${journalHtml ? "." : ""} ${yearStr}`;
      if (volHtml) loc += `;${volHtml}${issHtml}`;
      if (pgs) loc += `:${pgs}`;
      body = `${authorsStr}. ${titleStr} ${loc}.`;
    } else if (style.yearPos === "after_journal_bold") {
      let loc = `${journalHtml} <b>${yearStr}</b>`;
      if (volHtml) loc += `, ${volHtml}${issHtml}`;
      if (pgs) loc += `, ${pgs}`;
      body = `${authorsStr}. ${titleStr} ${loc}.`;
    } else if (style.yearPos === "end_parens") {
      let loc = journalHtml;
      if (volHtml) loc += ` ${volHtml}`;
      if (pgs) loc += `, ${pgs}`;
      loc += ` (${yearStr})`;
      body = `${authorsStr}. ${titleStr} ${loc}.`;
    } else {
      let loc = [journalHtml, volHtml + issHtml, yearStr, pgs].filter(Boolean).join(", ");
      body = `${authorsStr}. ${titleStr} ${loc}.`;
    }

    const extras = [];
    if (options.includeDoi && paper.doi) {
      const cleanDoi = String(paper.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
      extras.push(`${escapeHtml(style.doiPrefix || "https://doi.org/")}${escapeHtml(cleanDoi)}`);
    }
    if (options.includePmid && paper.pmid) {
      extras.push(`PMID: ${escapeHtml(paper.pmid)}`);
    }
    if (extras.length) body += " " + extras.join(" · ");

    let prefix = "";
    if (style.type === "numbered") {
      prefix = (style.inlineFormat === "brackets" || style.inlineFormat === "brackets_each")
        ? `[${num}] `
        : `${num}. `;
    }

    const html = `${prefix}${body}`;
    return { html, text: html.replace(/<[^>]+>/g, ""), num };
  }

  function buildBibliographyHtml(indexObj, opts) {
    if (!indexObj.orderedPapers.length) {
      return `<p style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#666666;"><i>No citations inserted yet. Use BetterCite to cite articles in your document.</i></p>`;
    }
    const isNumbered = indexObj.style.type === "numbered";
    return indexObj.orderedPapers.map((p) => {
      const entry = formatBibEntry(p, indexObj, opts);
      const indent = isNumbered
        ? "margin:0 0 6pt 0;padding-left:20pt;text-indent:-20pt;"
        : "margin:0 0 6pt 0;padding-left:24pt;text-indent:-24pt;";
      return `<p style="${indent}font-family:Calibri,Arial,sans-serif;font-size:10.5pt;line-height:1.35;">${entry.html}</p>`;
    }).join("\n");
  }

  function getStylePreview(styleId, opts) {
    const idx = buildDocumentIndex([[SAMPLE_PAPER.id]], { [SAMPLE_PAPER.id]: SAMPLE_PAPER }, styleId);
    return {
      inline: formatInlineCluster([SAMPLE_PAPER.id], { [SAMPLE_PAPER.id]: SAMPLE_PAPER }, idx),
      bib: formatBibEntry(SAMPLE_PAPER, idx, opts)
    };
  }

  function exportBibTeX(papers) {
    return papers.map((p, idx) => {
      const firstFam = (p.authors && p.authors[0] ? p.authors[0].family : "ref").replace(/[^a-zA-Z0-9]/g, "");
      const key = `${firstFam}${p.year || "nd"}_${idx + 1}`;
      const authors = (p.authors || []).map((a) => `${a.family}, ${a.given || ""}`).join(" and ");
      const lines = [
        `@article{${key},`,
        `  author = {${authors}},`,
        `  title = {${p.title || ""}},`,
        `  journal = {${p.journal || p.journalAbbr || ""}},`,
        `  year = {${p.year || ""}},`
      ];
      if (p.volume) lines.push(`  volume = {${p.volume}},`);
      if (p.issue) lines.push(`  number = {${p.issue}},`);
      if (p.pages) lines.push(`  pages = {${p.pages}},`);
      if (p.doi) lines.push(`  doi = {${p.doi}},`);
      if (p.pmid) lines.push(`  pmid = {${p.pmid}},`);
      lines.push("}");
      return lines.join("\n");
    }).join("\n\n");
  }

  function exportRIS(papers) {
    return papers.map((p) => {
      const lines = ["TY  - JOUR"];
      (p.authors || []).forEach((a) => lines.push(`AU  - ${a.family}, ${a.given || ""}`));
      if (p.title) lines.push(`TI  - ${p.title}`);
      if (p.journal) lines.push(`JO  - ${p.journal}`);
      if (p.journalAbbr) lines.push(`JA  - ${p.journalAbbr}`);
      if (p.year) lines.push(`PY  - ${p.year}`);
      if (p.volume) lines.push(`VL  - ${p.volume}`);
      if (p.issue) lines.push(`IS  - ${p.issue}`);
      if (p.pages) lines.push(`SP  - ${p.pages}`);
      if (p.doi) lines.push(`DO  - ${p.doi}`);
      if (p.pmid) lines.push(`AN  - ${p.pmid}`);
      lines.push("ER  - ");
      return lines.join("\n");
    }).join("\n\n");
  }

  global.BetterCiteStyles = {
    STYLES,
    getStyle,
    buildDocumentIndex,
    formatInlineCluster,
    formatBibEntry,
    buildBibliographyHtml,
    getStylePreview,
    exportBibTeX,
    exportRIS,
    escapeHtml
  };
})(window);
