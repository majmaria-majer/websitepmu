{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Menü (Drawer)
  const drawer = $('#drawer'), burger = $('#burger');
  const openDrawer = o => { drawer.hidden = !o; burger.setAttribute('aria-expanded', o); };
  burger.addEventListener('click', () => openDrawer(true));
  $('#drawer-x').addEventListener('click', () => openDrawer(false));
  drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('.drawer__nav a')) openDrawer(false); });

  // Karussell
  $$('[data-car]').forEach(c => {
    const t = $('.car__t', c);
    const step = () => t.clientWidth * 0.8;
    const fit = () => c.classList.toggle('fits', t.scrollWidth <= t.clientWidth + 4);
    fit(); addEventListener('resize', fit); addEventListener('load', fit);
    $('.car__b--l', c).addEventListener('click', () => t.scrollBy({ left: -step(), behavior: 'smooth' }));
    $('.car__b--r', c).addEventListener('click', () => t.scrollBy({ left: step(), behavior: 'smooth' }));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') t.scrollBy({ left: step(), behavior: 'smooth' });
      if (e.key === 'ArrowLeft') t.scrollBy({ left: -step(), behavior: 'smooth' });
    });
  });

  // Lightbox
  const lb = $('#lb'), lbImg = $('img', lb);
  $$('.slide').forEach(s => s.addEventListener('click', () => {
    const i = $('img', s); lbImg.src = i.src; lbImg.alt = i.alt; lb.hidden = false;
  }));
  lb.addEventListener('click', () => { lb.hidden = true; });

  // UTM-Parameter ohne Cookies: sie werden nur über die internen Links weitergegeben
  const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const utm = new URLSearchParams();
  new URLSearchParams(location.search).forEach((val, key) => { if (UTM.includes(key) && val) utm.set(key, val.slice(0, 300)); });
  if ([...utm].length) $$('a[href]').forEach(a => {
    const m = a.getAttribute('href').match(/^([\w-]+\.html)(#.*)?$/);
    if (m) a.setAttribute('href', m[1] + '?' + utm + (m[2] || ''));
  });

  // Online-Termin: Standort → Leistung → Artistin → Kontakt
  const book = $('#book'), form = $('#book-form'), steps = $$('.step', form), dots = $$('.dots li');
  let cur = 0;
  const show = i => {
    cur = i;
    steps.forEach((s, k) => { s.hidden = k !== i; });
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    $('#b-pick').textContent = form.elements.leistung.value + ' · ' + form.elements.artistin.value;
  };
  const openBook = o => {
    book.hidden = !o;
    // Nur ein Standort: Schritt 1 entfällt. Ist die Leistung schon gewählt, geht es direkt zu den Kontaktdaten
    if (o) { show(form.elements.leistung.value ? 3 : 1); drawer.hidden = true; }
  };
  $$('.js-book').forEach(b => b.addEventListener('click', () => openBook(true)));
  $$('.js-book-close').forEach(b => b.addEventListener('click', () => openBook(false)));
  $('#b-edit').addEventListener('click', () => show(1));
  // Leistung ist auf den Leistungsseiten vorausgewählt, auf den übrigen Seiten muss sie gewählt werden
  const noService = () => { const no = !form.elements.leistung.value; $('#b-err-l').hidden = !no; return no; };
  $$('.js-next', form).forEach(b => b.addEventListener('click', () => {
    if ($('[name="leistung"]', steps[cur]) && noService()) return;
    show(Math.min(cur + 1, steps.length - 1));
  }));
  $$('[name="leistung"]', form).forEach(r => r.addEventListener('change', noService));
  $$('.js-back', form).forEach(b => b.addEventListener('click', () => show(Math.max(cur - 1, 0))));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { openBook(false); openDrawer(false); lb.hidden = true; }
  });

  // Absenden: Anfrage in die Tabelle des Studios schreiben und als WhatsApp-Nachricht öffnen
  const LEADS_URL = 'https://script.google.com/macros/s/AKfycbwXv4fr855rRrYVpj6Y8Qc4i7184ZmtFdynF0I9IXp4kLEjs9azpNmFOY1EYnq41XzKFA/exec';
  let lastSent = '';
  // Lead an Meta nur mit Einwilligung (fbq gibt es erst danach). Browser und Conversions API
  // melden dieselbe event_id, damit Meta die Anfrage nur einmal zählt.
  const trackLead = data => {
    if (!window.fbq || data.website) return {};
    const event_id = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    fbq('track', 'Lead', { content_name: data.leistung }, { eventID: event_id });
    const cookie = n => document.cookie.match('(?:^|; )' + n + '=([^;]*)')?.[1] || '';
    return { consent: 'yes', event_id, fbp: cookie('_fbp'), fbc: cookie('_fbc'), agent: navigator.userAgent, url: location.href };
  };
  const saveLead = data => {
    const key = new URLSearchParams(data).toString();
    if (key === lastSent) return;
    lastSent = key;
    const body = new URLSearchParams({ ...data, ...trackLead(data) });
    $('#b-done').hidden = true;
    fetch(LEADS_URL, { method: 'POST', body, keepalive: true })
      .then(r => r.json())
      .then(r => { if (!r.ok) throw new Error(r.error); $('#b-done').hidden = false; })
      .catch(() => { lastSent = ''; });
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = n => (form.elements[n]?.value || '').trim();
    const ok = v('name') && /\S+@\S+\.\S+/.test(v('email')) && v('telefon') && $('#b-ok').checked;
    $('#b-err').hidden = ok;
    if (!ok) return;
    saveLead({
      name: v('name'), telefon: v('telefon'), email: v('email'), leistung: v('leistung'), artistin: v('artistin'),
      wunsch: v('wunsch'), standort: v('standort'), seite: document.title.split(' | ')[0], website: v('website'),
      ...Object.fromEntries(utm)
    });
    const msg = [
      'Terminanfrage über die Website',
      'Standort: ' + v('standort'),
      'Leistung: ' + v('leistung'),
      'Artistin: ' + v('artistin'),
      'Name: ' + v('name'),
      'E-Mail: ' + v('email'),
      'Telefon/WhatsApp: ' + v('telefon'),
      v('wunsch') ? 'Wunschtermin: ' + v('wunsch') : ''
    ].filter(Boolean).join('\n');
    window.open('https://wa.me/4916093388881?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });
}

// Kundinnen-Geschichten (Story-Viewer)
(() => {
  const m = document.getElementById('stm'); if (!m) return;
  const img = m.querySelector('.stm__v img'), bars = m.querySelector('.stm__bars');
  let id = '', n = 0, i = 0;
  const src = k => 'assets/img/st/' + id + '-' + String(k + 1).padStart(2, '0') + '.webp';
  const show = k => { i = Math.max(0, Math.min(n - 1, k)); img.src = src(i);
    bars.querySelectorAll('i').forEach((b, j) => b.classList.toggle('on', j <= i));
    if (i + 1 < n) new Image().src = src(i + 1); };
  document.querySelectorAll('.stt').forEach(t => {
    const cards = t.parentElement.querySelectorAll('.stc');
    const f = k => { t.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.tab === k));
      cards.forEach(c => c.hidden = !c.dataset.tabs.split(' ').includes(k)); };
    t.addEventListener('click', ev => { const x = ev.target.closest('button'); if (x) f(x.dataset.tab); });
    f(t.querySelector('button').dataset.tab);
  });
  document.querySelectorAll('.stc, .js-story').forEach(c => c.addEventListener('click', () => {
    id = c.dataset.st; n = +c.dataset.n; bars.innerHTML = '<i></i>'.repeat(n); m.hidden = false; document.body.classList.add('st-open'); show(0); }));
  m.querySelector('.stm__n').addEventListener('click', () => show(i + 1));
  m.querySelector('.stm__p').addEventListener('click', () => show(i - 1));
  const close = () => { m.hidden = true; document.body.classList.remove('st-open'); };
  m.addEventListener('click', ev => { if (ev.target === m || ev.target.closest('.stm__x') || ev.target.closest('.js-book')) close(); });
  document.addEventListener('keydown', ev => { if (m.hidden) return;
    if (ev.key === 'Escape') close(); if (ev.key === 'ArrowRight') show(i + 1); if (ev.key === 'ArrowLeft') show(i - 1); });
})();

