"""Собирает docs/solution.docx из docs/solution.md с явным оформлением:
Arial 11, поля 2 см, одинарный интервал, плотные отступы, таблицы с тонкими рамками.
Запуск: python3 docs/build_docx.py  →  docs/solution.docx
Проверка страниц: soffice --headless --convert-to pdf docs/solution.docx && pdfinfo solution.pdf
"""
import subprocess, pathlib
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT = ROOT / "solution.md", ROOT / "solution.docx"
subprocess.run(["pandoc", str(SRC), "-o", str(OUT)], check=True)
d = Document(str(OUT))

for sec in d.sections:
    sec.left_margin = sec.right_margin = sec.top_margin = sec.bottom_margin = Cm(2)
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)

def font(run_or_style, size=None, bold=None):
    f = run_or_style.font
    f.name = "Arial"
    rpr = run_or_style.element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts"); rpr.append(rf)
    for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(k), "Arial")
    if size: f.size = Pt(size)
    if bold is not None: f.bold = bold
    f.color.rgb = RGBColor(0, 0, 0)

def spacing(style, before=0, after=3):
    pf = style.paragraph_format
    pf.space_before, pf.space_after = Pt(before), Pt(after)
    pf.line_spacing_rule = WD_LINE_SPACING.SINGLE
    pf.keep_with_next = style.name.startswith("Heading")

HEAD = {"Title": 15, "Heading 1": 15, "Heading 2": 13, "Heading 3": 11}
for st in d.styles:
    if st.type != 1:  # только стили абзацев
        continue
    if st.name in HEAD:
        font(st, HEAD[st.name], True); spacing(st, 8 if st.name != "Heading 3" else 5, 2)
        st.font.italic = False
    else:
        font(st, 11); spacing(st, 0, 3)
for st in d.styles:
    if st.type == 2 and st.name in ("Hyperlink",):
        font(st, 11)

# таблицы: тонкие рамки, небольшие поля ячеек, без отступов внутри ячеек
def borders(tbl):
    tblPr = tbl._tbl.tblPr
    b = OxmlElement("w:tblBorders")
    for e in ("top", "left", "bottom", "right", "insideH", "insideV"):
        x = OxmlElement(f"w:{e}"); x.set(qn("w:val"), "single"); x.set(qn("w:sz"), "4"); x.set(qn("w:color"), "BFBFBF"); b.append(x)
    tblPr.append(b)
    m = OxmlElement("w:tblCellMar")
    for e, v in (("top", 30), ("bottom", 30), ("left", 80), ("right", 80)):
        x = OxmlElement(f"w:{e}"); x.set(qn("w:w"), str(v)); x.set(qn("w:type"), "dxa"); m.append(x)
    tblPr.append(m)
for t in d.tables:
    borders(t)
    for i, row in enumerate(t.rows):
        for c in row.cells:
            for p in c.paragraphs:
                p.paragraph_format.space_after = Pt(0); p.paragraph_format.space_before = Pt(0)
                for r in p.runs:
                    font(r, 11, True if i == 0 else None)

# списки: без лишних отступов между пунктами
for p in d.paragraphs:
    if p._p.pPr is not None and p._p.pPr.numPr is not None:
        p.paragraph_format.space_after = Pt(1)
    for r in p.runs:
        r.font.name = "Arial"
d.save(str(OUT))
print(OUT)
