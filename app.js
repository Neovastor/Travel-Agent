import { packagesByCity } from "./data.js";
import { setupDestinationPicker } from "./destination-picker.js";
import {
  addToCart, cartStorageKey, changeQuantity, checkoutCart, filterPackages, formatBudgetInput,
  loadCart, parseBudget, removeFromCart, saveCart, summarizeCart,
} from "./travel-logic.js";

const find = (selector) => document.querySelector(selector);
const rupiah = new Intl.NumberFormat("id-ID");
const formatPrice = (price) => `Rp ${rupiah.format(price)}`;

const filters = find("#filters");
const budgetInput = find("#budget-input");
const destinationInput = find("#destination");
const budgetError = find("#budget-error");
const destinationAlert = find("#destination-alert");
const budgetPresets = [...filters.querySelectorAll("[data-budget]")];
const results = find("#results");
const packageTemplate = find("#package-template");
const cartSection = find("#keranjang");
const cartItems = find("#cart-items");
const cartLineTemplate = find("#cart-line-template");
const checkoutButton = find("#checkout-button");
const receipt = find("#receipt");
const cartBar = find("#cart-bar");
const CONFIRMATION_MS = 4000;
const cities = Object.keys(packagesByCity);

let cart = loadCart(packagesByCity);
let lastAddButton;
let justAdded;
let confirmationTimer;

const closeDestinationPicker = setupDestinationPicker(destinationInput, find("#destinations"), cities, renderResults);

function renderPackage(item) {
  const card = packageTemplate.content.firstElementChild.cloneNode(true);
  card.dataset.city = item.city;
  card.querySelector(".city-badge").textContent = item.city;
  card.querySelector(".star-badge").textContent = `★ Bintang ${item.stars}`;
  card.querySelector("h3").textContent = item.name;
  card.querySelector(".duration").textContent = item.duration;

  for (const privilege of item.privileges) {
    const line = document.createElement("li");
    line.textContent = privilege;
    card.querySelector(".privileges").append(line);
  }

  card.querySelector(".price").textContent = formatPrice(item.price);
  const addButton = card.querySelector(".add-button");
  addButton.addEventListener("click", () => {
    lastAddButton = addButton;
    updateCart(addToCart(cart, item), `${item.name} ditambahkan ke keranjang.`, item);
    highlightCart();
  });
  card.dataset.id = item.id;
  card.dataset.name = item.name;
  renderCardState(card);
  return card;
}

function quantityInCart(id) {
  return cart.find(({ item }) => item.id === id)?.quantity ?? 0;
}

function renderCardState(card) {
  const { id, name } = card.dataset;
  const quantity = quantityInCart(id);
  const added = justAdded?.id === id;
  const label = added ? "Ditambahkan" : quantity ? "Tambah lagi" : "Tambah ke Keranjang";
  const button = card.querySelector(".add-button");

  card.classList.toggle("in-cart", quantity > 0);
  button.classList.toggle("is-added", added);
  button.setAttribute("aria-label", `${label}: ${name}`);
  button.querySelector(".add-icon").textContent = added ? "✓" : "+";
  button.querySelector(".add-label").textContent = label;
  card.querySelector(".price-label").textContent = quantity ? `✓ ${quantity} di keranjang` : "Harga paket";
}

function renderConfirmation() {
  const { count, total } = summarizeCart(cart);

  for (const card of results.children) renderCardState(card);
  cartBar.hidden = count === 0;
  cartBar.classList.toggle("is-confirming", Boolean(justAdded));
  find("#cart-bar-title").textContent = justAdded ? "Masuk keranjang" : `${count} paket di keranjang`;
  find("#cart-bar-detail").textContent = justAdded
    ? `${quantityInCart(justAdded.id)} × ${justAdded.name}`
    : `Total ${formatPrice(total)}`;
}

function endConfirmation() {
  clearTimeout(confirmationTimer);
  justAdded = undefined;
  renderConfirmation();
}

function expireConfirmation() {
  if (cartBar.matches(":hover, :focus-within")) {
    confirmationTimer = setTimeout(expireConfirmation, CONFIRMATION_MS);
  } else {
    endConfirmation();
  }
}

function highlightCart() {
  cartSection.classList.remove("is-highlighted");
  void cartSection.offsetWidth;
  cartSection.classList.add("is-highlighted");
}

function renderResults() {
  const budget = parseBudget(budgetInput.value);
  const invalidBudget = Number.isNaN(budget);
  const destination = destinationInput.value;
  const stars = new FormData(filters).getAll("stars").map(Number);
  const search = filterPackages(packagesByCity, { destination, budget, stars });
  const packages = invalidBudget ? [] : search.packages;

  budgetError.hidden = !invalidBudget;
  budgetInput.setAttribute("aria-invalid", String(invalidBudget));
  budgetInput.setAttribute("aria-describedby", "budget-error");
  for (const preset of budgetPresets) {
    preset.setAttribute("aria-pressed", String(!invalidBudget && Number(preset.dataset.budget) === budget));
  }

  destinationAlert.hidden = !search.unavailableDestination;
  destinationAlert.textContent = search.unavailableDestination
    ? `Destinasi “${destination.trim()}” belum tersedia. Coba ${cities.join(" atau ")}.`
    : "";
  find("#result-count").textContent = `${packages.length} paket tersedia`;
  find("#empty-results").hidden = packages.length > 0 || search.unavailableDestination || invalidBudget;
  results.replaceChildren(...packages.map(renderPackage));
}

