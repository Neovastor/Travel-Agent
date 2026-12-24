export function setupDestinationPicker(input, list, cities, onSelect) {
  let active = -1;
  let selected = -1;
  const options = cities.map((city, index) => {
    const option = list.ownerDocument.createElement("li");
    option.id = `${list.id}-${index}`;
    option.textContent = city;
    option.setAttribute("role", "option");
    option.addEventListener("mousedown", (event) => event.preventDefault());
    option.addEventListener("click", () => select(index));
    list.append(option);
    return option;
  });

  function highlight(index) {
    options[active]?.removeAttribute("data-active");
    active = index;
    if (active < 0) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    const option = options[active];
    option.setAttribute("data-active", "");
    input.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  }

  function open() {
    if (!options.length) return;
    const query = input.value.trim().toLowerCase();
    selected = cities.findIndex((city) => city.toLowerCase() === query);
    options.forEach((option, index) => option.setAttribute("aria-selected", String(index === selected)));
    highlight(-1);
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    highlight(-1);
  }

  function select(index) {
    input.value = cities[index];
    close();
    onSelect();
  }

  input.addEventListener("focus", open);
  input.addEventListener("click", open);
  input.addEventListener("input", open);
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (active >= 0 && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      highlight(-1);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;

    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length) {
      event.preventDefault();
      if (list.hidden) open();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const start = active >= 0 ? active : selected;
      highlight(start === -1
        ? (step === 1 ? 0 : options.length - 1)
        : Math.max(0, Math.min(options.length - 1, start + step)));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      select(active);
    } else if (event.key === "Escape" && !list.hidden) {
      event.preventDefault();
      close();
    }
  });

  return close;
}
