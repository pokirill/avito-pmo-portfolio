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
  if (p.s.cut) return `${p.s.cut.what}: −${p.s.cut.fte} ставок — ${p.s.cut.why}`;
  if (!p.request) return p.s.donor === "кандидат" ? "кандидат в доноры: разбор причин" : "держим курс";
  if (p.s.give.ok) return `дать ${p.s.funded} из ${p.request} (${p.s.give.mode})`;
  return `не давать: ${p.s.give.why.join(", ")}`;
};
const qp = (p) => p.s.answers;
const cols = [
  ["ID", (p) => p.id], ["Продукт", (p) => p.name], ["Вертикаль", (p) => p.vertical], ["Новый", (p) => (p.is_new ? "да" : "нет")],
  ["Цель", (p) => ({ "деньги": "выручка", "сделки": "сделки", "внутренняя": "опыт и безопасность" }[p.type])],
  ["Срок эффекта (горизонт)", (p) => ({ "ядро": "основной продукт", "рост": "рост: 1–2 года", "долгая": "долгая ставка: 2–3 года" }[p.horizon])],
  ["Ставки сейчас", (p) => p.fte], ["Запрос ставок", (p) => p.request || ""],
  // кто решает: матрица
  ["Стоимость в год, млн ₽", (p) => r(p.cost)], ["Треть по стоимости", (p) => p.s.thirdLabel],
  ["Балл: план", (p) => qp(p).qPlan], ["Балл: окупаемость", (p) => qp(p).qPayback], ["Балл: доказанность", (p) => qp(p).qEvidence], ["Балл: зависимости", (p) => qp(p).qDeps],
  ["Вероятность провала", (p) => `${p.s.prob} — ${p.s.probLabel}`], ["Клетка матрицы", (p) => (p.s.matrixTop ? "топ" : "вертикаль")],
  ["Решает", (p) => (p.s.toTop ? "топ-менеджмент" : "вертикаль")], ["Почему у топа", (p) => p.s.reasons.join("; ")],
  // как идёт: светофоры
  ["План полугодия", (p) => r(p.plan_h, 0)], ["Факт полугодия", (p) => r(p.fact_h, 0)], ["Единица", (p) => p.unit], ["Выполнение плана", (p) => pct(p.s.execNow)],
  ["Светофор продукта", (p) => L[p.s.productLight]],
  ["Время на исправления", (p) => pct(p.fix_share)], ["A/B доведено", (p) => p.ab_done ?? ""], ["A/B успешных", (p) => p.ab_win ?? ""],
  ["Светофор команды", (p) => L[p.s.teamLight]], ["Что делаем по светофорам", (p) => p.s.action],
  // ставки
  ["Окупаемость ставки: выручка за год ÷ ставки", (p) => (p.fte ? r(p.s.perFte) : "")], ["Нижние 20% по окупаемости среди той же цели", (p) => (p.s.weakest ? "да" : "")],
  ["Прогноз год 1: с запросом", (p) => p.f1], ["Прогноз год 1: без запроса", (p) => (p.request ? p.f1b : "")],
  ["Рост прогноза без новых ставок", (p) => (p.s.growth == null ? "" : pct(p.s.growth))],
  ["Точность прошлых прогнозов", (p) => pct(p.s.acc) + (p.is_new ? " (средняя по цели)" : "")], ["Доказан эффект", (p) => p.evidence],
  ["Отдача новой ставки, год 1", (p) => r(p.s.yieldNew)],
  ["Отдача ÷ средняя окупаемость ставки цели", (p) => (p.request && p.s.relYield != null ? r(p.s.relYield, 2) : "")], ["Место в общей очереди", (p) => p.s.queue || ""],
  ["Донор", (p) => p.s.donor || ""], ["Правило донора", (p) => (p.s.cut ? p.s.cut.rule : "")], ["Освобождаем ставок", (p) => (p.s.cut ? p.s.cut.fte : "")],
  ["Даём ставок", (p) => p.s.funded || ""], ["Предложение", decision],
];
const esc = (v) => { const s = String(v ?? ""); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const lines = [cols.map((c) => c[0]).join(";"), ...ps.map((p) => cols.map((c) => esc(c[1](p))).join(";"))];
fs.writeFileSync(path.join(__dirname, "portfolio_table.csv"), "﻿" + lines.join("\n"));
console.log("data/portfolio_table.csv:", ps.length, "строк,", cols.length, "колонок");
