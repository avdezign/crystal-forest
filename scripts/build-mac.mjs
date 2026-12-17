import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WEB_HTML = path.join(ROOT, 'dist', 'web', 'index.html');
const APP_NAME = 'Crystal Forest';
const APP_DIR = path.join(ROOT, 'dist', 'mac', `${APP_NAME}.app`);
const CONTENTS = path.join(APP_DIR, 'Contents');
const MACOS_DIR = path.join(CONTENTS, 'MacOS');
const RESOURCES_DIR = path.join(CONTENTS, 'Resources');

function buildMac() {
  // Always ensure the web build is up to date first
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-web.mjs')], { stdio: 'inherit' });

  if (!fs.existsSync(WEB_HTML)) {
    throw new Error(`Missing web build at ${WEB_HTML}`);
  }

  fs.rmSync(APP_DIR, { recursive: true, force: true });
  fs.mkdirSync(MACOS_DIR, { recursive: true });
  fs.mkdirSync(RESOURCES_DIR, { recursive: true });

  // Copy exact standalone HTML5 build into Resources
  fs.copyFileSync(WEB_HTML, path.join(RESOURCES_DIR, 'index.html'));

  // Compile native Cocoa + WKWebView wrapper
  const binPath = path.join(MACOS_DIR, APP_NAME);
  execFileSync(
    'clang',
    [
      '-x', 'objective-c',
      '-fobjc-arc',
      '-O2',
      '-framework', 'Cocoa',
      '-framework', 'WebKit',
      path.join(ROOT, 'mac', 'main.m'),
      '-o', binPath,
    ],
    { stdio: 'inherit' }
  );

  // Generate custom .icns icon directly
  execFileSync(
    'python3',
    [path.join(ROOT, 'scripts', 'gen-icon.py'), path.join(RESOURCES_DIR, 'AppIcon.icns')],
    { stdio: 'inherit' }
  );

  // Write Info.plist
  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>Crystal Forest</string>
  <key>CFBundleExecutable</key>
  <string>Crystal Forest</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.crystalforest.game</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Crystal Forest</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(CONTENTS, 'Info.plist'), infoPlist, 'utf8');

  // Strip extended attributes (macOS provenance/Finder metadata) before signing
  execFileSync('xattr', ['-cr', APP_DIR], { stdio: 'inherit' });

  // Ad-hoc sign so macOS executes cleanly locally
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', APP_DIR], { stdio: 'inherit' });

  console.log(`Built native macOS app: ${path.relative(ROOT, APP_DIR)}`);
}

buildMac();
