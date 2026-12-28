# Nikolane

![Nikolane：特斯拉实时仪表盘与本地行车记录](docs/brand/nikolane/banners/readme-zh.png)

[English](README.md) · [Deutsch](README.de.md) · **中文**

**看清你的特斯拉电用在哪、花了多少钱、去过哪些地方，再亲手设计一块实时仪表盘。** Nikolane 是一个网页应用，适配手机、平板和电脑。它通过自己实现的接口直接从特斯拉读取车辆数据，并记录在你自己的电脑上。

“Tesla”及相关标识是 Tesla, Inc. 的商标。

**当前版本：2.0.0** · [更新记录](CHANGELOG.md)（英文）

![Cockpit：车速、功率、地图和能耗](docs/images/zh/cockpit.jpg)

<img src="docs/images/zh/routes.jpg" width="62%" alt="所有路线在一张地图上"> <img src="docs/images/zh/phone-cockpit.jpg" width="17%" alt="手机上的 Cockpit"> <img src="docs/images/zh/phone-charging.jpg" width="17%" alt="手机上的充电页面">

图中均为虚构数据。地图 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 贡献者。

## 独立实现的特斯拉数据接口

2.0 版的数据接口是为 Nikolane 从零编写的，直接连接特斯拉。不需要其他数据记录软件、数据库或消息服务，一个容器就能完成全部工作。两种连接方式使用同一个统一接口，首次设置时由你选择：

