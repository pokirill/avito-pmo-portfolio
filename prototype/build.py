"""Собирает самодостаточный prototype/index.html: шаблон + правила (model.js) + данные (data/portfolio.json).
Запуск: python3 prototype/build.py
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
model = open(os.path.join(HERE, "model.js"), encoding="utf-8").read()
data = json.load(open(os.path.join(ROOT, "data", "portfolio.json"), encoding="utf-8"))
out = tpl.replace("/*MODEL*/", model).replace("/*DATA*/", json.dumps(data, ensure_ascii=False))
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(out)
print("prototype/index.html", len(out) // 1024, "KB")
