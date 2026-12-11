#!/bin/sh
# Store screenshots from an iPhone 17 Pro Max simulator (1320x2868 = the 6.9" slot).
# Usage: scripts/sim-screenshots.sh [en|zh] [out-dir]
set -e
cd "$(dirname "$0")/.."

LANG_CODE=${1:-en}
OUT=${2:-/tmp/wealthworth-shots/sim-$LANG_CODE}
SCHEME=WealthWorth
BUNDLE_ID=$(sed -n 's/^APP_BUNDLE_ID *= *//p' ios/Local.xcconfig)
DERIVED=/tmp/wealthworth-shots/sim-derived
SHOTS="${SHOTS:-01-qbr:qbr 02-prices:prices 03-payee:payee 04-loan:loan 05-house:house 06-insights:insights 07-flow:budgets 08-settings:settings 09-wealth:accounts 10-entry:spend}"
NAME="WealthWorth Shots"

SIM=$(xcrun simctl list devices | sed -n "s/.*$NAME (\([0-9A-F-]*\)).*/\1/p" | head -1)
[ -n "$SIM" ] || SIM=$(xcrun simctl create "$NAME" com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro-Max com.apple.CoreSimulator.SimRuntime.iOS-27-0)
xcrun simctl boot "$SIM" 2>/dev/null || true
xcrun simctl bootstatus "$SIM" -b >/dev/null

xcodebuild -workspace "ios/$SCHEME.xcworkspace" -scheme "$SCHEME" \
  -configuration Release -destination "id=$SIM" -derivedDataPath "$DERIVED" \
  CODE_SIGNING_ALLOWED=NO BB_STOREFRONT=CAN \
  SWIFT_ACTIVE_COMPILATION_CONDITIONS='$(inherited) SCREENSHOTS' build
xcrun simctl install "$SIM" "$DERIVED/Build/Products/Release-iphonesimulator/$SCHEME.app"
xcrun simctl status_bar "$SIM" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4

mkdir -p "$OUT"
for shot in $SHOTS; do
  name=${shot%%:*}
  screen=${shot#*:}
  xcrun simctl launch --terminate-running-process "$SIM" "$BUNDLE_ID" -screen "$screen" -lang "$LANG_CODE" >/dev/null
  sleep 6
  xcrun simctl io "$SIM" screenshot --type=png "$OUT/$name.png" >/dev/null
  echo "$name"
done
echo "Shots in $OUT. Resize: scripts/store-screenshots.sh $OUT"
