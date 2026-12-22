from inkbook import Notebook

notebook = Notebook("Python Programming Notes", "A small editable programming study guide")
notebook.set_cover("cover-academic")

page = notebook.add_page("Introduction to Python", paper="ruled")
page.add_heading("What is Python?", level=1)
page.add_paragraph("Python is a high-level programming language.")
page.add_bullet_list(["Easy to learn", "Interpreted", "Dynamically typed", "Object oriented"])
page.add_code_block('print("Hello, World!")', language="python")
page.add_heading("Remember", level=2)
page.add_quote("Python uses indentation to define code blocks.")
page.add_divider()
page.add_numbered_list(["Install Python", "Write a small program", "Run it from a terminal"])

notebook.save("python-notes.inkbook-notes")
