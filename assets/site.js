// Home page route search: keeps the two lists on opposite sides of the trip,
// shows the lowest fare seen, and highlights the route on the map.
{
  const form = document.querySelector('.search');
  if (form) {
    const { au, sa, fares } = JSON.parse(document.getElementById('routes-data').textContent);
    const from = document.getElementById('from');
    const to = document.getElementById('to');
    const seen = form.querySelector('.seen');
    const all = new Map([...au, ...sa].map((c) => [c[0], c]));
    const isAu = (code) => au.some((c) => c[0] === code);

    const update = (wanted = to.value) => {
      const list = isAu(from.value) ? sa : au;
      to.replaceChildren(...list.map(([code, city]) => new Option(city, code)));
      to.value = list.some((c) => c[0] === wanted) ? wanted : list[0][0];
      const fare = fares[`${from.value}-${to.value}`];
      seen.replaceChildren();
      if (fare) {
        const strong = document.createElement('strong');
        strong.textContent = fare;
        seen.append('Lowest seen recently: ', strong);
      } else {
        seen.append('No recent fares seen. You can still search live prices.');
      }
      const pair = isAu(from.value) ? `${from.value}-${to.value}` : `${to.value}-${from.value}`;
      for (const path of document.querySelectorAll('.map .arc')) path.classList.toggle('on', path.dataset.pair === pair);
    };

    from.addEventListener('change', () => update());
    to.addEventListener('change', () => update());
    form.querySelector('.swap').addEventListener('click', () => {
      const old = from.value;
      from.value = to.value;
      update(old);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      location.href = `${form.dataset.base}flights/${all.get(from.value)[2]}-to-${all.get(to.value)[2]}/`;
    });
    addEventListener('pageshow', () => update()); // also covers the browser restoring earlier choices
  }
}
