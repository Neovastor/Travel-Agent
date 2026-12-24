import assert from "node:assert/strict";
import test from "node:test";
import { packagesByCity } from "../data.js";
import * as travelLogic from "../travel-logic.js";
import {
  addToCart, changeQuantity, checkoutCart, filterPackages, formatBudgetInput, parseBudget, removeFromCart, summarizeCart,
} from "../travel-logic.js";

const [jakarta, dufan] = packagesByCity.Jakarta;
const [bandung, transStudio, gunungPutri] = packagesByCity.Bandung;

function matches(filters) {
  return filterPackages(packagesByCity, filters).packages;
}

test("parses Indonesian budget inputs with periods, spaces or a rupiah prefix", () => {
  assert.equal(parseBudget("500.000"), 500_000);
  assert.equal(parseBudget("1.000.000"), 1_000_000);
  assert.equal(parseBudget("1.500.000"), 1_500_000);
  assert.equal(parseBudget("1 000 000"), 1_000_000);
  assert.equal(parseBudget("Rp 500.000"), 500_000);
  assert.equal(parseBudget("rp500000"), 500_000);
  assert.equal(parseBudget("500000"), 500_000);
  assert.equal(parseBudget("1000000"), 1_000_000);
  assert.equal(parseBudget("Rp 1.000.000"), 1_000_000);
  assert.equal(parseBudget("0"), 0);
});

test("parses whole-rupiah amounts written in Indonesian shorthand", () => {
  for (const [input, budget] of [
    ["1jt", 1_000_000],
    ["1.5jt", 1_500_000],
    ["1,5jt", 1_500_000],
    ["0.500jt", 500_000],
    ["0.5jt", 500_000],
    ["1 juta", 1_000_000],
    ["500rb", 500_000],
    ["500 ribu", 500_000],
    ["500k", 500_000],
    ["1.500 rb", 1_500_000],
    ["1.500rb", 1_500_000],
    ["1.000k", 1_000_000],
    ["1.500,5rb", 1_500_500],
    ["Rp 1jt", 1_000_000],
    ["  1 JT  ", 1_000_000],
    ["1,001rb", 1_001],
  ]) {
    assert.equal(parseBudget(input), budget, input);
  }
});

test("formats budget amounts like the presets without repeating the rupiah prefix", () => {
  assert.equal(formatBudgetInput(500_000), "500.000");
  assert.equal(formatBudgetInput(1_000_000), "1.000.000");
  assert.equal(formatBudgetInput(1_500_000), "1.500.000");
  assert.equal(formatBudgetInput(0), "0");
});

test("accepts unambiguous comma grouping without changing Indonesian decimal parsing", () => {
  assert.equal(parseBudget("1,000,000"), 1_000_000);
  assert.equal(parseBudget("500,000"), 500);
  assert.ok(Number.isNaN(parseBudget("1,00,000")));
});

test("accepts zero comma decimals on whole-rupiah budgets", () => {
  assert.equal(parseBudget("Rp 500.000,00"), 500_000);
  assert.equal(parseBudget("500.000,0"), 500_000);
  assert.ok(Number.isNaN(parseBudget("500.000,50")));
  assert.ok(Number.isNaN(parseBudget("500000.5")));
});

test("blank budget input means no maximum", () => {
  assert.equal(parseBudget(""), null);
  assert.equal(parseBudget("  "), null);
});

test("rejects invalid, negative, fractional and unsafe budgets", () => {
  for (const input of ["Rp", "banyak", "abc", "-1", "-500", "jt", "1.500.00", "500.50", "500,50", "1 00", "1e6", "9007199254740992", "0,0001rb", "9007199255jt"]) {
    assert.ok(Number.isNaN(parseBudget(input)), input);
  }
});

test("shows all six packages without filters", () => {
  assert.deepEqual(matches(), Object.values(packagesByCity).flat());
});

test("budget includes packages at or below the limit in every city", () => {
  assert.deepEqual(matches({ budget: 500_000 }), [jakarta, bandung]);
  assert.deepEqual(matches({ budget: 499_999 }), []);
  assert.deepEqual(matches({ budget: 0 }), []);
});

test("destination matching ignores surrounding whitespace and case", () => {
  assert.deepEqual(matches({ destination: " bAnDunG " }), [bandung, transStudio, gunungPutri]);
});

test("destination prefixes match packages without an unavailable warning", () => {
  for (const destination of ["B", "Ba", "Ban", "Band", "Bandu", "Bandun", "Bandung", " bAn "]) {
    assert.deepEqual(filterPackages(packagesByCity, { destination }), {
      packages: [bandung, transStudio, gunungPutri], unavailableDestination: false,
    }, destination);
  }
  assert.deepEqual(matches({ destination: "Ban", budget: 1_000_000, stars: [4] }), [transStudio]);
});

test("budget and destination both apply when present", () => {
  assert.deepEqual(matches({ budget: 1_000_000, destination: "Bandung" }), [bandung, transStudio]);
});

test("selected stars are alternatives and also respect the budget and destination", () => {
  assert.deepEqual(matches({ budget: 1_000_000, destination: "Bandung", stars: [4, 5] }), [transStudio]);
  assert.deepEqual(matches({ budget: 500_000, stars: [4] }), []);
});