- **Owner API：** 现在就能使用，没有接口费用，也不需要公网服务器。**风险：** 特斯拉不支持其他应用使用它，可能随时限制或停用；所需的令牌可能允许他人控制你的车。[连接前请先阅读](#连接特斯拉)。
- **Fleet API：** 特斯拉为第三方应用提供的官方接口。架构已为它做好准备，**目前还不能选择**。

## 它能做什么

- **[实时 Cockpit](docs/features.zh.md#cockpit-实时仪表盘)**：车速、输出和动能回收、能耗、地图，以及到达时的电量
- **[自己设计](docs/features.zh.md#自己设计-cockpit)**：24 种组件、145 个样式，布局自动同步到你的所有设备
- **[行程](docs/features.zh.md#行程每一次出发都有记录)**：路线和车速曲线，还能把[所有路线放在一张地图上](docs/features.zh.md#统计把所有路线放在一张地图上)
- **[驻车](docs/features.zh.md#驻车电都去哪了)**：每个地点损耗了多少电，监视模式开了多久
- **[充电](docs/features.zh.md#充电每度电每分钱)**：按你的电价自动计算费用，附充电功率曲线
- **[数据库管理](docs/features.zh.md#数据库管理)**：浏览、查询、备份、恢复、导入导出
- **由你做主**：多用户，中文、英文和德语，公制或英制，浅色或深色，没有跟踪

**[查看全部功能、截图和使用说明 →](docs/features.zh.md)**

## 安装

没用过 Docker，或者想在手机上、外网打开？**[架设自己的 Nikolane 服务器](docs/server.zh.md)**会一步一步说明。简单来说：

需要 Docker 和 Compose，可用于 macOS、Linux 或 Windows（WSL），并留出约 1 GB 可用内存。在本文件夹里运行：

    ./install.sh

脚本会询问时区、端口和打开方式，然后启动应用，最后显示一个**设置码**。打开 http://localhost:14080 ，输入设置码并创建账号，后面的页面会引导你连接特斯拉。

**记录从连接成功时开始。** Nikolane 需要一直运行：错过的行程，事后只能知道里程和电量变化。

- 14080 端口已被占用时，脚本会建议下一个空闲端口。
- 忘了设置码：`docker compose exec webapp node setup-code.js`
- 设置保存在 `.env`，修改后重新运行 `./install.sh`。各项说明见 `.env.example`，选项见 `./install.sh --help`。

## 连接特斯拉

首次设置时，或以后在 *设置 → 特斯拉连接* 里，选择数据来源：

| | Owner API | Fleet API |
|---|---|---|
| 在 Nikolane 中 | 可用 | **暂未开放** |
| 特斯拉是否向第三方提供 | 否 | 是 |
| 需要 | 用特斯拉账号登录一次 | 特斯拉开发者应用、域名和公网服务器 |
| 费用 | 无 | 按用量收费，每月有一定抵扣 |

使用 Owner API：

1. 在电脑上打开 Nikolane，选择特斯拉账号的地区（中国大陆或其他地区），点“连接特斯拉”。
2. Nikolane 会显示一行适用于 macOS、Windows 或 Linux 的命令。把它粘贴到你正在使用的电脑的终端里运行，这台电脑不必是运行 Nikolane 的那台。
3. 在特斯拉的页面登录，并允许浏览器打开“Nikolane Sign-in”。之后会自动回到 Nikolane，连接完成。

这行命令从你自己的 Nikolane 获取一段简短的脚本，运行前可以先查看。特斯拉登录后会打开一个供其手机 App 使用的地址，脚本在最多十分钟内接收它并转给网页。脚本看不到密码和令牌，不需要管理员权限，结束时会自动删除。

另有两种方式：粘贴登录后的地址（前提是特斯拉仍提供该页面），或者输入已有的刷新令牌。

**请先阅读。** Owner API 是特斯拉自己的手机 App 使用的接口，特斯拉不支持其他应用使用它：它可能随时失效，特斯拉也可能限制访问。拿到令牌的人可能可以控制你的车，请像保管车钥匙一样保管它。使用风险由你自己承担。Nikolane 只读取数据，不发送控制命令，也不会唤醒车辆；车辆静止无事时会暂停询问，让它能够休眠。

你可以随时在特斯拉账号的第三方应用设置里撤销访问。

## 安全

- 刷新令牌加密保存在应用的存储卷里，不会再次显示，也不在任何备份里。密钥也在同一个存储卷里，所以能读取整个存储卷的人也能读出令牌。
- 只连接自己的 Nikolane，并且在本机或通过 HTTPS 操作，不要在别人的部署里连接。
- **从外网访问：** 在 14080 端口前面使用带 HTTPS 的 Cloudflare Tunnel（`PROXY=cloudflare`）或其他反向代理（`PROXY=proxy`），并设置 `PUBLIC_HOST`。其他代理必须保留 `Host`，设置 `X-Forwarded-Proto`，并把访客地址追加到 `X-Forwarded-For`。请按实际情况选择，因为登录失败次数是按它报告的地址计算的。
- **在家庭网络里访问：** 脚本可以通过普通 HTTP 向其他设备开放应用。这时密码以明文传输，屏幕常亮不可用，而且即使开着 ufw 之类的防火墙，Docker 也会打开端口。同一网络里如果有人还知道你的公网域名，就能绕过登录失败次数限制。不要在不信任的网络里使用。
- `docker compose down -v` 会删除所有数据。

## 地点、电价和电池

特斯拉不提供地址和电价。管理员可以在 *设置 → 地点与电价* 里给地点起名、填写电价；新车时的电池容量在 *设置 → 货币与电池* 里填写。*自动查询地址* 默认关闭；打开后，行程和驻车位置的坐标会发送给 OpenStreetMap 的 [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) 服务。

## 地图

地图图片由浏览器直接向服务商下载，所以服务商能看到你浏览的区域。可选 OpenStreetMap（默认）、OpenTopoMap、Google（需要自己的密钥）和 Esri（默认关闭，由管理员决定是否允许）。请自行遵守各服务商的条款。

车辆只提供目的地，不提供路线。管理员打开 *设置 → 地图 → 导航路线* 后，Cockpit 会画出前往目的地的道路：在有人打开 Cockpit、并且车内正在导航时，服务端会把车辆位置和目的地发送给 [OSRM](https://project-osrm.org) 的公共路线服务。如果不想把它们发到外面，可以自己运行 OSRM，并在 `.env` 里设置 `ROUTER_URL`。

## 备份和恢复

可以在 **数据库** 页面里备份和恢复，也可以用脚本把车辆记录、地点、账号和布局保存到 `backups/`：

    scripts/backup.sh

备份不包含特斯拉连接。恢复脚本生成的文件（会覆盖当前数据）：

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<文件>-app.tar.gz
    docker compose up -d webapp

换电脑时，先运行一次 `./install.sh`，再执行以上步骤，最后重新连接特斯拉。

## 更新

在本文件夹里依次操作：备份、保留正在运行的版本、获取新文件，然后构建并启动新版本。

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous
    docker compose up -d --build --wait webapp

中断约 10 秒，数据、账号、布局和特斯拉连接都会保留。最后一条命令会等到应用正常后才结束。如果新版本有问题，可以退回上一个版本：

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

`nikolane:2.0.0` 是 Compose 文件里 `image:` 后面的名称，请以那里写的为准。应用没有启动时，用 `docker compose logs webapp` 查看原因。

要全部重新开始，删除 `.env` 和所有数据：`docker compose down -v && rm .env`。此操作无法撤销。

## 更多

- [功能介绍](docs/features.zh.md)：每个页面的截图和使用说明（应用里的网址是 `/help`）
- [架设自己的服务器](docs/server.zh.md)：从安装 Docker 到备份和排错（应用里的网址是 `/help?guide=server`）
- [工作原理](docs/how-it-works.md)（英文）
- 面向开发者：应用在 `/docs` 提供 API 文档和可以试用的沙盒，OpenAPI 文件在 `/api/openapi.json`。两者无需登录即可查看，不包含你的任何数据
- [安全](SECURITY.md) · [参与开发](CONTRIBUTING.md) · [名称与 logo](TRADEMARKS.md) · [更新记录](CHANGELOG.md)（英文）
- 忘记密码：`docker compose exec webapp node reset-password.js <用户名>`

## 许可

Copyright (C) 2026 Nikolane。采用 [GNU Affero 通用公共许可证第 3 版或更新版本](LICENSE)（AGPL-3.0-or-later）。要点如下，以许可证原文为准：

- 可以使用、修改和分发 Nikolane，包括商业用途。自己部署使用没有额外义务。
- 分发 Nikolane 时，无论是否修改过，都必须按 AGPL 同时提供源代码。
- 让其他人通过网络使用你**修改过**的版本时，必须向他们提供该版本的源代码。
- 不提供任何担保。

名称和 logo 不在许可范围内，见[名称与 logo](TRADEMARKS.md)（英文）。手机 App 是独立的项目，有各自的条款，不属于本仓库。

页面包含 [Leaflet](https://leafletjs.com)（BSD-2-Clause）和部分 Material 图标（Apache-2.0），见 `web/public/licenses.txt`。
