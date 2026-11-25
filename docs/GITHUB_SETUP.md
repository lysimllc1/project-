# GitHub setup for lysimllc1/project-

| Thing | Where | Who writes to it |
|---|---|---|
| Production game | `project-` → branch `main` → `index.html` (GitHub Pages) | nobody from 4.0 work; CI checks its SHA-256 |
| 4.0 development | `project-` → branch `develop-4.0` | Claude (push to this branch only) |
| Tests | GitHub Actions in `project-`, workflow **ci**, on every push to `develop-4.0` | read-only, no deploys |
| Preview site | separate repository `lysimllc1/dispatchsim-preview` → its own GitHub Pages | its own workflow; reads `develop-4.0` (public), needs no secrets |

## Manual steps (about 10 minutes)

### 1. Protect `main`
1. Open https://github.com/lysimllc1/project-/settings/branches
2. **Add branch ruleset** (or "Add rule") → target branch `main`.
3. Turn on **Require a pull request before merging**, **Block force pushes**, **Restrict deletions**. Save.

### 2. Check how the production site is published
Open https://github.com/lysimllc1/project-/settings/pages and note **Build and deployment → Source**.
Expected: "Deploy from a branch", branch `main`, folder `/ (root)`. Leave it exactly as it is.

### 3. Let Claude reach the repository
1. In Claude, open **Settings → Connectors**, find **GitHub**, choose **Connect** (or reconnect).
2. GitHub asks to authorize / install the Claude app for your account `lysimllc1`.
   Choose **Only select repositories** and pick `project-` (add `dispatchsim-preview` after step 4).
3. Come back to this chat and say "GitHub connected".

### 4. Create the preview repository
1. Open https://github.com/new
2. Owner `lysimllc1`, name `dispatchsim-preview`, **Public**, leave "Add a README" unchecked → **Create repository**.
3. In the new repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Add it to the Claude app's repository list (GitHub → Settings → Applications → the Claude app → Configure).

After that, Claude pushes `develop-4.0` to `project-` and the preview workflow (`deploy/preview-repo/`) to
`dispatchsim-preview`. The preview will be at https://lysimllc1.github.io/dispatchsim-preview/

### Without connecting GitHub (alternative)
With Git installed, push the prepared branch yourself from the bundle file:
```
git clone https://github.com/lysimllc1/project-.git
cd project-
git fetch ../project--develop-4.0.bundle develop-4.0:develop-4.0
git push origin develop-4.0
```
This creates only the branch `develop-4.0`; `main` is not changed. For the preview, copy the two files in
`deploy/preview-repo/` into the new repository (GitHub web: Add file → Upload files, keep the `.github/workflows/` path).

## What CI runs (`.github/workflows/ci.yml`)
- **production file unchanged** — SHA-256 of `index.html` and of the frozen 3.4.1 file.
- **chromium / firefox / webkit · map real** — build, port check, engine tests (Chromium), 11 browser tests with
  real Leaflet 1.9.4 from unpkg (tiles answered locally, OpenStreetMap is never contacted).
- **chromium · map blocked / stub** — offline map fallback, and the `window.L` regression check.
- Chromium jobs also run the same tests against the frozen 3.4.1 file and against production `index.html`
  (informational for production).
- **Microsoft Edge on Windows · map real** — the same tests in Edge on a GitHub Windows Server runner, the file
  opened from disk as players do, Dashboard screenshots attached as artifacts.

## Run locally
```
npm install && npx playwright install chromium
npm run build && npm run test:engine && npm run test:e2e
DS_BROWSER=msedge npm run test:e2e      # on Windows with Edge
```
