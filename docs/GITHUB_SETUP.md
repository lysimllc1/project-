# Connecting this work to your existing GitHub repository

Goal: put Phase 0 on a separate branch `develop-4.0`, get a preview build, and leave the stable
3.4.1 site and your `main` branch untouched.

What is in the ZIP: a git repository with history.
- `main` — baseline commit only (3.3 source + the frozen 3.4.1 file). Do **not** push this over your `main`.
- `develop-4.0` — the Phase 0 work (3 commits on top of the baseline).
- tag `baseline-3.4.1`.

Your repository has its own history, which is unrelated to this one. The safest way is therefore to
create the branch from **your** `main` and copy the Phase 0 files onto it (method A).

## 0. Before you start (2 minutes)

1. On GitHub open your repository → **Settings → Pages** and note **Source**:
   "Deploy from a branch" (which branch and folder?) or "GitHub Actions". Your stable site keeps this setting.
2. **Settings → Branches → Add branch protection rule** for `main`: require a pull request before merging.
   This prevents anyone (including automation) from pushing straight to the stable branch.
3. Install Git and Node.js 20 or newer on your computer.

## A. Recommended: new branch from your main, copy the files

```bash
git clone https://github.com/<you>/<repo>.git dispatchsim-live
cd dispatchsim-live
git switch -c develop-4.0              # new branch based on your current main

# unzip dispatchsim-4.0-phase0.zip somewhere else, then copy its working files (not its .git) in:
#   macOS/Linux:  rsync -a --exclude .git ../dispatchsim-4.0-phase0/ ./
#   Windows (PowerShell):
#     robocopy ..\dispatchsim-4.0-phase0 . /E /XD .git
git status                             # review: files you already had and that differ show as modified
```

Check that the files your stable site serves did not change. If your Pages site serves `index.html`
from the repository root, it must not appear as modified (this project builds into `dist/`, which is
ignored by `.gitignore`).

```bash
git add -A
git commit -m "DispatchSim 4.0 Phase 0: 3.4.1 in source form, tests, CI"
git push -u origin develop-4.0
```

## B. Alternative: keep the Phase 0 commit history

```bash
cd dispatchsim-4.0-phase0              # the unzipped folder
git remote add origin https://github.com/<you>/<repo>.git
git push origin develop-4.0            # pushes only this branch; your main is not touched
```

This branch does not share history with your `main`, so GitHub will not offer a pull request
between them until Phase 9. Method A avoids that.

## C. Check CI

GitHub → **Actions** → workflow **ci** runs on every push to `develop-4.0`:
- Chromium, Firefox, WebKit with real Leaflet; Chromium with the map blocked and with the Leaflet stub;
- **Microsoft Edge on Windows** with real Leaflet, opening the file from disk like players do;
- the same browser tests against the frozen 3.4.1 file (characterization).

Test results (TAP files) and the built `DispatchSim.html` are attached to each run as artifacts.
The Dashboard crash counts as resolved only when "booking through the Load Board, then Dashboard"
passes in the real-Leaflet jobs, Edge included.

## D. Preview deployment (optional, off by default)

`.github/workflows/preview.yml` does nothing until you set a repository variable
(**Settings → Secrets and variables → Actions → Variables → New variable**) named `PREVIEW_TARGET`.
It runs all tests first and publishes only if they pass.

Pick the option that matches what you noted in step 0:

1. Pages source is **"Deploy from a branch: gh-pages"** → set `PREVIEW_TARGET` = `gh-pages-subfolder`.
   The preview appears at `https://<you>.github.io/<repo>/preview/`. Only the `preview/` folder is written;
   the stable files on `gh-pages` are kept.
2. Pages source is anything else (for example `main` / root or "GitHub Actions") → do **not** switch it.
   Use a separate repository for previews:
   - create an empty repository, e.g. `<repo>-preview`, enable Pages on its `gh-pages` branch;
   - create a deploy key: `ssh-keygen -t ed25519 -f preview_key -N ""`;
     add `preview_key.pub` to the preview repository (Settings → Deploy keys, allow write);
     add the private key `preview_key` to your main repository as secret `PREVIEW_DEPLOY_KEY`;
   - set variables `PREVIEW_TARGET` = `separate-repo` and `PREVIEW_REPO` = `<you>/<repo>-preview`.
   The preview appears at `https://<you>.github.io/<repo>-preview/`.

No API keys are needed by the game; none are stored in the repository or the built files.

## E. Run everything locally

```bash
npm install
npx playwright install chromium        # add firefox webkit msedge as needed
npm run build                          # → dist/DispatchSim.html
npm run verify:port                    # compares the script with the frozen 3.4.1 file
npm run test:engine
npm run test:e2e                       # real Leaflet from unpkg; needs internet
DS_BROWSER=msedge npm run test:e2e     # Windows/macOS with Edge installed
DS_LEAFLET=blocked npm run test:e2e    # simulate an offline machine
npm run test:e2e:legacy                # same tests against the frozen 3.4.1 file
node tools/repro-lmap-crash.mjs        # shows how the old map code broke the Dashboard
```

Saves: the game keeps saves in the browser, per site. Saves from the local file do not appear on the
GitHub Pages preview automatically. Use **Settings → Download all saves** in one, then **Import saves file**
in the other (the import backs up the current saves first).
