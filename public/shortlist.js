// Client shortlist page (/s/<code>). Loads the client's apartments from /api/shortlist and
// saves stars + notes through /api/shortlist-rate. Plain JS, no framework.
(function () {
  'use strict';
  var INTRO = 'Here are the apartments I picked for you. Rate each one and leave a note. It helps me narrow the list and line up tours.';
  var code = (location.pathname.match(/\/s\/([A-Za-z0-9]{14})\/?$/) || [])[1] || new URLSearchParams(location.search).get('c') || '';
  var app = document.getElementById('app');
  var loader = document.getElementById('loader');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(x) { return x == null ? '' : '$' + Math.round(x).toLocaleString('en-US'); }
  function money2(x) { return '$' + Number(x).toLocaleString('en-US', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function date(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function lines(x) { return String(x || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function feeLines(x) {
    var left = String(x || '').split('=')[0];
    return left.split(/[·\n]/).map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) {
      var m = t.match(/^(.*?)\s*\$\s*([\d,]+(?:\.\d+)?)/);
      return m ? { label: m[1].replace(/[:\-–]\s*$/, '').trim(), amt: Number(m[2].replace(/,/g, '')) } : null;
    }).filter(function (v) { return v && v.label; });
  }
  function mapsLink(o) {
    var q = o.address || (o.lat != null && o.lng != null ? o.lat + ',' + o.lng : o.community);
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }
  function hideLoader() { loader.style.opacity = '0'; setTimeout(function () { loader.remove(); }, 400); }
  function fail(title, msg) {
    app.innerHTML = '<div class="empty"><h1>' + esc(title) + '</h1><p>' + esc(msg) + '</p><p>Call or text Andres: <a href="tel:6156681831">(615) 668-1831</a></p></div>';
    hideLoader();
  }

  if (!/^[A-Za-z0-9]{14}$/.test(code)) { fail('Link not found', 'This shortlist link looks incomplete. Please use the link from your email.'); return; }

  fetch('/api/shortlist?c=' + encodeURIComponent(code), { cache: 'no-store' })
    .then(function (r) {
      if (r.status === 404) throw { title: 'Link not found', msg: 'This shortlist link isn\'t active. Please use the link from your email.' };
      if (!r.ok) throw { title: 'Almost there', msg: 'Your shortlist couldn\'t load right now. Please try again in a minute.' };
      return r.json();
    })
    .then(render)
    .catch(function (e) { fail(e.title || 'Almost there', e.msg || 'Your shortlist couldn\'t load right now. Please try again in a minute.'); });

  function quoteRow(label, value, note, minus) {
    return '<div class="qr"><div><div class="k">' + esc(label) + '</div>' + (note ? '<div class="n">' + esc(note) + '</div>' : '') + '</div><div class="v' + (minus ? ' minus' : '') + '">' + esc(value) + '</div></div>';
  }
  function quoteCard(title, rows, total, totalLabel, foot) {
    return '<div class="q"><div class="t">' + esc(title) + '</div><div class="rows">' + rows + '</div><div class="tot"><div class="v">' + esc(total) + '</div><div class="l">' + esc(totalLabel) + '</div></div>' + (foot ? '<p class="foot">' + esc(foot) + '</p>' : '') + '</div>';
  }

  function card(o, i) {
    var fees = o.fees || 0, term = o.term || 12;
    var conc = (o.monthsFree || 0) > 0 || (o.dollarsOff || 0) > 0;
    var concMo = o.rent ? (o.rent * (o.monthsFree || 0) + (o.dollarsOff || 0)) / term : 0;
    var eff = o.rent != null ? o.rent + fees - concMo : null;
    var fl = feeLines(o.feeText);
    var flSum = fl.reduce(function (a, b) { return a + b.amt; }, 0);
    var otherFees = fees && fees - flSum > 0.5 ? fees - flSum : 0;
    var firstMonth = o.rent != null ? o.rent + fees : null;
    var due = firstMonth != null ? firstMonth + (o.appFee || 0) + (o.adminFee || 0) + (o.deposit || 0) : null;
    var specs = [o.beds != null ? (o.beds === 0 ? 'Studio' : o.beds + ' bed') : '', o.baths != null ? o.baths + ' bath' : '', o.sqft ? Number(o.sqft).toLocaleString('en-US') + ' sq ft' : ''].filter(Boolean);
    var sub = [o.unit ? 'Unit ' + o.unit : '', o.plan ? o.plan + ' plan' : '', o.area].filter(Boolean).join('  ·  ');
    var tags = lines(o.features).concat(lines(o.amenities));
    var h = '<article class="card" id="o-' + o.id + '" data-id="' + o.id + '">';
    if (o.photos.length) {
      h += '<div class="ph"><button type="button" class="main" data-zoom="' + esc(o.photos[0].full) + '" aria-label="Enlarge photo"><img src="' + esc(o.photos[0].src) + '" alt="' + esc(o.community) + ' photo 1"></button>';
      if (o.photos.length > 1) {
        h += '<div class="thumbs">' + o.photos.map(function (p, k) {
          return '<button type="button" class="' + (k === 0 ? 'on' : '') + '" data-src="' + esc(p.src) + '" data-full="' + esc(p.full) + '" aria-label="Photo ' + (k + 1) + '"><img src="' + esc(p.src) + '" alt="" loading="lazy"></button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    }
    h += '<div class="body"><div class="head"><span class="num">' + i + '</span><div><h2>' + esc(o.community) + '</h2>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '</div>';
    if (specs.length) h += '<div class="pills">' + specs.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + '</div>';
    h += '</div>';
    h += '<div class="tiles"><div class="tile"><div class="l">Listed rent</div><div class="v">' + (money(o.rent) || 'Ask') + '</div></div><div class="tile st"><div class="l">Est. monthly</div><div class="v">' + (money(eff) || 'Ask') + '</div></div></div>';
    h += '<div class="lease"><div class="pills"><span class="pill">' + term + '-month lease</span>' + (fees ? '<span class="pill">+ ' + money2(fees) + '/mo required fees</span>' : '') + (o.special ? '<span class="pill sp">' + esc(o.special) + '</span>' : '') + '</div>';
    h += '<p class="fine">' + (conc || fees ? 'Est. monthly is the rent' + (conc ? ' with the special spread over the ' + term + '-month lease' : '') + (fees ? ' plus required monthly fees' : '') + '. An estimate, not a quote.' : 'No required monthly fees or specials on file. An estimate, not a quote.') + '</p></div>';
    if (o.available) h += '<div class="pills"><span class="pill ol">Available ' + esc(date(o.available)) + '</span></div>';
    if (o.myNotes) h += '<div class="take"><div class="l">Andres\'s take</div><p>' + esc(o.myNotes) + '</p></div>';
    h += '<div class="btns"><button type="button" class="btn" data-map="' + o.id + '">Show on map</button><a class="btn" href="' + mapsLink(o) + '" target="_blank" rel="noopener">Directions ↗</a>' + (o.website ? '<a class="btn" href="' + esc(o.website) + '" target="_blank" rel="noopener">Community website ↗</a>' : '') + '</div></div>';
    if (o.plans.length) {
      h += '<div class="fp"><h3>Floor plan' + (o.plan ? ' · ' + esc(o.plan) : '') + '</h3><div class="row">' + o.plans.map(function (p) {
        return '<button type="button" data-zoom="' + esc(p.full) + '" aria-label="Enlarge floor plan"><img src="' + esc(p.src) + '" alt="' + esc(o.community) + ' floor plan" loading="lazy"></button>';
      }).join('') + '</div></div>';
    }
    var monthly = quoteRow('Rent', o.rent != null ? money2(o.rent) : 'Ask', term + '-month lease')
      + fl.map(function (f) { return quoteRow(f.label, money2(f.amt), 'Required'); }).join('')
      + (otherFees > 0 ? quoteRow('Other required fees', money2(otherFees)) : '')
      + (concMo > 0 ? quoteRow('Special, averaged monthly', '−' + money2(Math.round(concMo)), o.special || '', true) : '');
    var movein = quoteRow('First month (rent + required fees)', firstMonth != null ? money2(firstMonth) : 'Ask', 'Prorated if you move in mid-month')
      + quoteRow('Application fee', o.appFee != null ? money2(o.appFee) : 'Ask me')
      + quoteRow('Admin fee', o.adminFee != null ? money2(o.adminFee) : 'Ask me')
      + quoteRow('Security deposit', o.deposit != null ? money2(o.deposit) : 'Pending');
    h += '<div class="more"><button type="button" aria-expanded="false"><span>What to expect: costs, pets &amp; features</span><b aria-hidden="true">+</b></button><div class="in"><div class="grid2">'
      + quoteCard('Monthly charges', monthly, eff != null ? money2(Math.round(eff * 100) / 100) : 'Ask me', 'est. per month')
      + quoteCard('Move-in charges', movein, due != null ? money2(due) : 'Ask me', 'est. due at move-in', o.deposit == null ? 'Deposit depends on screening and is confirmed when you apply.' : 'Exact move-in costs are confirmed by the community when you apply.')
      + '</div><div class="grid2"><div class="box"><div class="t">Pets</div><p>' + esc(o.pets || 'Ask me about pet rent, fees and breed rules.') + '</p></div><div class="box"><div class="t">Features</div>'
      + (tags.length ? '<div class="tags">' + tags.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : '<p>Ask me for the full feature and amenity list.</p>')
      + '</div></div></div></div>';
    h += '<div class="rate"><h3>Your rating</h3><span class="status" role="status"></span><div class="stars" role="radiogroup" aria-label="Rate ' + esc(o.community) + '">'
      + [1, 2, 3, 4, 5].map(function (k) { return '<button type="button" role="radio" data-star="' + k + '" aria-label="' + k + ' star' + (k > 1 ? 's' : '') + '">★</button>'; }).join('')
      + '</div><label class="sr" for="n-' + o.id + '">Your notes on ' + esc(o.community) + '</label><textarea id="n-' + o.id + '" rows="3" placeholder="Thoughts? Questions? Concerns?">' + esc(o.clientNotes) + '</textarea><button type="button" class="save">Save note</button></div>';
    h += '</article>';
    return h;
  }

  function render(d) {
    var opts = d.options || [];
    document.title = (d.client ? d.client + '\'s' : 'Your') + ' apartment shortlist · Nashville Apartment Locators';
    var rated = opts.filter(function (o) { return o.rating > 0; }).length;
    var h = '<header class="hero"><div class="wrap"><img class="logo" src="https://pakalolo0420.github.io/nal-deals/site/brand-nal-logo-email-w480.jpg" alt="Nashville Apartment Locators">'
      + '<div class="eyebrow">Your apartment shortlist</div><h1>' + (d.client ? 'Hand-picked for ' + esc(d.client) : 'Hand-picked for you') + '</h1>'
      + (d.summary ? '<p class="sum">' + esc(d.summary) + '</p>' : '') + '<p class="intro">' + esc(INTRO) + '</p>'
      + '<div class="chips"><span>' + opts.length + ' option' + (opts.length === 1 ? '' : 's') + '</span><span id="ratedChip">' + rated + ' of ' + opts.length + ' rated</span>' + (d.asOf ? '<span>Prices as of ' + esc(date(d.asOf)) + '</span>' : '') + '</div></div></header>';
    h += '<main class="wrap">';
    var pts = opts.filter(function (o) { return o.lat != null && o.lng != null; });
    if (pts.length) h += '<section id="mapbox" class="panel"><div id="map" role="region" aria-label="Map of your options"></div></section>';
    if (!opts.length) h += '<p class="note" style="padding:40px 0">Your options are on the way. Check back soon.</p>';
    h += opts.map(function (o, k) { return card(o, k + 1); }).join('');
    h += '<p class="note">Prices and specials change daily. I\'ll confirm everything with the community before you apply.</p></main>';
    app.innerHTML = h;
    hideLoader();
    var state = {};
    opts.forEach(function (o) { state[o.id] = { rating: o.rating, saved: o.clientNotes }; paintStars(o.id); });
    var markers = initMap(pts, opts);
    wire(opts, state, markers);

    function paintStars(id) {
      var el = document.getElementById('o-' + id);
      el.querySelectorAll('[data-star]').forEach(function (b) {
        var k = Number(b.getAttribute('data-star'));
        b.classList.toggle('on', k <= state[id].rating);
        b.setAttribute('aria-checked', String(k === state[id].rating));
      });
    }
    function updateRated() {
      var n = Object.keys(state).filter(function (k) { return state[k].rating > 0; }).length;
      var c = document.getElementById('ratedChip');
      if (c) c.textContent = n + ' of ' + opts.length + ' rated';
    }
    function save(id, rating, notes) {
      var el = document.getElementById('o-' + id);
      var st = el.querySelector('.status');
      st.className = 'status'; st.textContent = 'Saving…';
      return fetch('/api/shortlist-rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: code, id: id, rating: rating, notes: notes }) })
        .then(function (r) { if (!r.ok) throw 0; state[id].saved = notes; st.textContent = 'Saved'; el.querySelector('.save').classList.remove('show'); })
        .catch(function () { st.className = 'status err'; st.textContent = 'Couldn\'t save. Try again.'; });
    }
    function wire() {
      app.addEventListener('click', function (e) {
        var t = e.target.closest('button,a');
        if (!t) return;
        var art = t.closest('article.card');
        var id = art && art.getAttribute('data-id');
        if (t.hasAttribute('data-zoom')) { zoom(t.getAttribute('data-zoom')); return; }
        if (t.hasAttribute('data-src')) {
          var main = art.querySelector('.ph .main');
          main.querySelector('img').src = t.getAttribute('data-src');
          main.setAttribute('data-zoom', t.getAttribute('data-full'));
          art.querySelectorAll('.thumbs button').forEach(function (b) { b.classList.toggle('on', b === t); });
          return;
        }
        if (t.hasAttribute('data-map')) { focusMap(id, true); return; }
        if (t.hasAttribute('data-star')) {
          var k = Number(t.getAttribute('data-star'));
          state[id].rating = state[id].rating === k ? 0 : k;
          paintStars(id); updateRated();
          save(id, state[id].rating, art.querySelector('textarea').value);
          return;
        }
        if (t.classList.contains('save')) { save(id, state[id].rating, art.querySelector('textarea').value); return; }
        if (t.parentElement && t.parentElement.classList.contains('more')) {
          var open = t.parentElement.classList.toggle('open');
          t.setAttribute('aria-expanded', String(open));
        }
      });
      app.addEventListener('input', function (e) {
        if (e.target.tagName !== 'TEXTAREA') return;
        var art = e.target.closest('article.card');
        var id = art.getAttribute('data-id');
        art.querySelector('.save').classList.toggle('show', e.target.value !== state[id].saved);
      });
    }
    function focusMap(id, scroll) {
      var m = markers[id];
      Object.keys(markers).forEach(function (k) { var el = markers[k].getElement(); if (el) el.firstChild.classList.toggle('on', k === id); });
      if (m && window._map) window._map.setView(m.getLatLng(), Math.max(window._map.getZoom(), 14));
      if (scroll) document.getElementById('mapbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function initMap(pts, opts) {
    var markers = {};
    if (!pts.length || !window.L) return markers;
    var map = L.map('map', { scrollWheelZoom: false });
    window._map = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      referrerPolicy: 'strict-origin', // OSM needs a referrer; send only the domain, never the client's /s/<code> path
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    var b = [];
    opts.forEach(function (o, k) {
      if (o.lat == null || o.lng == null) return;
      var m = L.marker([o.lat, o.lng], { title: o.community, icon: L.divIcon({ className: '', html: '<div class="pin">' + (k + 1) + '</div>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(map);
      m.on('click', function () { document.getElementById('o-' + o.id).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      markers[o.id] = m;
      b.push([o.lat, o.lng]);
    });
    if (b.length > 1) map.fitBounds(b, { padding: [40, 40] }); else map.setView(b[0], 14);
    return markers;
  }

  var z = document.getElementById('zoom');
  function zoom(src) { z.querySelector('img').src = src; z.classList.add('on'); }
  z.addEventListener('click', function () { z.classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') z.classList.remove('on'); });
})();
