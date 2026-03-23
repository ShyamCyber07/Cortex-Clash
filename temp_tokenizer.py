import sys

import os

import tokenize

import io

import re



IGNORE_DIRS = {'node_modules', 'build', '.git', 'dist', 'venv', '.venv', '__pycache__'}



def process_js_like(content):

    

    

    

    rx = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`)|(//.*|/\*[\s\S]*?\*/)')

    removed_count = 0

    

    def replacer(m):

        nonlocal removed_count

        if m.group(2): 

            removed_count += 1

            if "\n" in m.group(2):

               

               return "\n" * m.group(2).count("\n")

            return ""

        return m.group(1) 



    new_content = rx.sub(replacer, content)

    return new_content, removed_count



def process_html(content):

    rx = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|(<!--[\s\S]*?-->)')

    removed_count = 0

    

    def replacer(m):

        nonlocal removed_count

        if m.group(2):

            removed_count += 1

            

            return "\n" * m.group(2).count("\n")

        return m.group(1)



    new_content = rx.sub(replacer, content)

    return new_content, removed_count



def process_python(content):

    

    try:

        tokens = tokenize.generate_tokens(io.StringIO(content).readline)

        

        out = []

        last_lineno = 1

        last_col = 0

        removed_count = 0

        

        for tok in tokens:

            token_type = tok[0]

            token_string = tok[1]

            start_line, start_col = tok[2]

            end_line, end_col = tok[3]

            

            

            if start_line > last_lineno:

                out.append('\n' * (start_line - last_lineno))

                

                if start_col > 0:

                    out.append(' ' * start_col)

            elif start_col > last_col:

                out.append(' ' * (start_col - last_col))



            if token_type == tokenize.COMMENT:

                removed_count += 1

                

            elif token_type == tokenize.STRING:

                

                

                

                

                if token_string.startswith('"""') or token_string.startswith("'''"):

                    removed_count += 1

                    

                    

                    

                    

                    

                    

                    

                    

                    pass 

            else:

                pass

            

            last_lineno = end_line

            last_col = end_col

    except Exception as e:

        pass

    

    

    

    rx = re.compile(r'(f?r?u?b?R?U?B?F?\"\"\"[\s\S]*?\"\"\"|f?r?u?b?R?U?B?F?\'\'\'[\s\S]*?\'\'\'|f?r?u?b?R?U?B?F?\"(?:\\.|[^\"\\])*\"|f?r?u?b?R?U?B?F?\'(?:\\.|[^\'\\])*\')|(#.*)')

    removed_count_py = 0

    

    

    

    

    

    

    

    

    

    pass



