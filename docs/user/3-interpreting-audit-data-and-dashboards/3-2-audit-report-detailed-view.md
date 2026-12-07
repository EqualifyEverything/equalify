This page is intended for **Developers and Accessibility Specialists** tasked with fixing specific code-level issues. Switch to the Audit Report detailed view for the "under-the-hood" companion to your summary view. While the summary tells you how many problems you have, this view tells a developer exactly where they are and how to fix them.
## Filtering & Search: 
**Search by URL**, **Filter by Status**, **Filter by Content Type** and **Filter by Accessibility Standard** stay visible at the top of the page. **Filter by Rules** is tucked behind a **Show Advanced Filter Options** toggle to keep the page uncluttered — click it to reveal it.
- **Filter by Status:** Choose between **Active** issues (currently live on the site), **Ignored** issues (manually hidden), and **All** recorded issues. Each option shows a live count of matching blockers.
- Use the **Filter by Accessibility Standard** or **Filter by Rules** dropdowns to narrow the list by type (e.g., a specific WCAG success criterion, or a rule category like contrast or ARIA roles).
```tip
💡Tip: Use the Accessibility Standard filter to check if your content meets a specific compliance level. Equalify uses AxeCore for web and Vera for PDF rulesets — see those for full technical details. The dropdown groups options by standard, with plain-language labels rather than raw codes:
- **WCAG:** Broad conformance levels (e.g., "WCAG 2.1 Level AA") as well as individual success criteria (e.g., "WCAG 1.4.3 Contrast (Minimum)").
- **Section 508, EN 301 549, and RGAA:** Regional/regulatory standards, shown with their specific clause or paragraph.
- **Trusted Tester:** DHS Trusted Tester test references.
Only standards that actually apply to your data appear in the list.
```
- **Content Type filter:** Quickly switch between issues found in HTML (web) versus those found within PDF documents, or view all. Each option shows a live count of matching blockers.<br>
- **Show/hide columns:** Click **Columns** to tailor the view to show or hide audit details.<br>
- **Download the report** as a CSV file, which is helpful for teams that want to manage issues in issue-tracking software (e.g., JIRA, Rally). Click **Download** to choose from:
    - **Export filtered blockers:** Only the blockers matching your current filters and search.
    - **Export all blockers:** Every blocker in the audit, ignoring any filters currently applied.

    Each row has two IDs. **ID** is the one shown in the Detailed View, and it's new every time the audit is scanned. **Permanent ID**, the last column, stays the same for the same blocker in every scan, so you can match rows between exports from different scans (for example, to see which blockers were fixed). A blocker counts as the same when the same rule fails on the same code on the same URL; if any of those changes, it gets a new Permanent ID. If identical code fails the same rule more than once on a page, the repeats end in -2, -3, and so on.
    - **Export PDF Source Page URLs:** A separate export listing the HTML pages that link out to PDF documents, alongside those PDF URLs — useful for tracking down where a flagged PDF is referenced from. Only available when viewing your own audits, not on shared report links.<br>
<img src="https://github.com/EqualifyEverything/equalify-docs/blob/46ed941ba70a82efbf5bddc737451c34a90fff83/user/User%20Guide%20Images/Sec%203_Audit%20Detail%20View%20Filtering%20and%20Search.png" alt="Audit Report Detailed View header with Active/ Ignored / All tabs, and All / HTML / PDF filter buttons, Filter by Tags, Filter by Categories, and Search by URL field." width="500"/><br>
## Detailed Issue List
This central table lists every accessibility violation, including the specific URL where it occurred and a plain-English explanation of the WCAG (Web Content Accessibility Guidelines) rule violated.
Important Details for Developers: To move from identifying a problem to fixing it, focus on these three technical components provided in each row:
- **Description:** High-level description of what the problem is.
- **ID:** Each error is assigned a unique code (e.g., UWQ330 or WKN817), shown in its own column right after Type. These serve as reference points for tracking fixes across different scans. You can open the issue or copy its link.
- **Issue Detail page:** When you click on the ID, Equalify provides a deep dive into the issue to help you resolve it quickly.
    - **Appears on:** What page or PDF does this blocker appear on.
    - **Audit:** What audit did this arise from.
    - **Error:** High-level description of what the issue is.
    - **Rule:** What rule does this blocker fall under.
    - **Accessibility Standards:** What accessibility standards (WCAG, Section 508, EN 301 549, RGAA, Trusted Tester) this blocker relates to, if any.
    - **Code Snippet:** Equalify extracts the exact HTML block causing the flag.
```important
⚠️Important: For PDFs: Equalify can not point you to the specific page where an issue occurs, as it cannot identify the exact snippet.
```
- **Code**
    - **View Code button:** Clicking View Code opens a snippet of the page's source code, highlighting the exact line to modify.
    - **Issue Element:** This identifies the specific HTML element affected by the issue.
- **Rule:** What rule does this blocker fall under.
- **Accessibility Standards:** What accessibility standards this blocker relates to, if any.
- **Ignore:** Toggle an issue on/off for the report. Ignoring a blocker also ignores every identical copy of it on other pages in the audit (the same flagged code in a shared header, for example), and the ignore carries forward to future scans. Reactivating it restores all copies.<br>
- **Ignore status:** Once a blocker is ignored, a dropdown appears under the toggle so you can say why: **False positive**, **Won't fix**, **Third-party content**, **Needs review**, or **Fixed, awaiting rescan**. Choosing one is optional. Like the ignore itself, the status applies to every identical copy of the blocker and carries forward to future scans. It does not change any counts: an ignored blocker is left out of the active totals whatever its status. The status is included in the CSV export as the last column, **Ignore Status**.
<img src="https://github.com/EqualifyEverything/equalify-docs/blob/46ed941ba70a82efbf5bddc737451c34a90fff83/user/User%20Guide%20Images/Sec%203_Dashboard%20Audit%20Report%20Detailed%20View.png" alt="Detailed audit results table listing Type, URL, Issue, and Code columns with View Code buttons for each issue." width="500"/>

