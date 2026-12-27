#!/bin/bash
# 打成 OpenWrt 24.10 可用的 ipk（含 LuCI 双菜单：文件管理 + 设置）
set -euo pipefail
VER="2.0.9"
REL="11"
SIZE="$(stat -c%s src/target/x86_64-unknown-linux-musl/release/quickfile)"
BIN="src/target/x86_64-unknown-linux-musl/release/quickfile"

WORK="$(mktemp -d)"
mkdir -p "$WORK/data" "$WORK/control" out

install -Dm755 "$BIN" "$WORK/data/usr/bin/quickfile"
install -Dm755 files/quickfile.init "$WORK/data/etc/init.d/quickfile"
install -Dm755 files/quickfile.uci-defaults "$WORK/data/etc/uci-defaults/90-quickfile"
install -Dm755 files/quickfile-settings.sh "$WORK/data/usr/libexec/quickfile-settings"
install -Dm644 files/quickfile.locations "$WORK/data/etc/nginx/conf.d/quickfile.locations"
# LuCI 双菜单（不改 uhttpd、不需要 nginx）
install -Dm644 files/luci-quickfile.js "$WORK/data/www/luci-static/resources/view/system/quickfile.js"
install -Dm644 files/luci-quickfile-settings.js "$WORK/data/www/luci-static/resources/view/system/quickfile_settings.js"
install -Dm644 files/luci-app-quickfile.json "$WORK/data/usr/share/luci/menu.d/luci-app-quickfile.json"
install -Dm644 files/acl.json "$WORK/data/usr/share/rpcd/acl.d/luci-app-quickfile.json"

cat > "$WORK/control/control" <<EOF
Package: quickfile
Version: ${VER}-r${REL}
Depends: libc
Source: https://github.com/sbwml/luci-app-quickfile
SourceName: quickfile
License: Apache-2.0
Section: net
Architecture: x86_64
Installed-Size: ${SIZE}
Maintainer: huierwsh <built by GitHub Actions>
Description:  Lightweight web file manager (Rust/Axum), standalone port mode with LuCI menu entry.
EOF

cat > "$WORK/control/postinst" <<'EOF'
#!/bin/sh
[ -n "${IPKG_INSTROOT}" ] && exit 0
[ -x /etc/uci-defaults/90-quickfile ] && /etc/uci-defaults/90-quickfile
rm -f /etc/uci-defaults/90-quickfile
/etc/init.d/quickfile enable >/dev/null 2>&1
# 服务未启动过时 restart 的 stop 阶段会返回 NotFound，兜底用 start
/etc/init.d/quickfile restart >/dev/null 2>&1 || /etc/init.d/quickfile start >/dev/null 2>&1
# 给已存在的配置补一个 iframe_url 空项（升级场景）
uci -q get quickfile.main.iframe_url >/dev/null 2>&1 || uci -q set quickfile.main.iframe_url='' 2>/dev/null
uci -q commit quickfile 2>/dev/null
# 让新页面/菜单立刻生效
rm -f /tmp/luci-*cache*.json 2>/dev/null
/etc/init.d/uhttpd restart >/dev/null 2>&1
# 新装的 ACL 需要 rpcd 重新加载才生效（rpcd 只在启动时读 acl.d）
/etc/init.d/rpcd reload >/dev/null 2>&1 || /etc/init.d/rpcd restart >/dev/null 2>&1
exit 0
EOF
chmod +x "$WORK/control/postinst"

printf '2.0\n' > "$WORK/debian-binary"
( cd "$WORK/data" && tar -czf "$WORK/data.tar.gz" . )
( cd "$WORK/control" && tar -czf "$WORK/control.tar.gz" ./control ./postinst )

( cd "$WORK" && tar -czf "$GITHUB_WORKSPACE/out/quickfile_${VER}-r${REL}_x86_64.ipk" ./debian-binary ./control.tar.gz ./data.tar.gz )

ls -lh out/*
sha256sum out/*.ipk
