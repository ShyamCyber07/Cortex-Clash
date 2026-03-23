import os

import re

import ast

import io

import tokenize



IGNORE_DIRS = {'node_modules', 'build', '.git', 'dist', 'venv', '.venv', '__pycache__', '.next', 'coverage'}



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



def process_css(content):

    rx = re.compile(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|(/\*[\s\S]*?\*/)')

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

    removed_count = 0

    

    

    docstring_ranges = []

    try:

        tree = ast.parse(content)

        for node in ast.walk(tree):

            if isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant):

                if isinstance(node.value.value, str):

                    

                    

                    

                    

                    docstring_ranges.append((node.value.lineno, getattr(node.value, 'end_lineno', node.value.lineno)))

    except Exception:

        pass 



    

    try:

        tokens = tokenize.generate_tokens(io.StringIO(content).readline)

        out = []

        last_lineno = 1

        last_col = 0

        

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

                pass 

            elif token_type == tokenize.STRING:

                is_doc = False

                for d_start, d_end in docstring_ranges:

                    if d_start <= start_line and end_line <= d_end:

                        is_doc = True

                        break

                if is_doc:

                    removed_count += 1

                    

                    out.append('\n' * token_string.count('\n'))

                else:

                    out.append(token_string)

            else:

                out.append(token_string)

            

            last_lineno = end_line

            last_col = end_col

            

        new_content = "".join(out)

        return new_content, removed_count

    except Exception:

        

        rx = re.compile(r'([furbFURB]{0,2}"""[\s\S]*?"""|[furbFURB]{0,2}\'\'\'[\s\S]*?\'\'\'|[furbFURB]{0,2}"(?:\\.|[^"\\])*"|[furbFURB]{0,2}\'(?:\\.|[^\'\\])*\')|(#.*)')

        

        def replacer(m):

            nonlocal removed_count

            if m.group(2): 

                removed_count += 1

                return ""

            

            

            return m.group(1)

        

        return rx.sub(replacer, content), removed_count



def main():

    base_dir = r"c:\Users\praja\Desktop\Project"

    

    total_files = 0

    total_comments = 0

    files_modified_list = []



    for root, dirs, files in os.walk(base_dir):

        dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]

        

        for file in files:

            path = os.path.join(root, file)

            ext = os.path.splitext(file)[1].lower()

            

            try:

                with open(path, 'r', encoding='utf-8') as f:

                    content = f.read()

            except Exception:

                continue

                

            new_content = content

            removed = 0

            

            try:

                if ext in ('.js', '.ts', '.jsx', '.tsx', '.c', '.cpp', '.h', '.hpp', '.cs', '.java', '.go', '.rs'):

                    new_content, removed = process_js_like(content)

                elif ext in ('.html', '.htm', '.xml', '.svg'):

                    new_content, removed = process_html(content)

                elif ext in ('.py',):

                    new_content, removed = process_python(content)

                elif ext in ('.css', '.scss', '.sass', '.less'):

                    new_content, removed = process_css(content)

            except Exception as e:

                print(f"Error processing {path}: {e}")

                continue

                

            if removed > 0 and new_content != content:

                try:

                    with open(path, 'w', encoding='utf-8') as f:

                        f.write(new_content)

                    total_files += 1

                    total_comments += removed

                    files_modified_list.append(f"{path} ({removed} comments)")

                except Exception as e:

                    print(f"Failed to write {path}: {e}")



    print(f"\n--- SUMMARY ---")

    print(f"Files modified: {total_files}")

    print(f"Total comments removed: {total_comments}")

    print("Files details:")

    for fm in files_modified_list:

        print(fm)



if __name__ == "__main__":

    main()

