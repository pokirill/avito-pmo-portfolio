"""Синтетические данные портфеля: 60 продуктов, 6 портфелей, 1500 ставок.

Все цифры выдуманы. «Помощник продавца» — цифры из условия задачи.
Запуск: python3 data/generate.py  → data/products.csv, data/ltm.csv, data/portfolio.json
"""
import csv, json, random, os

random.seed(int(os.environ.get("SEED", "26")))  # фиксированный seed — данные воспроизводимы
HERE = os.path.dirname(os.path.abspath(__file__))

VERTICALS = ["Авто", "Товары", "Недвижимость", "Услуги", "Работа", "Горизонталь"]
NAMES = {
    "Авто": ["Проверка истории авто", "Онлайн-оценка авто", "Доставка авто", "Автокредит в объявлении",
             "Запчасти по VIN", "Продвижение дилеров", "Трейд-ин", "Осмотр перед покупкой", "Авто из-за рубежа", "Гараж владельца"],
    "Товары": ["Доставка товаров", "Безопасная сделка", "Возвраты", "Пункты выдачи", "Продвижение частных продавцов",
               "Магазины на платформе", "Ресейл одежды", "Электроника с гарантией", "Поиск по фото", "Подписка продавца"],
    "Недвижимость": ["Ипотека в объявлении", "Посуточная аренда", "Новостройки", "Проверка квартиры", "Сделка онлайн",
                     "Продвижение агентств", "Долгосрочная аренда", "Оценка стоимости", "Загородная недвижимость", "Коммерческая недвижимость"],
    "Услуги": ["Запись к мастеру", "Отзывы и рейтинг", "Продвижение исполнителей", "Онлайн-оплата услуг", "Ремонт под ключ",
               "Каталог услуг", "Гарантия исполнителя", "Чат с исполнителем", "Бизнес-кабинет", "Подбор мастера"],
    "Работа": ["Отклик в один клик", "Подработка", "Платные вакансии", "Резюме-конструктор", "Видеособеседование",
               "Массовый найм", "Проверка работодателя", "Рекомендации вакансий", "Выплаты исполнителям", "Аналитика найма"],
    "Горизонталь": ["Помощник продавца", "Рекомендации", "Поиск", "Платёжная платформа", "Антифрод",
                    "Модерация", "Мессенджер", "Рекламная платформа", "Платформа экспериментов", "Поддержка пользователей"],
}

# Тип обещания и метрика. Деньги — выручка (млн ₽), сделки — тыс. сделок, внутренние — индекс метрики.
TYPES = ["деньги"] * 6 + ["сделки"] * 2 + ["внутренняя"] * 2
INTERNAL_OVERRIDES = {"Антифрод", "Модерация", "Поддержка пользователей", "Платформа экспериментов",
                      "Отзывы и рейтинг", "Проверка работодателя", "Гарантия исполнителя", "Возвраты"}
DEAL_OVERRIDES = {"Безопасная сделка", "Сделка онлайн", "Отклик в один клик", "Запись к мастеру", "Доставка товаров"}
LEGAL = {"Антифрод", "Модерация", "Проверка работодателя"}
LONG_BETS = {"Авто из-за рубежа", "Ресейл одежды", "Сделка онлайн", "Видеособеседование", "Поиск по фото", "Гараж владельца"}
GROWTH = {"Доставка авто", "Трейд-ин", "Магазины на платформе", "Новостройки", "Ремонт под ключ", "Подработка",
          "Рекомендации", "Платёжная платформа", "Онлайн-оплата услуг", "Посуточная аренда", "Подбор мастера", "Помощник продавца"}
MATURE = set()  # зрелость теперь определяется правилом в prototype/model.js
DUPLICATE = {"Подбор мастера"}  # дублирует «Каталог услуг» — предлагается вручную
AB_PROVEN = {"Продвижение частных продавцов", "Долгосрочная аренда", "Массовый найм"}
COST_PER_FTE = 5.5  # млн ₽ в год на ставку (допущение)


def r(a, b, nd=0):
    v = random.uniform(a, b)
    return round(v, nd) if nd else int(round(v))


