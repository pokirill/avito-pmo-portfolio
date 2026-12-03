"""Собирает самодостаточный prototype/index.html: шаблон + правила (model.js) + данные + разделы документа для окон по §.
Запуск: python3 docs/build.py && python3 prototype/build.py
"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
model = open(os.path.join(HERE, "model.js"), encoding="utf-8").read()
data = json.load(open(os.path.join(ROOT, "data", "portfolio.json"), encoding="utf-8"))
doc = open(os.path.join(ROOT, "docs", "index.html"), encoding="utf-8").read()
# разделы документа: от заголовка с id="sX-Y" до следующего h2/h3
sections = {}
for m in re.finditer(r'<(h[23]) id="s(\d+)-(\d+)">(.*?)</\1>(.*?)(?=<h[23][ >]|</main>)', doc, flags=re.S):
    sections[f"{m.group(2)}.{m.group(3)}"] = {"title": re.sub("<[^>]+>", "", m.group(4)), "html": m.group(5).strip()}
out = (tpl.replace("/*MODEL*/", model)
          .replace("/*DATA*/", json.dumps(data, ensure_ascii=False))
          .replace("/*DOCSEC*/", json.dumps(sections, ensure_ascii=False)))
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(out)
print("prototype/index.html", len(out) // 1024, "KB; разделы:", ", ".join(sections))
