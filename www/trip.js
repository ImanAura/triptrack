// What a trip is, and who owes what. No screen and no storage in here, so it can be tested alone.
(function (root) {
  "use strict";

  const CURRENCIES = ["৳", "$", "€", "£", "₹", "₨", "د.إ", "﷼", "¥"];
  const COLORS = [
    "#d4ff4d", "#5eead4", "#a78bfa", "#f5c14e", "#fb7185", "#60a5fa", "#f472b6", "#4ade80", "#38bdf8",
    "#c084fc", "#facc15", "#2dd4bf", "#fda4af", "#a3e635", "#67e8f9", "#e879f9", "#fbbf24", "#34d399",
    "#818cf8", "#fb923c", "#22d3ee", "#c4b5fd", "#86efac", "#f87171", "#93c5fd", "#fde047", "#7dd3fc",
  ];
  /** Less than half a cent is nothing. */
  const NOTHING = 0.005;

  const newTrip = () => ({ managerId: null, currency: CURRENCIES[0], people: [], contributions: [], events: [] });
  const newId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

  /** The number somebody typed, or null when there is none. "1,200" is 1200. */
  function amountOf(typed) {
    if (typed == null) return null;
    const text = String(typed).replace(/[,\s]/g, "");
    if (text === "") return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }

  /** 1200, 12.50: two places only where they are needed. */
  function plain(number) {
    const rounded = Math.round((Number.isFinite(number) ? number : 0) * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  }

  function freeColor(seed, taken) {
    let hash = 0;
    for (const letter of String(seed || "x")) hash = ((hash << 5) - hash + letter.charCodeAt(0)) | 0;
    const start = Math.abs(hash);
    for (let i = 0; i < COLORS.length; i++) {
      const color = COLORS[(start + i) % COLORS.length];
      if (!taken.includes(color)) return color;
    }
    return COLORS[start % COLORS.length];
  }

  /** The next color nobody else has. */
  function nextColor(trip, id) {
    const taken = trip.people.filter((p) => p.id !== id).map((p) => p.color);
    const now = COLORS.indexOf(trip.people.find((p) => p.id === id)?.color);
    for (let i = 1; i <= COLORS.length; i++) {
      const color = COLORS[(now + i) % COLORS.length];
      if (!taken.includes(color)) return color;
    }
    return COLORS[(now + 1) % COLORS.length];
  }

  /** Everybody gets a color of their own. */
  function paint(trip) {
    const taken = [];
    for (const person of trip.people) {
      if (COLORS.includes(person.color) && !taken.includes(person.color)) taken.push(person.color);
      else person.color = null;
    }
    for (const person of trip.people) {
      if (person.color) continue;
      person.color = freeColor(person.id + "|" + person.name, taken);
      taken.push(person.color);
    }
    return trip;
  }

  /** How one event is split. Status: "empty", "ok" or "error". */
  function splitEvent(event, people) {
    const result = { status: "empty", total: 0, shares: {}, error: "", mode: "none", tooMuch: 0, set: 0 };
    if (people.length === 0) return result;

    const total = amountOf(event.total);
    const own = {};
    let ownSum = 0;
    for (const { id } of people) {
      const amount = amountOf(event.amounts?.[id]);
      if (amount !== null && amount > NOTHING) {
        own[id] = amount;
        ownSum += amount;
      }
    }
    const withOwn = Object.keys(own).length;
    if (total === null && withOwn === 0) return result;

    // No total: only those with an amount pay.
    if (total === null) {
      for (const { id } of people) result.shares[id] = own[id] || 0;
      return Object.assign(result, { status: "ok", total: ownSum, mode: "own" });
    }
    if (withOwn === 0) {
      for (const { id } of people) result.shares[id] = total / people.length;
      return Object.assign(result, { status: "ok", total, mode: "equal" });
    }
    if (ownSum > total + NOTHING) {
      return Object.assign(result, { status: "error", total, error: "too-much", set: ownSum, tooMuch: ownSum - total });
    }
    const others = people.length - withOwn;
    if (others === 0 && Math.abs(total - ownSum) > NOTHING) {
      return Object.assign(result, { status: "error", total, error: "does-not-match", set: ownSum });
    }
    for (const { id } of people) result.shares[id] = id in own ? own[id] : (total - ownSum) / others;
    return Object.assign(result, { status: "ok", total, mode: "mixed" });
  }

  /**
   * The whole trip. The manager collects the money and pays for everything, so what was spent
   * beyond what was collected came out of the manager's own pocket.
   */
  function settle(trip) {
    const { people, managerId } = trip;
    const share = Object.fromEntries(people.map((p) => [p.id, 0]));
    const gave = Object.fromEntries(people.map((p) => [p.id, 0]));
    const totals = [];
    const broken = [];
    let spent = 0;
    for (const event of trip.events) {
      const split = splitEvent(event, people);
      if (split.status === "error") broken.push(event.name || "Untitled");
      if (split.status !== "ok") continue;
      spent += split.total;
      if (split.total > 0) totals.push(split.total);
      for (const { id } of people) share[id] += split.shares[id] || 0;
    }
    for (const given of trip.contributions) {
      if (given.personId in gave) gave[given.personId] += amountOf(given.amount) || 0;
    }
    const collected = people.reduce((sum, p) => (p.id === managerId ? sum : sum + gave[p.id]), 0);
    const managerPaid = managerId ? spent - collected : 0;
    return {
      spent,
      collected,
      managerPaid,
      average: people.length ? spent / people.length : 0,
      totals,
      broken,
      rows: people.map((person) => {
        const isManager = person.id === managerId;
        const paid = isManager ? managerPaid : gave[person.id];
        return {
          id: person.id,
          name: person.name || "Unnamed",
          color: person.color || COLORS[0],
          isManager,
          paid,
          share: share[person.id],
          balance: paid - share[person.id],
        };
      }),
    };
  }

  const given = (trip, id) =>
    trip.contributions.filter((c) => c.personId === id).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const givenSum = (trip, id) => given(trip, id).reduce((sum, c) => sum + (amountOf(c.amount) || 0), 0);
  const hasOwnAmounts = (event) => Object.values(event.amounts || {}).some((a) => (amountOf(a) || 0) > NOTHING);

  /** The saved form. "scenarios" is what TripTrack always called events in its files; it stays readable by old and new. */
  function toText(trip) {
    return JSON.stringify({
      v: 3,
      managerId: trip.managerId,
      currency: trip.currency,
      people: trip.people.map(({ id, name, color }) => ({ id, name, color })),
      contributions: trip.contributions.map(({ id, personId, amount, ts }) => ({ id, personId, amount, ts })),
      scenarios: trip.events.map(({ id, name, total, createdAt, amounts }) => ({
        id,
        name,
        total,
        createdAt: createdAt || null,
        amounts: Object.fromEntries(
          Object.entries(amounts || {}).filter(([, a]) => a !== "" && a != null).map(([who, a]) => [who, String(a)]),
        ),
      })),
    });
  }

  const list = (value) => (Array.isArray(value) ? value.filter((one) => one && one.id) : []);
  const text = (value) => String(value ?? "");

  /** A saved trip, or null when the text is not one. */
  function fromText(saved) {
    let raw;
    try {
      raw = JSON.parse(saved);
    } catch {
      return null;
    }
    if (!raw || typeof raw !== "object") return null;
    const trip = newTrip();
    trip.people = list(raw.people).map((p) => ({ id: text(p.id), name: text(p.name), color: p.color ? text(p.color) : null }));
    trip.managerId = trip.people.some((p) => p.id === text(raw.managerId)) ? text(raw.managerId) : null;
    if (CURRENCIES.includes(raw.currency)) trip.currency = raw.currency;
    trip.contributions = list(raw.contributions)
      .filter((c) => c.personId)
      .map((c) => ({ id: text(c.id), personId: text(c.personId), amount: text(c.amount), ts: c.ts || Date.now() }));
    trip.events = list(raw.scenarios).map((e) => ({
      id: text(e.id),
      name: text(e.name),
      total: text(e.total),
      createdAt: Number(e.createdAt) || null,
      amounts: Object.fromEntries(
        Object.entries(e.amounts && typeof e.amounts === "object" ? e.amounts : {})
          .filter(([, a]) => a !== "" && a != null)
          .map(([who, a]) => [who, String(a)]),
      ),
    }));
    return paint(trip);
  }

  const Trip = {
    CURRENCIES, COLORS, NOTHING, newTrip, newId, amountOf, plain, freeColor, nextColor, splitEvent, settle,
    given, givenSum, hasOwnAmounts, toText, fromText,
  };
  if (typeof module === "object" && module.exports) module.exports = Trip;
  else root.Trip = Trip;
})(globalThis);
