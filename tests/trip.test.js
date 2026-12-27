// npm test, or: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const Trip = require("../www/trip.js");

const people = [
  { id: "a", name: "Asha", color: "#d4ff4d" },
  { id: "b", name: "Rafi", color: "#5eead4" },
  { id: "c", name: "Mina", color: "#a78bfa" },
];
const event = (total, amounts = {}) => ({ id: "e", name: "Hotel", total, amounts, createdAt: 1 });
const trip = (events, contributions = []) => ({ managerId: "a", currency: "$", people, events, contributions });
const gave = (personId, amount) => ({ id: personId + amount, personId, amount, ts: 1 });

test("numbers as people type them", () => {
  assert.equal(Trip.amountOf("1,200"), 1200);
  assert.equal(Trip.amountOf(" 12.5 "), 12.5);
  assert.equal(Trip.amountOf("0"), 0);
  for (const nothing of ["", "  ", null, undefined, "abc", "1.2.3", "Infinity"]) assert.equal(Trip.amountOf(nothing), null);
  assert.equal(Trip.plain(12), "12");
  assert.equal(Trip.plain(12.5), "12.50");
  assert.equal(Trip.plain(0.1 + 0.2), "0.30");
});

test("a total alone is split equally", () => {
  const split = Trip.splitEvent(event("90"), people);
  assert.deepEqual([split.status, split.mode, split.shares], ["ok", "equal", { a: 30, b: 30, c: 30 }]);
});

test("without a total only those with an amount pay", () => {
  const split = Trip.splitEvent(event("", { b: "20", c: "5" }), people);
  assert.deepEqual([split.total, split.mode, split.shares], [25, "own", { a: 0, b: 20, c: 5 }]);
});

test("the others share what is left of the total", () => {
  assert.deepEqual(Trip.splitEvent(event("100", { b: "40" }), people).shares, { a: 30, b: 40, c: 30 });
});

test("amounts that cannot be right are said so", () => {
  const tooMuch = Trip.splitEvent(event("50", { b: "40", c: "30" }), people);
  assert.deepEqual([tooMuch.status, tooMuch.error, tooMuch.tooMuch], ["error", "too-much", 20]);
  assert.equal(Trip.splitEvent(event("100", { a: "10", b: "40", c: "30" }), people).error, "does-not-match");
  assert.equal(Trip.splitEvent(event("80", { a: "10", b: "40", c: "30" }), people).status, "ok");
  assert.equal(Trip.splitEvent(event(""), people).status, "empty");
});

test("the manager pays, and every balance adds up to nothing", () => {
  const all = Trip.settle(trip([event("90"), event("30", { b: "30" })], [gave("b", "50"), gave("c", "10")]));
  assert.deepEqual([all.spent, all.collected, all.managerPaid, all.average], [120, 60, 60, 40]);
  assert.deepEqual(all.rows.map((row) => row.balance), [30, -10, -20]);
});

test("a broken event is named and not counted", () => {
  const all = Trip.settle(trip([event("10", { b: "20" }), event("9")]));
  assert.deepEqual([all.spent, all.broken], [9, ["Hotel"]]);
});

test("a saved trip comes back the same", () => {
  const before = trip([event("90", { b: "40" })], [gave("b", "50")]);
  assert.deepEqual(Trip.fromText(Trip.toText(before)), before);
});

test("a trip saved by TripTrack 2.0 opens", () => {
  const old = '{"v":3,"managerId":"p1","currency":"$","people":[{"id":"p1","name":"Asha"},{"id":"p2","name":"Rafi","color":"#5eead4"}],"contributions":[{"id":"c1","personId":"p2","amount":"50","ts":1}],"scenarios":[{"id":"s1","name":"Hotel","total":"120","createdAt":2,"amounts":{"p2":"","p1":5}}]}';
  const now = Trip.fromText(old);
  assert.equal(now.events[0].name, "Hotel");
  assert.deepEqual(now.events[0].amounts, { p1: "5" });
  assert.ok(now.people[0].color && now.people[0].color !== now.people[1].color);
});

test("anything that is not a trip is no trip", () => {
  for (const wrong of [null, "", "{", "null", "7", '"x"']) assert.equal(Trip.fromText(wrong), null);
  const odd = Trip.fromText('{"people":[null,{"id":""},{"id":"x"}],"managerId":"gone","currency":"?","scenarios":{},"contributions":[{"id":1}]}');
  assert.deepEqual([odd.people.length, odd.managerId, odd.currency, odd.events, odd.contributions], [1, null, "৳", [], []]);
});

test("everybody has a color of their own", () => {
  const many = Trip.newTrip();
  for (let i = 0; i < Trip.COLORS.length; i++) {
    many.people.push({ id: "p" + i, name: "P" + i, color: Trip.freeColor("p" + i, many.people.map((p) => p.color)) });
  }
  assert.equal(new Set(many.people.map((p) => p.color)).size, Trip.COLORS.length);
  const three = trip([]);
  assert.ok(!["#5eead4", "#a78bfa"].includes(Trip.nextColor(three, "a")));
});
