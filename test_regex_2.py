import re

js_code = """
const regex = /^a\/*b$/;
let a = "/\\*"; // test
"""

rx_js = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`)|//.*|/\*[\s\S]*?\*/')
def replacer(m):
    return m.group(1) if m.group(1) else ""
print(rx_js.sub(replacer, js_code))
