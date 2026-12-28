# 架设自己的 Nikolane 服务器

[English](server.md) · [Deutsch](server.de.md) · **中文** · [使用说明](features.zh.md) · [返回 README](../README.zh.md)

**Nikolane 运行在你自己的电脑上，数据也只存在那里。** 这份指南从一台空电脑开始，带你完成安装、连接特斯拉、在手机上和外网打开，以及备份和更新。不需要编程经验，只要会把命令粘贴到终端里。

**目录：** [准备](#准备) · [选择打开方式](#选择打开方式) · [第一步：安装 Docker](#第一步安装-docker) · [第二步：安装 Nikolane](#第二步安装-nikolane) · [第三步：创建账号并连接特斯拉](#第三步创建账号并连接特斯拉) · [让它一直运行](#让它一直运行) · [在家里的其他设备上打开](#在家里的其他设备上打开) · [从外网打开](#从外网打开) · [修改设置](#修改设置) · [备份与恢复](#备份与恢复) · [更新](#更新) · [遇到问题](#遇到问题) · [安全检查](#安全检查) · [停止和卸载](#停止和卸载)

## 准备

| 需要 | 说明 |
|---|---|
| 一台一直开着的电脑 | Mac、Linux 电脑、Windows 电脑、小主机或租用的服务器都可以，Intel、AMD 和 ARM 处理器都支持。留出约 1 GB 可用内存和几 GB 硬盘空间 |
| Docker 和 Compose 第 2 版 | 免费安装，见[第一步](#第一步安装-docker) |
| 能访问特斯拉的网络 | 只需要能上网。不从外网打开时，路由器上什么都不用改 |
| 特斯拉账号 | 连接时登录一次 |
| Nikolane 的文件 | 从 [GitHub 上的最新版本](https://github.com/NoneAI-Net/nikolane/releases/latest)获取，见[第二步](#第二步安装-nikolane) |

> Nikolane 停止期间的行程，事后只能知道里程和电量变化。所以请选一台不会经常关机的电脑，笔记本电脑不太合适。

## 选择打开方式

安装脚本会问你想怎样打开 Nikolane。先想好，以后也可以改。

| 你想在哪里打开 | 需要 | 加密 |
|---|---|---|
| 只在这台电脑上 | 什么都不用 | 不经过网络 |
| [家里的手机和电脑](#在家里的其他设备上打开) | 这台电脑的局域网地址 | 没有 |
| [外面，只有自己的设备](#用-vpn) | VPN，例如 WireGuard 或 Tailscale | 由 VPN 加密 |
| [任何地方，包括车里的浏览器](#用-cloudflare-tunnel) | 一个域名，加上 Cloudflare Tunnel 或反向代理 | HTTPS |

不确定的话，先选只在这台电脑上打开，一切正常后再扩大范围。

## 第一步：安装 Docker

### macOS

安装 [Docker Desktop](https://docs.docker.com/desktop/)，打开它，等到它显示正在运行。之后的命令都在“终端”里运行。

### Windows

1. 安装 WSL 2 和一个 Linux 系统，例如 Ubuntu：在管理员 PowerShell 里运行 `wsl --install`，然后重启电脑。
2. 安装 [Docker Desktop](https://docs.docker.com/desktop/)，在它的设置里为这个 Linux 系统打开 WSL 集成。
3. 之后的命令都在 Ubuntu 的窗口里运行，Nikolane 的文件也放在 Ubuntu 自己的用户文件夹里，不要放在 `/mnt/c` 下面。

### Linux

按照[官方步骤](https://docs.docker.com/engine/install/)为你的系统安装 Docker Engine 和 Compose 插件。然后允许自己的用户使用 Docker，退出并重新登录：

    sudo usermod -aG docker $USER

这个组的成员实际上拥有这台电脑的管理员权限，只加入自己的用户。

### 检查

下面两条命令都没有报错，就可以继续：

    docker info
    docker compose version

## 第二步：安装 Nikolane

打开 [GitHub 上的最新版本](https://github.com/NoneAI-Net/nikolane/releases/latest)，在 *Assets* 下面下载 **Source code (zip)** 并解压。也可以用 git 获取，以后更新更方便：

    git clone https://github.com/NoneAI-Net/nikolane.git

在终端里进入 Nikolane 的文件夹，也就是有 `install.sh` 的那个，然后运行：

    ./install.sh

脚本用系统的语言提问。直接按回车，就采用方括号里的建议值：

| 问题 | 怎样回答 |
|---|---|
| 时区 | 通常建议值就是对的，例如 `Europe/Berlin` 或 `Asia/Shanghai` |
| Nikolane 的端口 | 用建议的 `14080`。已被占用时，脚本会建议下一个空闲端口 |
| 要让家里的其他设备打开吗 | 只在这台电脑上用就回车；要在手机上打开就输入 `y`，再确认这台电脑的地址 |
| 从外网打开的域名 | 不需要就留空。需要时只填域名，例如 `car.example.com`，不要带 `https://` |
| 前面用的是什么 | 只在填了域名时出现：`cloudflare` 或 `proxy`，见[从外网打开](#从外网打开) |

第一次启动需要几分钟。完成后，脚本会显示可以打开的网址和一个**设置码**，下一步要用。

> 只想换一种提问语言时，用 `./install.sh --lang zh`（也可以是 `en` 或 `de`）。

不想回答问题，也可以一次写好全部设置：

    TIMEZONE=Europe/Berlin LAN_HOSTS=192.168.1.20 ./install.sh --yes

## 第三步：创建账号并连接特斯拉

在浏览器里打开脚本显示的网址，通常是 http://localhost:14080 。

![首次设置：输入设置码，创建管理员账号](images/zh/setup.jpg)

1. **账号**：输入设置码，选一个用户名和密码。这是管理员账号。以后要从外网打开时，请用长密码。
2. **选项**：语言、外观、单位和货币，以后都能改。
3. **特斯拉**：选择账号地区，阅读风险说明并确认，然后点 **连接特斯拉**。
4. **完成**：填写新车时的电池容量，以后填也可以。

![首次设置：选择数据来源并连接特斯拉](images/zh/setup-source.jpg)

**登录特斯拉时**，Nikolane 会显示一行命令。把它粘贴到你**正在使用的电脑**的终端里运行，不必是服务器那台。然后在特斯拉自己的页面登录，并允许浏览器打开“Nikolane Sign-in”，网页会自动完成连接。请在十分钟内做完，超时就重新开始。

这一步需要电脑，手机上做不了，并且只应在服务器本机或通过加密连接进行。服务器没有屏幕时，在另一台电脑上运行下面的命令，用户名和地址换成你自己的。保持窗口打开，再在那台电脑上打开 http://localhost:14080 ：

    ssh -L 14080:localhost:14080 anna@192.168.1.20

已经设置好[外网访问](#从外网打开)的话，直接用 `https://` 开头的网址也可以。

> Owner API 是特斯拉自己的手机 App 使用的接口，特斯拉不支持其他应用使用它，可能随时失效或受到限制。令牌可能允许他人控制你的车，请只在自己的 Nikolane 里连接。风险由你自己承担。

车辆休眠时不会被唤醒，所以第一批数据可能要等到车醒来。开一圈，回来就能看到第一条行程。之后怎样使用，见[使用说明](features.zh.md)。

## 让它一直运行

Nikolane 会随 Docker 自动启动，你只要保证电脑和 Docker 都开着：

- **macOS**：在 Docker Desktop 的设置里打开“登录时启动”，在系统设置里关闭自动睡眠。电脑重启后，要登录一次，Docker 才会启动。
- **Windows**：同样让 Docker Desktop 在登录时启动，并在电源设置里关闭睡眠。
- **Linux**：运行 `sudo systemctl enable docker`，开机就会启动，不需要登录。

重启一次电脑，再打开 Nikolane，确认它自己回来了。

## 在家里的其他设备上打开

安装时回答了 `y`，就已经设置好了：在同一网络的手机上打开脚本显示的网址，例如 `http://192.168.1.20:14080`。以后再打开这个功能，把 `.env` 里的这两行改成下面这样，数字换成这台电脑的地址，然后重新运行 `./install.sh`：

    APP_BIND=0.0.0.0
    LAN_HOSTS=192.168.1.20

- 在路由器里给这台电脑一个固定地址，不然地址一变，网址就打不开了。
- 有几个地址或名称时，用逗号分开，例如 `192.168.1.20,nikolane.local`。没有写在这里的地址会被拒绝。
- **Windows**：脚本在 WSL 里看到的是 WSL 内部的地址。请填写 Windows 自己的地址，在 PowerShell 里用 `ipconfig` 查看。防火墙询问时，只允许专用网络。
- 连接没有加密，密码也是明文传输，而且屏幕常亮不可用。只在你信任的网络里使用。
- 在 Linux 上，Docker 会绕过 ufw 之类的防火墙直接打开端口。租用的服务器有公网地址，不要在上面这样设置，请用下面的方法。

## 从外网打开

**不要在路由器上直接转发 14080 端口**，那样没有加密。下面的方法任选一种。

### 用 VPN

只有你自己的设备需要打开时，这是最简单也最封闭的方法，不需要域名。在服务器和手机上安装 WireGuard 或 Tailscale，然后像[家里的其他设备](#在家里的其他设备上打开)那样设置，把服务器在 VPN 里的地址也写进 `LAN_HOSTS`。车里的浏览器用不了这种方法。

### 用 Cloudflare Tunnel

不需要公网地址，也不用改路由器。域名必须由 Cloudflare 管理。

1. 安装时填写域名，并选择 `cloudflare`。已经装好的，把 `.env` 里的两行改成 `PUBLIC_HOST=car.example.com` 和 `PROXY=cloudflare`，再运行 `./install.sh`。
2. 在 Cloudflare 的控制台打开 **Networking → Tunnels**，新建一个 Tunnel，把显示的安装命令粘贴到运行 Nikolane 的电脑上。
3. 在这个 Tunnel 的 **Routes** 里添加 **Published application**：填写同一个域名，Service URL 写 `http://localhost:14080`。
4. 打开 `https://car.example.com`，看到登录页面就完成了。

菜单名称可能会变，以 [Cloudflare 的说明](https://developers.cloudflare.com/tunnel/get-started/)为准。加密连接在 Cloudflare 那里解开再转发，所以 Cloudflare 在技术上能看到传输的内容。

### 用自己的反向代理

适合有公网地址的服务器，或者能在路由器上转发 80 和 443 端口的家庭网络。先让域名指向你的公网地址，并设置 `PUBLIC_HOST=car.example.com` 和 `PROXY=proxy`。

最省事的是 [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy)，它会自动申请并更新证书。把它装在同一台电脑上，`Caddyfile` 只要三行：

    car.example.com {
        reverse_proxy 127.0.0.1:14080
    }

已经在用 nginx，而且有证书的话，在它的 `server` 里加上：

    location / {
        proxy_pass http://127.0.0.1:14080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 1h;
        client_max_body_size 32m;
    }

其他代理也要做到同样的事：保留 `Host`，设置 `X-Forwarded-Proto`，并把访客地址追加到 `X-Forwarded-For`。`PROXY` 必须和实际情况一致，因为登录失败的次数是按代理报告的地址计算的。

## 修改设置

设置都在 Nikolane 文件夹里的 `.env` 文件中。这是隐藏文件，用文本编辑器打开，例如 `nano .env`。改完后重新运行 `./install.sh`，它不会再提问，数据也会保留。

| 名称 | 作用 |
|---|---|
| `TIMEZONE` | 浏览器没有提供时区时使用，也用于备份的文件名 |
| `APP_PORT` | 这台电脑上的端口，通常是 `14080` |
| `APP_BIND` | `127.0.0.1` 只有这台电脑能打开，`0.0.0.0` 其他设备也能打开 |
| `LAN_HOSTS` | 在家庭网络里打开时使用的地址和名称 |
| `PUBLIC_HOST` | 从外网打开时使用的域名，只能用 HTTPS |
| `PROXY` | 前面是 `cloudflare` 还是 `proxy` |
| `API_SANDBOX` | API 文档里的试用沙盒：`on`、`public` 或 `off` |
| `ROUTER_URL` | 自己的 OSRM 路线服务，留空则使用公共服务 |

货币、电价、地图和特斯拉连接不在这里，在网页的 **设置** 里修改。

## 备份与恢复

应用不会自动备份。备份里有全部行程、地点和账号，但没有特斯拉连接。

### 备份

在网页的 **数据库 → 备份与恢复** 里点 **立即备份**，再下载文件。也可以在 Nikolane 的文件夹里运行：

    scripts/backup.sh

文件保存在 `backups/` 里。请把它复制到另一台设备上，硬盘坏了才不会一起丢失。备份里有你去过的每个地方，请妥善保管。

在 Linux 上可以每天自动备份：运行 `crontab -e`，加上这一行，路径换成你自己的。旧备份不会自动删除，请偶尔清理。

    0 3 * * * cd /home/anna/nikolane && scripts/backup.sh

### 恢复，或换一台电脑

最简单的方法是在网页的 **数据库 → 备份与恢复** 里选择备份文件。换电脑时，先在新电脑上完成第一步和第二步，创建一个账号，再这样恢复，最后重新连接特斯拉。确认新电脑正常后，停掉旧的那台。

也可以用命令恢复 `scripts/backup.sh` 生成的文件。这会**覆盖当前的全部数据**：

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<文件>-app.tar.gz
    docker compose up -d webapp

## 更新

先备份，并保留正在运行的版本：

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous

然后获取新文件：用 git 的话运行 `git pull`；用 ZIP 的话，下载[最新版本](https://github.com/NoneAI-Net/nikolane/releases/latest)，把新文件解压到同一个文件夹，保留 `.env` 和 `backups/`。最后启动新版本，中断约 10 秒：

    docker compose up -d --build --wait webapp

如果新版本有问题，可以退回去。`nikolane:2.0.0` 要换成 `docker-compose.yml` 里 `image:` 后面的名称：

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

## 遇到问题

先看状态和日志，大多数原因都写在里面。以下命令都在 Nikolane 的文件夹里运行：

    docker compose ps
    docker compose logs --tail 50 webapp

| 现象 | 解决方法 |
|---|---|
| `permission denied`，无法运行 `install.sh` | 改用 `bash install.sh` |
| 脚本说 Docker 没有运行，或没有权限 | 启动 Docker Desktop；在 Linux 上检查 `docker` 用户组，然后重新登录 |
| 找不到设置码 | 运行 `docker compose exec webapp node setup-code.js` |
| 网页显示 `unknown host` | 你打开的地址或域名没有登记。把它写进 `LAN_HOSTS` 或 `PUBLIC_HOST`，再运行 `./install.sh` |
| 手机打不开，电脑可以 | 检查 `APP_BIND=0.0.0.0`、电脑的地址是否变了、是否在同一个网络，以及防火墙 |
| 域名一直重复跳转，或显示 `https only` | 代理没有发送 `X-Forwarded-Proto: https` |
| 登录被暂停 | 同一地址 15 分钟内失败十次就会暂停，等 15 分钟再试 |
| 忘记密码 | 运行 `docker compose exec webapp node reset-password.js <用户名>`，会显示一个新密码 |
| 显示“特斯拉没有响应” | 检查服务器能否上网，会自动重试 |
| 显示“特斯拉登录已失效” | 在 **设置 → 特斯拉连接** 里重新登录 |
| 已连接，但没有数据 | 车可能在休眠，等它醒来或开一圈 |

## 安全检查

- 能从外网打开时，每个账号都用长密码，尤其是管理员。
- 只通过 HTTPS 或 VPN 从外面打开，路由器上没有转发 14080 端口。
- 每个用户都能看到车辆的全部数据，包括它在哪里。只给信任的人创建账号。
- `backups/` 和 Docker 的存储卷里有你去过的所有地方，存储卷里还有特斯拉令牌。不要把它们交给别人。
- 定期更新 Nikolane、Docker 和操作系统。
- 怀疑令牌泄露时，在特斯拉账号的第三方应用设置里撤销访问，然后重新连接。

## 停止和卸载

暂时停止，数据会保留。用 `docker compose up -d` 重新启动：

    docker compose stop

删除 Nikolane 和**全部数据**，包括所有行程、账号和特斯拉连接。此操作无法撤销，请先把备份保存到别处：

    docker compose down -v
    rm .env

之后可以删除文件夹，并在特斯拉账号的第三方应用设置里撤销访问。
