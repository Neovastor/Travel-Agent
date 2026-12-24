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
