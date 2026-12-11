const storeDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
});
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const terms = "Retail pricing. Insurance excluded. Cannot be combined with other offers or discounts.";
const eyewear = ["Retail price of eligible eyewear"];

const offers = [
  [11, "Free anti-reflective coating", "coating", ["Retail eyewear price including anti-reflective coating"]],
  [12, "$100 complete single-vision glasses", "fixed", [], 100,
    "Confirm frame, prescription, and any upgrade eligibility with the store."],
  [14, "$100 off a year supply of contact lenses", "amount", ["Retail price of a year supply"], 100],
  [15, "$50 off a year supply of contact lenses", "amount", ["Retail price of a year supply"], 50],
  [16, "$200 off complete progressive glasses", "amount", ["Retail price of complete progressive glasses"], 200],
  [17, "Free frame with polarized lenses", "frame", ["Eligible frame retail price", "Polarized lenses retail price"]],
  [18, "Toy drive · Bring a toy, save 50%", "percent", eyewear, 50, "Confirm the customer brought a toy."],
  [19, "Buy one, get one free", "bogo", ["First eligible pair retail price", "Second eligible pair retail price"], 0,
    "The lower-priced eligible pair is free."],
  [21, "50% off for military", "percent", eyewear, 50, "Confirm military eligibility."],
  [22, "50% off for first responders", "percent", eyewear, 50, "Confirm first responder eligibility."],
  [23, "50% off for school staff", "percent", eyewear, 50, "Confirm school staff eligibility."],
  [24, "Your age is your discount", "age", [eyewear[0], "Customer age in whole years"]],
].map(([date, title, rule, fields, value, eligibility], index) => ({
  date: `2026-12-${date}`, day: index + 1, title, rule, fields, value, eligibility,
}));

export function activeChristmasOffer(now = new Date()) {
  return offers.find((offer) => offer.date === storeDate.format(now));
}

function parseInput(input, whole = false) {
  const pattern = whole ? /^\d{1,3}$/ : /^\d{1,7}(\.\d{0,2})?$/;
  if (!pattern.test(input)) return null;
  return whole ? Number(input) : Math.round(Number(input) * 100);
}

export function calculateChristmasQuote(offer, inputs, coatingPrice = 75) {
  const values = offer.fields.map((_, index) =>
    parseInput(inputs[index] ?? "", offer.rule === "age" && index === 1));
  if (values.includes(null)) return null;

  const [first, second] = values;
  let retail = first ?? offer.value * 100;
  let discount = 0;
  switch (offer.rule) {
    case "coating":
      if (retail < coatingPrice * 100) return null;
      discount = coatingPrice * 100;
      break;
    case "amount":
      discount = Math.min(retail, offer.value * 100);
      break;
    case "frame":
      retail = first + second;
      discount = first;
      break;
    case "percent":
      discount = Math.round(first * offer.value / 100);
      break;
    case "bogo":
      retail = first + second;
      discount = Math.min(first, second);
      break;
    case "age":
      discount = Math.round(first * Math.min(second, 100) / 100);
      break;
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

  function ChristmasQuote({ offer, onBack, modifiers }) {
    const [inputs, setInputs] = useState([]);
    const [selectedServices, setSelectedServices] = useState([]);
    const services = modifiers.filter((item) => item.group === "CONVENIENCE");
    const coating = Math.abs(modifiers.find((item) => item.id === "standard").price);
    const quote = calculateChristmasQuote(offer, inputs, coating);
    const serviceTotal = services.reduce((total, item) =>
      total + (selectedServices.includes(item.id) ? item.price * 100 : 0), 0);
    const money = (cents) => usd.format(cents / 100);
    const dateLabel = `Day ${offer.day} · Dec. ${Number(offer.date.slice(-2))}, 2026`;
    const row = (label, value) => h("div", { className: "print-line", key: label, style: { display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0" } },
      h("span", null, label), h("strong", null, value));
    const quoteLines = quote && [
      row(offer.rule === "fixed" ? "Promotional package" : "Eligible retail subtotal", money(quote.retail)),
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
            offer.eligibility && h("p", null, offer.eligibility),
            ...offer.fields.map((label, index) => {
              const age = offer.rule === "age" && index === 1;
              return h("label", { className: "modifier-row", key: label, style: { gridTemplateColumns: "1fr auto" } },
                h("span", null, age ? label : `${label} ($)`),
                h("input", {
                  type: "text", inputMode: age ? "numeric" : "decimal",
                  maxLength: age ? 3 : 10, size: 10, style: { border: "1px solid #94a3b8", borderRadius: 6, padding: 8, width: 96 }, value: inputs[index] ?? "",
                  "aria-invalid": Boolean(inputs[index]) && parseInput(inputs[index], age) === null,
                  onChange: (event) => {
                    const value = event.target.value;
                    setInputs((previous) => Object.assign([...previous], { [index]: value }));
                  },
                }));
            }),
            offer.rule === "coating" && h("p", null, `Enter a retail total that includes the ${money(coating * 100)} coating.`),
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
                h("span", null, item.name), h("strong", null, money(item.price * 100))))))),
        h("aside", { className: "step-card", "aria-live": "polite" },
          h("h2", null, "Promotion quote"),
          quoteLines || h("p", null, "Enter the eligible retail prices and any required details."),
          h("button", { type: "button", className: "copy-button", style: { color: "white", borderRadius: 8, opacity: quote ? 1 : 0.5 }, disabled: !quote, onClick: print }, "Print / Save PDF"))),
      quote && h("section", { className: "print-quote", "aria-label": "Printable promotion quote" },
        h("h1", null, "That Eye Place · Christmas Promotion"),
        h("p", null, dateLabel), h("h2", null, offer.title),
        ...quoteLines, h("p", null, terms)));
  }
  return { useChristmasPromotion, ChristmasQuote };
}