def fte_split(total=1460, n=60):  # 1460 в продуктах + 40 свободный резерв = 1500
    raw = [random.lognormvariate(3.1, 0.45) for _ in range(n)]
    raw = [min(max(x, 10), 50) for x in raw]
    k = (total - 20) / (sum(raw) - raw[0])  # первый слот — Помощник, 20 ставок
    fte = [20] + [max(10, min(50, round(x * k))) for x in raw[1:]]
    # добиваем ровно до total
    i = 1
    while sum(fte) != total:
        d = 1 if sum(fte) < total else -1
        if 10 <= fte[i] + d <= 50:
            fte[i] += d
        i = i % (n - 1) + 1
    return fte


def main():
    products = []
    order = [(v, n) for v in VERTICALS for n in NAMES[v]]
    order.sort(key=lambda x: x[1] != "Помощник продавца")  # Помощник первым — под фиксированные 20 ставок
    ftes = fte_split()
    for idx, ((vert, name), fte) in enumerate(zip(order, ftes)):
        ptype = "внутренняя" if name in INTERNAL_OVERRIDES else "сделки" if name in DEAL_OVERRIDES else random.choice(TYPES[:6] + ["деньги"] * 2)
        horizon = "долгая" if name in LONG_BETS else "рост" if name in GROWTH else "ядро"
        other_cost = round(fte * COST_PER_FTE * random.uniform(0.1, 0.35), 1)
        cost = round(fte * COST_PER_FTE + other_cost, 1)
        accuracy = round(min(1.1, max(0.45, random.gauss(0.85, 0.15))), 2)
        exec_pct = round(min(1.25, max(0.45, random.gauss(0.9, 0.17))), 2)
        prev_exec = round(min(1.25, max(0.45, random.gauss(exec_pct, 0.12))), 2)
        if ptype == "деньги":
            unit, metric = "млн ₽", "выручка"
            plan = round(fte * random.uniform(3.0, 7.0) * (0.5 if horizon == "долгая" else 1), 0)
        elif ptype == "сделки":
            unit, metric = "тыс. сделок", "сделки"
            plan = round(fte * random.uniform(8, 20), 0)
        else:
            unit, metric = "индекс", "целевая метрика"
            plan = 100.0
        fact = round(plan * exec_pct, 0)
        run_rate = fact * 2  # годовой темп
        growth = {"ядро": 1.08, "рост": 1.35, "долгая": 1.9}[horizon]
        f1 = round(plan * 2 * growth * random.uniform(0.95, 1.15), 0)
        f2 = round(f1 * growth * random.uniform(0.95, 1.1), 0)
        f3 = round(f2 * min(growth, 1.4) * random.uniform(0.95, 1.1), 0)
        # EBITDA: для денежных — выручка минус расходы; для остальных — вклад через финмодель (допущение)
        if ptype == "деньги":
            eb_plan = round(plan - cost / 2, 0)
            eb_fact = round(fact - cost / 2, 0)
            e1, e2, e3 = (round(f - cost * k, 0) for f, k in ((f1, 1.0), (f2, 1.02), (f3, 1.04)))
        else:
            eb_plan = eb_fact = None
            e1 = round(-cost * 0.1 if horizon == "долгая" else cost * random.uniform(0.05, 0.3), 0)
            e2 = round(e1 + cost * 0.3, 0)
            e3 = round(e2 + cost * 0.3, 0)
        request = 0
        if random.random() < 0.35 or horizon != "ядро" and random.random() < 0.5:
            request = r(2, max(3, round(fte * 0.3)))
        request_outside = request > 0 and random.random() < 0.15
        evidence = random.choices(["A/B-тест", "данные", "оценка команды"], [0.45, 0.35, 0.2])[0]
        deps_unconf = random.choices([0, 1, 2, 3, 4], [0.4, 0.25, 0.18, 0.12, 0.05])[0]
        deps_conf = random.choices([0, 1, 2, 3, 5], [0.35, 0.3, 0.2, 0.1, 0.05])[0]
        if vert == "Горизонталь":
            deps_conf += 2
        fix_share = round(min(0.8, max(0.08, random.gauss(0.33, 0.14))), 2)
        ab_done = max(0, int(random.gauss(5, 3)))
        ab_win = min(ab_done, max(0, int(ab_done * random.uniform(0.15, 0.5))))
        expected_pct = round(min(1.2, max(0.4, random.gauss(exec_pct, 0.1))), 2)
        guard_breach = random.random() < 0.06
        team_age_years = round(random.uniform(0.5, 6), 1)
        p = dict(
            id=f"P{idx + 1:02d}", name=name, vertical=vert, type=ptype, horizon=horizon,
            metric=metric, unit=unit, fte=fte, request=request, cost=cost, other_cost=other_cost,
            plan_h=plan, fact_h=fact, prev_exec=prev_exec, accuracy=accuracy,
            revenue_plan_h=plan if ptype == "деньги" else None, revenue_fact_h=fact if ptype == "деньги" else None,
            ebitda_plan_h=eb_plan, ebitda_fact_h=eb_fact,
            f1=f1, f2=f2, f3=f3, e1=e1, e2=e2, e3=e3,
            evidence=evidence, deps_unconfirmed=deps_unconf, deps_confirmed=deps_conf,
            fix_share=fix_share, ab_done=ab_done, ab_win=ab_win, expected_pct=expected_pct,
            guard_breach=guard_breach, legal=name in LEGAL, team_age_years=team_age_years,
            manual_candidate="зрелый" if name in MATURE else "дубль" if name in DUPLICATE else "",
            fte_plan_y1=fte + request, request_outside=request_outside, assumption="",
        )
        if name == "Помощник продавца":  # цифры из условия задачи
            p.update(vertical="Горизонталь", type="деньги", horizon="рост", metric="выручка", unit="млн ₽",
                     fte=20, request=6, plan_h=84, fact_h=57, revenue_plan_h=84, revenue_fact_h=57,
                     ebitda_plan_h=12, ebitda_fact_h=-9, f1=160, f2=310, f3=470, e1=-15, e2=60, e3=135,
                     accuracy=0.68, prev_exec=None, request_outside=True, fte_plan_y1=26, other_cost=22.0, cost=132.0,
                     evidence="оценка команды", deps_unconfirmed=2, deps_confirmed=2,
                     fix_share=0.4, ab_done=1, ab_win=0, expected_pct=0.7, guard_breach=False,
                     team_age_years=2.0, legal=False, manual_candidate="",
                     assumption="Цифры из условия. Доказанность, зависимости и данные команды — допущение, запрашиваем.")
        if name == "Рекламная платформа":  # крупный продукт роста — показывает условие «≥5% роста компании»
            p.update(type="деньги", horizon="рост", metric="выручка", unit="млн ₽", plan_h=650, fact_h=630,
                     revenue_plan_h=650, revenue_fact_h=630, ebitda_plan_h=round(650 - p["cost"] / 2), ebitda_fact_h=round(630 - p["cost"] / 2),
                     f1=1750, f2=2300, f3=2900, e1=round(1750 - p["cost"]), e2=round(2300 - p["cost"] * 1.02), e3=round(2900 - p["cost"] * 1.04),
                     accuracy=0.95, prev_exec=0.97, evidence="A/B-тест")
        if name in AB_PROVEN:  # эффект доказан A/B — реалистичнее для крупных зрелых продуктов
            p["evidence"] = "A/B-тест"
        # Прогноз без новых ставок (второй прогноз команды). Отдельный генератор — не сдвигает остальную синтетику.
        if p["request"] > 0:
            rr = random.Random(p["name"])
            per_fte = p["plan_h"] * 2 / p["fte"]  # сколько даёт одна ставка в год по плану
            k = [rr.uniform(0.4, 1.3) * m for m in (0.7, 1.0, 1.2)]  # отдача новых ставок растёт к 3-му году
            for i, key in enumerate(("f1", "f2", "f3")):
                p[key + "b"] = round(p[key] - p["request"] * per_fte * k[i], 0)
        else:
            p["f1b"], p["f2b"], p["f3b"] = p["f1"], p["f2"], p["f3"]
        if name == "Помощник продавца":  # в условии нет — допущение, запрашиваем
            p.update(f1b=130, f2b=250, f3b=380)
        p["is_new"] = False
        products.append(p)

    # Новые инициативы: ставок пока нет, просят «с нуля». Отдельный генератор — не сдвигает синтетику действующих.
    NEW = [("Авто", "Подписка на обслуживание авто", "деньги", "рост", 12, "данные"),
           ("Товары", "Маркетплейс б/у электроники", "деньги", "долгая", 14, "оценка команды"),
           ("Недвижимость", "Онлайн-сделка с ипотекой", "деньги", "рост", 10, "A/B-тест"),
           ("Услуги", "AI-подбор исполнителя", "сделки", "рост", 8, "данные"),
           ("Работа", "Маркетплейс подработки для бизнеса", "деньги", "долгая", 12, "оценка команды"),
           ("Горизонталь", "AI-модерация объявлений", "внутренняя", "рост", 9, "данные"),
           ("Горизонталь", "Единая программа лояльности", "деньги", "долгая", 15, "оценка команды")]
    rn = random.Random(2026)
    for k, (vert, name, ptype, horizon, req, ev) in enumerate(NEW):
        unit = {"деньги": "млн ₽", "сделки": "тыс. сделок", "внутренняя": "индекс"}[ptype]
        per = {"деньги": rn.uniform(4, 8), "сделки": rn.uniform(10, 20), "внутренняя": rn.uniform(4, 8)}[ptype]
        g = {"рост": (0.6, 1.4, 2.0), "долгая": (0.25, 1.0, 2.2)}[horizon]
        f = [round(req * per * x, 0) for x in g]
        cost = round(req * COST_PER_FTE * 1.2, 1)
        products.append(dict(
            id=f"N{k + 1:02d}", name=name, vertical=vert, type=ptype, horizon=horizon, metric="выручка" if ptype == "деньги" else ptype,
            unit=unit, fte=0, request=req, cost=cost, other_cost=round(cost - req * COST_PER_FTE, 1), is_new=True,
            plan_h=None, fact_h=None, prev_exec=None, accuracy=None, revenue_plan_h=None, revenue_fact_h=None,
            ebitda_plan_h=None, ebitda_fact_h=None, f1=f[0], f2=f[1], f3=f[2], f1b=0, f2b=0, f3b=0,
            e1=round(f[0] - cost, 0), e2=round(f[1] - cost * 1.02, 0), e3=round(f[2] - cost * 1.04, 0),
            evidence=ev, deps_unconfirmed=rn.choice([0, 1, 2, 3]), deps_confirmed=0, fix_share=None, ab_done=None, ab_win=None,
            expected_pct=None, guard_breach=False, legal=False, team_age_years=0, manual_candidate="",
            fte_plan_y1=req, request_outside=True, assumption="Новая инициатива: истории нет, точность — средняя по цели."))

    # Резерв компании сейчас (свободные ставки) и цель доли долгих ставок
    meta = dict(total_fte=1500, fte_in_products=sum(p["fte"] for p in products), reserve_new_now=40, long_bets_target=0.10, cost_per_fte=COST_PER_FTE,
                company_growth_y1_bn=6, note="Все данные синтетические.")
    # LTM: цель и «бизнес сам» в млрд ₽ прироста к текущему году
    ltm = [dict(year="Год 1", target_growth_bn=6.5, base_growth_bn=4.3),
           dict(year="Год 2", target_growth_bn=14.0, base_growth_bn=7.5),
           dict(year="Год 3", target_growth_bn=23.0, base_growth_bn=10.0)]

    with open(os.path.join(HERE, "products.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(products[0].keys()))
        w.writeheader()
        w.writerows(products)
    with open(os.path.join(HERE, "ltm.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(ltm[0].keys()))
        w.writeheader()
        w.writerows(ltm)
    with open(os.path.join(HERE, "portfolio.json"), "w", encoding="utf-8") as f:
        json.dump(dict(meta=meta, ltm=ltm, products=products), f, ensure_ascii=False, indent=1)
    print(len(products), "products,", sum(p["fte"] for p in products), "FTE")


if __name__ == "__main__":
    main()