function renderCartLine({ item, quantity }, editable) {
  const line = cartLineTemplate.content.firstElementChild.cloneNode(true);
  line.querySelector(".line-name").textContent = item.name;
  line.querySelector(".line-detail").textContent = editable
    ? `${formatPrice(item.price)} per paket`
    : `${quantity} paket × ${formatPrice(item.price)}`;
  line.querySelector(".line-total").textContent = formatPrice(item.price * quantity);

  const controls = line.querySelector(".line-controls");
  if (editable) {
    line.dataset.id = item.id;
    controls.querySelector(".stepper").setAttribute("aria-label", `Jumlah ${item.name}`);
    controls.querySelector(".line-quantity").textContent = `${quantity} paket`;

    const decreaseButton = controls.querySelector(".decrease-button");
    decreaseButton.disabled = quantity === 1;
    decreaseButton.setAttribute("aria-label", `Kurangi ${item.name}`);
    decreaseButton.addEventListener("click", () => updateQuantity(item, -1));

    const increaseButton = controls.querySelector(".increase-button");
    increaseButton.setAttribute("aria-label", `Tambah ${item.name}`);
    increaseButton.addEventListener("click", () => updateQuantity(item, 1));

    const removeButton = controls.querySelector(".remove-button");
    removeButton.setAttribute("aria-label", `Hapus ${item.name}`);
    removeButton.addEventListener("click", () => {
      const index = cart.findIndex((entry) => entry.item.id === item.id);
      updateCart(removeFromCart(cart, item.id), `${item.name} dihapus dari keranjang.`);
      const remaining = cartItems.querySelectorAll(".remove-button");
      (remaining[Math.min(index, remaining.length - 1)] ?? cartSection).focus();
    });
  } else {
    controls.remove();
  }
  return line;
}

function updateQuantity(item, delta) {
  const nextCart = changeQuantity(cart, item.id, delta);
  const { quantity } = nextCart.find((entry) => entry.item.id === item.id);
  updateCart(nextCart, `${item.name}: ${quantity} paket.`);
  const line = cartItems.querySelector(`[data-id="${item.id}"]`);
  const button = line.querySelector(delta < 0 ? ".decrease-button" : ".increase-button");
  (button.disabled ? line.querySelector(".increase-button") : button).focus();
}

function updateCart(nextCart, message, added) {
  cart = nextCart;
  saveCart(cart);
  renderCart(message, added);
}

function renderCart(message = "", added) {
  const { count, total } = summarizeCart(cart);
  find("#cart-count").textContent = count;
  find("#cart-label").textContent = `${count} paket`;
  find("#empty-cart").hidden = count > 0;
  cartItems.replaceChildren(...cart.map((line) => renderCartLine(line, true)));
  find("#cart-total").textContent = formatPrice(total);
  checkoutButton.disabled = count === 0;
  find("#cart-status").textContent = message;

  clearTimeout(confirmationTimer);
  justAdded = added;
  if (added) confirmationTimer = setTimeout(expireConfirmation, CONFIRMATION_MS);
  renderConfirmation();
}

filters.addEventListener("input", renderResults);
filters.addEventListener("submit", (event) => event.preventDefault());
filters.addEventListener("reset", () => {
  closeDestinationPicker();
  setTimeout(renderResults, 0);
});
function normalizeBudgetInput() {
  const budget = parseBudget(budgetInput.value);
  if (budget !== null && !Number.isNaN(budget)) {
    budgetInput.value = formatBudgetInput(budget);
  }
}
budgetInput.addEventListener("change", normalizeBudgetInput);
budgetInput.addEventListener("blur", normalizeBudgetInput);
for (const preset of budgetPresets) {
  preset.addEventListener("click", () => {
    budgetInput.value = formatBudgetInput(Number(preset.dataset.budget));
    renderResults();
  });
}

find("#checkout-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const order = checkoutCart(cart);
  if (!order) return;

  find("#receipt-items").replaceChildren(...order.items.map((line) => renderCartLine(line, false)));
  find("#receipt-total").textContent = formatPrice(order.total);
  updateCart([]);
  receipt.showModal();
});
cartBar.querySelector("a").addEventListener("click", () => {
  endConfirmation();
  highlightCart();
});
new IntersectionObserver(([entry]) => {
  cartBar.classList.toggle("is-cart-visible", entry.isIntersecting);
}, { rootMargin: "0px 0px -25% 0px" }).observe(cartSection);
receipt.addEventListener("close", () => {
  (lastAddButton?.isConnected ? lastAddButton : results.querySelector(".add-button") ?? find(".reset")).focus();
});

window.addEventListener("storage", (event) => {
  if (event.key === cartStorageKey || event.key === null) {
    cart = loadCart(packagesByCity);
    renderCart();
  }
});

renderResults();
renderCart();