## Viewing Past Scans
Click **Scan History** (next to Columns and Download) to see the blockers a previous scan found. The list shows each finished scan's date, time, and blocker count, with the most recent scan at the top. Scans from June 2026 onward are available; earlier scans were archived before scan history existed and kept only part of their results, so they're not listed.

While you're viewing a past scan:
- A yellow banner at the top of the table reads **"Viewing data as of MM/DD/YYYY"**. Click **Return to most recent scan** in the banner to go back.
- Search, filters, and **Download** all work on that scan's blockers. A CSV download only includes blockers from that scan.
- The **Summary View** and **Recommendations** tabs are greyed out, because they only cover the most recent scan.
- The **ID** column is greyed out and doesn't link to Issue Detail pages. Those pages are only available for blockers in the most recent scan.
- The **Ignore** column is read-only. It shows whether each blocker is ignored under your audit's current ignore settings.
- If an ignored blocker has an ignore status, it is shown under the toggle as plain text.

```tip
💡Tip: The page address includes the scan you're viewing, so you can bookmark or share a link to a specific past scan.
```

## AI-Generated Blocker Summary
When you open an Issue Detail page, Equalify displays an **AI-generated Blocker Summary** below the issue details. This summary is intended to help you understand and fix the issue without needing to look up the WCAG rule yourself.

The summary includes:
- A **plain-language explanation** of what the accessibility issue is and why it matters to users.
- **Step-by-step instructions** for fixing the issue in your code.

```important
⚠️Important: This summary is generated by an AI and may contain errors. Always verify the suggested fix against your site's specific implementation before applying it.
```

**Actions available on the summary:**
- **Reload summary:** Regenerates the summary from scratch. Use this if the summary seems incorrect or you want a fresh response.
- **Flag a problem with this summary:** If the summary contains inaccurate or unhelpful content, use this to report it. This helps improve the quality of future summaries.

```tip
💡Tip: If no summary appears, click "Reload summary" to generate one. Summaries are cached after the first load, so subsequent visits to the same issue will be faster.
```

## Recommendations View
This view is intended for **Developers and Project Leads** deciding what to fix first. Many blockers are the same piece of code showing up on many pages: a header, footer, navigation menu, or another template component. Equalify groups identical blockers together so that each row in this view is one fix. Fixing that one spot in your template clears every copy across the site. Switch to it using the **Recommendations** toggle at the top of the Audit Report, next to Summary View and Detailed View.

### Repeated vs. One-off Blockers
Two cards at the top of the view double as filters. Click one to change which blockers appear in the list below it:
- **Repeated Blockers:** Blockers that appear in more than one place. This is the default, because these are the highest-value fixes. The card also tells you how much of your total blocker count would clear if you fixed only these (for example, "Fixing these clears 14% of your blockers").
- **One-off Blockers:** Blockers that appear in a single place. Each one is its own fix.

A short summary beside the cards restates the numbers in plain language: how many blockers the latest scan found, across how many pages, and how many unique fixes they come down to.
<img src="https://github.com/EqualifyEverything/equalify-docs/blob/main/user/user-guide-images/sec-3-dashboard-audit-report-recommendations.png" alt="Audit Report Recommendations view. Two filter cards read 44 Repeated Blockers, Fixing these clears 77% of your blockers, and 41 One-off Blockers, beside a summary stating the latest scan found 179 blockers across 30 pages. Below, a Status filter set to Active, a count of 44 recommendations, and a table with Code, Description, Appears on, and Ignore columns whose first row shows a highlighted select element, a color-contrast description with EN 301 549 and +5 standards tags, 17 occurrences across 16 URLs with a View all 17 occurrences link, and an Active toggle." width="500"/><br>

### Filtering
- **Status:** Choose between **Active**, **Ignored**, and **All**, the same as in the Detailed View. The counts on the two cards update to match, and the number of matching recommendations is shown to the right of the filter.

Recommendations cover **web pages only**. A PDF's blockers belong to that one file, so grouping them would not point to a shared fix. When the latest scan also found PDF blockers, a note under the summary says how many; find them in the Detailed View by filtering on the PDF content type.

### Recommendation List
Each row is one unique blocker. Rows are ranked so the fixes that clear the most blockers come first.
- **Code:** The exact HTML block that was flagged, with syntax highlighting. Long snippets are collapsed; click **Show more** to expand one.
- **Description:** A plain-language explanation of the problem, the **Rule** it falls under (click it to open the Detailed View filtered to that rule), and the accessibility standards it relates to. If more standards apply than fit on the row, a "+N" indicator reveals the rest.
- **Appears on…:** How many times the blocker occurs and across how many URLs. For a blocker found in one place, the page URL is linked directly. For a repeated blocker, click **View all N occurrences** to open a panel listing every URL, with pagination and a **Copy as CSV** button so you can paste the list into a ticket or spreadsheet.
```important
⚠️Important: Occurrences and URLs can differ. If the same blocker appears twice on one page, that counts as two occurrences on one URL.
```
- **Ignore:** Works the same as in the Detailed View. Ignoring a recommendation ignores every copy of it across all pages, and reactivating it restores all of them.
- **Ignore status:** The same optional dropdown as in the Detailed View, applied to every copy of the recommendation.

```tip
💡Tip: Recommendations and the Detailed View are two ways of looking at the same scan. Use Recommendations to decide what to fix, and the Detailed View to find each specific page that needs it.
```