test("an unlisted destination is distinct from a search with no matches", () => {
  assert.deepEqual(filterPackages(packagesByCity, { destination: "Bali" }), {
    packages: [], unavailableDestination: true,
  });
  assert.deepEqual(filterPackages(packagesByCity, { budget: 100 }), {
    packages: [], unavailableDestination: false,
  });
});

test("cart adds packages, combines duplicates, and totals their quantities", () => {
  const initial = addToCart([], jakarta);
  const cart = addToCart(addToCart(initial, jakarta), dufan);
  assert.equal(initial[0].quantity, 1);
  assert.deepEqual(cart, [{ item: jakarta, quantity: 2 }, { item: dufan, quantity: 1 }]);
  assert.deepEqual(summarizeCart(cart), { count: 3, total: 2_000_000 });
});

test("quantity steps up and down on the selected line only", () => {
  const initial = addToCart(addToCart([], jakarta), bandung);
  const raised = changeQuantity(initial, jakarta.id, 1);
  assert.deepEqual(raised, [{ item: jakarta, quantity: 2 }, { item: bandung, quantity: 1 }]);
  assert.deepEqual(summarizeCart(raised), { count: 3, total: 1_500_000 });
  assert.equal(initial[0].quantity, 1);

  const lowered = changeQuantity(raised, jakarta.id, -1);
  assert.deepEqual(lowered, initial);
  assert.deepEqual(summarizeCart(lowered), { count: 2, total: 1_000_000 });
});

test("decreasing never drops below one package and unknown ids change nothing", () => {
  const cart = addToCart([], jakarta);
  assert.deepEqual(changeQuantity(cart, jakarta.id, -1), cart);
  assert.deepEqual(changeQuantity(cart, "unknown", 1), cart);
});

test("remove drops the selected line and leaves other packages in the cart", () => {
  const cart = addToCart(addToCart(addToCart([], jakarta), jakarta), bandung);
  assert.deepEqual(removeFromCart(cart, jakarta.id), [{ item: bandung, quantity: 1 }]);
  assert.deepEqual(removeFromCart(cart, "unknown"), cart);
});

test("checkout returns the items and total or refuses an empty cart", () => {
  const items = addToCart([], bandung);
  assert.deepEqual(checkoutCart(items), { items, count: 1, total: 500_000 });
  assert.equal(checkoutCart([]), null);
  assert.deepEqual(summarizeCart([]), { count: 0, total: 0 });
});

function cartEnvironment(initialValue = null) {
  let value = initialValue;
  return {
    localStorage: {
      getItem: () => value,
      setItem: (_, nextValue) => { value = nextValue; },
      removeItem: () => { value = null; },
    },
  };
}

test("reload restores package quantities and totals after adding to the cart", () => {
  const environment = cartEnvironment();
  const cart = addToCart(addToCart(addToCart([], jakarta), jakarta), dufan);

  travelLogic.saveCart(cart, environment);
  const restored = travelLogic.loadCart(packagesByCity, environment);

  assert.deepEqual(restored, cart);
  assert.equal(restored[0].item, jakarta);
  assert.deepEqual(summarizeCart(restored), { count: 3, total: 2_000_000 });
});

test("reload restores the remaining items after removal and an empty cart after checkout", () => {
  const environment = cartEnvironment();
  const cart = addToCart(addToCart([], jakarta), dufan);
  travelLogic.saveCart(cart, environment);
  const remaining = removeFromCart(cart, jakarta.id);
  travelLogic.saveCart(remaining, environment);
  assert.deepEqual(travelLogic.loadCart(packagesByCity, environment), remaining);

  travelLogic.saveCart([], environment);
  assert.deepEqual(travelLogic.loadCart(packagesByCity, environment), []);
  assert.equal(environment.localStorage.getItem(), null);
});

test("unavailable, empty or corrupt storage does not prevent use of the cart", () => {
  for (const value of [null, "", "{not json", "{}", "[]"]) {
    assert.deepEqual(travelLogic.loadCart(packagesByCity, cartEnvironment(value)), []);
  }

  const unavailable = {
    get localStorage() { throw new Error("Storage disabled"); },
  };
  assert.deepEqual(travelLogic.loadCart(packagesByCity, unavailable), []);
  assert.doesNotThrow(() => travelLogic.saveCart(addToCart([], jakarta), unavailable));

  const full = cartEnvironment();
  full.localStorage.setItem = () => { throw new Error("Storage quota exceeded"); };
  assert.doesNotThrow(() => travelLogic.saveCart(addToCart([], jakarta), full));
});

test("reload ignores unknown packages, duplicate IDs and invalid quantities", () => {
  const environment = cartEnvironment(JSON.stringify([
    null,
    { id: "unknown", quantity: 1 },
    { id: jakarta.id, quantity: 2, price: 1 },
    { id: jakarta.id, quantity: 9 },
    { id: dufan.id, quantity: 0 },
    { id: dufan.id, quantity: -1 },
    { id: dufan.id, quantity: 1.5 },
    { id: dufan.id, quantity: "2" },
    { id: dufan.id, quantity: Number.MAX_SAFE_INTEGER + 1 },
  ]));
  assert.deepEqual(travelLogic.loadCart(packagesByCity, environment), [{ item: jakarta, quantity: 2 }]);
});
