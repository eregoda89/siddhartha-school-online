#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$ROOT/www/icons/app-icon-1024.png"
ICONSET="$ROOT/ios/App/App/Assets.xcassets/AppIcon.appiconset"
mkdir -p "$ICONSET"

make_icon() {
  local pixels="$1"; local filename="$2"
  sips -s format png -z "$pixels" "$pixels" "$SOURCE" --out "$ICONSET/$filename" >/dev/null
}

make_icon 40 Icon-20@2x.png
make_icon 60 Icon-20@3x.png
make_icon 58 Icon-29@2x.png
make_icon 87 Icon-29@3x.png
make_icon 80 Icon-40@2x.png
make_icon 120 Icon-40@3x.png
make_icon 120 Icon-60@2x.png
make_icon 180 Icon-60@3x.png
make_icon 20 Icon-20.png
make_icon 29 Icon-29.png
make_icon 40 Icon-40.png
make_icon 76 Icon-76.png
make_icon 152 Icon-76@2x.png
make_icon 167 Icon-83.5@2x.png
make_icon 1024 Icon-1024.png

cat > "$ICONSET/Contents.json" <<'JSON'
{
  "images": [
    { "filename": "Icon-20.png", "idiom": "ipad", "scale": "1x", "size": "20x20" },
    { "filename": "Icon-20@2x.png", "idiom": "iphone", "scale": "2x", "size": "20x20" },
    { "filename": "Icon-20@3x.png", "idiom": "iphone", "scale": "3x", "size": "20x20" },
    { "filename": "Icon-29.png", "idiom": "ipad", "scale": "1x", "size": "29x29" },
    { "filename": "Icon-29@2x.png", "idiom": "iphone", "scale": "2x", "size": "29x29" },
    { "filename": "Icon-29@3x.png", "idiom": "iphone", "scale": "3x", "size": "29x29" },
    { "filename": "Icon-40.png", "idiom": "ipad", "scale": "1x", "size": "40x40" },
    { "filename": "Icon-40@2x.png", "idiom": "iphone", "scale": "2x", "size": "40x40" },
    { "filename": "Icon-40@3x.png", "idiom": "iphone", "scale": "3x", "size": "40x40" },
    { "filename": "Icon-60@2x.png", "idiom": "iphone", "scale": "2x", "size": "60x60" },
    { "filename": "Icon-60@3x.png", "idiom": "iphone", "scale": "3x", "size": "60x60" },
    { "filename": "Icon-76.png", "idiom": "ipad", "scale": "1x", "size": "76x76" },
    { "filename": "Icon-76@2x.png", "idiom": "ipad", "scale": "2x", "size": "76x76" },
    { "filename": "Icon-83.5@2x.png", "idiom": "ipad", "scale": "2x", "size": "83.5x83.5" },
    { "filename": "Icon-1024.png", "idiom": "ios-marketing", "scale": "1x", "size": "1024x1024" }
  ],
  "info": { "author": "xcode", "version": 1 }
}
JSON

echo "Applied SIS icon to iOS asset catalog"


# Capawesome Live Update uses UserDefaults; merge the required privacy reason.
PRIVACY_MANIFEST="$ROOT/ios/App/PrivacyInfo.xcprivacy"
/usr/bin/python3 - "$PRIVACY_MANIFEST" <<'PY'
import os
import plistlib
import sys

path = sys.argv[1]
os.makedirs(os.path.dirname(path), exist_ok=True)
if os.path.exists(path):
    with open(path, 'rb') as handle:
        data = plistlib.load(handle)
else:
    data = {}
entries = data.setdefault('NSPrivacyAccessedAPITypes', [])
api_type = 'NSPrivacyAccessedAPICategoryUserDefaults'
existing = next((entry for entry in entries if entry.get('NSPrivacyAccessedAPIType') == api_type), None)
if existing is None:
    entries.append({
        'NSPrivacyAccessedAPIType': api_type,
        'NSPrivacyAccessedAPITypeReasons': ['CA92.1']
    })
else:
    reasons = existing.setdefault('NSPrivacyAccessedAPITypeReasons', [])
    if 'CA92.1' not in reasons:
        reasons.append('CA92.1')
with open(path, 'wb') as handle:
    plistlib.dump(data, handle, fmt=plistlib.FMT_XML, sort_keys=False)
PY
