export function parseBudget(value) {
  const input = value.trim();
  if (!input) return null;

  const amount = input.replace(/^rp\p{Zs}*/iu, "").replace(/,0+$/, "");
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,3}(?:\p{Zs}+[0-9]{3})+)$/u.test(amount)) {
    return NaN;
  }

  const budget = Number(amount.replace(/[.\p{Zs}]/gu, ""));
  return Number.isSafeInteger(budget) ? budget : NaN;
}

export function filterPackages(packagesByCity, { destination = "", budget = null, stars = [] } = {}) {
  const destinations = Object.keys(packagesByCity);
  const query = destination.trim().toLowerCase();
  const city = destinations.find((name) => name.toLowerCase() === query);

  if (query && !city) {
    return { packages: [], unavailableDestination: true };
  }

  const packages = city ? packagesByCity[city] : Object.values(packagesByCity).flat();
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
