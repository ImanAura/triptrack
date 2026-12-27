// The one screen of TripTrack: people, money collected, events, and the overall split.
(function () {
  "use strict";
  const { CURRENCIES, NOTHING, amountOf, plain, splitEvent, settle } = window.Trip;
  const Phone = window.Phone;
  const $ = (id) => document.getElementById(id);

  let trip = window.Trip.newTrip();
  let editing = false;
  /** Which events show their individual amounts, and which people their list of payments. */
  let open = { amounts: {}, payments: {} };

  // --- Small helpers ---

  const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (sign) => ENTITIES[sign]);
  const money = (number) => safe(trip.currency) + plain(number);
  const nameOf = (person) => person?.name || "Unnamed";
  const dot = (color) => `<span class="cdot" style="background:${safe(color)}"></span>`;
  const person = (id) => trip.people.find((p) => p.id === id);
  const event = (id) => trip.events.find((e) => e.id === id);
  const manager = () => person(trip.managerId);

  let toastTimer;
  function toast(words) {
    $("toast").textContent = words;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
  }

  let saveTimer;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    Phone.save(window.Trip.toText(trip));
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 150);
  }

  /** A question with Cancel and OK. With [field], one line to type into: its text, or null for Cancel. */
  function ask(question, field) {
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "ask-dialog";
      dialog.innerHTML =
        `<p>${safe(question)}</p>` +
        (field ? `<input type="text" placeholder="${safe(field)}" aria-label="${safe(field)}" autocomplete="off" autocapitalize="characters">` : "") +
        '<div class="ask-row"><button type="button" class="ask-no">Cancel</button><button type="button" class="ask-ok">OK</button></div>';
      const input = dialog.querySelector("input");
      const done = (answer) => {
        dialog.remove();
        resolve(answer);
      };
      const no = () => done(field ? null : false);
      const ok = () => done(field ? input.value.trim() : true);
      dialog.querySelector(".ask-no").onclick = no;
      dialog.querySelector(".ask-ok").onclick = ok;
      dialog.addEventListener("cancel", (e) => (e.preventDefault(), no()));
      input?.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
      document.body.append(dialog);
      dialog.showModal();
      (input || dialog.querySelector(".ask-ok")).focus();
    });
  }
  async function askTwice(first, second) {
    return (await ask(first)) && ask(second);
  }

  // --- People ---

  function drawPeople() {
    const none = trip.people.length === 0;
    $("peopleCount").textContent = none ? "" : String(trip.people.length);
    $("addPersonRow").classList.toggle("hide", !editing);
    $("editSaveRow").classList.toggle("hide", !editing);
    $("peopleHint").classList.toggle("hide", editing || none);
    $("editBtn").classList.toggle("on", editing);
    document.body.classList.toggle("edit-mode", editing);
    if (none) {
      $("peopleList").innerHTML = editing
        ? '<span class="muted" style="font-size:13px">Enter a name below.</span>'
        : `<div class="welcome"><div class="welcome-mark" aria-hidden="true"></div>
            <div class="welcome-title">Welcome to TripTrack</div>
            <div class="welcome-sub">Add everyone, then set one manager. The manager collects money and pays for all events.</div>
            <div class="welcome-btns"><button class="btn" data-act="first-person" type="button">+ Add first person</button></div></div>`;
      return;
    }
    $("peopleList").innerHTML = trip.people.map(editing ? editRow : chip).join("");
  }
  const chip = (p) =>
    `<span class="chip">${dot(p.color)}${safe(nameOf(p))}${p.id === trip.managerId ? '<span class="chip-tag">M</span>' : ""}</span>`;
  const editRow = (p) => {
    const id = safe(p.id), leads = p.id === trip.managerId;
    return `<div class="pedit">
      <button class="cdot-btn" data-act="color" data-pid="${id}" type="button" style="background:${safe(p.color)}" aria-label="Change the color of ${safe(nameOf(p))}"></button>
      <span class="iwrap pname-wrap"><input class="pname-in" data-field="person" data-pid="${id}" type="text" value="${safe(p.name)}" placeholder="Name" maxlength="24" autocomplete="off"></span>
      <button class="crown-btn${leads ? " active" : ""}" data-act="manager" data-pid="${id}" type="button" aria-pressed="${leads}" aria-label="${safe(nameOf(p))} is the manager">M</button>
      <button class="xbtn" data-act="remove-person" data-pid="${id}" type="button" aria-label="Remove ${safe(nameOf(p))}">✕</button></div>`;
  };

  function addPerson() {
    const input = $("newPerson"), name = input.value.trim().slice(0, 24);
    if (name) {
      const id = window.Trip.newId();
      trip.people.push({ id, name, color: window.Trip.freeColor(id + "|" + name, trip.people.map((p) => p.color)) });
      input.value = "";
      save();
      draw();
    }
    input.focus();
  }

  // --- Collected ---

  function drawMoney() {
    const lead = manager(), hidden = trip.people.length < 2 || !lead;
    $("moneyCard").classList.toggle("hide", hidden);
    if (hidden) return;
    const others = trip.people.filter((p) => p !== lead);
    $("moneyCount").textContent = String(others.length);
    $("moneyContent").innerHTML =
      `<div class="money-total"><div class="mt-label">Total collected by ${safe(lead.name || "manager")}</div>
        <div class="mt-value">${money(others.reduce((sum, p) => sum + window.Trip.givenSum(trip, p.id), 0))}</div></div>` +
      others.map(moneyRow).join("");
  }
  function moneyRow(p) {
    const id = safe(p.id), name = safe(nameOf(p)), given = window.Trip.given(trip, p.id), shown = given.length > 0 && open.payments[p.id];
    return `<div class="money-row" data-pid="${id}"><div class="mr-main">${dot(p.color)}<span class="mr-name">${name}</span>
      <span class="mr-amt">${money(window.Trip.givenSum(trip, p.id))}</span>
      ${given.length ? `<button class="mr-edit${shown ? " open" : ""}" data-act="payments" data-pid="${id}" type="button" aria-expanded="${!!shown}" aria-label="What ${name} gave">⋯</button>` : ""}
      <button class="mr-add" data-act="give" data-pid="${id}" type="button" aria-label="Add money from ${name}">+</button></div>
      <div class="mr-form hide"><input class="mr-input" type="text" inputmode="decimal" enterkeyhint="done" placeholder="Amount given" aria-label="Amount ${name} gave" autocomplete="off">
      <button class="btn ghost small" data-act="give-cancel" type="button">Cancel</button>
      <button class="btn small" data-act="give-save" data-pid="${id}" type="button">Add</button></div>
      ${shown ? `<div class="contrib-list">${given.map(payment).join("")}</div>` : ""}</div>`;
  }
  const payment = (c) =>
    `<div class="contrib-item"><span class="contrib-amt">${money(amountOf(c.amount) || 0)}</span><span class="contrib-date">${safe(shortTime(c.ts))}</span>
      <button class="contrib-del" data-act="remove-payment" data-id="${safe(c.id)}" type="button" aria-label="Remove this payment">✕</button></div>`;
  function shortTime(ts) {
    const then = new Date(ts);
    return then.toDateString() === new Date().toDateString()
      ? then.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : then.toLocaleDateString([], { day: "numeric", month: "short" });
  }

  function give(id, row) {
    const amount = amountOf(row.querySelector(".mr-input").value);
    if (!amount || amount <= 0) return toast("Enter a valid amount");
    trip.contributions.push({ id: window.Trip.newId(), personId: id, amount: String(amount), ts: Date.now() });
    save();
    draw();
    toast("Added " + trip.currency + plain(amount));
  }

  // --- Events ---

  function drawEvents() {
    const none = trip.people.length === 0;
    $("events").classList.toggle("hide", none);
    $("addEvent").classList.toggle("hide", none);
    if (none) return;
    const banner =
      trip.people.length >= 2 && !trip.managerId
        ? `<div class="manager-banner"><span class="mb-icon">⚠</span><span class="mb-text">Choose a <b>manager</b> to enable calculations. Tap ✎ above, then tap the <b>M</b> badge next to the person who collects and spends money.</span></div>`
        : "";
    $("events").innerHTML =
      banner +
      (trip.events.map(eventCard).join("") ||
        '<div class="card sc empty">No events yet.<br><span class="muted">Tap “+ Add event” above.</span></div>');
  }
  function eventCard(e) {
    const id = safe(e.id), shown = open.amounts[e.id] ?? window.Trip.hasOwnAmounts(e);
    return `<section class="card sc" data-event="${id}"><div class="sc-top">
      <span class="iwrap scname-wrap"><input class="sc-name" data-field="name" type="text" placeholder="Event name (e.g. Hotel)" aria-label="Event name" value="${safe(e.name)}" maxlength="50" autocomplete="off"></span>
      <button class="icon-btn del" data-act="remove-event" type="button" aria-label="Delete event ${safe(e.name)}">✕</button></div>
      ${e.createdAt ? `<time class="sc-timestamp" datetime="${new Date(e.createdAt).toISOString()}">Added ${safe(new Date(e.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}</time>` : ""}
      <label class="amt-row total-row"><span class="pname">Total cost</span><span class="iwrap"><input class="sc-total" data-field="total" type="text" inputmode="decimal" enterkeyhint="done" placeholder="optional" autocomplete="off" value="${safe(e.total)}"></span></label>
      <button class="sc-custom-toggle" data-act="own-amounts" type="button" aria-expanded="${shown}">${shown ? "− Hide individual amounts" : "+ Set individual amounts"}</button>
      <div class="custom-amounts${shown ? "" : " hide"}">${trip.people
        .map(
          (p) => `<label class="amt-row"><span class="pname">${dot(p.color)}${safe(nameOf(p))}</span><span class="iwrap"><input class="custom-amt" data-field="amount" data-pid="${safe(p.id)}" type="text" inputmode="decimal" enterkeyhint="done" placeholder="—" autocomplete="off" value="${safe(e.amounts[p.id])}"></span></label>`,
        )
        .join("")}<div class="sc-hint">Leave blank for equal split. If the total is empty, only the people with amounts pay for this event.</div></div>
      ${splitLine(e)}</section>`;
  }
  function problem(split) {
    return split.error === "too-much"
      ? `Individual amounts (${trip.currency}${plain(split.set)}) exceed the total by ${trip.currency}${plain(split.tooMuch)}.`
      : "Every person has a custom amount but they don't match the total.";
  }
  function splitLine(e) {
    const split = splitEvent(e, trip.people);
    if (split.status === "error") return `<div class="sc-split sc-err">⚠ ${safe(problem(split))}</div>`;
    if (split.status !== "ok") return "";
    const items = trip.people.map(
      (p) => `<span class="sc-split-item${split.mode === "equal" ? " auto" : ""}">${dot(p.color)}${safe(nameOf(p))}<b>${money(split.shares[p.id] || 0)}</b></span>`,
    );
    return `<div class="sc-split">${items.join("")}</div>`;
  }

  function addEvent() {
    if (!trip.managerId && trip.people.length >= 2) {
      editing = true;
      draw();
      return toast("Set a manager first");
    }
    const id = window.Trip.newId();
    trip.events.unshift({ id, name: "", total: "", createdAt: Date.now(), amounts: {} });
    save();
    drawEvents();
    drawOverall();
    const name = document.querySelector(`[data-event="${id}"] .sc-name`);
    name.focus();
    name.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // --- Overall ---

  function drawOverall() {
    const box = $("overallCard");
    box.classList.toggle("hide", trip.people.length === 0);
    const note = (words) => (box.innerHTML = `<h2>Overall</h2><div class="note">${words}</div>`);
    if (trip.people.length === 0) return;
    if (!trip.managerId) {
      note(trip.people.length > 1 ? "Set a manager to see totals and settlements." : "Add at least one more person, then set a manager.");
      return;
    }
    const all = settle(trip);
    if (all.spent === 0 && all.collected === 0) {
      note("Add an event to see the split.");
      return;
    }
    const sub = [money(all.collected) + " collected"];
    if (all.managerPaid > NOTHING) sub.push(money(all.managerPaid) + " from manager's pocket");
    const paid = all.rows.map((row) => ({ ...row, paid: Math.max(0, row.paid) }));
    box.innerHTML = `<h2>Overall</h2>
      <div class="overall-hero-wrap"><div class="overall-label">Total spent</div><div class="overall-hero">${money(all.spent)}</div><div class="overall-sub">${sub.join(" · ")}</div></div>
      <div class="res-sum"><div class="sum-item"><span>Avg / head</span><b>${money(all.average)}</b></div><div class="sum-item"><span>Events</span><b>${all.totals.length}</b></div></div>
      ${paid.some((row) => row.paid > NOTHING) ? `<div class="chart-label">Who put in money</div><div class="chart-donut-wrap">${donut(paid)}<div class="donut-legend">${paid.map(legendRow).join("")}</div></div>` : ""}
      <div class="chart-label">Net balance</div><div class="bbar-wrap">${balanceBars(all.rows)}</div>
      <div class="settle-title">Final settlement</div>${settlement(all.rows)}
      ${all.broken.length ? `<div class="warn">⚠ Fix these events: ${all.broken.map(safe).join(", ")}</div>` : ""}`;
  }
  const legendRow = (row) =>
    `<div class="donut-legend-row">${dot(row.color)}<span class="dl-name">${safe(row.name)}${row.isManager ? " (M)" : ""}</span><span class="dl-val">${money(row.paid)}</span></div>`;
  function settlement(rows) {
    const line = (row) => {
      const gets = row.balance > 0;
      return `<div class="settle-row ${gets ? "get" : "give"}">${dot(row.color)}${safe(row.name)} will ${gets ? "get" : "give"} ${money(Math.abs(row.balance))} ${gets ? "back" : "more"}</div>`;
    };
    return rows.filter((row) => Math.abs(row.balance) > NOTHING).map(line).join("") || '<div class="settle-row settled">Everyone is settled ✓</div>';
  }
  const signed = (balance) => (balance > NOTHING ? "+" + money(balance) : balance < -NOTHING ? "−" + money(-balance) : "settled");
  function balanceBars(rows) {
    const most = Math.max(...rows.map((row) => Math.abs(row.balance)), 0.0001);
    return rows
      .map((row) => {
        const side = row.balance > NOTHING ? "pos" : row.balance < -NOTHING ? "neg" : "";
        const width = Math.max(1.5, (Math.abs(row.balance) / most) * 50).toFixed(1);
        return `<div class="bbar-row"><div class="bbar-name">${dot(row.color)}${safe(row.name)}${row.isManager ? '<span class="mgr-dot">M</span>' : ""}</div>
          <div class="bbar-track"><div class="bbar-center"></div>${side ? `<div class="bbar-fill ${side}" style="width:${width}%"></div>` : ""}</div>
          <div class="bbar-val ${side}">${signed(row.balance)}</div></div>`;
      })
      .join("");
  }
  function donut(rows) {
    const size = 88, ring = 9.68, r = size / 2 - ring / 2 - 1, round = 2 * Math.PI * r;
    const sum = rows.reduce((all, row) => all + row.paid, 0);
    let from = 0;
    const arcs = rows.map((row) => {
      const length = (row.paid / sum) * round;
      const arc = `<circle cx="44" cy="44" r="${r}" fill="none" stroke="${safe(row.color)}" stroke-width="${ring}" stroke-dasharray="${length.toFixed(2)} ${(round - length).toFixed(2)}" stroke-dashoffset="${(-from).toFixed(2)}" transform="rotate(-90 44 44)"/>`;
      from += length;
      return length > 0 ? arc : "";
    });
    return `<svg viewBox="0 0 ${size} ${size}" class="donut" aria-hidden="true">${arcs.join("")}</svg>`;
  }

  // --- The PDF ---

  const MODES = { equal: "Equal", own: "Individual only", mixed: "Mixed" };
  function drawReport() {
    const all = settle(trip), count = all.totals.length, heads = trip.people.length, lead = manager();
    const now = new Date().toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    const settled = all.rows
      .filter((row) => Math.abs(row.balance) > NOTHING)
      .map((row) =>
        row.balance > 0
          ? `<div class="pdf-settlement-item get">${safe(row.name)} will get ${money(row.balance)} back.</div>`
          : `<div class="pdf-settlement-item give">${safe(row.name)} will give ${money(-row.balance)} more.</div>`,
      )
      .join("");
    $("print-section").innerHTML = `
      <header class="pdf-head"><p class="pdf-brand">TripTrack</p><h1>Trip budget report</h1>
        <div class="pdf-meta">Generated on ${safe(now)}${lead ? ` &nbsp;·&nbsp; Manager: ${safe(nameOf(lead))}` : ""}</div></header>
      <div class="pdf-summary-block">
        <div class="pdf-grand-total"><div class="pdf-grand-total-label">TOTAL SPENT</div><div class="pdf-grand-total-value">${money(all.spent)}</div><div class="pdf-grand-total-sub">${count} event${count === 1 ? "" : "s"}</div></div>
        <div class="pdf-perhead"><div class="pdf-perhead-label">AVG / HEAD</div><div class="pdf-perhead-value">${money(all.average)}</div><div class="pdf-perhead-sub">${heads} ${heads === 1 ? "person" : "people"}</div></div></div>
      <h2>Summary</h2>
      <p><strong>Collected from others:</strong> ${money(all.collected)}${all.managerPaid > NOTHING ? ` &nbsp;·&nbsp; <strong>Manager's own money:</strong> ${money(all.managerPaid)}` : ""}</p>
      ${heads ? `<h3>Balance per person</h3><table><thead><tr><th>Person</th><th>Paid / given</th><th>Fair share</th><th>Net balance</th></tr></thead><tbody>${all.rows
        .map((row) => `<tr><td>${safe(row.name)}${row.isManager ? " <em>(manager)</em>" : ""}</td><td>${money(row.paid)}</td><td>${money(row.share)}</td><td>${signed(row.balance)}</td></tr>`)
        .join("")}</tbody></table>` : ""}
      <h3>Final settlement</h3><div class="pdf-settlement">${settled || '<div class="pdf-settlement-item settled">Everyone is settled ✓</div>'}</div>
      <h2>Event details</h2>
      ${trip.events.length ? `<table><thead><tr><th>Event</th><th>Total</th><th>Split</th></tr></thead><tbody>${trip.events
        .map((e) => {
          const split = splitEvent(e, trip.people);
          return `<tr><td>${safe(e.name || "Untitled")}</td><td>${split.status === "ok" ? money(split.total) : "—"}</td><td>${split.status === "error" ? "Error: " + safe(problem(split)) : MODES[split.mode] || "—"}</td></tr>`;
        })
        .join("")}</tbody></table>` : '<p class="pdf-note">No events yet.</p>'}
      <p class="pdf-foot">Made with TripTrack by Iman Aura · imanaura.com</p>`;
  }
  function pdf() {
    if (trip.people.length === 0 && trip.events.length === 0) return toast("Nothing to export yet");
    drawReport();
    toast("Preparing PDF…");
    setTimeout(() => Phone.pdf(), 300);
  }

  // --- Everything together ---

  function draw() {
    drawPeople();
    drawMoney();
    drawEvents();
    drawOverall();
    tellBack();
  }

  async function chooseManager(id) {
    const now = manager(), next = person(id);
    if (!now) {
      trip.managerId = id;
      toast("Manager set: " + nameOf(next));
    } else if (now === next) {
      if (!(await ask("Clear manager? Calculations will be paused until a new manager is set."))) return;
      trip.managerId = null;
      toast("Manager cleared");
    } else {
      if (!(await askTwice(`Change manager from ${nameOf(now)} to ${nameOf(next)}?`, "Are you absolutely sure? Every balance will be recalculated."))) return;
      trip.managerId = id;
      toast("Manager changed to " + nameOf(next));
    }
    save();
    draw();
  }

  async function clearAll() {
    if (!(await askTwice("Clear ALL data? All people, events and money on this device are erased.", "This cannot be undone. Are you absolutely sure?"))) return;
    const typed = await ask("Type CONFIRM to permanently erase this trip.", "CONFIRM");
    if (typed?.toUpperCase() !== "CONFIRM") return toast("Clear cancelled");
    trip = window.Trip.newTrip();
    editing = false;
    open = { amounts: {}, payments: {} };
    $("currency").value = trip.currency;
    saveNow();
    draw();
    toast("All data cleared");
  }

  const actions = {
    "first-person"() {
      editing = true;
      draw();
      $("newPerson").focus();
      setTimeout(() => $("newPerson").scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    },
    color({ pid }) {
      person(pid).color = window.Trip.nextColor(trip, pid);
      save();
      draw();
    },
    manager: ({ pid }) => chooseManager(pid),
    async "remove-person"({ pid }) {
      if (!(await ask(`Remove ${person(pid).name || "this person"} from the trip?`))) return;
      trip.people = trip.people.filter((p) => p.id !== pid);
      trip.contributions = trip.contributions.filter((c) => c.personId !== pid);
      trip.events.forEach((e) => delete e.amounts[pid]);
      if (trip.managerId === pid) trip.managerId = null;
      save();
      draw();
    },
    give(_, button) {
      const form = button.closest(".money-row").querySelector(".mr-form");
      form.classList.remove("hide");
      form.querySelector("input").value = "";
      form.querySelector("input").focus();
    },
    "give-cancel": (_, button) => button.closest(".mr-form").classList.add("hide"),
    "give-save": ({ pid }, button) => give(pid, button.closest(".money-row")),
    payments({ pid }) {
      open.payments[pid] = !open.payments[pid];
      drawMoney();
    },
    async "remove-payment"({ id }) {
      const paid = trip.contributions.find((c) => c.id === id), amount = trip.currency + plain(amountOf(paid.amount) || 0);
      if (!(await askTwice(`Remove this contribution of ${amount}?`, "Are you sure? This changes the balance."))) return;
      trip.contributions = trip.contributions.filter((c) => c !== paid);
      save();
      draw();
      toast("Removed " + amount);
    },
    "own-amounts"(_, button) {
      const id = button.closest("[data-event]").dataset.event;
      open.amounts[id] = !(open.amounts[id] ?? window.Trip.hasOwnAmounts(event(id)));
      drawEvents();
    },
    async "remove-event"(_, button) {
      const gone = event(button.closest("[data-event]").dataset.event);
      if (!(await ask(`Delete event "${gone.name || "Untitled"}"?`))) return;
      trip.events = trip.events.filter((e) => e !== gone);
      save();
      draw();
    },
  };
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-act]");
    if (button) actions[button.dataset.act](button.dataset, button);
  });

  document.addEventListener("input", (e) => {
    const { field, pid } = e.target.dataset;
    if (field === "person") {
      // The list of people stays as it is, so the keyboard stays too.
      person(pid).name = e.target.value;
      drawMoney();
      drawEvents();
      drawOverall();
      save();
    } else if (field) {
      const card = e.target.closest("[data-event]"), changed = event(card.dataset.event);
      if (field === "amount") changed.amounts[pid] = e.target.value;
      else changed[field] = e.target.value;
      card.querySelector(".sc-split")?.remove();
      card.insertAdjacentHTML("beforeend", splitLine(changed));
      drawOverall();
      save();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (e.target.id === "newPerson") addPerson();
    else if (e.target.matches(".mr-input")) give(e.target.closest(".money-row").dataset.pid, e.target.closest(".money-row"));
    else if (e.target.matches("input[type=text]") && !e.target.closest("dialog")) e.target.blur();
  });
  document.addEventListener("focusin", (e) => e.target.closest(".pedit")?.classList.toggle("name-focus", e.target.matches(".pname-in")));
  document.addEventListener("focusout", (e) => e.target.closest(".pedit")?.classList.remove("name-focus"));

  function edit(on) {
    editing = on;
    if (!on) saveNow();
    draw();
  }
  $("editBtn").addEventListener("click", () => edit(!editing));
  $("editSaveBtn").addEventListener("click", () => (edit(false), toast("Saved")));
  $("addPersonBtn").addEventListener("click", addPerson);
  $("addEvent").addEventListener("click", addEvent);
  $("pdfBtn").addEventListener("click", pdf);
  $("clearBtn").addEventListener("click", clearAll);
  $("settingsBtn").addEventListener("click", () => $("settingsDialog").showModal());
  $("closeSettings").addEventListener("click", () => $("settingsDialog").close());
  $("currency").addEventListener("change", (e) => {
    trip.currency = CURRENCIES.includes(e.target.value) ? e.target.value : trip.currency;
    save();
    draw();
    toast("Currency changed to " + trip.currency);
  });

  // --- The phone's Back button: first it closes what is open here ---

  const topDialog = () => [...document.querySelectorAll("dialog[open]")].pop();
  let backTold = false;
  function tellBack() {
    const closes = editing || !!topDialog();
    if (closes !== backTold) Phone.backCloses((backTold = closes));
  }
  window.phoneBack = () => {
    const dialog = topDialog();
    if (dialog?.matches(".ask-dialog")) dialog.dispatchEvent(new Event("cancel"));
    else if (dialog) dialog.close();
    else if (editing) edit(false);
  };
  new MutationObserver(tellBack).observe(document.body, { attributeFilter: ["open"], childList: true, subtree: true });

  // Nothing typed is lost when the app is put away.
  const leave = () => saveTimer && saveNow();
  document.addEventListener("visibilitychange", () => document.hidden && leave());
  window.addEventListener("pagehide", leave);

  trip = window.Trip.fromText(Phone.load()) || trip;
  $("currency").value = trip.currency;
  draw();
})();
