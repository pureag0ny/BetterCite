# BetterCite

**BetterCite** is a cross-platform Microsoft Word add-in that lets you search live academic literature directly inside Word, evaluate article impact at a glance, and insert co-author-safe citations and bibliographies in 34+ major journal styles—without maintaining a personal reference library or external account.

Open the **[BetterCite Install Portal](https://bettercite.fil-emrich.workers.dev)** in your browser and follow the instructions for your platform.

---

## Features

- **Direct Online Search (No Personal Library Needed):** Query **OpenAlex**, **PubMed (NCBI)** (with live OpenAlex citation/FWCI enrichment), **Europe PMC**, and **Google Scholar** (Scholar-Broad Open Index + direct Scholar verification links) right from Word's task pane.
- **Multi-Parameter Search & Filters:** Search by All Fields, Title, Author, PMID, or DOI (with automatic DOI/PMID detection), and filter by publication year, journal (live autocomplete), citation count, impact tier, co-author, article type, and Open Access status.
- **Impact Metrics with Hover Explanations:** Every result highlights its **Impact Tier** (*Landmark*, *High Impact*, *Rising Star*, *Notable*, *Emerging*), **Total Citations**, **Citations/Year**, **FWCI**, and **Open Access** status—hover over any badge for an explanation and per-paper breakdown.
- **34+ Journal & Academic Styles:** Switch instantly between *Nature*, *Science*, *Cell*, *The Lancet*, *NEJM*, *JAMA*, *BMJ*, *Gut*, *Gastroenterology*, *Nature Medicine*, *Nature Microbiology*, *Cell Metabolism*, *Cell Host & Microbe*, *APA 7th*, *AMA 11th*, *Vancouver*, *IEEE*, *ACS*, *MDPI*, and more—with live previews, DOI/PMID toggles, and **BibTeX (`.bib`) / RIS (`.ris`)** export.
- **Co-Author-Safe Manuscripts:** References and citation clusters are embedded directly inside the `.docx` using discrete Word Custom XML Parts (`WordApi 1.4+`). Collaborators on Windows, macOS, and Word on the Web can cite simultaneously without overwriting each other's work or sharing a reference manager account.
- **Dark & Light Themes:** Toggle themes directly inside the task pane.

---

## Installation

Open the **[BetterCite Install Portal](https://<your-username>.github.io/<repo-name>/)** in your browser and follow the instructions for your platform.

### Windows (Microsoft Word Desktop)

1. **Close Microsoft Word** completely (save any open documents first).
2. On the Install Portal, click **Download Windows Installer (.bat)** to download `Install-BetterCite-Windows.bat`.
3. Double-click **`Install-BetterCite-Windows.bat`** and click **Yes** when Windows asks for Administrator permission.
   - This creates a local read-only Trusted Add-in Catalog (`BetterCiteCatalog`) and clears any stale Office add-in cache.
   - *(If Windows SmartScreen appears, click **More info → Run anyway**.)*
4. Open Microsoft Word and go to **Home → Add-ins → More Add-ins** (or **Advanced**).
5. Select the **SHARED FOLDER** tab at the top, click **BetterCite**, and click **Add**.
6. Switch to the **References** tab on the Ribbon—the **BetterCite** button will appear on the far right.

### macOS (Microsoft Word Desktop)

1. Quit Microsoft Word (**Cmd+Q**).
2. On the Install Portal, click **Download macOS Installer (.command)** to download `Install-BetterCite-Mac.command`.
3. Open **Terminal** and run:
   ```bash
   bash ~/Downloads/Install-BetterCite-Mac.command
4. Go to **Home → Add-ins → Developer Add-ins → BetterCite**, then open the **References** tab and click **BetterCite**.

### Word on the Web (Windows, macOS, Linux, Chromebook)

1. On the Install Portal, click **Download bettercite-manifest.xml**.
2. Open any document at [word.cloud.microsoft](https://word.cloud.microsoft/).
3. Go to **Home → Add-ins → More Add-ins → My Add-ins → Upload My Add-in** (or **More Settings → Upload My Add-in**), select `bettercite-manifest.xml`, and click **Upload**.
4. Open the **References** tab and click **BetterCite**.

---

## Quick Usage Guide

1. **Cite a Paper:** Place your cursor in your Word document, search in the BetterCite pane, and click **+ Cite**.
2. **Cite Multiple Papers Together:** Check the boxes on multiple search cards and click **+ Cite Selected Together**—or place your cursor inside an existing BetterCite citation in Word and click **+ Cite** on another paper to merge them into one cluster.
3. **Insert & Format References:** Click **+ References** in the header (or **Insert / Update References** under the **In Doc** tab). Switch styles anytime under **Styles (34)** to reformat every in-text citation and the bibliography in one click.
4. **Collaborate & Sync:** When opening a manuscript edited by co-authors—or after deleting citations manually or pasting paragraphs from another BetterCite document—click **↻ Sync** to merge edits, auto-heal pasted citations, and renumber everything in order.

---

## Uninstalling

- **Windows:** Open PowerShell as Administrator and remove the local share and registry key:
  ```powershell
  Remove-Item -Path "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{7b4f9c2e-8a1d-4e5b-9f3c-2d6a8e1b4c70}" -Force -ErrorAction SilentlyContinue
  Remove-SmbShare -Name "BetterCiteCatalog" -Force -ErrorAction SilentlyContinue
  Remove-Item -Path "$env:ProgramData\BetterCite", "$env:LOCALAPPDATA\BetterCite" -Recurse -Force -ErrorAction SilentlyContinue
  ```
- **macOS:** Delete the manifest file from Terminal:
  ```bash
  rm -f "$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef/bettercite-manifest.xml"
  ```

---

## Troubleshooting

- **BetterCite doesn't appear on the References tab (Windows):** Close Word completely, re-run `Install-BetterCite-Windows.bat` as Administrator to clear `%LOCALAPPDATA%\Microsoft\Office\16.0\Wef`, then reopen Word and re-add BetterCite from **SHARED FOLDER**.
- **"Add-in could not be started":** Confirm the Install Portal URL loads over `https://` in your browser and that you have an active internet connection.
