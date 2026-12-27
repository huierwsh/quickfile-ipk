#!/bin/sh
# 由 LuCI「Quick 文件管理设置」页调用：
#   $1 端口  $2 根目录  $3 用户名(可空)  $4 密码(可空=不修改)  $5 iframe 地址(可空=清除)
# 退出码：0 成功；2 参数非法；3 写配置失败；4 commit 失败；6 配置已写但端口没起来
set -u

PORT="${1:-}"
DIR="${2:-/}"
USER="${3:-}"
PASS="${4:-}"
URL="${5:-}"

case "$PORT" in
	''|*[!0-9]*)
		echo "端口必须是不含空格的数字：$PORT" >&2
		exit 2
		;;
esac

if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
	echo "端口超出范围（1-65535）：$PORT" >&2
	exit 2
fi

[ -n "$DIR" ] || DIR="/"

if ! uci -q set quickfile.main.port="$PORT"; then
	echo "写入 port 失败" >&2
	exit 3
fi
uci -q set quickfile.main.dir="$DIR" || { echo "写入 dir 失败" >&2; exit 3; }

if [ -n "$USER" ]; then
	uci -q set quickfile.main.user="$USER" || { echo "写入 user 失败" >&2; exit 3; }
fi

if [ -n "$PASS" ]; then
	uci -q set quickfile.main.pass="$PASS" || { echo "写入 pass 失败" >&2; exit 3; }
	umask 077
	printf '%s\n' "$PASS" > /etc/quickfile.pass
fi

if [ -n "$URL" ]; then
	uci -q set quickfile.main.iframe_url="$URL" || { echo "写入 iframe_url 失败" >&2; exit 3; }
else
	uci -q delete quickfile.main.iframe_url
fi

if ! uci -q commit quickfile; then
	echo "commit 配置失败" >&2
	exit 4
fi

/etc/init.d/quickfile restart >/dev/null 2>&1 || /etc/init.d/quickfile start >/dev/null 2>&1

# 等 procd 把进程拉起来，再确认端口真的在听
sleep 1
if command -v netstat >/dev/null 2>&1; then
	if ! netstat -lnt 2>/dev/null | grep -q "[:.]$PORT "; then
		echo "配置已保存，但 $PORT 端口没有在监听。查看：logread | grep quickfile" >&2
		exit 6
	fi
fi

echo "已保存并应用，端口 $PORT"
exit 0
