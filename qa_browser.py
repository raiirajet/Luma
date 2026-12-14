"""Browser QA configuration; CI uses Playwright Chromium by default."""
import os


def launch_chromium(playwright, **options):
    executable = os.environ.get('LIMBA_CHROMIUM_EXECUTABLE')
    if executable:
        options['executable_path'] = executable
    return playwright.chromium.launch(**options)

