#!/usr/bin/env python3
"""Check development release metadata, source and no-automatic-release guards."""
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
gradle = (root / 'android/app/build.gradle.kts').read_text()
version = re.search(r'versionName = "([^"]+)"', gradle).group(1)
build = re.search(r'versionCode = (\d+)', gradle).group(1)
assert f'data-version="{version}" data-build="{build}"' in (root / 'index.html').read_text(), 'Profile version drift'
for doc in ['README.md', 'android/README.md', 'CHANGELOG.md']:
    text = (root / doc).read_text()
    assert version in text and re.search(rf'\b{build}\b', text), f'Version drift: {doc}'
for workflow in ['android-apk.yml', 'pages.yml', 'firebase-production.yml', 'release-recovery.yml']:
    text = (root / '.github/workflows' / workflow).read_text()
    triggers = text.split('\non:', 1)[1].split('\npermissions:', 1)[0]
    assert 'workflow_dispatch:' in triggers, workflow
    assert not re.search(r'^  (push|pull_request|schedule):', triggers, re.M), workflow
deploy = (root / '.github/workflows/firebase-production.yml').read_text()
functions = (root / 'functions/index.js').read_text()
# Compare the manual allowlist with all unconditional exports (paid search is a separate workflow input).
expected = set(re.findall(r'exports\.(\w+)\s*=', functions)) - {'searchListings','syncListingSearch','reconcileListingSearch','limbaAiModel','limbaAiText'}
privacy_names = re.search(r'for \(const name of \[(.*?)\]\)', functions, re.S).group(1)
expected.update(re.findall(r"'([A-Za-z]+)'", privacy_names))
allowed = set(re.search(r'function_names=\((.*?)\)', deploy, re.S).group(1).split())
assert expected == allowed, f'Manual backend allowlist drift: missing {expected-allowed}, extra {allowed-expected}'
qa = (root / '.github/workflows/android-qa.yml').read_text()
assert ':app:compileDebugKotlin' in qa and ':app:testDebugUnitTest' in qa and ':app:lintDebug' in qa
assert not re.search(r':app:(assemble|bundle|package)', qa), 'APK tasks in Android QA'
recovery = (root / '.github/workflows/release-recovery.yml').read_text()
assert not re.search(r':app:(assemble|bundle|package)|firebase-tools.*deploy', recovery), 'Release recovery must not package or deploy'
for file in root.rglob('*.json'):
    if not set(file.parts) & {'node_modules', 'dist', 'build', '.gradle'}:
        json.loads(file.read_text(encoding='utf-8'))
for file in (root / 'android/app/src/main').rglob('*.xml'):
    ET.parse(file)
package = json.loads((root / 'functions/package.json').read_text())
lock = json.loads((root / 'functions/package-lock.json').read_text())
assert package['dependencies'] == lock['packages']['']['dependencies']
assert package['version'] == lock['version'] == lock['packages']['']['version']
print(f'PASS release guards, metadata, JSON/XML and npm lock manifest ({version}/{build})')
