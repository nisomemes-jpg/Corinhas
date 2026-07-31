(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CoroinhasScheduler = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const WEEKDAYS = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function toIsoDate(date) {
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  function parseIsoDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return null;
    const [year, month, day] = iso.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) return null;
    return date;
  }

  function getServiceDates(year, month) {
    const safeYear = Number(year);
    const safeMonth = Number(month);
    if (!Number.isInteger(safeYear) || !Number.isInteger(safeMonth) || safeMonth < 1 || safeMonth > 12) {
      return [];
    }
    const lastDay = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
    const dates = [];
    for (let day = 1; day <= lastDay; day += 1) {
      const date = new Date(Date.UTC(safeYear, safeMonth - 1, day));
      dates.push(toIsoDate(date));
    }
    return dates;
  }

  function getWeekday(iso) {
    const date = parseIsoDate(iso);
    return date ? WEEKDAYS[date.getUTCDay()] : "";
  }

  function formatDate(iso) {
    const date = parseIsoDate(iso);
    if (!date) return String(iso || "");
    return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
  }

  function uniqueIds(values, validIds) {
    const seen = new Set();
    return (Array.isArray(values) ? values : []).filter((id) => {
      if (typeof id !== "string" || seen.has(id) || (validIds && !validIds.has(id))) return false;
      seen.add(id);
      return true;
    });
  }

  function safeMap(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function normalizeRecurringAvailability(value) {
    const raw = safeMap(value);
    const mode = raw.mode === "only" || raw.mode === "except" ? raw.mode : "all";
    const weekdays = Array.from(new Set((Array.isArray(raw.weekdays) ? raw.weekdays : [])
      .map(Number)
      .filter((weekday) => Number.isInteger(weekday) && weekday >= 0 && weekday <= 6)));
    return { mode, weekdays };
  }

  function canServeOnDate(person, iso) {
    const date = parseIsoDate(iso);
    if (!date) return false;
    const recurring = normalizeRecurringAvailability(person?.recurringAvailability);
    const weekday = date.getUTCDay();
    if (recurring.mode === "only") return recurring.weekdays.includes(weekday);
    if (recurring.mode === "except") return !recurring.weekdays.includes(weekday);
    return true;
  }

  function hashString(value) {
    let hash = 2166136261;
    const text = String(value);
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function generatePeriod({ periodKey, people, period, dates: providedDates, seed = 0 }) {
    const safePeople = (Array.isArray(people) ? people : [])
      .filter((person) => person && typeof person.id === "string" && person.name)
      .map((person) => ({ ...person }));
    const personIds = new Set(safePeople.map((person) => person.id));
    const normalizedPeriodKey = /^\d{4}-\d{2}$/.test(String(periodKey || ""))
      ? String(periodKey)
      : "";
    const [year, month] = normalizedPeriodKey.split("-").map(Number);
    const dates = Array.isArray(providedDates)
      ? Array.from(new Set(providedDates.filter((iso) => {
        if (typeof iso !== "string" || !normalizedPeriodKey || !iso.startsWith(`${normalizedPeriodKey}-`)) {
          return false;
        }
        return Boolean(parseIsoDate(iso));
      }))).sort()
      : getServiceDates(year, month);
    const slots = Math.max(1, Math.min(12, Math.round(Number(period?.slots) || 2)));
    const fixed = safeMap(period?.fixed);
    const unavailable = safeMap(period?.unavailable);
    const overrides = safeMap(period?.overrides);
    const diagnostics = [];
    const assignments = {};
    const counts = Object.fromEntries(safePeople.map((person) => [person.id, 0]));
    const lastServed = new Map();
    const remainingMandatory = Object.fromEntries(safePeople.map((person) => [person.id, 0]));

    const rulesByDate = {};
    for (const iso of dates) {
      const fixedIds = uniqueIds(fixed[iso], personIds);
      const includeIds = uniqueIds(overrides[iso]?.include, personIds);
      const excludeIds = new Set(uniqueIds(overrides[iso]?.exclude, personIds));
      const unavailableIds = new Set(uniqueIds(unavailable[iso], personIds));
      const mandatoryIds = uniqueIds([...fixedIds, ...includeIds], personIds);
      rulesByDate[iso] = { fixedIds, includeIds, excludeIds, unavailableIds, mandatoryIds };
      for (const id of mandatoryIds) remainingMandatory[id] += 1;
    }

    for (let dateIndex = 0; dateIndex < dates.length; dateIndex += 1) {
      const iso = dates[dateIndex];
      const rules = rulesByDate[iso];
      const dayAssignments = [];
      const assignedIds = new Set();

      for (const id of rules.mandatoryIds) {
        const source = rules.fixedIds.includes(id) ? "fixed" : "manual";
        dayAssignments.push({ personId: id, source });
        assignedIds.add(id);
        if (rules.unavailableIds.has(id) || rules.excludeIds.has(id)) {
          diagnostics.push({
            type: "constraintConflict",
            date: iso,
            personId: id,
            message: "A pessoa está obrigatória e indisponível no mesmo dia.",
          });
        }
        const person = safePeople.find((item) => item.id === id);
        if (person && !canServeOnDate(person, iso)) {
          diagnostics.push({
            type: "recurringConflict",
            date: iso,
            personId: id,
            message: "A pessoa está obrigatória em um dia fora da disponibilidade recorrente.",
          });
        }
      }

      if (dayAssignments.length > slots) {
        diagnostics.push({
          type: "overCapacity",
          date: iso,
          amount: dayAssignments.length - slots,
          message: `${dayAssignments.length - slots} pessoa(s) acima das vagas configuradas.`,
        });
      }

      while (dayAssignments.length < slots) {
        const candidates = safePeople
          .filter((person) => {
            const id = person.id;
            return !assignedIds.has(id)
              && !rules.unavailableIds.has(id)
              && !rules.excludeIds.has(id)
              && canServeOnDate(person, iso);
          })
          .sort((left, right) => {
            const projectedLeft = counts[left.id] + remainingMandatory[left.id];
            const projectedRight = counts[right.id] + remainingMandatory[right.id];
            if (projectedLeft !== projectedRight) return projectedLeft - projectedRight;
            const lastLeft = lastServed.get(left.id) ?? -9999;
            const lastRight = lastServed.get(right.id) ?? -9999;
            if (lastLeft !== lastRight) return lastLeft - lastRight;
            return hashString(`${periodKey}|${iso}|${seed}|${left.id}`) - hashString(`${periodKey}|${iso}|${seed}|${right.id}`);
          });

        const selected = candidates[0];
        if (!selected) break;
        dayAssignments.push({ personId: selected.id, source: "generated" });
        assignedIds.add(selected.id);
        counts[selected.id] += 1;
        lastServed.set(selected.id, dateIndex);
      }

      for (const id of rules.mandatoryIds) {
        counts[id] += 1;
        lastServed.set(id, dateIndex);
        remainingMandatory[id] = Math.max(0, remainingMandatory[id] - 1);
      }

      if (dayAssignments.length < slots) {
        diagnostics.push({
          type: "vacancies",
          date: iso,
          amount: slots - dayAssignments.length,
          message: `${slots - dayAssignments.length} vaga(s) não preenchida(s).`,
        });
      }

      assignments[iso] = dayAssignments;
    }

    return { assignments, diagnostics, counts, slots, dates };
  }

  function summarize(assignments, people) {
    const rows = (Array.isArray(people) ? people : []).map((person) => ({
      personId: person.id,
      name: person.name,
      role: person.role || "coroinha",
      count: 0,
    }));
    const byId = new Map(rows.map((row) => [row.personId, row]));
    for (const entries of Object.values(safeMap(assignments))) {
      for (const entry of Array.isArray(entries) ? entries : []) {
        const row = byId.get(entry.personId);
        if (row) row.count += 1;
      }
    }
    return rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"));
  }

  return {
    WEEKDAYS,
    formatDate,
    generatePeriod,
    canServeOnDate,
    getServiceDates,
    getWeekday,
    hashString,
    parseIsoDate,
    summarize,
    toIsoDate,
  };
});
