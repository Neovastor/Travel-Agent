const rupiah = new Intl.NumberFormat("id-ID");

export const cartStorageKey = "travel-agent-cart";

export function formatBudgetInput(amount) {
  return rupiah.format(amount);
}

export function parseBudget(value) {
  const input = value.trim();
  if (!input) return null;

  const amount = input.replace(/^rp\p{Zs}*/iu, "");
  const shorthand = /^(?:([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d+))?|(\d+)(?:[.,](\d+))?)\p{Zs}*(jt|juta|rb|ribu|k)$/iu.exec(amount);
  if (shorthand) {
    const [, grouped, groupedDecimals, whole, decimals, suffix] = shorthand;
    const places = /^j/i.test(suffix) ? 6 : 3;
    const fraction = (groupedDecimals ?? decimals ?? "").replace(/0+$/, "");
    if (fraction.length > places) return NaN;

    const digits = grouped ? grouped.replace(/\./g, "") : whole;
    const budget = Number(digits + fraction.padEnd(places, "0"));
    return Number.isSafeInteger(budget) ? budget : NaN;
  }

  const integer = /^\d{1,3}(?:,\d{3}){2,}$/.test(amount)
    ? amount.replace(/,/g, "")
    : amount.replace(/,0+$/, "");
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,3}(?:\p{Zs}+[0-9]{3})+)$/u.test(integer)) {
    return NaN;
  }

  const budget = Number(integer.replace(/[.\p{Zs}]/gu, ""));
  return Number.isSafeInteger(budget) ? budget : NaN;
}

export function filterPackages(packagesByCity, { destination = "", budget = null, stars = [] } = {}) {
  const query = destination.trim().toLowerCase();
  const cities = Object.keys(packagesByCity).filter((name) => name.toLowerCase().startsWith(query));

  if (query && !cities.length) {
    return { packages: [], unavailableDestination: true };
  }

  const packages = cities.flatMap((city) => packagesByCity[city]);
  return {
    packages: packages.filter((item) =>
      (budget === null || item.price <= budget) &&
      (!stars.length || stars.includes(item.stars)),
    ),
    unavailableDestination: false,
  };
}

export function addToCart(cart, travelPackage) {
  if (cart.some(({ item }) => item.id === travelPackage.id)) {
    return cart.map((line) => line.item.id === travelPackage.id
      ? { ...line, quantity: line.quantity + 1 }
      : line);
  }
  return [...cart, { item: travelPackage, quantity: 1 }];
}

export function changeQuantity(cart, id, delta) {
  return cart.map((line) => (
    line.item.id === id ? { ...line, quantity: Math.max(1, line.quantity + delta) } : line
  ));
}

export function removeFromCart(cart, id) {
  return cart.filter(({ item }) => item.id !== id);
}

export function summarizeCart(cart) {
  return cart.reduce(
    (summary, { item, quantity }) => ({
      count: summary.count + quantity,
      total: summary.total + item.price * quantity,
    }),
    { count: 0, total: 0 },
  );
}

export function checkoutCart(cart) {
  if (!cart.length) return null;
  return { items: cart, ...summarizeCart(cart) };
}

export function loadCart(packagesByCity, environment = globalThis) {
  let saved;
  try {
    saved = JSON.parse(environment.localStorage.getItem(cartStorageKey));
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];

  const packages = new Map(Object.values(packagesByCity).flat().map((item) => [item.id, item]));
  const cart = [];
  for (const line of saved) {
    const item = packages.get(line?.id);
    const quantity = line?.quantity;
    if (!item || !Number.isSafeInteger(quantity) || quantity < 1) continue;

    cart.push({ item, quantity });
    packages.delete(item.id);
  }
  return cart;
}

export function saveCart(cart, environment = globalThis) {
  try {
    const storage = environment.localStorage;
    if (cart.length) {
      storage.setItem(cartStorageKey, JSON.stringify(cart.map(({ item, quantity }) => ({ id: item.id, quantity }))));
    } else {
      storage.removeItem(cartStorageKey);
    }
  } catch {
    // Keep the in-memory cart usable when storage is unavailable.
  }
}
