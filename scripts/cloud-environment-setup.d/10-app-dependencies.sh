# Installs the app's npm packages, as its lockfile pins them.
set -euo pipefail
cd game
npm ci --no-audit --no-fund
