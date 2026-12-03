"""Собирает docs/index.html из docs/solution.md: якоря #s1-3, #s2-5 — на них ведут значки § в прототипе.
Запуск: python3 docs/build.py (нужен pandoc)."""
import os, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
html = subprocess.run(["pandoc", os.path.join(HERE, "solution.md"), "-t", "html5", "--wrap=none"], capture_output=True, text=True, check=True).stdout

def fix(m):
    tag, attrs, text = m.group(1), m.group(2), m.group(3)
    num = re.match(r"(\d+)(?:\.(\d+))?\.?\s", re.sub("<[^>]+>", "", text))
    new_id = f' id="s{num.group(1)}-{num.group(2)}"' if num and num.group(2) else f' id="s{num.group(1)}"' if num else attrs
    return f"<{tag}{new_id}>{text}</{tag}>"

html = re.sub(r"<(h[23])((?:\s+id=\"[^\"]*\")?)>(.*?)</\1>", fix, html, flags=re.S)
page = f"""<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Модель портфельного управления — документ</title>
<style>
body{{margin:0;background:#f2f1f0;color:#1a1a1a;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}}
main{{max-width:860px;margin:24px auto;background:#fff;border-radius:24px;padding:32px 40px 48px}}
h1{{font-size:30px;font-weight:800;letter-spacing:-.01em;margin:0 0 6px}} h2{{font-size:22px;font-weight:800;margin:32px 0 10px}} h3{{font-size:18px;font-weight:700;margin:24px 0 8px}}
h2,h3{{scroll-margin-top:16px;border-radius:12px;padding:4px 8px;margin-left:-8px}}
:target{{background:#fff3c4;animation:flash 2s ease}} @keyframes flash{{from{{background:#ffe066}}}}
table{{border-collapse:collapse;width:100%;font-size:14px;margin:8px 0}} th,td{{border-bottom:1px solid #e8e8e8;padding:6px 8px;text-align:left;vertical-align:top}} th{{color:#757575;font-weight:500}}
a{{color:#0a7ad4}} .top{{display:flex;gap:12px;align-items:center;margin-bottom:12px;font-size:14px}}
.btn{{background:#1a1a1a;color:#fff;text-decoration:none;border-radius:12px;padding:8px 14px}}
</style></head><body><main>
<div class="top"><a class="btn" href="../prototype/">← Прототип дашборда</a><a href="https://github.com/pokirill/avito-pmo-portfolio">Репозиторий</a></div>
{html}
</main></body></html>"""
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(page)
print("docs/index.html", re.findall(r'id="(s\d+(?:-\d+)?)"', page))
