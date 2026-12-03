"""data/portfolio_table.csv → data/portfolio_table.xlsx (фильтры, закреплённая шапка, цвета светофоров)."""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
HERE = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.reader(open(os.path.join(HERE, "portfolio_table.csv"), encoding="utf-8-sig"), delimiter=";"))
wb = Workbook(); ws = wb.active; ws.title = "Инициативы"
for row in rows:
    ws.append([int(c) if c.isdigit() else c for c in row])
fills = {"зелёный": "DFF3E3", "жёлтый": "FFF4CC", "красный": "FBDADA", "топ-менеджмент": "E8E8E8"}
head = rows[0]
for c in ws[1]:
    c.font = Font(bold=True); c.alignment = Alignment(wrap_text=True, vertical="top")
for col in ("Светофор продукта", "Светофор команды", "Уровень ревью"):
    j = head.index(col) + 1
    for i in range(2, ws.max_row + 1):
        v = ws.cell(i, j).value
        if v in fills: ws.cell(i, j).fill = PatternFill("solid", fgColor=fills[v])
for j, h in enumerate(head, 1):
    w = max(len(str(h)), *(len(str(ws.cell(i, j).value or "")) for i in range(2, ws.max_row + 1)))
    ws.column_dimensions[ws.cell(1, j).column_letter].width = min(48, max(8, w + 2))
ws.row_dimensions[1].height = 45
ws.freeze_panes = "C2"; ws.auto_filter.ref = ws.dimensions
wb.save(os.path.join(HERE, "portfolio_table.xlsx")); print("data/portfolio_table.xlsx", ws.max_row - 1, "строк")
