#!/bin/bash
set -eu
cd "$(dirname "$0")"
case "$(uname -m)" in
  arm64) arch=arm64; digest=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
  x86_64) arch=x64; digest=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
  *) echo "Use Node.js 22.12+ with npm on this platform."; exit 1 ;;
esac
runtime="node-v22.24.0-darwin-$arch"
if [[ ! -x "$runtime/bin/node" ]] && ! (command -v npm >/dev/null && node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||m===22&&n>=12?0:1)"); then
  echo "Downloading the official Node.js runtime for this folder only..."
  curl -fLSs --retry 2 "https://nodejs.org/dist/v22.24.0/$runtime.tar.gz" -o "$runtime.tar.gz"
  echo "$digest  $runtime.tar.gz" | shasum -a 256 -c -
  tar -xzf "$runtime.tar.gz"
  rm "$runtime.tar.gz"
fi
if [[ -x "$runtime/bin/node" ]]; then export PATH="$PWD/$runtime/bin:$PATH"; fi
if [[ ! -f node_modules/.everlight-ready ]]; then
  echo "Preparing Everlight Publisher. First use requires an internet connection."
  npm ci --include=optional --ignore-scripts --no-audit --no-fund
  touch node_modules/.everlight-ready
fi
node publisher.mjs "$@"
if [[ -z "${EVERLIGHT_NO_PAUSE:-}" ]]; then read -r -p "Press Return to close." || true; fi
