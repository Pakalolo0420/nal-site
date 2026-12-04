// Client shortlist page (/s/<code>). Loads the client's apartments from /api/shortlist and
// saves stars + notes through /api/shortlist-rate and the client's ranking (#1/#2/#3 picks or a full
// order) through /api/shortlist-rank. Plain JS, no framework.
(function () {
  'use strict';
  // Google Maps browser key. Public by design (every Maps site ships its key); it's locked to this site's
  // addresses in Google Cloud, so it can't be used anywhere else. Blank = OpenStreetMap map + Directions opens Google Maps.
  var MAPS_KEY = 'AIzaSyCX7Qno9SLGaUUoiqmDoKBUzfF4QjgU50o';
  var INTRO = "Here are the apartments I picked out for you! Feel free to rate any that catch your eye and leave a quick note on what you like (or don't). We'll go over them together when we chat and line up tours from there.";
  var INTRO2 = "Here are a few more places I found for you. Several have move-in specials that bring the monthly total under your budget, so look at the estimated total on each one. Rate any that catch your eye and we'll compare them with your first list.";
  var LIST = Math.max(1, parseInt(new URLSearchParams(location.search).get('list') || '1', 10) || 1);
  // FAQ / common questions tab (?tab=faq). Same for every client. Andres's old "Nashville Apartment Market Info"
  // (Samantha & Russell base, Description extension) + Dec 2026 additions. Answers are trusted static HTML.
  var FAQINTRO = "Answers to the questions I hear most, from move-in dates to utilities. Your apartment options are on the other tab.";
  var TAB = new URLSearchParams(location.search).get('tab') === 'faq' ? 'faq' : 'list';
  var FAQ = [
    { h: 'Working with me', items: [
      { q: 'Is your service really free? How do you get paid?', a: '<p>Yes, it\'s free to you. Nashville Apartment Locators is a licensed real estate brokerage, and the apartment communities pay us a referral fee when you lease through us. You pay nothing extra, your rent is the same as if you walked in on your own, and you\'re never obligated to lease anything I send you.</p>' },
      { q: 'What happens after I pick my top 3?', a: '<ol><li>We go over your picks together.</li><li>I set up tours (in person, self-guided or by video) and confirm prices and specials for your move-in date.</li><li>You apply online to your favorite. Text me before you do, and pick "Locator" when it asks how you heard about the community.</li><li>I stay in touch with the community until you\'re approved and moved in.</li></ol>' },
      { q: 'I\'m moving from out of town. Can I lease without seeing it?', a: '<p>Yes, a lot of my clients do. I can tour for you on video or send my own photos and video of the unit, many communities offer virtual or self-guided tours, and the whole application is online. If you\'re coming to town first, I\'ll line up tours so you can see your favorites in one trip.</p>' }
    ] },
    { h: 'Dates and holding a unit', items: [
      { q: 'The "Available" date is before I want to move. Is that a deal breaker?', a: '<p>Usually not. The available date is the <b>earliest</b> day the unit can be moved into, not the day you have to move in.</p><p>Some communities will start your lease a week or two later at the same rent. Others price every move-in day a little differently, so a later start can raise the rent slightly. Tell me your ideal date and I\'ll ask what it would cost for that unit.</p>' },
      { q: 'Prices change daily. How do I lock one in?', a: '<p>Rent and specials change daily. A quote from the community locks the <b>price</b> (not the unit) for about 24 to 48 hours.</p>' },
      { q: 'When are the best deals?', a: '<p>Usually in the colder months, roughly November through February. Fewer people move then, so communities offer bigger specials. Spring and summer are busier, with fewer deals. Specials often change at the start of each month, sometimes sooner, so if you see one you like, it\'s worth acting on.</p>' },
      { q: 'Can I sign a lease shorter than 12 months?', a: '<p>Often, but it depends on the community. Most won\'t go below 3 months for new residents, and some only offer 12 months or longer.</p><p>Between 3 and 11 months the rent usually goes up. A few communities just add a flat fee of a few hundred dollars a month. Most price every lease length separately: some add only a few percent, others add 50% or more, and in some cases it\'s close to double.</p><p>It doesn\'t always go up, though. Communities price lease lengths around when they want leases to end, so sometimes a shorter lease is actually <b>cheaper</b> than 12 months. Tell me the lease length you want and I\'ll check the price for every option on your list.</p>' },
      { q: 'How do I hold an apartment?', a: '<p>Apartments are first come, first lease. The first person to submit an application has the unit held in their name while it\'s processed. Until then, anyone else can apply online and take it.</p><p>Don\'t rush your decision, but don\'t wait on the application once you know your choice. How long a community will hold a unit before your lease starts varies, usually 2 weeks to 2 months.</p>' }
    ] },
    { h: 'Applying', items: [
      { q: 'How do applications work?', a: '<p>They\'re all done online. You choose the unit, your move-in date and your lease length.</p><p><b>When it asks how you heard about the community, please pick "Locator"</b> (or "Realtor" if Locator isn\'t listed).</p>' },
      { q: 'What do communities check?', a: '<ol><li><b>Income:</b> gross monthly income of 2.5 to 3 times the listed rent (not the total with fees, and not the price with the special)</li><li><b>Background:</b> criminal and rental history</li><li><b>Credit</b></li></ol><p>If you think something might be an issue, let me know. No judgment, seriously: I work with people in all stages of life, and knowing early helps us pick communities that will say yes. Many accept a guarantor or a larger deposit.</p>' },
      { q: 'Can I contact the communities myself?', a: '<p>Please let me make the first contact with each community before you call, email or tour. Some are very specific about how I register you as my client, and that registration is how my service stays free for you.</p>' }
    ] },
    { h: 'Costs', items: [
      { q: 'What does it cost to move in?', a: '<ul><li><b>Application:</b> typically $50 to $75 per adult living in the apartment (2 adults = 2 application fees)</li><li><b>Admin fee:</b> typically $150 to $350 per apartment</li><li><b>Security deposit:</b> based on credit, from $200 up to one month\'s rent</li><li><b>Pets:</b> usually a $300 to $500 pet fee or deposit. Emotional support animal documentation typically waives pet fees and pet rent.</li></ul><p>Each option on your list shows its own move-in costs where the community publishes them.</p>' },
      { q: 'What monthly fees should I expect on top of rent?', a: '<p>The <b>Total / month</b> on each option already includes the community\'s required monthly fees plus estimated utilities. Typical ranges:</p><ul><li>Trash or valet trash: $5 to $40</li><li>Pest control: $3 to $6</li><li>Internet or tech package: $65 to $85 when it\'s required</li><li>Parking: $0 to $200, depending on the community</li><li>Pet rent: $15 to $35 per pet</li></ul>' },
      { q: 'How do the move-in specials work?', a: '<p>Specials are usually free weeks or months of rent. I spread them over the lease to show <b>With the special</b> as a monthly price, next to the full monthly total.</p><p>Most specials depend on your move-in date or lease length. I confirm with the community that a special applies to your dates before you count on it.</p>' },
      { q: 'Do I need renters insurance?', a: '<p>Almost always. It usually runs $10 to $15 a month, and some communities offer their own. You can often bundle it with your auto insurance. I\'m happy to recommend local agents.</p>' }
    ] },
    { h: 'Utilities', items: [
      { q: 'Which utility companies will I use?', a: '<ul><li><b>Electric:</b> almost every apartment in Nashville has you open your own account with <a href="https://www.nespower.com/" target="_blank" rel="noopener">Nashville Electric Service (NES)</a>. Set it up before move-in; most communities ask for proof at key pickup. Outside Davidson County it\'s a different company, and I\'ll tell you which.</li><li><b>Water, sewer and trash:</b> usually metered to your apartment and billed through the community based on use.</li><li><b>Gas:</b> only some units have it (Piedmont Natural Gas).</li><li><b>Internet:</b> often part of a required package. If not, I\'ll tell you which providers serve the building.</li></ul>' },
      { q: 'How much are utilities?', a: '<p>Your totals include an estimate: about $90 to $120 a month for electric and water in a 1 bedroom, more for bigger homes. As clients share their actual bills, I use those numbers instead.</p>' },
      { q: 'What do I need to do before move-in day?', a: '<p>I keep a step-by-step <a href="https://nashapts.com/move-in-checklist" target="_blank" rel="noopener">Nashville move-in checklist</a>: what to do right after you sign, the weeks before, move-in day and your first 30 days.</p>' }
    ] },
    { h: 'Safety and neighborhoods', items: [
      { q: 'How can I check how safe an area is?', a: '<p>Look up any address on <a href="https://www.crimemapping.com/" target="_blank" rel="noopener">CrimeMapping</a>. I\'m also happy to talk through any neighborhood with you.</p>' }
    ] }
  ];
  function faqHtml() {
    return '<section class="faq"><div class="eyebrow">Common questions</div><h2>Good to know before you apply</h2>'
      + FAQ.map(function (g) {
        return '<div class="fg"><h3>' + esc(g.h) + '</h3>' + g.items.map(function (it) {
          return '<details><summary>' + esc(it.q) + '</summary><div class="fa">' + it.a + '</div></details>';
        }).join('') + '</div>';
      }).join('')
      + '<p class="fq-more">Something else on your mind? Call or text Andres at <a href="tel:6156681831">(615) 668-1831</a>, or email <a href="mailto:andres@nashapts.com">andres@nashapts.com</a>.</p></section>';
  }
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
  function dirLink(origin, o, mode) {
    var dest = o.address || (o.lat + ',' + o.lng);
    return 'https://www.google.com/maps/dir/?api=1' + (origin ? '&origin=' + encodeURIComponent(origin) : '') + '&destination=' + encodeURIComponent(dest) + '&travelmode=' + (mode || 'driving');
  }
  function hideLoader() { loader.style.opacity = '0'; setTimeout(function () { loader.remove(); }, 400); }
  function fail(title, msg) {
    app.innerHTML = '<div class="empty"><h1>' + esc(title) + '</h1><p>' + esc(msg) + '</p><p>Call or text Andres: <a href="tel:6156681831">(615) 668-1831</a></p></div>';
    hideLoader();
  }

  if (!/^[A-Za-z0-9]{14}$/.test(code)) { fail('Link not found', 'This shortlist link looks incomplete. Please use the link from your email.'); return; }

  fetch('/api/shortlist?c=' + encodeURIComponent(code) + (LIST > 1 ? '&list=' + LIST : ''), { cache: 'no-store' })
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

  var BUDGET = null;
  function card(o, i) {
    var fees = o.fees || 0, term = o.term || 12;
    var conc = (o.monthsFree || 0) > 0 || (o.dollarsOff || 0) > 0;
    var concMo = o.rent ? (o.rent * (o.monthsFree || 0) + (o.dollarsOff || 0)) / term : 0;
    var eff = o.rent != null ? o.rent + fees - concMo : null;
    var ul = feeLines(o.utilDetail), utils = o.utils || ul.reduce(function (a, b) { return a + b.amt; }, 0);
    var total = eff != null ? eff + utils : null;
    var fits = lines(o.fitsYou);
    var overNote = BUDGET && o.rent != null && o.rent > BUDGET && eff != null && eff <= BUDGET
      ? 'With the special, rent + required fees come to about ' + money(eff) + ' a month, under your ' + money(BUDGET) + ' budget.' : '';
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
    h += '<div class="body"><div class="head"><span class="num">' + i + '</span><div><h2>' + esc(o.community) + '</h2>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '</div><span class="myrank" hidden></span>';
    if (specs.length) h += '<div class="pills">' + specs.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + '</div>';
    h += '</div>';
    var star = conc && concMo > 0 ? '*' : '';
    var full = total != null ? total + concMo : null; // everything, before the special
    h += '<div class="tiles' + (star ? '' : ' one') + '"><div class="tile' + (star ? '' : ' st') + '"><div class="l">Total / month</div><div class="v">' + (money(full) || 'Ask') + '</div></div>'
      + (star ? '<div class="tile st"><div class="l">With the special*</div><div class="v">' + money(total) + '*</div></div>' : '') + '</div>';
    if (full != null) {
      var parts = [money(o.rent) + ' rent'];
      if (fees) parts.push(money(fees) + ' fees');
      if (utils) parts.push(money(utils) + ' est. utilities');
      h += '<p class="math">' + parts.join(' + ') + ' = ' + money(full) + '/mo</p>';
    }
    if (o.special && !star) h += '<p class="nospec">The special isn\'t in this total yet. I\'m confirming whether it applies to your move-in date.</p>';
    if (star && total != null) h += '<div class="savings"><b>The special saves you about ' + money(concMo) + ' a month</b></div>';
    h += '<div class="lease"><div class="pills"><span class="pill">' + term + '-month lease</span>' + (o.special ? '<span class="pill sp">' + esc(o.special) + '</span>' : '') + '</div>';
    h += '<p class="fine">' + (star ? '*Special spread over the ' + term + '-month lease. ' : '') + 'Totals include rent' + (fees ? ', required fees' : '') + (utils ? ' and average utilities' : '') + '. Estimates, not quotes.</p>' + (overNote ? '<p class="bnote">' + esc(overNote) + '</p>' : '')
      + (o.rent ? '<p class="qual"><b>To qualify:</b> monthly income of 2.5–3× the ' + money(o.rent) + ' rent (' + money(o.rent * 2.5) + '–' + money(o.rent * 3) + ')</p>' : '') + '</div>';
    if (o.available) h += '<div class="pills"><span class="pill ol">Available ' + esc(date(o.available)) + '</span></div>';
    if (fits.length) h += '<div class="fits"><div class="l">Why it fits you</div><div class="tags">' + fits.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div></div>';
    if (o.myNotes) h += '<div class="take"><div class="l">Andres\'s take</div><p>' + esc(o.myNotes) + '</p></div>';
    h += '<div class="btns"><button type="button" class="btn" data-map="' + o.id + '">Show on map</button><button type="button" class="btn" data-dir="' + o.id + '">Directions</button>' + (o.website ? '<a class="btn" href="' + esc(o.website) + '" target="_blank" rel="noopener">Community website ↗</a>' : '') + '</div><p class="loc">Ready to apply? Text me first, and pick <b>"Locator"</b> when the application asks how you heard about them.</p></div>';
    if (o.plans.length) {
      h += '<div class="fp"><h3>Floor plan' + (o.plan ? ' · ' + esc(o.plan) : '') + '</h3><div class="row">' + o.plans.map(function (p) {
        return '<button type="button" data-zoom="' + esc(p.full) + '" aria-label="Enlarge floor plan"><img src="' + esc(p.src) + '" alt="' + esc(o.community) + ' floor plan" loading="lazy"></button>';
      }).join('') + '</div></div>';
    }
    var monthly = quoteRow('Rent', o.rent != null ? money2(o.rent) : 'Ask', term + '-month lease')
      + fl.map(function (f) { return quoteRow(f.label, money2(f.amt), 'Required'); }).join('')
      + (otherFees > 0 ? quoteRow('Other required fees', money2(otherFees)) : '')
      + (concMo > 0 ? quoteRow('Special, averaged monthly', '−' + money2(Math.round(concMo)), o.special || '', true) : '')
      + ul.map(function (f) { return quoteRow(f.label, money2(f.amt), 'Est. average'); }).join('')
      + (utils && !ul.length ? quoteRow('Utilities', money2(utils), 'Est. average') : '');
    var movein = quoteRow('First month (rent + required fees)', firstMonth != null ? money2(firstMonth) : 'Ask', 'Prorated if you move in mid-month')
      + quoteRow('Application fee', o.appFee != null ? money2(o.appFee) : 'Ask me')
      + quoteRow('Admin fee', o.adminFee != null ? money2(o.adminFee) : 'Ask me')
      + quoteRow('Security deposit', o.deposit != null ? money2(o.deposit) : 'Pending');
    h += '<div class="more"><button type="button" aria-expanded="false"><span>What to expect: costs, pets &amp; features</span><b aria-hidden="true">+</b></button><div class="in"><div class="grid2">'
      + quoteCard('Monthly costs', monthly, total != null ? money2(Math.round(total * 100) / 100) + star : 'Ask me', 'est. total per month', (star && total != null ? '*With the special. Without it: ' + money(total + concMo) + ' a month. ' : '') + (utils ? 'Utilities are averages for this size home; your own use decides the real bill.' : ''))
      + quoteCard('Move-in charges', movein, due != null ? money2(due) : 'Ask me', 'est. due at move-in', o.deposit == null ? 'Deposit depends on screening and is confirmed when you apply.' : 'Exact move-in costs are confirmed by the community when you apply.')
      + '</div><div class="grid2"><div class="box"><div class="t">Pets</div><p>' + esc(o.pets || 'Ask me about pet rent, fees and breed rules.') + '</p></div><div class="box"><div class="t">Features</div>'
      + (tags.length ? '<div class="tags">' + tags.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : '<p>Ask me for the full feature and amenity list.</p>')
      + '</div></div></div></div>';
    h += '<div class="picks"><h3>Make it one of your top 3</h3><div class="pk" role="group" aria-label="Rank ' + esc(o.community) + ' in your top 3">'
      + [1, 2, 3].map(function (k) { return '<button type="button" data-pick="' + k + '" aria-pressed="false">#' + k + '</button>'; }).join('')
      + '</div></div>';
    h += '<div class="rate"><h3>Your rating</h3><span class="status" role="status"></span><div class="stars" role="radiogroup" aria-label="Rate ' + esc(o.community) + '">'
      + [1, 2, 3, 4, 5].map(function (k) { return '<button type="button" role="radio" data-star="' + k + '" aria-label="' + k + ' star' + (k > 1 ? 's' : '') + '">★</button>'; }).join('')
      + '</div><label class="sr" for="n-' + o.id + '">Your notes on ' + esc(o.community) + '</label><textarea id="n-' + o.id + '" rows="3" placeholder="Thoughts? Questions? Concerns?">' + esc(o.clientNotes) + '</textarea><button type="button" class="save">Save note</button></div>';
    h += '</article>';
    return h;
  }

  function render(d) {
    var opts = d.options || [];
    BUDGET = d.budget || null;
    document.title = (d.client ? d.client + '\'s' : 'Your') + ' apartment shortlist · Nashville Apartment Locators';
    var rated = opts.filter(function (o) { return o.rating > 0; }).length;
    var h = '<header class="hero"><div class="wrap"><img class="logo" src="https://pakalolo0420.github.io/nal-deals/site/brand-nal-logo-email-w480.jpg" alt="Nashville Apartment Locators">'
      + '<div class="eyebrow">' + (TAB === 'faq' ? 'Your apartment search' : LIST > 1 ? 'More options for you' : 'Your apartment shortlist') + '</div><h1>' + (d.client ? 'Hand-picked for ' + esc(d.client) : 'Hand-picked for you') + '</h1>'
      + (d.summary ? '<p class="sum">' + esc(d.summary) + '</p>' : '') + '<p class="intro">' + esc(TAB === 'faq' ? FAQINTRO : LIST > 1 ? INTRO2 : INTRO) + '</p>' + (TAB === 'faq' ? '' : '<p class="faqnudge">Questions about move-in dates, fees or utilities? <a href="' + location.pathname + '?tab=faq">Tap Questions</a></p>')
      + (TAB === 'faq' ? '' : '<div class="chips"><span>' + opts.length + ' option' + (opts.length === 1 ? '' : 's') + '</span><span id="ratedChip">' + rated + ' of ' + opts.length + ' rated</span><span id="rankChip" hidden></span>' + (d.asOf ? '<span>Prices as of ' + esc(date(d.asOf)) + '</span>' : '') + '</div>')
      + '<nav class="ltabs" aria-label="Your lists">' + (d.lists && d.lists.length ? d.lists : [{ n: 1, count: opts.length }]).map(function (l) {
          var on = TAB === 'list' && l.n === LIST, href = location.pathname + (l.n > 1 ? '?list=' + l.n : '');
          var many = d.lists && d.lists.length > 1;
          return '<a href="' + href + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + (!many ? 'Your list' : l.n === 1 ? 'First list' : l.n === 2 ? 'More options' : 'List ' + l.n) + ' (' + l.count + ')</a>';
        }).join('') + '<a href="' + location.pathname + '?tab=faq"' + (TAB === 'faq' ? ' class="on" aria-current="page"' : '') + '>Questions</a></nav>'
      + '</div></header>';
    h += '<main class="wrap">';
    if (TAB === 'faq') { app.innerHTML = h + faqHtml() + '</main>'; hideLoader(); return; }
    var pts = opts.filter(function (o) { return o.lat != null && o.lng != null; });
    if (opts.length > 1) h += '<section id="rankbox" class="panel"><div class="eyebrow">Your ranking</div><ol id="rankList"></ol><p id="rankHint"></p><div class="btns"><button type="button" class="btn" id="rankAll">Rank them all</button></div></section>';
    if (pts.length) h += '<section id="mapbox" class="panel"><div id="map" role="region" aria-label="Map of your options"></div></section>';
    if (!opts.length) h += '<p class="note" style="padding:40px 0">Your options are on the way. Check back soon.</p>';
    h += opts.map(function (o, k) { return card(o, k + 1); }).join('');
    h += '<p class="note">Prices and specials change daily. I\'ll confirm everything with the community before you apply.</p></main>';
    app.innerHTML = h;
    hideLoader();
    var state = {};
    opts.forEach(function (o) { state[o.id] = { rating: o.rating, saved: o.clientNotes, rank: o.clientRank || null }; paintStars(o.id); });
    var byId = {};
    opts.forEach(function (o) { byId[o.id] = o; });
    var anchor = d.anchor && d.anchor.address ? d.anchor : null;
    var markers = initMap(pts, opts, anchor);
    var dir = dirSheet(opts, anchor);
    wire(opts, state, markers);
    paintRanks();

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
    function label(o) { return o.community + (o.unit ? ' #' + o.unit : ''); }
    function ranked() {
      return opts.filter(function (o) { return state[o.id].rank; }).sort(function (a, b) { return state[a.id].rank - state[b.id].rank; });
    }
    function paintRanks() {
      opts.forEach(function (o) {
        var el = document.getElementById('o-' + o.id);
        var r = state[o.id].rank;
        var b = el.querySelector('.myrank');
        b.hidden = !r; b.textContent = r ? 'Your #' + r : '';
        el.querySelectorAll('[data-pick]').forEach(function (p) {
          var on = Number(p.getAttribute('data-pick')) === r;
          p.classList.toggle('on', on); p.setAttribute('aria-pressed', String(on));
        });
      });
      var list = ranked();
      var ol = document.getElementById('rankList'), hint = document.getElementById('rankHint'), chip = document.getElementById('rankChip');
      if (chip) { chip.textContent = list.length ? 'Your #1: ' + list[0].community : ''; chip.hidden = !list.length; }
      if (!ol) return;
      var top = list.filter(function (o) { return state[o.id].rank <= 3; });
      ol.innerHTML = list.map(function (o) {
        return '<li><b>#' + state[o.id].rank + '</b><button type="button" data-goto="' + o.id + '">' + esc(label(o)) + '</button></li>';
      }).join('');
      ol.hidden = !list.length;
      hint.className = '';
      hint.textContent = !list.length
        ? 'Tap #1, #2 or #3 on the apartments you like most, or rank the whole list. Your favorites tell me where to start tours.'
        : (top.length < 3 && list.length < opts.length ? 'Pick ' + (3 - top.length) + ' more for your top 3, or rank the whole list.' : 'Change it anytime. It saves as you go.');
      document.getElementById('rankAll').textContent = list.length === opts.length ? 'Reorder my ranking' : 'Rank them all';
    }
    function saveRanks(changes) {
      return fetch('/api/shortlist-rank', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: code, ranks: changes }) })
        .then(function (r) { if (!r.ok) throw 0; })
        .catch(function () { var st = document.getElementById('rankHint'); if (st) { st.textContent = 'Couldn\'t save your ranking. Check your connection and try again.'; st.className = 'err'; } });
    }
    function pick(id, k) {
      var changes = {};
      var old = state[id].rank;
      if (old === k) { state[id].rank = null; changes[id] = null; }
      else {
        var other = opts.filter(function (o) { return o.id !== id && state[o.id].rank === k; })[0];
        if (other) { state[other.id].rank = old || null; changes[other.id] = old || null; }
        state[id].rank = k; changes[id] = k;
      }
      paintRanks(); saveRanks(changes);
    }
    // "Rank them all": a sheet listing every option with up/down buttons (easier than dragging on a phone).
    var rs = document.getElementById('rank');
    var order = [];
    function paintSheet() {
      rs.querySelector('ol').innerHTML = order.map(function (id, i) {
        return '<li><b>' + (i + 1) + '</b><span>' + esc(label(byId[id])) + '<small>' + esc(byId[id].area || '') + '</small></span>'
          + '<button type="button" data-mv="-1" data-id="' + id + '" aria-label="Move ' + esc(byId[id].community) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>'
          + '<button type="button" data-mv="1" data-id="' + id + '" aria-label="Move ' + esc(byId[id].community) + ' down"' + (i === order.length - 1 ? ' disabled' : '') + '>↓</button></li>';
      }).join('');
    }
    function openSheet() {
      var r = ranked().map(function (o) { return o.id; });
      order = r.concat(opts.filter(function (o) { return r.indexOf(o.id) < 0; }).map(function (o) { return o.id; }));
      paintSheet(); rs.classList.add('on'); document.body.style.overflow = 'hidden';
    }
    function closeSheet() { rs.classList.remove('on'); document.body.style.overflow = ''; }
    if (rs) rs.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (e.target === rs || (t && t.classList.contains('x'))) { closeSheet(); return; }
      if (!t) return;
      if (t.hasAttribute('data-mv')) {
        var i = order.indexOf(t.getAttribute('data-id')), j = i + Number(t.getAttribute('data-mv'));
        if (j < 0 || j >= order.length) return;
        var moved = order[i]; order[i] = order[j]; order[j] = moved;
        paintSheet();
        var nb = rs.querySelector('[data-id="' + moved + '"][data-mv="' + t.getAttribute('data-mv') + '"]');
        if (nb && !nb.disabled) nb.focus();
        return;
      }
      if (t.classList.contains('keep')) {
        var changes = {};
        order.forEach(function (id, n) { state[id].rank = n + 1; changes[id] = n + 1; });
        paintRanks(); saveRanks(changes); closeSheet();
        var h = document.getElementById('rankHint'); if (h) h.textContent = 'Ranking saved. Change it anytime.';
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && rs && rs.classList.contains('on')) closeSheet(); });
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
        if (t.hasAttribute('data-pick')) { pick(id, Number(t.getAttribute('data-pick'))); return; }
        if (t.hasAttribute('data-goto')) { document.getElementById('o-' + t.getAttribute('data-goto')).scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        if (t.id === 'rankAll') { openSheet(); return; }
        if (t.hasAttribute('data-map')) { focusMap(id, true); return; }
        if (t.hasAttribute('data-dir')) { dir.open(id); return; }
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
      Object.keys(markers).forEach(function (k) { markers[k].on(k === id); });
      if (markers[id]) markers[id].center();
      if (scroll) document.getElementById('mapbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Map: Google Maps when a key is set (falls back to OpenStreetMap if Google can't load), OSM otherwise.
  // markers[id] = { on(bool), center() } so the rest of the page doesn't care which map is showing.
  function initMap(pts, opts, anchor) {
    var markers = {};
    if (!pts.length) return markers;
    if (MAPS_KEY) {
      loadGoogle().then(function () { googleMap(pts, opts, anchor, markers); }).catch(function () { osmMap(opts, markers); });
    } else osmMap(opts, markers);
    return markers;
  }
  var gmP = null;
  function loadGoogle() {
    if (window.google && window.google.maps && window.google.maps.Map) return Promise.resolve();
    if (gmP) return gmP;
    return (gmP = new Promise(function (res, rej) {
      window.__nalGm = res;
      window.gm_authFailure = function () { rej(new Error('auth')); };
      var sc = document.createElement('script');
      sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(MAPS_KEY) + '&callback=__nalGm&loading=async';
      sc.async = true;
      sc.onerror = rej;
      document.head.appendChild(sc);
      setTimeout(function () { rej(new Error('timeout')); }, 10000);
    }));
  }
  function googleMap(pts, opts, anchor, markers) {
    var g = google.maps;
    var el = document.getElementById('map');
    var map = new g.Map(el, { center: { lat: 36.1627, lng: -86.7816 }, zoom: 11, mapTypeControl: false, streetViewControl: false, fullscreenControl: true, gestureHandling: 'cooperative', clickableIcons: false });
    var b = new g.LatLngBounds();
    function pin(color, scale) { return { path: g.SymbolPath.CIRCLE, scale: scale, fillColor: color, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 }; }
    opts.forEach(function (o, k) {
      if (o.lat == null || o.lng == null) return;
      var pos = { lat: o.lat, lng: o.lng };
      var m = new g.Marker({ position: pos, map: map, title: o.community, label: { text: String(k + 1), color: '#ffffff', fontWeight: '700', fontSize: '13px' }, icon: pin('#B4513C', 14), zIndex: 10 });
      m.addListener('click', function () { document.getElementById('o-' + o.id).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      markers[o.id] = {
        on: function (yes) { m.setIcon(pin(yes ? '#1B2A4A' : '#B4513C', yes ? 16 : 14)); m.setZIndex(yes ? 20 : 10); },
        center: function () { map.panTo(pos); if (map.getZoom() < 14) map.setZoom(14); },
      };
      b.extend(pos);
    });
    if (anchor) {
      new g.Geocoder().geocode({ address: anchor.address }, function (r, st) {
        if (st !== 'OK' || !r[0]) return;
        var loc = r[0].geometry.location;
        new g.Marker({ position: loc, map: map, title: anchor.label, label: { text: '★', color: '#ffffff', fontSize: '14px' }, icon: pin('#1B2A4A', 13), zIndex: 5 });
        b.extend(loc); map.fitBounds(b, 48);
      });
    }
    if (pts.length > 1) map.fitBounds(b, 48); else { map.setCenter({ lat: pts[0].lat, lng: pts[0].lng }); map.setZoom(14); }
  }
  function osmMap(opts, markers) {
    if (!window.L) return;
    var map = L.map('map', { scrollWheelZoom: false });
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
      markers[o.id] = {
        on: function (yes) { var e = m.getElement(); if (e) e.firstChild.classList.toggle('on', yes); },
        center: function () { map.setView(m.getLatLng(), Math.max(map.getZoom(), 14)); },
      };
      b.push([o.lat, o.lng]);
    });
    if (b.length > 1) map.fitBounds(b, { padding: [40, 40] }); else map.setView(b[0], 14);
  }

  // Directions: a sheet on this page. Our own Google map + Routes API so the client can pick
  // "Leave at" / "Arrive by" a day and time and see the drive time in that hour's traffic.
  // Starting point = the lead's anchor (editable; their own edit is remembered on this device).
  // If the route lookup fails (or the daily cap is hit), it falls back to Google's free embed (no times).
  // No key at all = straight to Google Maps instead.
  function dirSheet(opts, anchor) {
    var sh = document.getElementById('dir');
    var byId = {}; opts.forEach(function (o) { byId[o.id] = o; });
    var KEY = 'nal-origin-' + code;
    var cur = null, mode = 'DRIVE', when = 'leave', map = null, line = null, pins = [], cache = {};
    function stored() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
    function remember(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
    var q = function (sel) { return sh.querySelector(sel); };
    var input = q('input'), frame = q('iframe'), ext = q('.ext'), hint = q('.hint'), res = q('.res'), mapEl = q('#dirmap');
    var daySel = q('select[name=day]'), timeSel = q('select[name=time]');
    var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // Day list: next 7 days, defaulting to the next weekday (commutes are what clients ask about).
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var defDay = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(today); d.setDate(d.getDate() + i);
      var lab = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[d.getDay()] + ' ' + (d.getMonth() + 1) + '/' + d.getDate();
      daySel.insertAdjacentHTML('beforeend', '<option value="' + i + '">' + lab + '</option>');
      if (!defDay && i > 0 && d.getDay() > 0 && d.getDay() < 6) defDay = i;
    }
    daySel.value = String(defDay || 1);
    for (var m = 5 * 60; m <= 22 * 60; m += 15) {
      var h = Math.floor(m / 60), mm = m % 60;
      timeSel.insertAdjacentHTML('beforeend', '<option value="' + m + '">' + ((h + 11) % 12 + 1) + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 ? ' AM' : ' PM') + '</option>');
    }
    timeSel.value = String(8 * 60);
    function chosen() {
      var d = new Date(today); d.setDate(d.getDate() + Number(daySel.value));
      d.setMinutes(Number(timeSel.value));
      if (d.getTime() < Date.now() + 60000) d = new Date(Date.now() + 5 * 60000); // Google needs a future time
      return d;
    }
    function clock(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
    function mins(sec) { var m = Math.round(sec / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' hr ' + (m % 60 ? (m % 60) + ' min' : ''); }
    function secs(x) { return Number(String(x || '0').replace('s', '')); }
    function origin() { return input.value.trim(); }
    function dest(o) { return o.lat != null && o.lng != null ? { location: { latLng: { latitude: o.lat, longitude: o.lng } } } : { address: o.address }; }
    function decode(str) {
      var pts = [], idx = 0, lat = 0, lng = 0;
      while (idx < str.length) {
        var b, sh2 = 0, r = 0;
        do { b = str.charCodeAt(idx++) - 63; r |= (b & 31) << sh2; sh2 += 5; } while (b >= 32);
        lat += r & 1 ? ~(r >> 1) : r >> 1;
        sh2 = 0; r = 0;
        do { b = str.charCodeAt(idx++) - 63; r |= (b & 31) << sh2; sh2 += 5; } while (b >= 32);
        lng += r & 1 ? ~(r >> 1) : r >> 1;
        pts.push({ lat: lat / 1e5, lng: lng / 1e5 });
      }
      return pts;
    }
    function route(body) {
      var k = JSON.stringify(body);
      if (cache[k]) return Promise.resolve(cache[k]);
      return fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': MAPS_KEY, 'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline' },
        body: k,
      }).then(function (r) { if (!r.ok) throw new Error('routes ' + r.status); return r.json(); })
        .then(function (j) { var rt = j.routes && j.routes[0]; if (!rt) throw new Error('no route'); cache[k] = rt; return rt; });
    }
    function body(o, extra) {
      var b = { origin: { address: origin() }, destination: dest(o), travelMode: mode, languageCode: 'en-US', units: 'IMPERIAL' };
      if (mode === 'DRIVE') b.routingPreference = 'TRAFFIC_AWARE';
      for (var k in extra) b[k] = extra[k];
      return b;
    }
    function drawRoute(rt) {
      var g = google.maps;
      if (!map) map = new g.Map(mapEl, { mapTypeControl: false, streetViewControl: false, fullscreenControl: false, gestureHandling: 'cooperative', clickableIcons: false });
      if (line) line.setMap(null);
      pins.forEach(function (p) { p.setMap(null); }); pins = [];
      var path = decode(rt.polyline.encodedPolyline);
      line = new g.Polyline({ path: path, map: map, strokeColor: '#1B2A4A', strokeOpacity: 0.9, strokeWeight: 5 });
      var dot = function (pos, color, label) { return new g.Marker({ position: pos, map: map, label: { text: label, color: '#fff', fontWeight: '700', fontSize: '12px' }, icon: { path: g.SymbolPath.CIRCLE, scale: 12, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } }); };
      pins.push(dot(path[0], '#1B2A4A', 'A'), dot(path[path.length - 1], '#B4513C', 'B'));
      var b = new g.LatLngBounds(); path.forEach(function (p) { b.extend(p); }); map.fitBounds(b, 40);
    }
    function showEmbed(o) {
      mapEl.hidden = true; frame.hidden = false;
      var gm = { DRIVE: 'driving', TRANSIT: 'transit', WALK: 'walking', BICYCLE: 'bicycling' }[mode];
      frame.src = 'https://www.google.com/maps/embed/v1/directions?key=' + encodeURIComponent(MAPS_KEY) + '&origin=' + encodeURIComponent(origin()) + '&destination=' + encodeURIComponent(o.address || (o.lat + ',' + o.lng)) + '&mode=' + gm;
    }
    var seq = 0;
    function draw() {
      var o = byId[cur]; if (!o) return;
      var timed = mode === 'DRIVE' || mode === 'TRANSIT';
      q('.when').hidden = !timed;
      sh.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });
      sh.querySelectorAll('[data-when]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-when') === when); });
      var gm = { DRIVE: 'driving', TRANSIT: 'transit', WALK: 'walking', BICYCLE: 'bicycling' }[mode];
      ext.href = dirLink(origin(), o, gm);
      if (!origin()) { hint.textContent = 'Add a starting address to see the route and travel time.'; res.innerHTML = ''; return; }
      hint.textContent = '';
      res.innerHTML = '<span class="muted">Checking the route…</span>';
      var my = ++seq, t = chosen();
      var go;
      if (!timed) go = route(body(o, {})).then(function (rt) { return { rt: rt }; });
      else if (when === 'leave') go = route(body(o, { departureTime: t.toISOString() })).then(function (rt) { return { rt: rt, leave: t }; });
      else if (mode === 'TRANSIT') go = route(body(o, { arrivalTime: t.toISOString() })).then(function (rt) { return { rt: rt, arrive: t }; });
      else {
        // Driving "arrive by": guess a departure, then refine once with the traffic time it returns.
        var guess = new Date(Math.max(t.getTime() - 30 * 60000, Date.now() + 5 * 60000));
        go = route(body(o, { departureTime: guess.toISOString() })).then(function (r1) {
          var dep = new Date(Math.max(t.getTime() - secs(r1.duration) * 1000, Date.now() + 5 * 60000));
          return route(body(o, { departureTime: dep.toISOString() })).then(function (rt) { return { rt: rt, arrive: t, leave: dep }; });
        });
      }
      go.then(function (r) {
        if (my !== seq) return;
        mapEl.hidden = false; frame.hidden = true; frame.src = 'about:blank';
        var rt = r.rt, dur = secs(rt.duration), stat = secs(rt.staticDuration);
        var mi = rt.distanceMeters ? (rt.distanceMeters / 1609.34).toFixed(1) + ' mi' : '';
        var icon = { DRIVE: '🚗', TRANSIT: '🚌', WALK: '🚶', BICYCLE: '🚲' }[mode];
        var h = '<div class="big">' + icon + ' ' + mins(dur) + (mi ? ' <small>· ' + mi + '</small>' : '') + '</div>';
        if (mode === 'DRIVE' && r.arrive) h += '<div>Leave by <b>' + clock(new Date(r.arrive.getTime() - dur * 1000)) + '</b> to arrive at ' + clock(r.arrive) + '</div>';
        else if (r.leave) h += '<div>Leave ' + clock(r.leave) + ' → arrive about <b>' + clock(new Date(r.leave.getTime() + dur * 1000)) + '</b></div>';
        else if (r.arrive) h += '<div>Arrive by ' + clock(r.arrive) + '</div>';
        if (mode === 'DRIVE' && stat && Math.abs(stat - dur) >= 120) h += '<div class="muted">' + mins(stat) + ' with no traffic</div>';
        res.innerHTML = h;
        drawRoute(rt);
      }).catch(function () {
        if (my !== seq) return;
        res.innerHTML = '<span class="muted">Live travel times aren\'t available right now. Here\'s the route.</span>';
        showEmbed(o);
      });
    }
    function close() { sh.classList.remove('on'); document.body.style.overflow = ''; frame.src = 'about:blank'; }
    sh.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (e.target === sh || (t && t.classList.contains('x'))) { close(); return; }
      if (t && t.hasAttribute('data-mode')) { mode = t.getAttribute('data-mode'); draw(); return; }
      if (t && t.hasAttribute('data-when')) { when = t.getAttribute('data-when'); timeSel.value = String((when === 'arrive' ? 9 : 8) * 60); draw(); return; }
      if (t && t.classList.contains('go')) {
        var isAnchor = !!anchor && origin() === anchor.address;
        remember(isAnchor ? '' : origin());
        q('label span').textContent = isAnchor ? 'From ' + anchor.label : 'From';
        draw();
      }
    });
    daySel.addEventListener('change', draw);
    timeSel.addEventListener('change', draw);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); q('.go').click(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sh.classList.contains('on')) close(); });
    return {
      open: function (id) {
        var o = byId[id]; if (!o) return;
        if (!MAPS_KEY) { window.open(dirLink(stored() || (anchor && anchor.address) || '', o), '_blank', 'noopener'); return; }
        cur = id;
        q('h2').textContent = 'Directions to ' + o.community;
        q('label span').textContent = anchor && !stored() ? 'From ' + anchor.label : 'From';
        input.value = stored() || (anchor ? anchor.address : '');
        sh.classList.add('on'); document.body.style.overflow = 'hidden';
        loadGoogle().then(draw).catch(function () { showEmbed(o); });
      },
    };
  }

  var z = document.getElementById('zoom');
  function zoom(src) { z.querySelector('img').src = src; z.classList.add('on'); }
  z.addEventListener('click', function () { z.classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') z.classList.remove('on'); });
})();
