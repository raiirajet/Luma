"""Browser QA configuration; CI uses Playwright Chromium by default."""
import os


def launch_chromium(playwright, **options):
    executable = os.environ.get('LIMBA_CHROMIUM_EXECUTABLE')
    if executable:
        options['executable_path'] = executable
    return playwright.chromium.launch(**options)



def classic_icon_source(root):
    """Execute the actual shared icon implementation in isolated classic-script fixtures."""
    import re
    return re.sub(r'\bexport\s+(?=(?:const|function)\b)', '', (root/'icons.js').read_text())


def classic_icon_module(root, name):
    """Keep production logic, removing only ESM syntax for the isolated browser fixture."""
    import re
    source = (root/name).read_text().replace("import {icon} from './icons.js';", '')
    prefix = classic_icon_source(root)
    if "from './limba-admin-dialog.js'" in source:
        source = source.replace("import {askAdminReason} from './limba-admin-dialog.js';", '')
        dialog = (root/'limba-admin-dialog.js').read_text()
        prefix += '\n' + re.sub(r'\bexport\s+(?=(?:const|function)\b)', '', dialog)
    return prefix + '\n' + re.sub(r'\bexport\s+(?=(?:const|function)\b)', '', source)
