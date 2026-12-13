# Ledger Studio

Local-first, full-stack U.S. GAAP financial accounting practice app built for investment analysts studying alongside the Wall Street Prep Accounting Crash Course. Every lesson, monthly close, five-minute drill, analyst case, and progress record runs completely offline on your laptop with **no account, API key, subscription, or internet connection** after installation.

## Stack & Architecture

- **Shared Accounting Engine (`packages/accounting-engine`)**: TypeScript double-entry ledger using exact integer cents (`Cents`), 29-account U.S. GAAP Chart of Accounts, automated Income Statement (with EBITDA bridge), Balance Sheet (Opening / Period Δ / Ending), Indirect Cash Flow Statement (Operating / Investing / Financing + Non-Cash Disclosures + Cash Bridge), click-through `lineIndex`, and authored curriculum/drills/cases validated against the engine.
- **Local Backend & SQLite (`packages/server`)**: Express API on `http://127.0.0.1:3855` backed by Node’s built-in `node:sqlite` (`DatabaseSync`, WAL mode) storing resume state, checkpoints, milestones, half-finished close drafts, versioned close submissions (`v1`, `v2`, …), practice attempts (tracking independent, hinted, and retry attempts separately), and the Mistake Notebook.
- **Frontend (`packages/web`)**: React 19 + Vite 6 + bundled offline `@fontsource` typography (`Fraunces`, `Inter`, `JetBrains Mono`) designed for laptop screens with tabular aligned numbers, Ending Balances vs. Period Activity toggle, click-any-number Line-Item Inspector drawer, and non-destructive inline glossary terms.

## Requirements

- **Node.js 22.13+ or 24+/26+** (uses built-in `node:sqlite`)
- **npm 10+**

## Exact Commands

### 1. Install
```bash
cd /Users/julianfernandez/.gemini/antigravity/scratch/ledger-studio
npm install
```

### 2. Build & Launch (Production Single-Server Mode)
```bash
npm run build
npm start
```
Open **http://127.0.0.1:3855** in your browser.

### 3. Development Mode (Hot Reload)
```bash
npm run dev
```
Runs the local API server on `http://127.0.0.1:3855` and Vite dev server on `http://127.0.0.1:5175` (proxying `/api/*` automatically).

### 4. Run All Tests & Verification
```bash
# Typecheck all three workspaces
npm run typecheck

# Run accounting engine + SQLite backend unit/integration tests
npm test

# Run full end-to-end Playwright UI walkthrough against a fresh SQLite database
npm run test:e2e
```

## Where Your Data Lives

All local state is saved in SQLite at:
```text
/Users/julianfernandez/.gemini/antigravity/scratch/ledger-studio/data/ledger-studio.db
```
Override the path anytime with `LEDGER_DB_PATH=/path/to/custom.db`.

## Backup & Restore

### Option A · In-App Versioned JSON (Recommended)
1. Open the **Review** tab → **Local Storage, Backup & Restore**.
2. Click **Export JSON Backup (v1)** to download a validated `schemaVersion: 1` snapshot.
3. To restore, upload or paste the JSON file and click **Validate & Restore Backup**.

### Option B · Command-Line API Backup & Restore
```bash
# Back up via local API while server is running
curl -s http://127.0.0.1:3855/api/backup/export -o ledger-studio-backup.json

# Validate & restore via local API
curl -s -X POST http://127.0.0.1:3855/api/backup/import \
  -H "Content-Type: application/json" \
  --data-binary @ledger-studio-backup.json
```

### Option C · Direct SQLite File Backup
```bash
# Safe online SQLite backup
sqlite3 data/ledger-studio.db ".backup 'data/ledger-studio-backup.db'"

# Restore (stop server first)
cp data/ledger-studio-backup.db data/ledger-studio.db
```

## Playable Modules

1. **First Sale (`First Sale`)**: Two-month laptop sale for Northstar Refurb Co. (`$1,000` cash, `$600` inventory, `$1,600` equity → Jan 28 `$900` credit sale → interactive 3 questions with targeted shelf-cost & payment-terms error correction → Accounts Receivable intro → January 3 statements with clickable CFO bridge → February `$900` collection → fresh `$450 / $450` half-upfront variation).
2. **Guided Transactions (`Guided`)**: Step-by-step economic meaning → accounts → debits/credits → 3-statement impact, 4 paired contrast exercises (Cash vs. Credit Sale, Cash Before vs. After Service, CapEx vs. Repairs, Borrow `$10,000` vs. Earn `$10,000`), and legitimate "no entry today" cases (signed purchase order before performance).
3. **Close the Books (`Close Books`)**: Months 1–4 sequential close for Northstar Refurb Co. with dated source documents, draft saving halfway through, versioned submissions that diagnose balanced-but-wrong entries (expensing inventory on purchase, booking customer deposits as revenue, double-counting revenue on AR collection), side-by-side `v1` vs. `v2` statement diffs, and automatic closing-to-opening balance roll-forwards.
4. **Five-Minute Drills (`5-Min Drills`)**: All 7 drill formats (predict statement cells, BASE/AR/RE roll-forwards, indirect CFO reconciliation, U.S. GAAP cash flow classification, repair balanced-but-wrong entries, 3-statement interview walkthroughs such as "Depreciation rises by $10" with explicit 25% tax-shield assumptions, and two-period red-flag checks) with partial credit and fresh variations.
5. **Analyst Cases (`Analyst Cases`)**: 4 multi-period forensic cases (Profit Up / Cash Down, SaaS Annual Upfront Cash, Higher Gross Margin + Inventory Surge, Same `$10M` EBITDA / Different CapEx) with exact calculation checks, multi-hypothesis support, disclosure selection, and fictional footnote / AR aging schedule reveals.
6. **Review & Mistake Notebook (`Review`)**: Separate tracking for independent vs. hinted vs. retry attempts, earned milestones, recurring mistake patterns with 1-click drill launches, mistake replay/resolution, and versioned JSON backup/restore.
