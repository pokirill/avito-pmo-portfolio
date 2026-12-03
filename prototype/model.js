// Правила модели из docs/solution.md. Один источник расчётов для дашборда и проверок.
// Номера разделов в комментариях — ссылки на документ.
(function (root) {
  const RULES = {
    probBuckets: [[4, 6, "низкая"], [7, 9, "средняя"], [10, 12, "высокая"]],          // 1.3 шаг 2
    matrixTop: { "средняя треть|высокая": true, "дорогая треть|средняя": true, "дорогая треть|высокая": true }, // 1.3 шаг 3
    growthShare: 0.05,                                                                  // 1.2 п.3
    productLight: { green: 0.9, red: 0.7 },                                             // 2.1
    teamLight: { greenFix: 0.3, redFix: 0.5 },                                          // 2.1
    giveMinExec: 0.8,                                                                   // 2.3
    maxChange: 0.2,                                                                     // 2.3
    weakestShare: 0.2,                                                                  // 2.4
    typeShares: { "деньги": 0.7, "сделки": 0.15, "внутренняя": 0.15 },                 // 1.1 — доли ставок по типам (задаёт топ, допущение)
  };

  const thirdLabel = ["дешёвая треть", "средняя треть", "дорогая треть"];

  function score(p, all) {
    // 1.3 шаг 1 — стоимость и трети по всему портфелю
    const sorted = [...all].sort((a, b) => a.cost - b.cost);
    const rank = sorted.findIndex((x) => x.id === p.id);
    const third = Math.min(2, Math.floor((rank * 3) / sorted.length));
    const bounds = [sorted[Math.floor(sorted.length / 3)].cost, sorted[Math.floor((2 * sorted.length) / 3)].cost];

    // 1.3 шаг 2 — четыре ответа
    const exec = p.fact_h / p.plan_h; // план прошлого (только что закрытого) полугодия
    const qPlan = exec >= 0.9 ? 1 : exec >= 0.7 ? 2 : 3;
    const qPayback = p.e1 > 0 ? 1 : p.e2 > 0 ? 2 : 3;
    const qEvidence = { "A/B-тест": 1, "данные": 2, "оценка команды": 3 }[p.evidence];
    const qDeps = p.deps_unconfirmed <= 1 ? 1 : p.deps_unconfirmed === 2 ? 2 : 3;
    const prob = qPlan + qPayback + qEvidence + qDeps;
    const probLabel = RULES.probBuckets.find(([a, b]) => prob >= a && prob <= b)[2];

    // 1.3 шаг 3 — клетка матрицы
    const cell = `${thirdLabel[third]}|${probLabel}`;
    const matrixTop = !!RULES.matrixTop[cell];

    // 1.2 — кто решает
    const runRate = p.fact_h * 2;
    const corrected = p.f1 * p.accuracy;
    const growthBn = p.type === "деньги" ? Math.max(0, corrected - runRate) / 1000 : 0;
    const reasons = [];
    if (matrixTop) reasons.push("матрица рисков");
    if (p.request > 0 && p.request_outside) reasons.push("ставки извне вертикали");
    if (growthBn >= RULES.growthShare * META.company_growth_y1_bn) reasons.push("≥5% роста компании");
    if (p.legal) reasons.push("закон / регулятор");

    // 2.1 — светофоры
    const execNow = p.fact_h / p.plan_h;
    const productLight = p.guard_breach || execNow < RULES.productLight.red ? "red" : execNow < RULES.productLight.green ? "yellow" : "green";
    const teamLight = p.fix_share > RULES.teamLight.redFix || p.ab_done === 0 ? "red"
      : p.fix_share < RULES.teamLight.greenFix && p.ab_win > 0 ? "green" : "yellow";
    const atRisk = p.expected_pct < RULES.productLight.red;

    // 2.3 — отдача новых ставок: (прогноз с запросом − прогноз без запроса) × точность ÷ новые ставки, год 1
    const gain = (p.f1 - p.f1b) * p.accuracy;
    const yieldNew = p.request > 0 ? gain / p.request : null;
    const yieldByYear = p.request > 0 ? [1, 2, 3].map((y) => ((p["f" + y] - p["f" + y + "b"]) * p.accuracy) / p.request) : null;
    const perFte = runRate / p.fte;

    // 2.2 — решение по двум светофорам
    let action;
    if (productLight === "red") action = teamLight === "red" ? "процессы и техдолг; кандидат в доноры" : "разбор причин; разработчики временно на другие продукты; кандидат в доноры";
    else if (teamLight === "red") action = "ставки не добавляем: сначала техдолг";
    else if (productLight === "green" && teamLight === "green") action = "главный кандидат на ставки";
    else action = "держим курс";

    // 2.3 — даём ли ставки
    let give = null;
    if (p.request > 0) {
      const why = [];
      if (productLight === "red") why.push("продукт красный");
      if (teamLight === "red") why.push("команда красная");
      if (execNow < RULES.giveMinExec) why.push("план < 80%");
      if (yieldNew <= 0) why.push("новые ставки не дают прироста");
      const parts = p.request / p.fte > RULES.maxChange;
      give = why.length ? { ok: false, why } : { ok: true, parts, why: parts ? ["больше 20% команды — частями"] : [] };
    }

    return {
      third, thirdLabel: thirdLabel[third], bounds, answers: { qPlan, qPayback, qEvidence, qDeps }, prob, probLabel,
      matrixTop, reasons, toTop: reasons.length > 0, execNow, productLight, teamLight, atRisk,
      runRate, corrected, gain, yieldNew, yieldByYear, perFte, action, give, growthBn,
    };
  }

  let META = { company_growth_y1_bn: 20 };

  function computeAll(data) {
    META = data.meta;
    const ps = data.products.map((p) => ({ ...p }));
    ps.forEach((p) => (p.s = score(p, ps)));

    // 2.4 — кандидаты в доноры: красный; нижние 20% по продуктивности в своём типе; вручную — зрелые, дубли
    const byType = {};
    ps.forEach((p) => (byType[p.type] = byType[p.type] || []).push(p));
    Object.values(byType).forEach((arr) => {
      const sorted = [...arr].sort((a, b) => a.s.perFte - b.s.perFte);
      const cut = Math.max(1, Math.round(arr.length * RULES.weakestShare));
      sorted.slice(0, cut).forEach((p) => (p.s.weakest = true));
    });
    ps.forEach((p) => {
      const protectedP = p.legal || p.horizon === "долгая" || p.team_age_years < 1;
      const reasons = [];
      if (p.s.productLight === "red") reasons.push("красный");
      if (p.s.weakest) reasons.push("нижние 20% по отдаче в типе");
      if (p.manual_candidate) reasons.push(`по предложению: ${p.manual_candidate}`);
      p.s.donorReasons = protectedP ? [] : reasons;
      p.s.protected = protectedP;
      const redTwice = p.s.productLight === "red" && p.prev_exec != null && p.prev_exec < RULES.productLight.red;
      p.s.donor = protectedP ? "не донор" : redTwice ? "донор" : reasons.length ? "кандидат" : "";
      if (p.s.give && p.s.give.ok && (p.s.donor === "кандидат" || p.s.donor === "донор")) p.s.give = { ok: false, why: ["кандидат в доноры"] };
    });
    // 2.3 — очередь выдачи: внутри типа по убыванию отдачи
    // 2.3 — очередь внутри типа по отдаче; бюджет типа = (резерв + ставки доноров) × доля типа (1.1)
    const donorFree = ps.filter((p) => p.s.donor === "донор").reduce((s, p) => s + Math.round(p.fte * 0.5), 0);
    const budgetAll = META.reserve_new_now + donorFree;
    ["деньги", "сделки", "внутренняя"].forEach((t) => {
      let left = Math.round(budgetAll * RULES.typeShares[t]);
      ps.filter((p) => p.type === t && p.s.give && p.s.give.ok).sort((a, b) => b.s.yieldNew - a.s.yieldNew).forEach((p, i) => {
        p.s.queue = i + 1;
        if (p.request <= left) { left -= p.request; p.s.funded = true; }
        else { p.s.funded = false; p.s.give = { ok: false, wait: true, why: ["в очереди: не хватило резерва типа «" + t + "»"] }; }
      });
    });
    META.budgetAll = budgetAll;
    return ps;
  }

  function portfolio(ps, data) {
    const verticals = {};
    ps.forEach((p) => {
      const v = (verticals[p.vertical] = verticals[p.vertical] || { name: p.vertical, fte: 0, request: 0, revPlan: 0, revFact: 0, ebPlan: 0, ebFact: 0, red: 0, n: 0, top: 0, donorFte: 0 });
      v.fte += p.fte; v.request += p.request; v.n += 1;
      if (p.type === "деньги") { v.revPlan += p.plan_h; v.revFact += p.fact_h; v.ebPlan += p.ebitda_plan_h; v.ebFact += p.ebitda_fact_h; }
      if (p.s.productLight === "red") v.red += 1;
      if (p.s.toTop) v.top += 1;
      if (p.s.donor === "донор") v.donorFte += Math.round(p.fte * 0.5);
    });
    // LTM: прирост от продуктов (денежные, с поправкой на точность), млрд ₽
    // 2.5 — вклад продуктов: прогноз с запросом, только если запрос одобрен; иначе прогноз без новых ставок
    const ltm = data.ltm.map((y, i) => {
      const key = ["f1", "f2", "f3"][i];
      const used = (p) => (p.s.give && p.s.give.ok ? p[key] : p[key + "b"]);
      const add = ps.filter((p) => p.type === "деньги").reduce((s, p) => s + (used(p) * p.accuracy - p.s.runRate), 0) / 1000;
      const promised = ps.filter((p) => p.type === "деньги").reduce((s, p) => s + (p[key] - p.s.runRate), 0) / 1000;
      return { ...y, products_bn: add, promised_bn: promised, gap_bn: y.target_growth_bn - y.base_growth_bn - add };
    });
    const requests = ps.reduce((s, p) => s + p.request, 0);
    const donorFte = ps.filter((p) => p.s.donor === "донор").reduce((s, p) => s + Math.round(p.fte * 0.5), 0);
    const candidateFte = ps.filter((p) => p.s.donor === "кандидат").reduce((s, p) => s + Math.round(p.fte * 0.2), 0);
    const longFte = ps.filter((p) => p.horizon === "долгая").reduce((s, p) => s + p.fte, 0);
    return { verticals: Object.values(verticals), ltm, requests, donorFte, candidateFte, longFte, top: ps.filter((p) => p.s.toTop) };
  }

  // Сценарий: n ставок от донора получателю. Эффект на выручку по годам, млн ₽ (линейное упрощение).
  function scenario(from, to, n) {
    return [1, 2, 3].map((y) => {
      const perNew = to.request > 0 ? Math.max(0, to.s.yieldByYear[y - 1]) : to.s.perFte * to.accuracy;
      const gain = to.type === "деньги" ? n * perNew : 0;
      const lose = from.type === "деньги" ? n * from.s.perFte : 0;
      return { year: y, gain, lose, net: gain - lose };
    });
  }

  const api = { RULES, computeAll, portfolio, scenario };
  if (typeof module !== "undefined") module.exports = api; else root.PMO = api;
})(typeof window !== "undefined" ? window : globalThis);
