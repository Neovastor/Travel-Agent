import assert from "node:assert/strict";
import test from "node:test";
import { setupDestinationPicker } from "../destination-picker.js";

class Element extends EventTarget {
  attributes = new Map();
  children = [];
  ownerDocument = { createElement: () => new Element() };

  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  append(child) { this.children.push(child); }
  scrollIntoView() {}
}

function picker(value, cities = ["Jakarta", "Bandung"]) {
  const input = Object.assign(new Element(), { value });
  const list = Object.assign(new Element(), { id: "destinations", hidden: true });
  const selections = [];
  const close = setupDestinationPicker(input, list, cities, () => selections.push(input.value));
  const key = (key) => input.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key }));
  return { input, list, key, close, selections, options: list.children };
}

test("reopening with Jakarta selected still offers Bandung and one click commits it", () => {
  const { input, list, selections, options } = picker("Jakarta");
  input.dispatchEvent(new Event("focus"));
  assert.equal(list.hidden, false);
  assert.equal(input.attributes.get("aria-expanded"), "true");
  assert.deepEqual(options.map((option) => option.textContent), ["Jakarta", "Bandung"]);
  assert.deepEqual(options.map((option) => option.attributes.get("aria-selected")), ["true", "false"]);

  options[1].dispatchEvent(new Event("click"));
  assert.equal(input.value, "Bandung");
  assert.equal(list.hidden, true);
  assert.deepEqual(selections, ["Bandung"]);

  input.dispatchEvent(new Event("click"));
  assert.deepEqual(options.map((option) => option.attributes.get("aria-selected")), ["false", "true"]);
});

test("arrow keys move focus, Escape keeps the text, and Enter chooses the active city", () => {
  const { input, list, key, selections, options } = picker("Jakarta");
  assert.equal(key("ArrowDown"), false);
  assert.equal(input.attributes.get("aria-activedescendant"), options[1].id);
  assert.equal(input.value, "Jakarta");
  assert.equal(key("Escape"), false);
  assert.equal(list.hidden, true);
  assert.equal(input.attributes.has("aria-activedescendant"), false);
  assert.deepEqual(selections, []);

  key("ArrowDown");
  key("ArrowUp");
  assert.equal(input.attributes.get("aria-activedescendant"), options[0].id);
  key("ArrowDown");
  assert.equal(key("Enter"), false);
  assert.deepEqual(selections, ["Bandung"]);
  assert.equal(input.attributes.get("aria-expanded"), "false");
});

test("returning to text navigation clears the active option without choosing it", () => {
  const { input, key, options, selections } = picker("Jakarta");
  for (const movement of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
    key("ArrowDown");
    assert.equal(input.attributes.get("aria-activedescendant"), options[1].id);
    assert.equal(key(movement), true, movement);
    assert.equal(input.attributes.has("aria-activedescendant"), false, movement);
    assert.equal(key("Enter"), true, movement);
    assert.equal(input.value, "Jakarta", movement);
  }
  assert.deepEqual(selections, []);
});

test("empty, partial and invalid text all leave city choices available without committing", () => {
  const { input, list, close, options, selections } = picker("");
  for (const value of ["", " bAn ", "Bali"]) {
    input.value = value;
    input.dispatchEvent(new Event("input"));
    assert.equal(list.hidden, false, value);
    assert.ok(options.every((option) => option.attributes.get("aria-selected") === "false"));
    assert.equal(input.value, value);
    assert.deepEqual(selections, []);
  }
  close();
  assert.equal(list.hidden, true);
});

test("an empty city catalog does not open an empty popup or consume arrow keys", () => {
  const { input, list, key } = picker("", []);
  input.dispatchEvent(new Event("focus"));
  assert.equal(list.hidden, true);
  assert.equal(key("ArrowDown"), true);
});
