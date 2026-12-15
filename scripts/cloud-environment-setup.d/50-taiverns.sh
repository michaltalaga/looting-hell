# Installs the taiverns command, which makes images and other assets (.claude/rules/taiverns.md): the newest
# Linux build from the releases of michaltalaga/taiverns, checked against the release's SHA256SUMS.
set -euo pipefail
releases=https://github.com/michaltalaga/taiverns/releases/latest/download
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
curl -fsSL -O "$releases/taiverns-linux-x64" -O "$releases/SHA256SUMS"
grep ' taiverns-linux-x64$' SHA256SUMS | sha256sum -c -
install -m 755 taiverns-linux-x64 /usr/local/bin/taiverns
