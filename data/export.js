// Итоговая таблица для задания: исходные данные + расчёт по правилам модели (prototype/model.js).
// Запуск: node data/export.js → data/portfolio_table.csv (UTF-8 с BOM — открывается в Excel)
const fs = require("fs"), path = require("path");
const PMO = require("../prototype/model.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "portfolio.json"), "utf8"));
const ps = PMO.computeAll(data);
const L = { green: "зелёный", yellow: "жёлтый", red: "красный", new: "нет истории" };
const r = (x, d = 1) => (x == null || isNaN(x) ? "" : (Math.round(x * 10 ** d) / 10 ** d).toString().replace(".", ","));
const pct = (x) => (x == null ? "" : Math.round(x * 100) + "%");
const decision = (p) => {
  if (p.s.cut) return `${p.s.cut.what}: −${p.s.cut.fte} ставок (${p.s.cut.why})`;
  if (!p.request) return p.s.donor === "кандидат" ? "кандидат в доноры: разбор причин" : "держим курс";
  if (p.s.give.ok) return `дать ${p.s.funded} из ${p.request} (${p.s.give.mode})`;
  return `не давать: ${p.s.give.why.join(", ")}`;
};
const cols = [
  ["ID", (p) => p.id], ["Инициатива", (p) => p.name], ["Дирекция", (p) => p.vertical], ["Новая", (p) => (p.is_new ? "да" : "нет")],
  ["Тип обещания", (p) => p.type], ["Горизонт", (p) => p.horizon], ["Главная метрика, ед.", (p) => p.unit],
  ["Ставки", (p) => p.fte], ["Запрос ставок", (p) => p.request || ""], ["Стоимость, млн ₽/год", (p) => r(p.cost)],
  ["План полугодия", (p) => r(p.plan_h, 0)], ["Факт полугодия", (p) => r(p.fact_h, 0)], ["Выполнение плана", (p) => pct(p.s.execNow)],
  ["EBITDA план/факт, млн ₽", (p) => (p.ebitda_plan_h == null ? "" : `${p.ebitda_plan_h} / ${p.ebitda_fact_h}`)],
  ["Прогноз год 1/2/3 с запросом", (p) => `${p.f1} / ${p.f2} / ${p.f3}`], ["Прогноз год 1/2/3 без запроса", (p) => (p.request ? `${p.f1b} / ${p.f2b} / ${p.f3b}` : "")],
  ["Точность прошлых прогнозов", (p) => pct(p.s.acc) + (p.is_new ? " (средняя по типу)" : "")],
  ["Доказан эффект", (p) => p.evidence], ["Неподтв. зависимости", (p) => p.deps_unconfirmed],
  ["Треть по стоимости", (p) => p.s.thirdLabel], ["Вероятность провала, баллы", (p) => `${p.s.prob} (${p.s.probLabel})`],
  ["Уровень ревью", (p) => (p.s.toTop ? "топ-менеджмент" : "дирекция")], ["Почему у топа", (p) => p.s.reasons.join("; ")],
  ["Светофор продукта", (p) => L[p.s.productLight]], ["Светофор команды", (p) => L[p.s.teamLight]],
  ["Доля времени на исправления", (p) => pct(p.fix_share)], ["A/B доведено / успешных", (p) => (p.ab_done == null ? "" : `${p.ab_done} / ${p.ab_win}`)],
  ["Отдача новой ставки, год 1", (p) => r(p.s.yieldNew)], ["Даёт одна ставка сейчас", (p) => (p.fte ? r(p.s.perFte) : "")],
  ["Статус донора", (p) => p.s.donor || ""], ["Решение", decision],
];
const esc = (v) => { const s = String(v ?? ""); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const lines = [cols.map((c) => c[0]).join(";"), ...ps.map((p) => cols.map((c) => esc(c[1](p))).join(";"))];
fs.writeFileSync(path.join(__dirname, "portfolio_table.csv"), "﻿" + lines.join("\n"));
console.log("data/portfolio_table.csv:", ps.length, "строк,", cols.length, "колонок");
