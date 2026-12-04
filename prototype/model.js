// Правила модели из docs/solution.md — единственный источник расчётов для дашборда и итоговой таблицы.
// Номера разделов документа — в комментариях.
(function (root) {
  const RULES = {
    probBuckets: [[4, 6, "низкая"], [7, 9, "средняя"], [10, 12, "высокая"]],                 // 1.2 шаг 2
    matrixTop: { "средняя треть|высокая": true, "дорогая треть|средняя": true, "дорогая треть|высокая": true }, // 1.2 шаг 3
    growthShare: 0.05,                                                                       // 1.1 п.3
    productLight: { green: 0.9, red: 0.7 },                                                  // 2.1
    teamLight: { greenFix: 0.3, redFix: 0.5 },                                               // 2.1
    giveMinExec: 0.8,                                                                        // 2.3
    maxChange: 0.3,                                                                          // 2.3: не больше ±30% команды за полгода
    weakestShare: 0.2,                                                                       // 2.4
    closeBelow: 0.6,                                                                         // 2.4: донор с планом < 60% — закрываем
    cutDonor: 0.3, cutMature: 0.3, cutDuplicate: 0.5,                                        // 2.4: сколько ставок высвобождаем
    matureGrowth: 0.05,                                                                      // 2.4: зрелый — прогноз роста < 5% в год
    discoveryFte: 3,                                                                         // 2.3: новая без доказательств — дискавери
  };
  const THIRD = ["дешёвая треть", "средняя треть", "дорогая треть"];
  let META = {};

  function score(p, all, avgAcc) {
    const s = {};
    // 1.2 шаг 1 — стоимость и трети по всему портфелю
    // трети считаем по действующим продуктам; новые раскладываем по тем же границам
    const sorted = all.filter((x) => !x.is_new).sort((a, b) => a.cost - b.cost);
    s.bounds = [sorted[Math.floor(sorted.length / 3)].cost, sorted[Math.floor((2 * sorted.length) / 3)].cost];
    if (p.is_new) s.third = p.cost < s.bounds[0] ? 0 : p.cost < s.bounds[1] ? 1 : 2;
    else s.third = Math.min(2, Math.floor((sorted.findIndex((x) => x.id === p.id) * 3) / sorted.length));
    s.thirdLabel = THIRD[s.third];
    s.acc = p.is_new ? avgAcc[p.type] : p.accuracy;                       // 2.3: у новой — средняя точность типа
    s.execNow = p.is_new ? null : p.fact_h / p.plan_h;
    // 1.2 шаг 2 — четыре ответа
    const a = {};
    a.qPlan = p.is_new ? 2 : s.execNow >= 0.9 ? 1 : s.execNow >= 0.7 ? 2 : 3;   // у новой истории нет — 2
    a.qPayback = p.e1 > 0 ? 1 : p.e2 > 0 ? 2 : 3;
    a.qEvidence = { "A/B-тест": 1, "данные": 2, "оценка команды": 3 }[p.evidence];
    a.qDeps = p.deps_unconfirmed <= 1 ? 1 : p.deps_unconfirmed === 2 ? 2 : 3;
    s.answers = a;
    s.prob = a.qPlan + a.qPayback + a.qEvidence + a.qDeps;
    s.probLabel = RULES.probBuckets.find(([x, y]) => s.prob >= x && s.prob <= y)[2];
    s.matrixTop = !!RULES.matrixTop[`${s.thirdLabel}|${s.probLabel}`];
    // 2.1 — светофоры
    if (p.is_new) { s.productLight = "new"; s.teamLight = "new"; s.atRisk = false; }
    else {
      s.productLight = p.guard_breach || s.execNow < RULES.productLight.red ? "red" : s.execNow < RULES.productLight.green ? "yellow" : "green";
      s.teamLight = p.fix_share > RULES.teamLight.redFix || p.ab_done === 0 ? "red" : p.fix_share < RULES.teamLight.greenFix && p.ab_win > 0 ? "green" : "yellow";
      s.atRisk = p.expected_pct < RULES.productLight.red;
    }
    // 2.3 — отдача новых ставок: (прогноз с запросом − без запроса) × точность ÷ новые ставки
    s.runRate = p.is_new ? 0 : p.fact_h * 2;
    s.perFte = p.fte ? s.runRate / p.fte : 0;
    s.gain = p.request ? (p.f1 - p.f1b) * s.acc : 0;
    s.yieldNew = p.request ? s.gain / p.request : null;
    s.yieldByYear = p.request ? [1, 2, 3].map((y) => ((p["f" + y] - p["f" + y + "b"]) * s.acc) / p.request) : null;
    s.growthBn = p.type === "деньги" && p.request ? Math.max(0, s.gain) / 1000 : 0;
    // 1.1 — кто решает
    s.reasons = [];
    if (s.matrixTop) s.reasons.push("матрица рисков");
    if (p.is_new) s.reasons.push("новая — ставки из резерва компании");
    else if (p.request > 0 && p.request_outside) s.reasons.push("ставки извне вертикали");
    if (s.growthBn >= RULES.growthShare * META.company_growth_y1_bn) s.reasons.push("≥5% роста компании");
    if (p.legal) s.reasons.push("закон / регулятор");
    s.toTop = s.reasons.length > 0;
    // 2.2 — что делаем по двум светофорам
    s.action = p.is_new ? "новая инициатива — в общую очередь"
      : s.productLight === "red" ? (s.teamLight === "red" ? "процессы и техдолг; кандидат в доноры" : "разбор причин, разработчики временно на другие продукты; кандидат в доноры")
      : s.teamLight === "red" ? "ставки не добавляем: сначала техдолг"
      : s.productLight === "green" && s.teamLight === "green" ? "главный кандидат на ставки" : "держим курс";
    return s;
  }

  function computeAll(data) {
    META = data.meta;
    const ps = data.products.map((p) => ({ ...p }));
    const ex = ps.filter((p) => !p.is_new);
    META.medianFte = [...ex].map((p) => p.fte).sort((a, b) => a - b)[Math.floor(ex.length / 2)];
    const avgAcc = {};
    ["деньги", "сделки", "внутренняя"].forEach((t) => { const a = ex.filter((p) => p.type === t); avgAcc[t] = a.reduce((x, p) => x + p.accuracy, 0) / a.length; });
    ps.forEach((p) => (p.s = score(p, ps, avgAcc)));

    // 2.4 — кандидаты в доноры и действия по донорам
    ["деньги", "сделки", "внутренняя"].forEach((t) => {
      const arr = ex.filter((p) => p.type === t).sort((a, b) => a.s.perFte - b.s.perFte);
      const k = Math.max(1, Math.round(arr.length * RULES.weakestShare));
      arr.slice(0, k).forEach((p) => (p.s.weakest = true));
      META.weakLine = META.weakLine || {}; META.weakLine[t] = arr[k - 1].s.perFte;   // граница нижних 20% в цели
      // средняя окупаемость ставки в цели = годовой результат всех продуктов цели ÷ их ставки
      META.avgPerFte = META.avgPerFte || {}; META.avgPerFte[t] = arr.reduce((x, p) => x + p.s.runRate, 0) / arr.reduce((x, p) => x + p.fte, 0);
    });
    ex.forEach((p) => {
      const s = p.s;
      s.protected = p.legal || p.horizon === "долгая" || p.team_age_years < 1;
      s.donorReasons = [];
      if (s.protected) { s.donor = "защищён"; s.checks = [{ n: 1, q: "Защищён: закон, долгая ставка до контрольной точки, команда моложе года", hit: true, d: p.legal ? "закон или регулятор" : p.horizon === "долгая" ? "долгая ставка" : "команда моложе года" }]; return; }
      if (s.productLight === "red") s.donorReasons.push("красный");
      if (s.weakest) s.donorReasons.push("нижние 20% по окупаемости ставки среди той же цели");
      if (p.manual_candidate) s.donorReasons.push(`предложение вертикали: ${p.manual_candidate}`);
      // 2.4: зрелый — основной продукт без запроса, прогноз без новых ставок растёт < 5% в год, команда не меньше медианной
      s.growth = s.runRate ? p.f1b / s.runRate - 1 : null;
      const mature = p.horizon === "ядро" && !p.request && s.productLight !== "red" && s.growth < RULES.matureGrowth && p.fte >= META.medianFte;
      const redTwice = s.productLight === "red" && p.prev_exec != null && p.prev_exec < RULES.productLight.red;
      const pc = (x) => Math.round(x * 100) + "%";
      // 2.4 — проверки по порядку; первое совпадение решает
      s.mature = { core: p.horizon === "ядро", noAsk: !p.request, slow: s.growth < RULES.matureGrowth, big: p.fte >= META.medianFte, notRed: s.productLight !== "red" };
      s.checks = [
        { n: 1, q: "Защищён: закон, долгая ставка до контрольной точки, команда моложе года", hit: false, d: "нет" },
        { n: 2, q: "Красный второе полугодие подряд, сейчас план < 60%", hit: redTwice && s.execNow < RULES.closeBelow, d: p.prev_exec != null ? `прошлое полугодие ${pc(p.prev_exec)}, сейчас ${pc(s.execNow)}` : `сейчас ${pc(s.execNow)}, прошлого нет` },
        { n: 3, q: "Красный второе полугодие подряд, сейчас план 60–70%", hit: redTwice && s.execNow >= RULES.closeBelow, d: "" },
        { n: 4, q: "Дубль другого продукта (предлагает вертикаль)", hit: p.manual_candidate === "дубль", d: p.manual_candidate === "дубль" ? "да" : "нет" },
        { n: 5, q: "Зрелый: уже зарабатывает, не просит ставок, рост прогноза < 5%, команда больше медианы", hit: mature,
          d: `${s.mature.core ? "уже зарабатывает ✓" : "ставка на рост ✗"} · ${s.mature.noAsk ? "не просит ✓" : "просит ✗"} · рост ${s.growth == null ? "—" : (s.growth >= 0 ? "+" : "−") + (Math.abs(Math.round(s.growth * 1000)) / 10).toString().replace(".", ",") + "%"} ${s.mature.slow ? "✓" : "✗"} · команда ${p.fte} при медиане ${META.medianFte} ${s.mature.big ? "✓" : "✗"}` },
        { n: 6, q: "Красный впервые или нижние 20% по окупаемости ставки среди той же цели", hit: false, d: "" },
      ];
      if (redTwice) {
        const close = s.execNow < RULES.closeBelow;
        s.donor = "донор";
        s.cut = { what: close ? "закрыть" : "сократить на 30%", rule: close ? "красный 2 полугодия, план < 60%" : "красный 2 полугодия, план 60–70%", fte: close ? p.fte : Math.round(p.fte * RULES.cutDonor),
          why: `красный второе полугодие подряд, план ${Math.round(s.execNow * 100)}% (прошлое полугодие ${Math.round(p.prev_exec * 100)}%)${close ? " — ниже 60%" : ""}` };
      } else if (p.manual_candidate === "дубль") {
        s.donor = "донор"; s.cut = { what: "объединить с основным", rule: "дубль", fte: Math.round(p.fte * RULES.cutDuplicate), why: "дублирует другой продукт вертикали (предложение вертикали)" };
      } else if (mature) {
        s.donor = "донор"; s.cut = { what: "сократить на 30%", rule: "зрелый", fte: Math.round(p.fte * RULES.cutMature),
          why: `зрелый: без новых ставок прогноз ${s.growth < 0 ? "снижается на " + Math.abs(Math.round(s.growth * 1000) / 10).toString().replace(".", ",") : "растёт на " + (Math.round(s.growth * 1000) / 10).toString().replace(".", ",")}% в год (порог роста — 5%), команда ${p.fte} ставок при медиане ${META.medianFte}` };
      } else s.donor = s.donorReasons.length ? "кандидат" : "";
      if (s.donor === "кандидат") { s.checks[5].hit = true; s.checks[5].d = s.donorReasons.join(", "); }
      const first = s.checks.findIndex((c) => c.hit); s.checks.forEach((c, i) => (c.skip = first >= 0 && i > first));
    });

    // 2.3 — кому даём: правила
    ps.forEach((p) => {
      const s = p.s; if (!p.request) return;
      if (p.is_new) {
        s.give = p.evidence === "оценка команды"
          ? { ok: true, amount: Math.min(RULES.discoveryFte, p.request), mode: "дискавери", why: ["эффект только оценкой команды — сначала проверить проблему"] }
          : { ok: true, amount: Math.ceil(p.request / 2), mode: "первая часть", why: ["остальное после контрольной точки"] };
        return;
      }
      const why = [];
      if (s.productLight === "red") why.push("продукт красный");
      if (s.teamLight === "red") why.push("команда красная");
      if (s.execNow < RULES.giveMinExec) why.push("план < 80%");
      if (s.yieldNew <= 0) why.push("новые ставки не дают прироста");
      if (s.donor === "кандидат" || s.donor === "донор") why.push("кандидат в доноры");
      const parts = p.request / p.fte > RULES.maxChange;
      s.give = why.length ? { ok: false, why } : { ok: true, amount: parts ? Math.max(1, Math.floor(p.fte * RULES.maxChange)) : p.request, mode: parts ? "частями" : "целиком", why: parts ? ["больше 30% команды — частями"] : [] };
    });

    // 2.3–2.4 — бюджет и одна общая очередь: (резерв + ставки доноров);
    // цели сравниваем без рублей: отдача новой ставки ÷ средняя окупаемость ставки в той же цели
    const freed = ex.filter((p) => p.s.cut).reduce((x, p) => x + p.s.cut.fte, 0);
    META.budgetAll = META.reserve_new_now + freed;
    META.freed = freed;
    let left = META.budgetAll;
    ps.forEach((p) => { if (p.request) p.s.relYield = p.s.yieldNew / META.avgPerFte[p.type]; });
    ps.filter((p) => p.s.give && p.s.give.ok).sort((a, b) => b.s.relYield - a.s.relYield).forEach((p, i) => {
      p.s.queue = i + 1;
      if (p.s.give.amount <= left) { left -= p.s.give.amount; p.s.funded = p.s.give.amount; }
      else { p.s.funded = 0; p.s.give = { ok: false, wait: true, why: ["ждёт резерва: бюджета не хватило"] }; }
    });
    return ps;
  }

  function portfolio(ps, data) {
    const ex = ps.filter((p) => !p.is_new), nw = ps.filter((p) => p.is_new);
    const verticals = {};
    ex.forEach((p) => {
      const v = (verticals[p.vertical] = verticals[p.vertical] || { name: p.vertical, fte: 0, request: 0, revPlan: 0, revFact: 0, ebPlan: 0, ebFact: 0, red: 0, n: 0, top: 0, freed: 0, newReq: 0, newN: 0, moneyFte: 0, got: 0 });
      v.fte += p.fte; v.request += p.request; v.n += 1; v.got += p.s.funded || 0;
      if (p.type === "деньги") { v.revPlan += p.plan_h; v.revFact += p.fact_h; v.ebPlan += p.ebitda_plan_h; v.ebFact += p.ebitda_fact_h; v.moneyFte += p.fte; }
      if (p.s.productLight === "red") v.red += 1;
      if (p.s.toTop) v.top += 1;
      if (p.s.cut) v.freed += p.s.cut.fte;
    });
    nw.forEach((p) => { const v = verticals[p.vertical]; v.newReq += p.request; v.newN += 1; v.got += p.s.funded || 0; });
    // окупаемость ставки вертикали: выручка за год ÷ ставки денежных продуктов; баланс: освобождаем − получаем
    Object.values(verticals).forEach((v) => { v.perFte = (v.revFact * 2) / v.moneyFte; v.balance = v.freed - v.got; v.exec = v.revFact / v.revPlan; });
    // 2.5 — решения по вертикалям: лимит = нынешний − итог; разбор стратегии — план < 80% и окупаемость ставки ниже средней по компании
    const vs = Object.values(verticals);
    META.companyPerFte = vs.reduce((x, v) => x + v.revFact * 2, 0) / vs.reduce((x, v) => x + v.moneyFte, 0);
    vs.forEach((v) => { v.review = v.exec < RULES.giveMinExec && v.perFte < META.companyPerFte; v.reviewOk = !v.review || v.got <= v.freed; });
    // 2.5 — мост LTM по годам, млрд ₽: действующие (одобренный запрос — прогноз со ставками, иначе без),
    // минус то, что теряем у доноров, плюс профинансированные новые
    const money = (p) => p.type === "деньги";
    const ltm = data.ltm.map((y, i) => {
      const k = "f" + (i + 1);
      const exist = ex.filter(money).reduce((x, p) => x + ((p.s.funded ? p[k] : p[k + "b"]) * p.s.acc - p.s.runRate), 0) / 1000;
      const lost = ex.filter((p) => money(p) && p.s.cut).reduce((x, p) => x + p.s.cut.fte * p.s.perFte, 0) / 1000;
      const added = nw.filter(money).reduce((x, p) => x + (p.s.funded ? p[k] * p.s.acc * (p.s.funded / p.request) : 0), 0) / 1000;
      const promised = ex.filter(money).reduce((x, p) => x + (p[k] - p.s.runRate), 0) / 1000;
      const products = exist - lost + added;
      return { ...y, exist_bn: exist, lost_bn: lost, new_bn: added, products_bn: products, promised_bn: promised, gap_bn: y.target_growth_bn - y.base_growth_bn - products };
    });
    const requestsExist = ex.reduce((x, p) => x + p.request, 0), requestsNew = nw.reduce((x, p) => x + p.request, 0);
    const funded = ps.reduce((x, p) => x + (p.s.funded || 0), 0);
    const longFte = ex.filter((p) => p.horizon === "долгая").reduce((x, p) => x + p.fte, 0);
    // воронка дефицита ставок
    const refused = ex.filter((p) => p.request && !p.s.funded).reduce((x, p) => x + p.request, 0);
    const deferred = nw.reduce((x, p) => x + (p.request - (p.s.funded || 0)), 0);
    const partial = ex.filter((p) => p.request && p.s.funded).reduce((x, p) => x + (p.request - p.s.funded), 0);
    const funnel = { asked: requestsExist + requestsNew, budget: META.budgetAll, deficit: requestsExist + requestsNew - META.budgetAll, refused, deferred, partial, funded, left: META.budgetAll - funded };
    return { verticals: Object.values(verticals), ltm, requestsExist, requestsNew, funded, freed: META.freed, budget: META.budgetAll, longFte, funnel,
      top: ex.filter((p) => p.s.toTop), cuts: ex.filter((p) => p.s.cut), newOnes: nw };
  }

  // Сценарий: n ставок от донора получателю. Эффект на выручку по годам, млн ₽ (линейное упрощение).
  function scenario(from, to, n) {
    return [1, 2, 3].map((y) => {
      const perNew = to.request > 0 ? Math.max(0, to.s.yieldByYear[y - 1]) : to.s.perFte * to.s.acc;
      const gain = to.type === "деньги" ? n * perNew : 0;
      const lose = from.type === "деньги" ? n * from.s.perFte : 0;
      return { year: y, gain, lose, net: gain - lose };
    });
  }

  const api = { RULES, computeAll, portfolio, scenario };
  if (typeof module !== "undefined") module.exports = api; else root.PMO = api;
})(typeof window !== "undefined" ? window : globalThis);