// Meta Pixel: wird erst nach Einwilligung geladen, vorher keine Verbindung zu Meta
(() => {
  const PIXEL_ID = '999664183009362', KEY = 'maj_consent_2';
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = v => { try { localStorage.setItem(KEY, v); } catch { /* Auswahl gilt dann nur für diese Seite */ } };

  const loadPixel = () => {
    if (window.fbq) return;
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL_ID);
    fbq('track', 'PageView');
  };
  const dropCookies = () => {
    const host = location.hostname.split('.');
    ['_fbp', '_fbc'].forEach(n => host.forEach((_, i) => ['', '; domain=.' + host.slice(i).join('.')].forEach(d => {
      document.cookie = n + '=; Max-Age=0; path=/' + d;
    })));
  };

  // WhatsApp- und Telefon-Klicks als Contact melden, nur mit Einwilligung (fbq gibt es erst danach)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="wa.me/"], a[href^="tel:"]');
    if (a && window.fbq) fbq('track', 'Contact', { content_name: document.title.split(' | ')[0], method: a.protocol === 'tel:' ? 'phone' : 'whatsapp' });
  });

  const bar = document.createElement('section');
  bar.className = 'ck'; bar.hidden = true; bar.setAttribute('aria-label', 'Cookie-Einstellungen');
  bar.innerHTML = `<p><b>Dürfen wir den Meta Pixel nutzen?</b> Wir messen damit unsere Anzeigen und zeigen Ihnen passende Werbung. Cookies und Nutzungsdaten, bei einer Terminanfrage auch E-Mail und Telefon als Hashwert, gehen an Meta, auch in die USA. Freiwillig und jederzeit unter „Cookie-Einstellungen“ widerrufbar. <a href="datenschutz.html#cookies">Datenschutz</a> · <a href="impressum.html">Impressum</a></p>
<div class="ck__b"><button type="button" class="btn btn--dark" data-ck="no">Ablehnen</button><button type="button" class="btn btn--dark" data-ck="yes">Akzeptieren</button></div>`;
  document.body.append(bar);
  const open = o => { bar.hidden = !o; document.body.classList.toggle('ck-on', o); };
  bar.addEventListener('click', e => {
    const v = e.target.closest('[data-ck]')?.dataset.ck;
    if (!v) return;
    save(v); open(false);
    if (v === 'yes') return loadPixel();
    dropCookies();
    if (window.fbq) location.reload();
  });
  document.querySelectorAll('.ck-open').forEach(b => b.addEventListener('click', () => open(true)));

  const choice = read();
  if (choice === 'yes') loadPixel();
  else if (choice !== 'no') open(true);
})();
