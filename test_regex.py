import re
import os

def test_regex():
    js_code = """
    // This is a comment
    const a = "http://google.com"; // url comment
    const b = '/* block inside string */';
    /* 
       multi
       line
    */
    const regex = /http:\/\/.*/; // wait, regex not handled!
    """

    rx_js = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`)|//.*|/\*[\s\S]*?\*/')
    
    def replacer(m):
        return m.group(1) if m.group(1) else ""
        
    print("JS Test:")
    print(rx_js.sub(replacer, js_code))

    py_code = """
    # This is a comment
    a = "string # not comment"
    b = '''
    docstring or multi line string
    ''' # after
    # next one
    """
    
    rx_py = re.compile(r'("""[\s\S]*?"""|\'\'\'[\s\S]*?\'\'\'|r?"(?:\\.|[^"\\])*"|r?\'(?:\\.|[^\'\\])*\')|#.*')
    print("PY Test:")
    print(rx_py.sub(replacer, py_code))
    
    html_code = """
    <!-- comment -->
    <div id="<!-- not a comment -->">
       say <!-- hi -->
    </div>
    """
    rx_html = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|<!--[\s\S]*?-->')
    print("HTML Test:")
    print(rx_html.sub(replacer, html_code))

if __name__ == "__main__":
    test_regex()
