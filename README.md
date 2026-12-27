# quickfile-ipk · iStoreOS / OpenWrt 24.10 版「Quick 文件管理」

把 [sbwml/luci-app-quickfile](https://github.com/sbwml/luci-app-quickfile) 的 Rust 后端 **quickfile 2.0.9** 打成可直接 `opkg install` 的 ipk：

- **不用 nginx，不抢 LuCI 的 80 端口**，文件管理跑在自己的端口（默认 8080）
- 二进制为 x86_64 musl **静态链接**（static-pie），无额外运行时依赖
- LuCI 里只留两个干净入口：**系统 → Quick 文件管理**（全屏文件管理器）和 **系统 → Quick 文件管理设置**

> 实测环境：iStoreOS 24.10.8 2026073111 / x86_64（Intel Celeron N2840）/ LuCI openwrt-24.10 / opkg

---

## 一、和官方 luci-app-quickfile 的区别

| | 官方包 | 本仓库 |
|---|---|---|
| 依赖 | `+luci-nginx +quickfile` | 只依赖 quickfile 本体 |
| 80 端口 | nginx 反代，会顶掉 uhttpd | 完全不碰，uhttpd 照旧 |
| 访问路径 | `/cgi-bin/luci/quickfile` | `http://路由器IP:8080` |

官方包的视图写死 `/cgi-bin/luci/quickfile`，必须由 nginx 反代 unix socket 才能用，装上等于把 LuCI 的 Web 服务器换成 nginx——对 iStoreOS 主界面风险太大，所以这里走独立端口方案。

---

## 二、安装

下载 Release 里的 `quickfile_2.0.9-rX_x86_64.ipk`，上传到路由器后：

```sh
opkg install /tmp/quickfile_2.0.9-rX_x86_64.ipk
/etc/init.d/quickfile enable
/etc/init.d/quickfile start
```

浏览器打开 `http://路由器IP:8080`，出现登录页即成功。

首次安装会自动生成 `/etc/config/quickfile`（随机 10 位密码，写入 `/etc/quickfile.pass`，权限 600）。

---

## 三、账号密码

- 用户名默认 `root`，密码为首次安装时随机生成
- 查看密码：`uci get quickfile.main.pass` 或 `cat /etc/quickfile.pass`
- 修改密码：LuCI「系统 → Quick 文件管理设置」里填新密码后点「保存并应用」（留空表示不修改）

> ⚠️ **不要把用户名或密码清空。** 两者任一为空时，`quickfile` 会以无认证模式启动，8080 端口等于把整机文件系统裸露给任何能访问它的人。

---

## 四、配置项（`/etc/config/quickfile`）

| 选项 | 默认 | 说明 |
|---|---|---|
| `enabled` | `1` | 是否随系统启动 |
| `port` | `8080` | 监听端口 |
| `dir` | `/` | 可浏览的根目录，建议收紧到具体目录 |
| `user` | `root` | 登录用户名 |
| `pass` | 随机 | 登录密码，留空=无认证，**不要清空** |
| `iframe_url` | 空 | 外网访问地址，填了之后 LuCI 菜单用它打开（见第五节） |

> r9 起，包里已彻底移除 `all` 相关处理；旧配置里残留的 `option all` 会被忽略，不用手动清。

改完配置后重启服务生效：

```sh
/etc/init.d/quickfile restart
```

> 若提示 `Command failed: Not found`，说明服务还没被 procd 拉起过，改用 `start` 即可（r3 起 postinst 已做兜底）。

---

## 五、反代 / 外网访问（Lucky、Nginx Proxy Manager 等）

**quickfile 的前端用 `/api/`、`/static/` 这类绝对路径，不能挂在子路径下**，必须给它一个独立子域名，例如 `qf.example.com`。

Lucky 里建一条 Web 服务规则：

1. 域名填 `qf.example.com`，开启 HTTPS 并选好证书（证书必须覆盖这个子域名）
2. 后端地址指向 `路由器IP:8080`
3. 打开 WebSocket 支持

建好后回到 LuCI「系统 → Quick 文件管理设置」，把 **外部地址** 填成：

```
https://qf.example.com/
```

点「保存并应用」。之后在外网打开 LuCI →「Quick 文件管理」，iframe 会用这个地址加载，无需再额外反代 8080。

> 为什么一定要这一步：LuCI 页面本身由 uhttpd 提供，uhttpd 没有反代能力；iframe 里写内网地址时，外网浏览器根本连不上 8080，所以只能让它指到一个已经反代好的域名。

---

## 六、「保存并应用」是怎么生效的（r10 起）

LuCI 页面不直接调 ubus 写配置，而是把五个值交给包内脚本：

```
/usr/libexec/quickfile-settings <端口> <根目录> <用户名> <密码> <iframe地址>
```

脚本依次执行 `uci set` → `uci commit` → `/etc/init.d/quickfile restart`，最后用 `netstat` 确认端口真的在监听；任何一步失败都会把原因回显到页面右下角的红色提示里。

可手动验证：

```sh
/usr/libexec/quickfile-settings 8080 / root '' ''
```

退出码：`0` 成功；`2` 参数非法；`3` 写配置失败；`4` commit 失败；`6` 配置已写但端口没起来（看 `logread | grep quickfile`）。

### 报「保存失败：没有权限」怎么办

这是 rpcd 的 ACL 还没加载造成的：rpcd 只在**启动时**读 `/usr/share/rpcd/acl.d/`，新装或升级后没重载就会出现这个报错。

```sh
/etc/init.d/rpcd reload     # 24.10 的 rpcd 支持 reload（会重读 ACL）
```

重载后当前 LuCI 会话会失效，**重新登录 LuCI** 再点保存即可。r11 起 postinst 已自动做这一步。

---

## 七、升级

```sh
opkg install --force-reinstall /tmp/quickfile_2.0.9-rX_x86_64.ipk
```

- `/etc/config/quickfile` 会保留（含端口、密码、外部地址）
- 升级后浏览器 **Ctrl+F5** 强刷一次 LuCI，避免旧视图缓存
- r11 起，升级会自动重载 rpcd，装完可能需重新登录 LuCI

---

## 八、不要做的事

1. **不要装官方 `luci-app-quickfile`** —— 会拉 `luci-nginx`，把 80 端口从 uhttpd 换成 nginx
2. **不要指望 `option all` 起作用** —— 那是 1.0.13 Go 版的参数，2.0.9 没有；r9 起已从 init 脚本和默认配置删除
3. **不要把 quickfile 部署到子路径** —— 前端绝对路径会 404
4. **不要把 8080 直接暴露公网且密码为空**

---

## 九、文件清单

| 路径 | 作用 |
|---|---|
| `/usr/bin/quickfile` | 主程序（静态 musl 二进制） |
| `/etc/init.d/quickfile` | procd 服务脚本 |
| `/usr/libexec/quickfile-settings` | 设置页「保存并应用」实际执行的脚本 |
| `/etc/config/quickfile` | 配置 |
| `/etc/quickfile.pass` | 首次安装的密码备份 |
| `/usr/share/luci/menu.d/luci-app-quickfile.json` | 两个 LuCI 菜单项 |
| `/www/luci-static/resources/view/system/quickfile.js` | 文件管理页（全屏 iframe，无底部按钮） |
| `/www/luci-static/resources/view/system/quickfile_settings.js` | 设置页（仅一个「保存并应用」） |
| `/usr/share/rpcd/acl.d/luci-app-quickfile.json` | ACL |

---

## 十、构建

GitHub Actions 手动触发（`Actions → build → Run workflow`，push main 也会触发），tag 形如 `v2.0.9-rX`，产物 `quickfile_2.0.9-rX_x86_64.ipk` 自动发到 Release。

源码来源：`https://r2.cooluc.com/source/quickfile-src-2.0.9.tar.xz`（上游发布包），musl 静态编译后手工拼 ipk。

---

## 十一、版本记录

| 版本 | 内容 |
|---|---|
| r1 | 纯二进制包 |
| r2 | 打包 LuCI 菜单 + 全屏 iframe 视图，postinst 清缓存重启 uhttpd |
| r3 | 修复 postinst 里 `restart` 报 `Not found`（失败时兜底 `start`），`iframe_url` 可配 |
| r4 | 加设置页；修复 `saveApply.bind` 导致的 `TypeError` |
| r5 | 设置页改走 `handleSaveApply` 重写链路，本地桩测通过后才发版 |
| r7 | 拆分双菜单：文件管理页只放 iframe，设置独立成页 |
| r8 | 两个视图都显式置空 `handleSave / handleSaveApply / handleReset`，去掉底部多余「保存」按钮，设置页只留自绘的「保存并应用」 |
| r9 | 移除 init 里对 `-all`（2.0.9 不存在）的调用，默认配置不再写 `option all` |
| r10 | 「保存并应用」改由 `/usr/libexec/quickfile-settings` 写入配置并重启服务，成功/失败都有明确提示；不再依赖 ubus `uci apply` |
| r11 | postinst 自动 `/etc/init.d/rpcd reload`，让新装的 ACL 立即生效（修「保存失败：没有权限」）；设置页遇到权限错误时直接给出提示 |
