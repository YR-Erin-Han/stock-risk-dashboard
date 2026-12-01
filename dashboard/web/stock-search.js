export function mountStockSearch(form, companies, selectTicker, showError) {
  const input = form.querySelector('input');
  const list = form.querySelector('[role="listbox"]');
  const stocks = companies.map(({ticker, company_name}) => ({
    ticker, name: company_name, key: company_name.toUpperCase()
  }));
  let matches = [];
  let active = -1;

  function close() {
    matches = [];
    active = -1;
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function choose(stock) {
    close();
    selectTicker(stock.ticker);
  }

  function update() {
    close();
    const query = input.value.trim().toUpperCase();
    if (!query) return;
    const rank = stock => stock.ticker === query ? 0 :
      stock.ticker.startsWith(query) ? 1 : stock.key.startsWith(query) ? 2 : 3;
    matches = stocks.filter(stock => stock.ticker.includes(query) || stock.key.includes(query))
      .sort((a, b) => rank(a) - rank(b) || a.ticker.localeCompare(b.ticker))
      .slice(0, 8);
    matches.forEach((stock, index) => {
      const option = document.createElement('div');
      option.id = `stock-suggestion-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.textContent = `${stock.ticker} — ${stock.name}`;
      option.addEventListener('click', () => choose(stock));
      list.append(option);
    });
    list.hidden = matches.length === 0;
    input.setAttribute('aria-expanded', String(!list.hidden));
  }

  input.addEventListener('input', update);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      close();
    }
    if (event.key === 'Tab') close();
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (list.hidden) update();
    if (!matches.length) return;
    event.preventDefault();
    list.children[active]?.setAttribute('aria-selected', 'false');
    const step = event.key === 'ArrowDown' ? 1 : -1;
    active = active < 0 && step < 0 ? matches.length - 1 :
      (active + step + matches.length) % matches.length;
    const option = list.children[active];
    option.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({block: 'nearest'});
  });

  list.addEventListener('mousedown', event => event.preventDefault());
  document.addEventListener('pointerdown', event => {
    if (!form.contains(event.target)) close();
  });
  form.addEventListener('focusout', event => {
    if (event.relatedTarget && !form.contains(event.relatedTarget)) close();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim().toUpperCase();
    const stock = matches[active] ?? stocks.find(item => item.ticker === query) ??
      stocks.find(item => item.key === query) ?? matches[0];
    if (stock) choose(stock);
    else showError('Enter a valid stock ticker or company name.');
  });
}
