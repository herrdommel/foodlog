# Deployment and operations

This guide covers running Foodlog I/O on your own server. The setup is: the backend runs in Docker, the frontend is a static build served by the nginx of the host, MariaDB runs on the host.

```
Browser --TLS--> nginx (host) --/--> static frontend (releases/<version>, symlink "current")
                           \--/api--> 127.0.0.1:3000 --> backend container --TCP--> MariaDB (host)
```

Nothing in this repository contains server addresses, passwords or personal data. You provide those on the server and in GitHub (see below).

## 1. Prerequisites on the server

- Docker with the compose plugin; the deploy user is in the `docker` group.
- nginx (with Plesk: managed through the subdomain settings) and a TLS certificate for the subdomain.
- MariaDB 12.3.
- Optional but recommended: [age](https://age-encryption.org) for encrypted backups.

Directories (adjust the paths, they are configurable in GitHub):

```sh
sudo mkdir -p /opt/foodlog/incoming /opt/foodlog/legal /var/www/foodlog/releases
sudo chown -R deploy:deploy /opt/foodlog /var/www/foodlog
```

## 2. Database

1. Choose a private Docker subnet that is unused on the server, for example a `/24` inside `172.16.0.0/12`. It becomes `FOODLOG_SUBNET`. The database user is restricted to it, so the backend is the only client that can log in.
2. Copy `deploy/setup-database.sql.example`, replace the placeholders and run it as a MariaDB administrator. The user needs schema rights on the `foodlog` database only (the migrations create and alter tables).
3. MariaDB must listen on an address the container can reach and must **not** be reachable from outside:
   - The container reaches the host through the gateway of its network, which is the first address of `FOODLOG_SUBNET` (for `x.y.z.0/24` that is `x.y.z.1`). Use it as the host in `DATABASE_URL`.
   - Set `bind-address` so MariaDB also listens on that address (or on `0.0.0.0`) and **block port 3306 in the firewall for everything except the Docker subnet**. In Plesk, the setting "Allow remote connections from" for MariaDB only changes user permissions. Whether MariaDB listens on the gateway address is set in the server configuration of MariaDB.
   - The host firewall must allow traffic from `FOODLOG_SUBNET` to port 3306 of the host.
4. Check from the host with `docker run --rm --network <network> mariadb mariadb -h <gateway> -u foodlog -p` after the first compose start, or simply look at the backend log: the migration step fails with a connection error if something is wrong.

> The network path between container and MariaDB depends on your server. I could not test it. If the migration cannot connect, check in this order: user host pattern matches the subnet, `bind-address`, firewall.

## 3. Configuration on the server

Copy `deploy/env.production.example` to `/opt/foodlog/.env.production` (mode `600`) and fill it in:

- `FOODLOG_SUBNET`, `FOODLOG_PORT`, `DATABASE_URL`: see above.
- `API_KEY_ENCRYPTION_KEY`: `openssl rand -base64 32`. **Back it up separately from the database.** Without it the stored AI keys and the secrets of authenticator apps are unreadable: users have to enter their AI keys again and sign in with a recovery code or ask an administrator to reset their second factor. To rotate it, put the new key in `API_KEY_ENCRYPTION_KEY`, the old one in `API_KEY_ENCRYPTION_KEY_PREVIOUS`, restart, and ask users to re-save their keys over time (new values are written with the new key).
- SMTP settings for verification and reset mails. The sender must be allowed to send for your domain (SPF/DKIM).
- `CONTACT_TO`: the mailbox that receives messages from the contact form (`/contact`). The imprint should link to the form. The messages are not stored in the app, so the mailbox is where they live (mention that in the privacy text).
- Optional: Google sign-in. In the Google Cloud console create an OAuth client (web application) with the redirect URI `https://<your-domain>/api/auth/google/callback` and enter client id and secret.

Optional: `OPEN_FOOD_FACTS_URL` (default `https://world.openfoodfacts.org`) for the barcode lookup. The backend needs outgoing HTTPS access to it, and to the AI providers if you enable them. Only the barcode number leaves the server.

The AI mock provider (`AI_MOCK_PROVIDER`) is for development only and the backend refuses to start with it in production.

## 4. Legal pages

Copy the templates from `docs/legal-templates` to `/opt/foodlog/legal`, fill in the placeholders and have them reviewed (see the README in that directory). The directory is mounted read-only into the container and read on every request, so changes need no restart.

## 5. nginx

Use `deploy/nginx.conf.example` as a base. The document root is `/var/www/foodlog/current` (a symlink that the deploy script switches), `/api/` is proxied to `127.0.0.1:<FOODLOG_PORT>`. With Plesk, set the document root of the subdomain and put the `location` blocks and `add_header` lines into "Additional nginx directives".

Two things in the example are deliberate. The security headers (HSTS, CSP, frame and referrer policies) are set once on the server block; do not add `add_header` inside a `location`, because nginx then stops inheriting the server-level headers for that location (use `expires` for caching). And `proxy_read_timeout` (150 s) must stay above the 100 s timeout the backend uses for AI requests, otherwise the browser sees a 504 while the request still runs. `bash deploy/test/nginx.sh` starts nginx with the example and checks the headers on a page, an SPA route, an asset and the API.

The `Permissions-Policy` in the example allows the camera for the app itself (`camera=(self)`), which the barcode scanner needs; the live camera also needs HTTPS. Without it the scanner offers a photo of the barcode instead.

The backend trusts `X-Forwarded-For` in production and rate limits by the first entry, so it must only be reachable through nginx, and nginx must **replace** the header with `$remote_addr`. With `$proxy_add_x_forwarded_for` a client could send its own first entry and bypass every rate limit; `deploy/test/nginx.sh` checks this. With Plesk, make sure no other directive appends to the header. The compose file publishes the port on `127.0.0.1` only. Keep it that way.

## 6. GitHub setup

Repository settings:

- Actions: allow GitHub Actions to create pull requests (needed by release-please).
- Security: enable Dependabot alerts, secret scanning with push protection and private vulnerability reporting.
- After the first release is published, set the visibility of the `foodlog-backend` package in ghcr to public so the server can pull it without a token.

Environment `production` (Settings, Environments). Optionally add required reviewers if deployments should need approval.

| Kind     | Name                 | Value                                                                           |
| -------- | -------------------- | ------------------------------------------------------------------------------- |
| Secret   | `DEPLOY_SSH_KEY`     | private key of the deploy user (a dedicated key, no passphrase)                 |
| Secret   | `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan -p <port> <host>` after you checked the fingerprint      |
| Secret   | `DEPLOY_HOST`        | host name of the server                                                         |
| Secret   | `DEPLOY_PATH`        | directory of the Compose project, for example `/opt/foodlog`                    |
| Secret   | `WEB_ROOT`           | for example `/var/www/foodlog` (contains `releases/` and the `current` symlink) |
| Variable | `DEPLOY_USER`        | deploy user                                                                     |
| Variable | `DEPLOY_PORT`        | SSH port, default `22`                                                          |
| Variable | `APP_URL`            | `https://<your-domain>`, used for the final health check                        |

The workflow log of a public repository is readable by every signed-in GitHub user, and GitHub prints the job environment at every step. That is why host and paths are secrets, which GitHub masks. `DEPLOY_USER` and `DEPLOY_PORT` stay variables on purpose: masked, a short value such as `22` or `deploy` would blank out every occurrence in timestamps and job names.

Repository variable `AUTO_DEPLOY`: set to `false` to stop automatic deployments after a release. Manual deployments stay possible.

**First release.** A newly published ghcr package may start as private. If the first automatic deployment would run before you made it public, it fails at the image check and at the pull on the server. Safest sequence: set the repository variable `AUTO_DEPLOY` to `false`, merge the first release pull request, open the package in GitHub (Packages, `foodlog-backend`, Package settings) and set the visibility to public, start the deployment manually, then delete the variable. Check GitHub's current rules for package visibility if the option is not offered.

Hardening: create a deploy user without sudo, only in the `docker` group, and restrict the key to the server where it is used. The deploy script only runs `docker compose` in `DEPLOY_PATH` and writes to `WEB_ROOT`.

## 7. Release and deployment flow

1. Merge pull requests with Conventional Commit titles (`feat:`, `fix:`, ...).
2. release-please keeps a release pull request open with changelog and version. Merging it creates the tag and the GitHub release.
3. The release workflow builds the multi-arch image (`1.2.3`, `1.2`, `1`, `latest`) and attaches the frontend build to the release.
4. Unless `AUTO_DEPLOY` is `false`, the deploy workflow runs next. It can also be started manually (Actions, Deploy, "Run workflow") with a version, which is also how you roll forward or back to a specific release.

What the deploy script does on the server (`deploy/deploy.sh`):

1. Pull the image of the version.
2. Run the database migrations with the new image (the running backend keeps serving).
3. Start the new backend and wait until `/api/health` answers.
4. Only then switch the `current` symlink to the new frontend (atomic).
5. If the new backend is not healthy within 60 seconds, the previous version is started again and the frontend is not switched.

Old releases are removed, the newest three versions are kept.

**Plesk.** Plesk may require the document root of a subdomain to live inside its subscription directory and can enforce `disable_symlinks if_not_owner`. If the `current` symlink is refused, put `WEB_ROOT` inside the vhost directory and make sure the symlink and its target belong to the same owner. Plesk keeps the vhost directories closed to other users (for example mode `710`, owner the subscription user, group `psaserv`), so the deploy user cannot even reach `WEB_ROOT` and `mkdir` fails with "Permission denied". Allow it to pass through the directories on the way, without reading them: `sudo setfacl -m u:<deploy-user>:x /var/www/vhosts/<domain> /var/www/vhosts/<domain>/<subdomain>`, and let the deploy user own `WEB_ROOT`. Check with `sudo -u <deploy-user> namei -l <WEB_ROOT>/releases`. A permission repair in Plesk may remove the ACL again, repeat the command in that case. This setup worked with release 1.0.0.

**Migrations are not rolled back.** To keep a rollback possible, migrations must work with the previous version of the code too: add columns and tables first, stop using old columns in one release and drop them in a later one (expand, then contract). To go back after a bad release, deploy the previous version manually. If a migration itself broke data, restore from a backup (section 8).

## 8. First start

On the first deployment the workflow creates the files and starts everything. Then create the first administrator (the password comes from stdin, so it does not end up in the shell history):

```sh
cd /opt/foodlog
export FOODLOG_VERSION=$(cat .current-version)
read -rs -p "Password: " PW; echo
printf '%s' "$PW" | docker compose --env-file .env.production -f compose.yml run --rm -T backend \
  node dist/cli/create-admin.js you@example.com "Your Name"
```

The administrator needs a second factor before the admin area opens: sign in, open the profile and set up an authenticator app or a passkey. Passkeys need HTTPS on your real domain (the backend derives the relying party ID from `APP_URL`), and they stop working if the domain changes, so keep the authenticator app or recovery codes as a fallback.

Public registration is off by default. Invite people from the admin area (Administration, Invitations), or switch public registration on in the settings. Invitation links can also be created on the server with `node dist/cli/create-invite.js`.

## 9. Backups

`deploy/backup.sh` writes an encrypted, compressed dump and removes old ones. It uses `mariadb-dump` (or `mysqldump` if that is all that is installed) and gives the password to it through a private temporary option file. Create a database user with read-only rights for it, and generate an age key pair on a different machine (`age-keygen`); only the public key goes to the server.

```sh
DB_HOST=<gateway-or-socket-host> DB_NAME=foodlog DB_USER=<backup-user> DB_PASSWORD=<...> \
BACKUP_DIR=/var/backups/foodlog AGE_RECIPIENT=<age public key> KEEP_DAYS=30 \
  /opt/foodlog/backup.sh
```

Run it daily from cron or a systemd timer, and keep a copy on another machine (see below). The backup retention is part of your privacy policy: deleted accounts stay in backups until they expire, on every copy. Test a restore once:

```sh
age -d -i key.txt foodlog-<date>.sql.gz.age | gunzip | mariadb -h <host> -u <user> -p <database>
```

### Copy the backups to another machine

A backup on the server alone does not survive the loss of the server. The files are encrypted with age, so the machine that stores the copy does not have to be trusted: it never needs the private key. The example uses a Raspberry Pi (Raspberry Pi OS) that pulls the files with `rsync` over SSH and a systemd timer. Pulling means the server holds no credentials for the other machine.

**On the server.** The backup files are readable only by the user that runs `backup.sh` (`umask 077`). Give the pulling machine its own SSH key and restrict it to read-only access to the backup directory with `rrsync`, which ships with the `rsync` package (check with `command -v rrsync`). Add one line to `~/.ssh/authorized_keys` of that user, with the public key of the pulling machine:

```
restrict,command="rrsync -ro /var/backups/foodlog" ssh-ed25519 AAAA... foodlog-backup-pull
```

**On the Raspberry Pi.** Install the tools, create the key (without a passphrase, the timer has to run unattended; the server side restriction is what limits it) and save the host key of the server after checking its fingerprint:

```sh
sudo apt install rsync
ssh-keygen -t ed25519 -f ~/.ssh/foodlog-backup-pull -N "" -C foodlog-backup-pull
ssh-keyscan -t ed25519 <server> >> ~/.ssh/known_hosts
sudo install -d -o "$USER" -g "$USER" -m 700 /srv/foodlog-backups
```

Create `/usr/local/bin/foodlog-backup-pull` (mode `755`):

```sh
#!/usr/bin/env bash
set -euo pipefail

remote="<deploy-user>@<server>"
key="$HOME/.ssh/foodlog-backup-pull"
dest=/srv/foodlog-backups
keep_days=30
max_age_hours=48

rsync -a --ignore-existing \
  -e "ssh -i $key -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes" \
  --include='foodlog-*.sql.gz.age' --exclude='*' \
  "$remote:/" "$dest/"

find "$dest" -maxdepth 1 -name 'foodlog-*.sql.gz.age' -mtime "+$keep_days" -delete

recent="$(find "$dest" -maxdepth 1 -name 'foodlog-*.sql.gz.age' -mmin "-$((max_age_hours * 60))" | head -n 1)"
if [[ -z "$recent" ]]; then
  echo "no backup newer than $max_age_hours hours, the backup on the server may have stopped" >&2
  exit 1
fi
```

The script keeps the same retention as the server (`keep_days`, it uses the modification time that `rsync -a` preserves) and exits with an error when the newest file is older than two days. A failed run shows up as a failed unit (`systemctl --failed`, `journalctl -u foodlog-backup-pull`); hook that into a notification of your choice if you want to be told.

The timer. `Persistent=true` catches up after the Pi was switched off:

```sh
sudo tee /etc/systemd/system/foodlog-backup-pull.service >/dev/null <<EOF
[Unit]
Description=Pull the Foodlog backups
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=$USER
ExecStart=/usr/local/bin/foodlog-backup-pull
EOF
sudo tee /etc/systemd/system/foodlog-backup-pull.timer >/dev/null <<'EOF'
[Unit]
Description=Daily pull of the Foodlog backups

[Timer]
OnCalendar=*-*-* 05:00:00
RandomizedDelaySec=15min
Persistent=true

[Install]
WantedBy=timers.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now foodlog-backup-pull.timer
sudo systemctl start foodlog-backup-pull.service
```

Check the first run with `journalctl -u foodlog-backup-pull -n 20 --no-pager` and `ls -l /srv/foodlog-backups`, and restore from the copy on the Pi (not from the server) at least once with the command above.

Keep the retention on every copy identical to the one in the privacy policy. If you keep copies longer than the policy says, change the policy.

## 10. Scheduled jobs

The backend runs two jobs on its own timers, no cron needed.

### Retention

The backend removes data it no longer needs once a day (first run one minute after start): expired sessions and links, invited email addresses 7 days after an invitation was used or expired, invitations after 90 days, the administration log after 12 months, failed sign-in counters after a day, unfinished second-factor sign-ins and passkey challenges once they expire (5 minutes). You can run it by hand with `docker compose ... run --rm backend node dist/cli/retention.js`. The privacy policy template states these periods; keep both in sync.

### Email reminders

Once an hour (first run two minutes after start) the backend sends the opt-in email reminders (feature flag `email_reminders`). It needs no extra configuration beyond SMTP; switching the flag off globally stops it.

## 11. Operations

- Logs: `docker compose --env-file .env.production -f compose.yml logs -f backend` (JSON, rotated). Cookies and authorization headers are redacted.
- Health: `curl http://127.0.0.1:3000/api/health` on the server, `https://<domain>/api/health` from outside.
- Update the base image and dependencies through the Dependabot pull requests; every release is scanned for known vulnerabilities in CI and weekly.
- GDPR requests: users can export and delete their data in the profile. Administrators can deactivate accounts. A request to an administrator can be answered with the same functions.

## 12. What is not verified

The container to MariaDB path, the deploy workflow over SSH and the Plesk setup (document root, symlink, nginx directives) ran successfully with release 1.0.0. These parts are written and tested with stand-ins, but have not run against a real server:

- `backup.sh` on the real server and the pull to another machine (the logic of `backup.sh` is tested with stand-ins),
- live calls to Anthropic and OpenAI,
- the legal texts, which need a review before go-live.
