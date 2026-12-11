const storeDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
});
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const terms = "Retail pricing. Insurance excluded. Cannot be combined with other offers or discounts.";
const offers = [
  [11, "Free anti-reflective coating", "coating", "Requires a complete pair with a frame purchased from That Eye Place."],
  [12, "$100 complete single-vision glasses", "fixed", "Green + clear&CORE™ is $100. Frame and lens upgrade charges add together."],
  [14, "$100 off a year's supply of contact lenses", "contacts", "Requires a full year's supply of contact lenses.", 100],
  [15, "$50 off a year's supply of monthly contacts", "contacts", "Requires a full year's supply of monthly replacement contact lenses.", 50],
  [16, "$200 off complete progressive glasses", "progressive", "All frame and lens tiers qualify. The $200 discount comes off doubled In-Store eyewear pricing."],
  [17, "Free frame with Shift™ lenses", "shift", "Every frame tier is free with Shift™ polarized lenses. Lenses and eyewear upgrades use doubled In-Store pricing."],
  [18, "Toy drive · Bring a toy, save 50%", "toy", "One donated toy per discounted complete pair. Save 50% off the normal In-Store price."],
  [19, "Buy one, get one free", "bogo", "The lower-priced complete pair is free before add-ons. All add-ons are charged at normal In-Store prices."],
  [21, "50% off for military", "doubledHalf", "Confirm military eligibility. Save 50% off doubled In-Store pricing on every complete pair."],
  [22, "50% off for first responders", "doubledHalf", "Confirm first responder eligibility. Save 50% off doubled In-Store pricing on every complete pair."],
  [23, "50% off for school staff", "normalHalf", "Confirm school staff eligibility. Save 50% off normal In-Store pricing on every complete pair."],
  [24, "Your age is your discount", "age", "Enter the customer's age after selecting the eyewear. The discount comes off doubled In-Store eyewear pricing."],
].map(([date, title, rule, eligibility, value], index) => ({
  date: `2026-12-${date}`, day: index + 1, title, rule, eligibility, value,
}));

const frameTiers = [["redGreen", "Green"], ["navy", "Navy"], ["orange", "Orange"]];
const lensTiers = [["core", "clear&CORE™"], ["strong", "thin&STRONG™"], ["clear", "thin&CLEAR™"]];
const frameUpgrades = { redGreen: 0, navy: 50, orange: 100 };
const lensUpgrades = { core: 0, strong: 50, clear: 100 };
const requiredAddOn = { progressive: "multifocal", shift: "shift" };
const multiplePairRules = new Set(["toy", "doubledHalf", "normalHalf", "age"]);
const doubledRules = new Set(["progressive", "shift", "doubledHalf", "age"]);

export function activeChristmasOffer(now = new Date()) {
  return offers.find((offer) => offer.date === storeDate.format(now));
}

function parseAmount(input) {
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(input)) return null;
  return Math.round(Number(input) * 100);
}

function parseAge(input) {
  return /^\d{1,3}$/.test(input) ? Number(input) : null;
}

export function calculateChristmasQuote(offer, { pairs, contacts, age, pricing, modifiers }) {
  const { rule } = offer;
  let retail;
  let discount = 0;
  if (rule === "contacts") {
    retail = parseAmount(contacts);
    if (retail === null) return null;
    discount = Math.min(retail, offer.value * 100);
  } else {
    if (pairs.some(({ frame, lens }) => !frame || !lens)) return null;
    const factor = doubledRules.has(rule) ? 2 : 1;
    const coatingPrice = Math.abs(modifiers.find((item) => item.id === "standard").price);
    const amounts = pairs.map(({ frame, lens, addOns }) => {
      const base = rule === "fixed"
        ? 100 + frameUpgrades[frame] + lensUpgrades[lens]
        : pricing.complete(frame, lens);
      const selected = [...addOns, requiredAddOn[rule]];
      const extras = modifiers.reduce((sum, item) => sum + (selected.includes(item.id) ? item.price : 0), 0);
      return { base: base * 100, total: Math.round((base + extras) * 100 * factor), frame: pricing.frame[frame] * 100 * factor };
    });
    retail = amounts.reduce((sum, pair) => sum + pair.total, 0);
    switch (rule) {
      case "coating": discount = coatingPrice * 100; break;
      case "progressive": discount = Math.min(retail, 20000); break;
      case "shift": discount = amounts[0].frame; break;
      case "bogo": discount = Math.min(...amounts.map((pair) => pair.base)); break;
      case "toy":
      case "doubledHalf":
      case "normalHalf":
        discount = Math.round(retail / 2);
        break;
      case "age": {
        const years = parseAge(age);
        if (years === null) return null;
        discount = Math.round(retail * Math.min(years, 100) / 100);
        break;
      }
    }
  }
  return { retail, discount, subtotal: retail - discount };
}

