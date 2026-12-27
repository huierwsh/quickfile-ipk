#!/bin/bash
# musl 静态编译
set -euo pipefail
export CC_x86_64_unknown_linux_musl=musl-gcc
export AR_x86_64_unknown_linux_musl=ar
export CARGO_TARGET_X86_64_UNKNOWN_LINUX_MUSL_LINKER=musl-gcc
export QUICKFILE_VERSION="v2.0.9-r8"

cd src
cargo build --release --target x86_64-unknown-linux-musl --bin quickfile

BIN="target/x86_64-unknown-linux-musl/release/quickfile"
ls -lh "$BIN"
file "$BIN"
