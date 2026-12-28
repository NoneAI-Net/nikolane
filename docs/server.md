# Set up your own Nikolane server

**English** · [Deutsch](server.de.md) · [中文](server.zh.md) · [Features](features.md) · [Back to the README](../README.md)

**Nikolane runs on your own computer, and that is the only place where your data is kept.** This guide starts with an empty computer and takes you through installing, connecting your Tesla, opening the app on your phone and from outside, backups and updates. You need no programming experience, only to paste commands into a terminal.

**Contents:** [What you need](#what-you-need) · [Choose how to open it](#choose-how-to-open-it) · [Step 1: install Docker](#step-1-install-docker) · [Step 2: install Nikolane](#step-2-install-nikolane) · [Step 3: create your account and connect Tesla](#step-3-create-your-account-and-connect-tesla) · [Keep it running](#keep-it-running) · [Open it on other devices at home](#open-it-on-other-devices-at-home) · [Open it from outside](#open-it-from-outside) · [Change settings](#change-settings) · [Back up and restore](#back-up-and-restore) · [Update](#update) · [When something goes wrong](#when-something-goes-wrong) · [Safety check](#safety-check) · [Stop and remove](#stop-and-remove)

## What you need

| You need | Notes |
|---|---|
| A computer that stays on | A Mac, a Linux or Windows computer, a mini PC or a rented server; Intel, AMD and ARM all work. Allow about 1 GB of free memory and a few GB of disk space |
| Docker with Compose version 2 | Free to install, see [step 1](#step-1-install-docker) |
| A network that reaches Tesla | An internet connection is enough. Unless you open the app from outside, nothing changes on your router |
| Your Tesla account | You sign in once when connecting |
| The files of Nikolane | From the [latest release on GitHub](https://github.com/NoneAI-Net/nikolane/releases/latest), see [step 2](#step-2-install-nikolane) |

> Of drives made while Nikolane is stopped, only the distance and the change of the battery are known afterwards. So choose a computer that is rarely switched off; a laptop is not a good choice.

## Choose how to open it

The installer asks how you want to open Nikolane. Decide beforehand; you can change it later.

| Where you want to open it | What it takes | Encrypted |
|---|---|---|
| Only on this computer | Nothing | Never crosses the network |
| [Phones and computers at home](#open-it-on-other-devices-at-home) | This computer's address in your network | No |
| [Outside, on your own devices only](#with-a-vpn) | A VPN such as WireGuard or Tailscale | By the VPN |
| [Anywhere, also in the car's browser](#with-cloudflare-tunnel) | A domain, with Cloudflare Tunnel or a reverse proxy | HTTPS |

If you are not sure, begin with this computer only and open it further once everything works.

## Step 1: install Docker

### macOS

Install [Docker Desktop](https://docs.docker.com/desktop/), open it and wait until it says that it is running. Run the commands that follow in Terminal.

### Windows

1. Install WSL 2 with a Linux system such as Ubuntu: run `wsl --install` in PowerShell as administrator, then restart the computer.
2. Install [Docker Desktop](https://docs.docker.com/desktop/) and switch on WSL integration for that Linux system in its settings.
3. Run the commands that follow in the Ubuntu window. Keep the files of Nikolane in Ubuntu's own home folder too, not under `/mnt/c`.

### Linux

Install Docker Engine and the Compose plugin by the [official steps](https://docs.docker.com/engine/install/) for your system. Then allow your user to use Docker, sign out and sign in again:

    sudo usermod -aG docker $USER

Members of this group have in effect administrator rights on the computer, so add only yourself.

### Check

If neither of these commands shows an error, go on:

    docker info
    docker compose version

## Step 2: install Nikolane

Open the [latest release on GitHub](https://github.com/NoneAI-Net/nikolane/releases/latest), download **Source code (zip)** under *Assets* and unpack it. Or get the files with git, which makes later updates easier:

    git clone https://github.com/NoneAI-Net/nikolane.git

In the terminal, go to the folder of Nikolane, the one with `install.sh`, and run:

    ./install.sh

The script asks in the language of your system. Press Enter to accept the suggestion in brackets:

| Question | How to answer |
|---|---|
| Time zone | The suggestion is usually right, for example `Europe/Berlin` or `Asia/Shanghai` |
| Port for Nikolane | Take the suggested `14080`. If it is in use, the script suggests the next free one |
| Open it from other devices at home? | Press Enter to use it on this computer only. To open it on your phone, enter `y` and confirm this computer's address |
| Public name | Leave it empty unless you need it. Otherwise enter only the name, for example `car.example.com`, without `https://` |
| What stands in front of it | Only asked if you entered a public name: `cloudflare` or `proxy`, see [Open it from outside](#open-it-from-outside) |

The first start takes a few minutes. Then the script shows the addresses you can open and a **setup code** for the next step.

> To be asked in another language, use `./install.sh --lang en` (or `de` or `zh`).

You can also give all the settings at once and be asked nothing:

    TIMEZONE=Europe/Berlin LAN_HOSTS=192.168.1.20 ./install.sh --yes

## Step 3: create your account and connect Tesla

Open the address the script showed in a browser, usually http://localhost:14080.

![First setup: enter the setup code and create the administrator's account](images/en/setup.jpg)

1. **Account:** enter the setup code and choose a user name and password. This is the administrator's account. Choose a long password if you will open the app from outside.
2. **Options:** language, appearance, units and currency. All of them can be changed later.
3. **Tesla:** choose the region of your account, read and confirm the risks, then click **Connect Tesla**.
4. **Finish:** enter the battery capacity when new, now or later.

![First setup: choose the source of the data and connect Tesla](images/en/setup-source.jpg)

**To sign in to Tesla,** Nikolane shows a command. Paste it into the terminal of the computer **you are using right now**, which need not be the server. Then sign in on Tesla's own page and allow the browser to open “Nikolane Sign-in”; the page completes the connection by itself. You have ten minutes; after that, start again.

This step needs a computer, not a phone, and should only be done on the server itself or over an encrypted connection. If the server has no screen, run this on another computer, with your own user name and address. Leave the window open and open http://localhost:14080 on that computer:

    ssh -L 14080:localhost:14080 anna@192.168.1.20

If [access from outside](#open-it-from-outside) is set up already, its `https://` address works just as well.

> The Owner API is the interface of Tesla's own phone app. Tesla does not support its use by other apps; it may stop or be restricted at any time. The token may allow others to control your car, so connect only in your own Nikolane. You bear the risk yourself.

A sleeping car is not woken, so the first data may arrive only when the car wakes up. Go for a drive, and the first trip will be waiting for you. The [feature guide](features.md) shows how to go on.

## Keep it running

Nikolane starts together with Docker. You only have to see to it that the computer and Docker are on:

- **macOS:** let Docker Desktop start when you sign in (in its settings) and switch off automatic sleep in the system settings. After a restart, Docker only starts once you have signed in.
- **Windows:** let Docker Desktop start when you sign in, too, and switch off sleep in the power settings.
- **Linux:** run `sudo systemctl enable docker`. It then starts with the computer, without anyone signing in.

Restart the computer once and open Nikolane to be sure that it comes back by itself.

## Open it on other devices at home

If you answered `y` during installation, this is already set up: on a phone in the same network, open the address the script showed, for example `http://192.168.1.20:14080`. To allow it later, change these two lines in `.env`, with the address of this computer, and run `./install.sh` again:

    APP_BIND=0.0.0.0
    LAN_HOSTS=192.168.1.20

- Give this computer a fixed address in your router. Otherwise the app cannot be opened any more when the address changes.
- Separate several addresses or names with commas, for example `192.168.1.20,nikolane.local`. Addresses that are not listed are refused.
- **Windows:** inside WSL the script sees WSL's internal address. Enter the address of Windows itself, which `ipconfig` shows in PowerShell. If the firewall asks, allow private networks only.
- The connection is not encrypted, passwords travel in plain text, and keeping the screen on is not possible. Use it only in a network you trust.
- On Linux, Docker opens the port past firewalls such as ufw. A rented server has a public address: do not use this setting there, but one of the ways below.

## Open it from outside

**Do not simply forward port 14080 on your router:** nothing would be encrypted. Choose one of these ways instead.

### With a VPN

The simplest and most private way if only your own devices need it, and no domain is needed. Install WireGuard or Tailscale on the server and on your phone. Then set up the app as for [other devices at home](#open-it-on-other-devices-at-home) and add the server's address in the VPN to `LAN_HOSTS`. This does not work in the car's browser.

### With Cloudflare Tunnel

Needs no public address and no change on the router. Your domain must be managed by Cloudflare.

1. Enter the public name during installation and choose `cloudflare`. If Nikolane is already installed, change the lines in `.env` to `PUBLIC_HOST=car.example.com` and `PROXY=cloudflare` and run `./install.sh`.
2. In Cloudflare's dashboard, open **Networking → Tunnels**, create a tunnel and paste the installation command it shows into the computer that runs Nikolane.
3. Under **Routes** of this tunnel, add a **Published application**: enter the same name, and `http://localhost:14080` as the Service URL.
4. Open `https://car.example.com`. When the sign-in page appears, you are done.

The names of the menus may change; [Cloudflare's own guide](https://developers.cloudflare.com/tunnel/get-started/) is up to date. The encryption ends at Cloudflare, which passes the data on, so Cloudflare could technically see it.

### With your own reverse proxy

For a server with a public address, or a home network whose router can forward ports 80 and 443. First let your domain point to your public address and set `PUBLIC_HOST=car.example.com` and `PROXY=proxy`.

The least work is [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy), which gets and renews the certificate by itself. Install it on the same computer; the `Caddyfile` has only three lines:

    car.example.com {
        reverse_proxy 127.0.0.1:14080
    }

If you already use nginx and have a certificate, add this to its `server`:

    location / {
        proxy_pass http://127.0.0.1:14080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 1h;
        client_max_body_size 32m;
    }

Any other proxy has to do the same: keep `Host`, set `X-Forwarded-Proto` and append the visitor's address to `X-Forwarded-For`. `PROXY` must say what you really use, because failed logins are counted by the address the proxy reports.

## Change settings

The settings are in the file `.env` in the folder of Nikolane. It is a hidden file; open it with a text editor, for example `nano .env`. Then run `./install.sh` again. It asks nothing this time, and your data stays.

| Name | What it does |
|---|---|
| `TIMEZONE` | Used when a browser names no time zone, and for the names of backups |
| `APP_PORT` | The port on this computer, usually `14080` |
| `APP_BIND` | `127.0.0.1`: only this computer can open it; `0.0.0.0`: other devices as well |
| `LAN_HOSTS` | The addresses and names used in your home network |
| `PUBLIC_HOST` | The name used from outside, with HTTPS only |
| `PROXY` | What stands in front: `cloudflare` or `proxy` |
| `API_SANDBOX` | The sandbox of the API documentation: `on`, `public` or `off` |
| `ROUTER_URL` | An OSRM route server of your own; empty for the public one |

Currency, prices, maps and the connection to Tesla are not here but in the **Settings** of the app.

## Back up and restore

The app makes no backups by itself. A backup holds all drives, places and accounts, but not the connection to Tesla.

### Back up

In the app, open **Database → Backup and restore**, make a backup and download the file. Or run this in the folder of Nikolane:

    scripts/backup.sh

The file is put into `backups/`. Copy it to another device, so that a broken disk does not take it along. It holds every place you have been, so keep it safe.

On Linux you can have a backup made every day: run `crontab -e` and add this line with your own path. Old backups are never deleted, so tidy up now and then.

    0 3 * * * cd /home/anna/nikolane && scripts/backup.sh

### Restore, or move to another computer

The easiest way is to choose the backup file under **Database → Backup and restore**. To move, first do steps 1 and 2 on the new computer and create an account, then restore, and finally connect to Tesla again. Once the new computer works, stop the old one.

Files made by `scripts/backup.sh` can also be restored with commands. This **replaces all current data**:

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<file>-app.tar.gz
    docker compose up -d webapp

## Update

First make a backup and keep the version that is running:

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous

Then get the new files: with git, run `git pull`; with a ZIP, download the [latest release](https://github.com/NoneAI-Net/nikolane/releases/latest), unpack it into the same folder and keep `.env` and `backups/`. Finally start the new version, which interrupts the app for about 10 seconds:

    docker compose up -d --build --wait webapp

If the new version causes trouble, you can go back. Replace `nikolane:2.0.0` with the name after `image:` in `docker-compose.yml`:

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

## When something goes wrong

Look at the state and the log first; they usually name the cause. Run all these commands in the folder of Nikolane:

    docker compose ps
    docker compose logs --tail 50 webapp

| What you see | What to do |
|---|---|
| `permission denied` when starting `install.sh` | Use `bash install.sh` |
| The script says that Docker is not running or that you may not use it | Start Docker Desktop; on Linux, check the group `docker` and sign in again |
| The setup code is lost | Run `docker compose exec webapp node setup-code.js` |
| The page says `unknown host` | The address or name you opened is not listed. Add it to `LAN_HOSTS` or `PUBLIC_HOST` and run `./install.sh` |
| It opens on the computer but not on the phone | Check `APP_BIND=0.0.0.0`, whether the computer's address has changed, whether both are in the same network, and the firewall |
| The public name redirects endlessly or says `https only` | The proxy does not send `X-Forwarded-Proto: https` |
| Signing in is blocked | Ten failures from one address within 15 minutes block it. Try again after 15 minutes |
| Password forgotten | Run `docker compose exec webapp node reset-password.js <name>`; it shows a new one |
| “Tesla does not answer” | Check the server's internet connection; it tries again by itself |
| “The sign-in to Tesla is no longer valid” | Sign in again under **Settings → Tesla connection** |
| Connected, but no data | The car may be asleep. Wait until it wakes up, or go for a drive |

## Safety check

- If the app can be opened from outside, every account has a long password, above all the administrator's.
- From outside it is opened only over HTTPS or a VPN, and port 14080 is not forwarded on the router.
- Every user sees all data of the car, including where it is. Create accounts only for people you trust.
- `backups/` and Docker's volume hold every place you have been, and the volume also holds the Tesla token. Give them to nobody.
- Update Nikolane, Docker and the operating system regularly.
- If the token may have got into the wrong hands, revoke access under third-party apps in your Tesla account and connect again.

## Stop and remove

Stop for a while and keep all data. `docker compose up -d` starts it again:

    docker compose stop

Remove Nikolane with **all its data**: every drive, the accounts and the connection to Tesla. This cannot be undone, so save a backup somewhere else first:

    docker compose down -v
    rm .env

Then you can delete the folder and revoke access under third-party apps in your Tesla account.