export function createChristmasPromotion({ createElement: h, useEffect, useState }) {
  function useChristmasPromotion() {
    const [offer, setOffer] = useState(undefined);
    const [selectedDate, setSelectedDate] = useState("");
    useEffect(() => {
      const refresh = () => {
        const current = activeChristmasOffer();
        setOffer(current);
        setSelectedDate((selected) => selected === current?.date ? selected : "");
      };
      refresh();
      const timer = window.setInterval(refresh, 1000);
      window.addEventListener("focus", refresh);
      document.addEventListener("visibilitychange", refresh);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener("focus", refresh);
        document.removeEventListener("visibilitychange", refresh);
      };
    }, []);
    return {
      offer,
      selected: Boolean(offer && selectedDate === offer.date),
      select: () => {
        if (offer && activeChristmasOffer()?.date === offer.date) setSelectedDate(offer.date);
      },
      close: () => setSelectedDate(""),
    };
  }

  // Older cached GitHub Pages HTML loads this module without passing its pricing tables.
  const legacyFramePrices = { redGreen: 50, navy: 75, orange: 150 };
  const legacyLensPrices = { core: 125, strong: 175, clear: 275 };
  const legacyPricing = {
    frame: legacyFramePrices,
    complete: (frame, lens) => legacyFramePrices[frame] + legacyLensPrices[lens] + 75,
  };

  function ChristmasQuote({ offer, onBack, modifiers, pricing = legacyPricing }) {
    const { rule } = offer;
    const emptyPair = () => rule === "fixed"
      ? { frame: "redGreen", lens: "core", addOns: [] }
      : { frame: "", lens: "", addOns: [] };
    const [pairs, setPairs] = useState(() => rule === "bogo" ? [emptyPair(), emptyPair()] : [emptyPair()]);
    const [contacts, setContacts] = useState("");
    const [age, setAge] = useState("");
    const [selectedServices, setSelectedServices] = useState([]);
    const services = modifiers.filter((item) => item.group === "CONVENIENCE");
    const addOns = modifiers.filter((item) => item.group !== "CONVENIENCE"
      && item.id !== "standard" && item.id !== requiredAddOn[rule]
      && !(rule === "fixed" && item.id === "multifocal"));
    const changePair = (index, changes) => setPairs((previous) =>
      previous.map((pair, position) => position === index ? { ...pair, ...changes } : pair));
    const quote = calculateChristmasQuote(offer, { pairs, contacts, age, pricing, modifiers });
    const serviceTotal = services.reduce((total, item) =>
      total + (selectedServices.includes(item.id) ? item.price * 100 : 0), 0);
    const money = (cents) => usd.format(cents / 100);
    const dateLabel = `Day ${offer.day} · Dec. ${Number(offer.date.slice(-2))}, 2026`;
    const row = (label, value) => h("div", { className: "print-line", key: label, style: { display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0" } },
      h("span", null, label), h("strong", null, value));
    const quoteLines = quote && [
      row(rule === "fixed" ? "Promotional eyewear subtotal" : doubledRules.has(rule) ? "Doubled retail subtotal" : "Eligible subtotal", money(quote.retail)),
      quote.discount > 0 && row("Promotion savings", `−${money(quote.discount)}`),
      ...services.filter((item) => selectedServices.includes(item.id))
        .map((item) => row(item.name, money(item.price * 100))),
      h("div", { className: "print-subtotal", key: "total", style: { display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #94a3b8" } },
        h("span", null, "TOTAL"), h("strong", null, money(quote.subtotal + serviceTotal))),
    ];
    const print = () => {
      if (activeChristmasOffer()?.date === offer.date) window.print();
      else onBack();
    };
    return h("main", null,
      h("header", { className: "topbar" },
        h("div", { className: "brand" }, h("div", null,
          h("span", null, "THAT EYE PLACE"), h("strong", null, "Sales Pricing"))),
        h("button", { type: "button", className: "reset-button", onClick: onBack }, "Back to pricing")),
      h("div", { className: "app-shell" },
        h("section", { className: "calculator", "aria-label": "Christmas promotion calculator" },
          h("section", { className: "step-card" },
            h("div", { className: "step-heading" }, h("div", null,
              h("p", null, dateLabel),
              h("h2", null, offer.title))),
            h("p", null, terms),
            h("p", null, offer.eligibility),
            rule === "contacts"
              ? h("label", { className: "modifier-row", style: { gridTemplateColumns: "1fr auto" } },
                h("span", null, "Retail price of a full year's supply ($)"),
                h("input", { type: "text", inputMode: "decimal", maxLength: 10, size: 10,
                  value: contacts, onChange: (event) => setContacts(event.target.value) }))
              : pairs.map((pair, index) => h("fieldset", { className: "modifier-group", key: index },
                h("legend", null, `Complete pair ${index + 1}`),
                ...[["frame", "Frame", frameTiers, frameUpgrades], ["lens", "Lens tier", lensTiers, lensUpgrades]]
                  .map(([field, label, tiers, upgrades]) => h("label", { className: "modifier-row", key: field, style: { gridTemplateColumns: "1fr auto" } },
                    h("span", null, label),
                    h("select", { value: pair[field], onChange: (event) => changePair(index, { [field]: event.target.value }) },
                      h("option", { value: "", disabled: true }, `Select ${label.toLowerCase()}`),
                      ...tiers.map(([value, name]) => h("option", { value, key: value },
                        name + (rule === "fixed" && upgrades[value] ? ` (+${money(upgrades[value] * 100)})` : "")))))),
                requiredAddOn[rule] && h("p", null, rule === "progressive" ? "Progressive upgrade included in quote" : "Shift™ included in quote"),
                ...addOns.map((item) => h("label", { className: "modifier-row", key: item.id },
                  h("input", { type: "checkbox", checked: pair.addOns.includes(item.id),
                    onChange: (event) => changePair(index, { addOns: event.target.checked
                      ? [...pair.addOns, item.id] : pair.addOns.filter((id) => id !== item.id) }) }),
                  h("span", null, item.name),
                  h("strong", null, money(item.price * 100 * (doubledRules.has(rule) ? 2 : 1))))),
                multiplePairRules.has(rule) && index === pairs.length - 1 && index > 0
                  && h("button", { type: "button", onClick: () => setPairs((previous) => previous.slice(0, -1)) }, "Remove last pair"))),
            multiplePairRules.has(rule) && h("button", { type: "button", onClick: () => setPairs((previous) => [...previous, emptyPair()]) }, "Add another pair"),
            h("fieldset", { className: "modifier-group" },
              h("legend", null, "Optional services at full price"),
              ...services.map((item) => h("label", { className: "modifier-row", key: item.id },
                h("input", {
                  type: "checkbox", checked: selectedServices.includes(item.id),
                  onChange: (event) => {
                    const checked = event.target.checked;
                    setSelectedServices((previous) => checked ? [...previous, item.id] : previous.filter((id) => id !== item.id));
                  },
                }),
                h("span", null, item.name), h("strong", null, money(item.price * 100))))),
            rule === "age" && h("label", { className: "modifier-row", style: { gridTemplateColumns: "1fr auto" } },
              h("strong", null, "Customer age in whole years"),
              h("input", { type: "text", inputMode: "numeric", maxLength: 3, size: 6, value: age,
                placeholder: "Age", onChange: (event) => setAge(event.target.value) })))),
        h("aside", { className: "step-card", "aria-live": "polite" },
          h("h2", null, "Promotion quote"),
          quoteLines || h("p", null, "Complete the selections to calculate the quote."),
          h("button", { type: "button", className: "copy-button", style: { color: "white", borderRadius: 8, opacity: quote ? 1 : 0.5 }, disabled: !quote, onClick: print }, "Print / Save PDF"))),
      quote && h("section", { className: "print-quote", "aria-label": "Printable promotion quote" },
        h("h1", null, "That Eye Place · Christmas Promotion"),
        h("p", null, dateLabel), h("h2", null, offer.title),
        ...quoteLines, h("p", null, offer.eligibility), h("p", null, terms)));
  }
  return { useChristmasPromotion, ChristmasQuote };
}
