"""data/portfolio_table.csv → data/portfolio_table.xlsx (фильтры, закреплённая шапка, цвета светофоров)."""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
HERE = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.reader(open(os.path.join(HERE, "portfolio_table.csv"), encoding="utf-8-sig"), delimiter=";"))
wb = Workbook(); ws = wb.active; ws.title = "Инициативы"
for row in rows:
    ws.append([int(c) if c.isdigit() else c for c in row])
fills = {"зелёный": "DFF3E3", "жёлтый": "FFF4CC", "красный": "FBDADA", "топ-менеджмент": "E8E8E8", "топ": "FBDADA", "донор": "FBDADA", "кандидат": "FFF4CC"}
head = rows[0]
for c in ws[1]:
    c.font = Font(bold=True); c.alignment = Alignment(wrap_text=True, vertical="top")
for col in ("Светофор продукта", "Светофор команды", "Решает", "Клетка матрицы", "Донор"):
    j = head.index(col) + 1
    for i in range(2, ws.max_row + 1):
        v = ws.cell(i, j).value
        if v in fills: ws.cell(i, j).fill = PatternFill("solid", fgColor=fills[v])
for j, h in enumerate(head, 1):
    w = max(len(str(h)), *(len(str(ws.cell(i, j).value or "")) for i in range(2, ws.max_row + 1)))
    ws.column_dimensions[ws.cell(1, j).column_letter].width = min(48, max(8, w + 2))
ws.row_dimensions[1].height = 45
ws.freeze_panes = "C2"; ws.auto_filter.ref = ws.dimensions
ws2 = wb.create_sheet("Как читать")
for row in [
    ["Как читать таблицу", ""],
    ["Фильтр «Донор» = донор", "что закрываем или сокращаем; «Правило донора» — по какому правилу, «Предложение» — почему и сколько ставок"],
    ["Фильтр «Решает» = топ-менеджмент", "список для топа; «Почему у топа» — причина"],
    ["Стоимость → треть", "ставки × 5,5 млн + прочие расходы; три равные группы действующих продуктов"],
    ["Баллы 1–3", "план: 90%+ / 70–90% или нет истории / <70%; окупаемость: до года / 1–2 / дольше; доказанность: A/B / данные / оценка; зависимости: 0–1 / 2 / 3+"],
    ["Вероятность провала", "сумма баллов: 4–6 низкая, 7–9 средняя, 10–12 высокая"],
    ["Клетка матрицы = топ", "средняя треть × высокая; дорогая треть × средняя или высокая"],
    ["Светофор продукта", "выполнение плана: ≥90% зелёный, 70–90% жёлтый, <70% красный"],
    ["Светофор команды", "исправления <30% и есть успешные A/B — зелёный; >50% или нет доведённых тестов — красный; иначе жёлтый"],
    ["Отдача новой ставки", "(прогноз с запросом − без запроса) × точность прошлых прогнозов ÷ число новых ставок"],
    ["Очередь на ставки", "одна на все цели: отдача ÷ средняя окупаемость ставки той же цели (0,6 — новая ставка даст 60% средней); сверху вниз, пока хватает бюджета"],
    ["Правила доноров", "красный 2 полугодия и план <60% — закрыть; 60–70% — −30%; зрелый (основной, рост прогноза <5%, команда больше медианы) — −30%; дубль — объединить, ½ в резерв"],
    ["Даём", "план ≥80%, команда не красная, не кандидат в доноры; >30% команды — частями; новые: с данными/A/B — половина, только оценка — 3 ставки на дискавери"],
    ["Данные", "синтетические; «Помощник продавца» — из условия задачи"],
]:
    ws2.append(row)
ws2["A1"].font = Font(bold=True, size=13); ws2.column_dimensions["A"].width = 38; ws2.column_dimensions["B"].width = 120
for row in ws2.iter_rows(min_row=2):
    row[0].font = Font(bold=True); row[1].alignment = Alignment(wrap_text=True)
wb.save(os.path.join(HERE, "portfolio_table.xlsx")); print("data/portfolio_table.xlsx", ws.max_row - 1, "строк")
