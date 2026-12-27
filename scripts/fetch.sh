# 取上游源码并改为静态链接 liblzma
set -euo pipefail
VER="2.0.9"
URL="https://r2.cooluc.com/source/quickfile-src-${VER}.tar.xz"

curl -fsSL -o /tmp/quickfile-src.tar.xz "$URL"
rm -rf src && mkdir -p src
tar -xJf /tmp/quickfile-src.tar.xz -C src --strip-components=1

# xz2 默认不静态链接；打开 static 后 lzma-sys 会用内置 xz 源码编译静态库
python3 - <<'PY'
import re, pathlib
p = pathlib.Path("src/Cargo.toml")
s = p.read_text()
s = re.sub(r'xz2\s*=\s*\{[^}]*\}', 'xz2 = { version = "0.1", default-features = false, features = ["static"] }', s)
p.write_text(s)
print([l for l in s.splitlines() if l.startswith("xz2")])
PY

grep -n '^xz2' src/Cargo.toml
