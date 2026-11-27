export function validateFigureOptions(root, d3, dataAdapter, methods, d3Methods) {
  if (!root || root.nodeType !== 1 || !root.ownerDocument || typeof root.appendChild !== "function" ||
      root.namespaceURI === "http://www.w3.org/2000/svg") {
    throw new TypeError("root must be an HTML container element.");
  }
  if (!d3 || (d3.version && !String(d3.version).startsWith("7."))) {
    throw new TypeError("An injected D3 v7 namespace is required.");
  }
  for (const name of d3Methods) {
    if (typeof d3[name] !== "function") throw new TypeError(`D3 v7 function ${name} is required.`);
  }
  for (const name of methods) {
    if (typeof dataAdapter?.[name] !== "function") throw new TypeError(`dataAdapter.${name}() is required.`);
  }
}

export function mountFigure(root, d3, number, title) {
  const nonce = globalThis.crypto?.randomUUID?.() ?? `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  const id = `yb-figure${number}-${nonce}`;
  const figure = d3.select(root).append("figure").attr("class", `yb-risk-return yb-figure${number}`);
  const caption = figure.append("figcaption");
  caption.append("h2").text(title);
  return { figure, caption, id };
}

export function appendSvg(parent, role, viewBox) {
  return parent.append("svg").attr("data-yb-role", role).attr("viewBox", viewBox)
    .style("display", "block").style("width", "100%").style("height", "auto");
}

export function setStatus(node, message = "", state = "missing") {
  node.textContent = message;
  node.dataset.state = message ? state : "ready";
  node.hidden = !message;
}

export function readView(dataAdapter, selection) {
  if (!selection || typeof selection.selectedTicker !== "string" || !selection.selectedTicker.trim()) {
    throw new TypeError("update requires selectedYear and a nonempty selectedTicker string.");
  }
  const view = dataAdapter.getViewData(selection.selectedYear, selection.selectedTicker);
  if (!Number.isInteger(view.year)) throw new TypeError("selectedYear must be an integer-valued number or string.");
  return view;
}
