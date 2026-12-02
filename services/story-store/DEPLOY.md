# story-store — owner-run deploy (My Horror Diary v2)

This is a **DROPPABLE v2 add-on**. The app ships fully without it. Nothing here is
run by the build agent — **you (the owner) run every command below** on your AWS
Lightsail box. Each block states its **blast radius**: what it changes, what it
could break, and how to undo it.

> **Privacy note (decide before deploying):** this service persists visitors'
> journal entries (free personal text) to a server disk, and the daily cron backs
> them up. The app itself keeps history in the browser's localStorage only. Running
> this service changes that data posture. If you are not comfortable persisting
> entries server-side, do not deploy it — the app still works without it.

---

## 0. Facts I need FROM you before you run any of this

Fill these in; the commands below use them as placeholders. I cannot guess them —
I never touched your server.

| Fact | Placeholder used below | Why it matters |
|------|------------------------|----------------|
| OS / distro of the Lightsail box | `<DISTRO>` (assumed **Ubuntu 22.04/24.04, systemd**) | package manager + systemd paths |
| Is **nginx** or **caddy** (or neither) already fronting HTTPS? | `<PROXY>` | which reverse-proxy block to use |
| Persistent-disk mount path for the DB | `<DISK_MOUNT>` (e.g. `/mnt/story-data`) | where `DB_PATH` lives so it survives redeploys |
| Public hostname serving HTTPS | `<HOSTNAME>` (e.g. `store.myhorrordiary.example`) | TLS cert + proxy `server_name` |

If anything above is wrong, stop and tell me — do not improvise paths.

**Assumptions in this doc:** Ubuntu + systemd, a dedicated service user, service
bound to **127.0.0.1:8099** (localhost only), HTTPS terminated by your reverse
proxy. Both an **nginx** and a **caddy** proxy block are given — use the one that
matches `<PROXY>`.

---

## 1. Create a service user and app directory

```bash
sudo useradd --system --home /opt/story-store --shell /usr/sbin/nologin storysvc
sudo mkdir -p /opt/story-store
sudo chown storysvc:storysvc /opt/story-store
```

**Blast radius:** adds one locked-down system user and an empty dir. Nothing else
changes. **Undo:** `sudo userdel storysvc && sudo rm -rf /opt/story-store`.

## 2. Copy the service code onto the box

Copy the `services/story-store/` folder from the repo to `/opt/story-store/app`
(via `scp`, `git clone`, or your deploy pipeline). Only that folder is needed.

```bash
# example, from your workstation:
scp -r services/story-store <user>@<HOSTNAME>:/tmp/story-store
sudo mv /tmp/story-store /opt/story-store/app
sudo chown -R storysvc:storysvc /opt/story-store/app
```

**Blast radius:** writes files under `/opt/story-store/app`. **Undo:**
`sudo rm -rf /opt/story-store/app`.

## 3. Python virtualenv + dependencies (inside the app dir, NOT /tmp)

```bash
sudo apt-get update && sudo apt-get install -y python3-venv
sudo -u storysvc python3 -m venv /opt/story-store/venv
sudo -u storysvc /opt/story-store/venv/bin/pip install --upgrade pip
sudo -u storysvc /opt/story-store/venv/bin/pip install -r /opt/story-store/app/requirements.txt
```

**Blast radius:** installs `python3-venv` system-wide (apt) and creates an isolated
venv under `/opt/story-store/venv`. The apt install is the only system-wide change;
it affects nothing else. **Undo:** `sudo rm -rf /opt/story-store/venv`.

## 4. Persistent DB path + the secret key

The DB holds user journal text — put it on your persistent disk, never the ephemeral
root. The key is a long random string; generate it once and keep it out of the repo.

```bash
sudo mkdir -p <DISK_MOUNT>/story-store
sudo chown storysvc:storysvc <DISK_MOUNT>/story-store

# generate a key (keep this value secret — paste it into the systemd unit below
# and into Vercel in step 8; do NOT commit it anywhere):
openssl rand -hex 32
```

**Blast radius:** creates one data dir on your disk; prints a secret to your
terminal. No service change yet. **Undo:** `sudo rm -rf <DISK_MOUNT>/story-store`
(this deletes the story cache — the app degrades to its seed bank, no outage).

## 5. systemd unit (binds to localhost only)

Create `/etc/systemd/system/story-store.service`:

