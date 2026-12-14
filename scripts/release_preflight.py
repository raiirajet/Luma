#!/usr/bin/env python3
"""Offline diagnostic. Does not install, deploy or produce packages; not a release approval."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
failures = []

def check(condition, label):
    print(('PASS ' if condition else 'BLOCKED ') + label)
    if not condition:
        failures.append(label)

def command(args):
    try:
        return subprocess.check_output(args, text=True, stderr=subprocess.STDOUT, timeout=15).strip()
    except (OSError, subprocess.SubprocessError):
        return ''

pkg = json.loads((root/'functions/package.json').read_text())
lock = json.loads((root/'functions/package-lock.json').read_text())
config = json.loads((root/'firebase.json').read_text())
major = pkg['engines']['node']
check(config['functions']['runtime'] == 'nodejs' + major, 'Firebase runtime / manifest agreement')
node = command(['node','--version'])
check(node.startswith('v' + major + '.'), f'Local Node {major}: {node or "missing"}')
# Report simple minimum engines beyond the declared major, even without npm/network.
# npm ci --engine-strict remains authoritative for the full semver expressions.
for name, item in lock['packages'].items():
    engine = item.get('engines', {}).get('node', '')
    m = re.fullmatch(r'>=\s*(\d+)(?:\.\d+){0,2}', engine)
    if m and int(m.group(1)) > int(major):
        check(False, f'{name}: {engine} incompatible with Node {major}')
check((root/'functions/node_modules/firebase-admin/package.json').is_file(), 'Installed Firebase Admin dependencies')
check((root/'node_modules/@firebase/rules-unit-testing/package.json').is_file(), 'Installed Firebase rule-test dependencies')
wrapper = root/'android/gradle/wrapper/gradle-wrapper.jar'
properties = wrapper.with_name('gradle-wrapper.properties')
wrapper_present = wrapper.is_file() and properties.is_file() and (root/'android/gradlew').is_file() and (root/'android/gradlew.bat').is_file()
check(wrapper_present, 'Official Gradle wrapper files available')
if wrapper_present:
    check(hashlib.sha256(wrapper.read_bytes()).hexdigest() == '498495120a03b9a6ab5d155f5de3c8f0d986a449153702fb80fc80e134484f17', 'Gradle 8.9 wrapper JAR checksum')
    check('distributionSha256Sum=d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab' in properties.read_text().splitlines(), 'Gradle 8.9 distribution checksum configured')
check(bool(shutil.which('gradle') or wrapper.is_file()), 'Gradle launcher available')
check(bool(command(['java','-version'])), 'Java launcher available')
sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
check(bool(sdk and (Path(sdk)/'platforms/android-35/android.jar').is_file()), 'Android API 35 SDK')
print(f'{len(failures)} environment blocker(s). Full emulator, Android and device QA still required even if zero.')
sys.exit(1 if failures else 0)
