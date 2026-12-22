# Deploying The Playroom

Every change that reaches **`main`** on GitHub is deployed to the live server
(https://3-7-232-71.sslip.io) by itself. Pushing to any other branch, or opening a pull request,
deploys nothing.

> **Merging to `main` = going live within about 10 minutes.**
> Merge after closing time (or before opening), not while families are at the counter. The app
> restarts for a few seconds at the end of a deploy.

---

## How it works

GitHub Actions runs `.github/workflows/deploy.yml` on every push to `main`:

| Step | What happens | If it fails |
|---|---|---|
| 1. Check the code | Install, type-check, lint and build on GitHub | Nothing is deployed; the live site is untouched |
| 2. Back up | The live database is saved to `/var/backups/playroom/pre-deploy-<date>.dump` (last 10 kept) | Deploy stops |
| 3. Database upgrades | Every file in `scripts/migrations/` is applied (each is safe to run twice) | Deploy stops before switching over |
| 4. Build on the server | The new version is built in `/opt/playroom/app.new`, next to the live one | Live site keeps running the old version |
| 5. Switch over | Old version is kept as `/opt/playroom/app.old`, the new one starts | — |
| 6. Check | GitHub opens the live login page and expects it to answer | The run turns red: check the site (see "If something goes wrong") |

Only one deploy runs at a time. If you merge twice quickly, the second waits for the first.

---

## One-time setup (do this once, before the first automatic deploy)

GitHub needs its own key to log in to the server. Do these steps on **the laptop that already
has `~/.ssh/playroom_lightsail`**, in **Git Bash**.

### Step 1 — make a key just for GitHub

```bash
ssh-keygen -t ed25519 -f ~/.ssh/playroom_github_deploy -N "" -C "github-actions-deploy"
```

### Step 2 — allow that key on the server

```bash
ssh -i ~/.ssh/playroom_lightsail ubuntu@3.7.232.71 "cat >> ~/.ssh/authorized_keys" < ~/.ssh/playroom_github_deploy.pub
ssh -i ~/.ssh/playroom_github_deploy ubuntu@3.7.232.71 "echo key works"
```

The second command must print `key works`.

### Step 3 — give the key to GitHub as a secret

Either with the GitHub CLI:

```bash
gh secret set LIGHTSAIL_SSH_KEY --repo bloomtechmain/Playroom < ~/.ssh/playroom_github_deploy
```

or in the browser: **GitHub → bloomtechmain/Playroom → Settings → Secrets and variables → Actions →
New repository secret**. Name: `LIGHTSAIL_SSH_KEY`. Value: the whole content of
`~/.ssh/playroom_github_deploy` (including the `-----BEGIN` and `-----END` lines).

Then delete the laptop copy of the private key — GitHub keeps it encrypted, and it is never shown again:

```bash
rm ~/.ssh/playroom_github_deploy
```

Never paste the key into a chat, an issue, an email or a file in the repository.

### Step 4 — switch automatic deploys on

Merge the pull request **"Deploy to Lightsail automatically when main changes"** (branch
`auto-deploy`). **This merge starts the first deploy straight away**, so do it at night.

That first deploy also releases everything already on `main` that is not live yet (Next.js 16.5.3
security upgrade, 10-minute grace period, play packages, adults note).

---

## Deploying day to day

1. Work on a branch and push it.
2. Open a pull request into `main` and check the changes.
3. **At night**, merge it. The deploy starts by itself.
4. Watch it: **GitHub → Actions → Deploy to Lightsail**. Green tick = live. Takes about 6–10 minutes.

### Deploy again without a change

**GitHub → Actions → Deploy to Lightsail → Run workflow → Branch: main → Run workflow.**
Useful if a deploy failed because of a network hiccup.

### Deploying from a laptop still works

```bash
git checkout main && git pull
bash scripts/deploy.sh
```

---

## After every deploy (2 minutes)

1. Open https://3-7-232-71.sslip.io and sign in.
2. Dashboard loads, Front Desk and Live Sessions open.
3. On each counter PC press **Ctrl+F5** once so the browser loads the new version.
4. For this first release also check: **Pricing → Play packages** tab exists, and
   **Settings → Visit time & discounts** shows **10** grace minutes. Then create the real packages.

---

## If something goes wrong

**The run is red at "Check the code"** — nothing was deployed. Open the failed step to read the
error, fix it on a branch, merge again.

**The run is red at "Set up the SSH key"** — the `LIGHTSAIL_SSH_KEY` secret is missing or wrong.
Redo the one-time setup, then use **Run workflow**.

**The run is red at "Deploy"** — the live site is normally still on the old version (the switch
happens last). Read the log, fix, deploy again.

**The new version is live but broken** — go back to the previous version (takes ~10 seconds), from
the laptop:

```bash
ssh -i ~/.ssh/playroom_lightsail ubuntu@3.7.232.71
sudo systemctl stop playroom
sudo mv /opt/playroom/app /opt/playroom/app.broken
sudo mv /opt/playroom/app.old /opt/playroom/app
sudo systemctl start playroom
```

Database upgrades only *add* tables and columns, so the previous version keeps working with the
upgraded database — **do not restore a database backup** just to roll back the code. Restoring a
backup throws away every sale and visit since it was taken; only do it if data itself is damaged,
and ask a developer first.

Then fix the problem on a branch. The next merge deploys a fresh version (and the `app.broken`
folder can be deleted: `sudo rm -rf /opt/playroom/app.broken`).

---

## Good to know

- The server keeps its own settings in `/opt/playroom/.env.production`; deploys never change it.
- `/opt/playroom/DEPLOYED` holds the commit that is live:
  `ssh -i ~/.ssh/playroom_lightsail ubuntu@3.7.232.71 cat /opt/playroom/DEPLOYED`
- New database changes go in a new file in `scripts/migrations/` (e.g. `009-something.sql`), written
  so it can run twice without error — the deploy applies it automatically.
- To stop automatic deploys for a while: **GitHub → Actions → Deploy to Lightsail → ⋯ → Disable workflow**.
- To revoke GitHub's access to the server: remove the line ending in `github-actions-deploy` from
  `/home/ubuntu/.ssh/authorized_keys` on the server.