```ini
[Unit]
Description=story-store service (My Horror Diary v2)
After=network.target

[Service]
User=storysvc
WorkingDirectory=/opt/story-store/app
Environment=DB_PATH=<DISK_MOUNT>/story-store/story_store.db
Environment=STORY_STORE_KEY=<PASTE_THE_openssl_KEY_HERE>
ExecStart=/opt/story-store/venv/bin/uvicorn story_store.app:app --host 127.0.0.1 --port 8099
Restart=on-failure
# hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=<DISK_MOUNT>/story-store

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now story-store
systemctl status story-store --no-pager
curl -s http://127.0.0.1:8099/health   # expect {"status":"ok"}
```

**Blast radius:** registers and starts a service listening on `127.0.0.1:8099`
**only** (not reachable from the internet yet — that is deliberate). `--host
127.0.0.1` is the control that keeps it off the open internet; do not change it to
`0.0.0.0`. **Undo:** `sudo systemctl disable --now story-store && sudo rm
/etc/systemd/system/story-store.service && sudo systemctl daemon-reload`.

## 6. Reverse proxy for HTTPS — pick ONE (`<PROXY>`)

The service MUST sit behind HTTPS: the shared key is sent in a header, and a key
sent over plain HTTP is a leaked key. The proxy terminates TLS and forwards to
localhost.

### Option A — nginx

Add to your server block for `<HOSTNAME>` (you must already have a TLS cert, e.g.
via certbot):

```nginx
location / {
    proxy_pass http://127.0.0.1:8099;
    proxy_set_header Host $host;
    client_max_body_size 1m;   # matches the service's own body cap
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

**Blast radius:** routes `<HOSTNAME>` traffic to the local service. `nginx -t`
validates before reload, so a bad config will not take nginx down. **Undo:** remove
the `location /` block and `sudo systemctl reload nginx`.

### Option B — caddy

Add to your `Caddyfile`:

```caddy
<HOSTNAME> {
    reverse_proxy 127.0.0.1:8099
    request_body {
        max_size 1MB
    }
}
```

```bash
sudo systemctl reload caddy
```

**Blast radius:** Caddy auto-provisions a TLS cert for `<HOSTNAME>` and proxies to
localhost. **Undo:** remove the block and reload caddy.

> If neither nginx nor caddy is installed, do not expose the service directly.
> Tell me which proxy you want and I will tighten this block.

## 7. Daily DB backup (cron)

Backs up the SQLite file once a day, keeping the last 7 copies.

Create `/opt/story-store/backup.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
SRC="<DISK_MOUNT>/story-store/story_store.db"
DEST="<DISK_MOUNT>/story-store/backups"
mkdir -p "$DEST"
# consistent copy even while the service is running:
sqlite3 "$SRC" ".backup '$DEST/story_store.$(date +%F).db'"
# keep only the 7 most recent
ls -1t "$DEST"/story_store.*.db | tail -n +8 | xargs -r rm --
```

```bash
sudo chmod +x /opt/story-store/backup.sh
sudo chown storysvc:storysvc /opt/story-store/backup.sh
# run daily at 03:30 as the service user:
echo '30 3 * * * storysvc /opt/story-store/backup.sh' | sudo tee /etc/cron.d/story-store-backup
```

**Blast radius:** writes a dated DB copy under `<DISK_MOUNT>/story-store/backups`
daily and prunes to 7. Reads only; never deletes the live DB. **Undo:**
`sudo rm /etc/cron.d/story-store-backup /opt/story-store/backup.sh` and delete the
`backups/` dir if you want the copies gone.

## 8. Vercel project env vars (owner step — app side)

For the app to call this service, add these as **server-side** env vars in the
Vercel project (Project → Settings → Environment Variables). Do **not** prefix
either with `VITE_` — that would leak them into the browser bundle.

- `STORY_STORE_URL` = `https://<HOSTNAME>`
- `STORY_STORE_KEY` = the exact key from step 4

**Blast radius:** lets the deployed app reach the service. If either is wrong the
app simply falls back to its seed bank — no outage. **Undo:** remove both vars and
redeploy; the app degrades gracefully.

---

## Verify end to end (after all steps)

```bash
# from the box itself (localhost, no key needed for health):
curl -s http://127.0.0.1:8099/health

# from anywhere, through HTTPS, WITH the key (expect {"status":"ok"}):
curl -s https://<HOSTNAME>/health

# a bad/no key on an authed route must return 401:
curl -s -X POST https://<HOSTNAME>/stories/closest \
  -H 'content-type: application/json' \
  -d '{"embedding":[],"embedding_model":"x","intensity":3}'
# expect HTTP 401 {"error":"unauthorized"} (never a stack trace or a row)
```

If `/health` works but authed routes 401 with the right key, re-check that
`STORY_STORE_KEY` in the systemd unit matches the Vercel value **exactly**.
