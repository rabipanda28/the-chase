#!/bin/sh
# Runs the balance simulation for the three difficulties at the same time.
cd "$(dirname "$0")/.." || exit 1
for d in easy medium hard; do npx tsx scripts/simulate.ts "${1:-10000}" --only=$d $2 > "/tmp/sim-$d.txt" & done
wait
{ echo "Matches per cell: ${1:-10000}"; cat /tmp/sim-easy.txt /tmp/sim-medium.txt /tmp/sim-hard.txt; } | tee balance-report.txt
