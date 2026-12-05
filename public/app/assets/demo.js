// Demo data for layout checks (localhost only, made-up names).
import { ctDate } from './core.js';
// ---------- demo data (localhost only, for layout checks) ----------
export function demo(path) {
  const leads = [
    { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Searching', reason: 'Texted back', days: 2, followUp: '', spark: 'Matches Ready' },
    { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', stage: 'Reaching Out', reason: 'Follow-up due', days: 5, followUp: '2026-12-04', spark: '' },
    { id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', stage: 'New', reason: 'New today', days: 0, followUp: '', spark: '' },
    { id: 'recAAAAAAAAAAAAA4', name: 'Example Client', stage: 'Touring', reason: '', days: 4, followUp: '', spark: '' },
  ];
  if (path === 'day') return Promise.resolve({ today: ctDate(0), reply: 2, follow: 1, tag: 0, lists: 1, toursToday: 1, tourSends: 1, postTour: 0, clientTexts: 0, applied: 0, review: 2, publish: 19, runs: [{ date: ctDate(-1) }], next: { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', reason: 'Texted back', lastReply: 'Saturday works! Can we see Eleven North first?' }, tourList: [{ community: 'Eleven North', time: '11:00 AM' }] });
  if (path === 'leads') return Promise.resolve({ leads });
  if (path === 'clients') return Promise.resolve({
    texts: [{ id: 'recX0000000000002', title: 'Example Client · Week Before', kind: 'Week Before', drafted: '2026-12-03', phone: '6155550102', message: 'Hey! One week until move-in at Demo Flats. Anything I can help with?', client: { id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', unit: '208', moveIn: 'Jan 2, 2027', end: '' } }],
    renew: [{ id: 'recC0000000000002', name: 'Sample Client', community: 'Example Yards', unit: '1103', moveIn: '', end: 'Feb 28, 2027', notice: 'Dec 30, 2026' }],
    waiting: [{ id: 'recC0000000000003', name: 'Demo Client', community: '', unit: '', moveIn: '', end: '', waiting: 'Invoice not paid after 45 days' }],
    media: [{ id: 'recP0000000000001', file: 'IMG_2041.jpg', link: 'https://drive.google.com', sub: 'Dec 3, 2:14 PM' }], mediaTotal: 1,
  });
  if (path === 'clients/all') return Promise.resolve({ clients: [{ id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', moveIn: '2027-01-02', stage: '1 Pre-Move-In' }, { id: 'recC0000000000002', name: 'Sample Client', community: 'Example Yards', moveIn: '2026-02-28', stage: '5 Lease Ending' }] });
  if (/^clients\/rec/.test(path)) return Promise.resolve({ id: 'recC0000000000001', name: 'Example Client', sections: [
    { title: 'Contact', fields: [{ id: 'f1', label: 'Phone', type: 'phone', value: '(615) 555-0102' }, { id: 'f2', label: 'Email', type: 'email', value: 'client@example.com' }, { id: 'f3', label: 'Birthday', type: 'date', value: '' }, { id: 'f4', label: 'Source', type: 'select', choices: ['Website', 'Referral'], value: 'Website' }] },
    { title: 'Lease', fields: [{ id: 'f5', label: 'Community', type: 'prop', value: 'Demo Flats' }, { id: 'f6', label: 'Unit #', type: 'text', value: '208' }, { id: 'f7', label: 'Lease rate', type: 'currency', value: 1720 }, { id: 'f8', label: 'Move-in', type: 'date', value: '2027-01-02' }, { id: 'f9', label: 'Lease end', type: 'ro', value: '2028-01-01' }, { id: 'f10', label: 'Entered in Ambivo', type: 'checkbox', value: false }] },
    { title: 'Notes', fields: [{ id: 'f11', label: 'Notes', type: 'long', value: 'Has a dog named Biscuit.' }] } ] });
  if (path === 'communities') return Promise.resolve({ communities: [{ id: 'recQ0000000000001', name: 'Demo Flats', hood: 'Germantown', rent: '$1,450–$2,600', status: 'Contracted', special: '6 weeks free on 13 months', pet: true, second: false, leases: 3 }, { id: 'recQ0000000000002', name: 'Example Yards', hood: 'The Gulch', rent: '$1,800–$3,900', status: 'Does Not Pay', special: '', pet: true, second: true, leases: 0 }] });
  if (/^communities\/rec/.test(path)) return Promise.resolve({ id: 'recQ0000000000001', name: 'Demo Flats', links: { map: 'https://maps.google.com', drive: 'https://drive.google.com' }, photos: [],
    plans: [{ id: 'p1', name: 'A1', beds: '1 Bed', baths: 1, sqft: 702, sqftMax: '', rent: 1450, checked: '2026-11-30', active: true, img: '', folder: 'https://drive.google.com' }, { id: 'p2', name: 'B2', beds: '2 Bed', baths: 2, sqft: 1040, sqftMax: 1100, rent: 1795, checked: '2026-11-30', active: true, img: '', folder: '' }],
    sections: [{ title: 'Overview', fields: [{ id: 'a', label: 'Neighborhood', type: 'select', choices: ['Germantown'], value: 'Germantown' }, { id: 'b', label: 'Address', type: 'address', value: '100 Example St, Nashville, TN' }, { id: 'c', label: 'Website', type: 'url', value: 'https://example.com' }, { id: 'd', label: 'Unit types', type: 'multi', value: 'Studio, 1 Bed, 2 Bed' }] },
      { title: 'Leasing office', fields: [{ id: 'e', label: 'Phone', type: 'phone', value: '(615) 555-0199' }, { id: 'f', label: 'Email', type: 'email', value: 'leasing@example.com' }] },
      { title: 'Specials', fields: [{ id: 'g', label: 'Current specials', type: 'long', value: '6 weeks free on 13 months' }] },
      { title: 'Deal', fields: [{ id: 'h', label: 'Contract status', type: 'select', choices: ['Contracted', 'Does Not Pay'], value: 'Contracted' }, { id: 'i', label: 'Fee %', type: 'percent', value: 50 }, { id: 'j', label: 'Total commission', type: 'romoney', value: 2400 }] } ] });
  if (path === 'posts') return Promise.resolve({ hiddenNoMedia: 1, airtable: 'https://airtable.com', posts: [
    { id: 'recR0000000000001', stage: 'suggested', title: '2BR in Germantown • 6 Weeks Free • $1,795/mo', platform: 'Facebook Marketplace', community: 'Demo Flats', hood: 'Germantown', rent: 1795, special: '6 weeks free', unit: '', beds: '2', baths: 2, sqft: 1040, pricedOn: '2026-12-01', description: 'Spacious 2 bed…', leads: 0, meta: '', folder: '', photos: [], plan: { name: 'B2', layoutStatus: 'Approved', media: [{ key: 'a1', thumb: '/app/assets/icon-512.png', full: '', video: false }, { key: 'a2', thumb: '/app/assets/icon-192.png', full: '', video: false }] } },
    { id: 'recR0000000000002', stage: 'renew', title: '1 Bed 1 Bath in The Gulch, $1,650', platform: 'Craigslist', community: 'Example Yards', hood: 'The Gulch', rent: 1650, special: '', unit: '', beds: '1', baths: 1, sqft: 700, pricedOn: '', description: 'x', leads: 2, meta: 'Renew today', folder: 'https://drive.google.com', photos: [{ key: 'b', thumb: '/app/assets/icon-192.png', full: '/app/assets/icon-512.png' }], plan: null },
    { id: 'recR0000000000003', stage: 'live', title: 'Studio in Midtown • $1,300/mo', platform: 'Facebook Marketplace', community: 'Demo Flats', hood: 'Midtown', rent: 1300, special: '', unit: '', beds: 'Studio', baths: 1, sqft: 500, pricedOn: '', description: 'x', leads: 5, meta: 'Live 6 days', folder: '', photos: [], plan: null } ] });
  if (path === 'posts/drawings') return Promise.resolve({ plans: [
    { id: 'recF0000000000001', community: 'Demo Flats', name: 'A2', beds: '1 bed', baths: 1, sqft: 720, status: 'Drafted', fix: '', comm: { key: 'c1', thumb: '/app/assets/icon-192.png', full: '/app/assets/icon-192.png' }, draw: { key: 'd1', thumb: '/app/assets/icon-512.png', full: '/app/assets/icon-512.png' } },
    { id: 'recF0000000000002', community: 'Example Yards', name: 'B1', beds: '2 beds', baths: 2, sqft: 1080, status: 'Fix requested', fix: "That's the mech closet", comm: null, draw: { key: 'd2', thumb: '/app/assets/icon-512.png', full: '/app/assets/icon-512.png' } },
    { id: 'recF0000000000003', community: 'The Sample Lofts', name: 'S1', beds: 'Studio', baths: 1, sqft: 480, status: "Can't draw", fix: 'Denied by Andres 2026-12-03: plan image too blurry', comm: null, draw: null }] });
  if (path === 'posts/winners') return Promise.resolve({ posts: [{ id: 'recR0000000000009', stage: 'retired', title: '2BR in Germantown • $1,950/mo', platform: 'Facebook Marketplace', community: 'Example Yards', rent: 1950, special: '', leads: 6, meta: 'Retired', folder: '', description: 'Demo', photos: [] }] });
  if (path.startsWith('posts/new/props')) return Promise.resolve({ props: [{ id: 'recP0000000000001', name: 'Demo Flats', hood: 'Germantown', contract: 'Contracted', plans: 2 }] });
  if (path.startsWith('posts/new/prop/')) return Promise.resolve({ id: 'recP0000000000001', name: 'Demo Flats', hood: 'Germantown', contract: 'Contracted', folder: 'https://drive.google.com', rent: '1500', liveSpecial: '6 weeks free on select units', defaults: { laundry: 'In-unit', parking: '', ac: 'Central AC', heat: '' }, pets: true, hasDefaults: false,
    plans: [{ id: 'recF0000000000001', name: 'A2', bedsLabel: '1 bed', beds: '1', baths: 1, sqft: 720, rent: '1550', photos: 8, folder: '' }, { id: 'recF0000000000004', name: 'B3', bedsLabel: '2 beds', beds: '2', baths: 2, sqft: 1100, rent: '2100', photos: 0, folder: '' }] });
  if (path === 'posts/new') return Promise.resolve({ ok: true, said: 'Added 2 posts to Ready' });
  if (path.startsWith('plans/')) return Promise.resolve({ ok: true, said: 'Floor plan approved · used as the last photo' });
  if (path.startsWith('posts/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover' }] });
  if (path === 'todos') return Promise.resolve({ web: 3, shoots: 'https://airtable.com', errands: [{ id: 'recF0000000000001', name: 'Photos at Demo Flats', type: 'Photo visit', when: 'Thu 12/4 2:00 PM' }], flags: [{ id: 'recR0000000000003', title: 'Studio in Midtown • $1,300/mo', community: 'Demo Flats', status: 'Posted', flag: 'Listing not found on Marketplace search.', url: '' }],
    signups: [{ id: 'recQ0000000000002', name: 'Example Yards', status: 'Email sent', due: '2026-12-04', last: '12/1 9:00 AM · Locator email sent', phone: '6155550199', email: 'leasing@example.com', area: 'The Gulch', manager: 'Sample Mgmt' }],
    leasing: [{ id: 'recW0000000000001', ids: ['recW0000000000001'], community: 'Demo Flats', to: 'leasing@example.com', subject: 'Quick question', body: 'Hi team,\n\nIs the pet fee still $300?', qs: ['Pet fee: website says $300'] }],
    visits: [{ id: 'recQ0000000000001', name: 'Demo Flats', to: '', subject: 'Photo visit', body: 'Hi! Could I stop by…', plans: 'A1, B2', asked: '' }] });
  if (path.startsWith('quickadd/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Touring' }, { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', stage: 'Searching' }] });
  if (path.startsWith('quickadd/units')) return Promise.resolve({ groups: [{ name: 'Eleven North', propId: 'recQ0000000000001', items: [{ id: 'recM0000000000001', unit: '412', plan: 'B2', rent: 1795, status: 'Loved' }, { id: 'recM0000000000004', unit: '508', plan: 'B2', rent: 1830, status: 'Found' }] }] });
  if (path === 'leads/extras') return Promise.resolve({ untagged: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', created: '2026-12-04' }], posts: [{ id: 'recR0000000000003', title: 'Studio in Midtown • $1,300/mo', status: 'Posted' }], blocked: [{ id: 'recB0000000000001', name: 'Sample Sender', email: 'sender@example.com', phone: '', msg: 'Looking for a 1 bed in January.', why: 'Looks like spam', got: 'Thu 12/4 3:10 PM' }] });
  if (path.startsWith('call/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', stage: 'Call Scheduled', meeting: 'Fri 12/5 10:00 AM' }] });
  if (/^call\/rec\w+$/.test(path)) return Promise.resolve({ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', phone: '(615) 555-0103', email: 'mover@example.com', source: 'Facebook Marketplace', detail: '', stage: 'Call Scheduled', meeting: 'Fri 12/5 10:00 AM', searchReview: '', values: { fldpScpv9R8EnJUBb: '2 Bedrooms', fldpI0P4GxnR52Kqx: '1900', fldMiQI05pPW2v6xG: '2027-01-15', fldFwY81PiYQdkzrt: ['Germantown', 'The Nations'] } });
  if (path.startsWith('props')) return Promise.resolve({ props: [{ id: 'recQ0000000000001', name: 'Demo Flats' }] });
  if (path === 'leased') return Promise.resolve({
    applied: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', number: '6155550100', link: 'https://example.com/apply', units: [{ id: 'recM0000000000001', name: 'Eleven North #412' }] }],
    fill: [{ id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', gaps: ['Lease Signed', 'Term'], ambivo: false, signed: '', moveIn: '2027-01-02', unit: '208', unitSaved: '208', rate: 1720, rateSaved: 1720, term: '' }],
    comms: [{ id: 'recO0000000000001', title: 'Invoice $850', sub: 'Email says: Example C. · Demo Flats' }],
    clients: [{ id: 'recC0000000000001', name: 'Example Client' }, { id: 'recC0000000000002', name: 'Sample Client' }],
  });
  if (path === 'tours') return Promise.resolve({
    today: [{ id: 'recT0000000000001', community: 'Eleven North', time: '11:00 AM', who: 'Test Renter', hasEmail: true }],
    sends: [{ id: 'recT0000000000002', community: 'Demo Flats', who: 'Sample Lead', when: 'Sat 12/6 2:00 PM', email: 'leasing@example.com', preview: 'Hi Demo Flats team, I would like to schedule a tour…' }],
    touring: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Touring', number: '6155550100', summary: '2 bd · $1,800 · Germantown', choices: [{ id: 'recM0000000000001', label: 'Eleven North #412' }],
      tours: [{ id: 'recT0000000000001', community: 'Eleven North', status: 'Confirmed', time: '2026-12-04T17:00:00Z', when: 'Thu 12/4 11:00 AM', past: true, reaction: '', why: '', units: 1 }, { id: 'recT0000000000003', community: 'The Sample Lofts', status: 'Requested', time: '', when: '', past: false, reaction: '', why: '', units: 0 }] }],
    post: [{ id: 'recX0000000000001', title: 'Test Renter · Post-tour', kind: 'Post-tour', drafted: '2026-12-04', phone: '6155550100', message: 'Hey Test, great touring with you today! What stood out?' }],
  });
  if (path === 'searching') return Promise.resolve({ leads: [
    { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', number: '6155550100', summary: '2 bd · $1,800 · Germantown · move 1/15', spark: 'Matches Ready', ready: true, followUp: '2026-12-07', tours: ['Eleven North'], tourable: [{ id: 'recM0000000000009', community: 'The Sample Lofts', status: 'Loved' }], units: [
      { id: 'recM0000000000001', community: 'Eleven North', unit: '412', rent: 1795, sqft: 1040, plan: 'B2', avail: '2027-01-10', area: 'Germantown', skipped: false, include: true, link: 'https://app.sparkapt.com', commission: '50%', notes: '6 weeks free on 13 months' },
      { id: 'recM0000000000002', community: 'Demo Flats', unit: '208', rent: 1720, sqft: 980, plan: 'B1', avail: '2027-01-02', area: 'Salemtown', skipped: false, include: true, link: '', notes: '' },
      { id: 'recM0000000000003', community: 'Example Yards', unit: '1103', rent: 1910, sqft: 1102, plan: 'B4', avail: '2027-01-20', area: 'North Gulch', skipped: true, include: false, link: '', notes: '' } ] },
    { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', number: '6155550101', summary: '1 bd · $1,500 · The Nations', spark: 'Queued', ready: false, followUp: '', tours: [], tourable: [], units: [] } ] });
  const m = path.match(/^leads\/(rec\w+)$/);
  if (m) { const r = leads.find((x) => x.id === m[1]) || leads[0]; return Promise.resolve({ ...r, number: '6155550100', searchSummary: '2 bd · $1,800 · Germantown · move 1/15', lastReply: 'Saturday works! Can we see Eleven North first?', lastReplyAt: new Date().toISOString(), textMessage: 'Perfect, I’ll set Eleven North for Saturday at 11 and send you the time.', meeting: '', searchReview: '', log: '12/4 9:02 AM · Texted\n12/2 4:10 PM · Called', fit: [], doneToday: false, tours: [{ community: 'Eleven North', time: '', status: 'Draft' }] }); }
  return Promise.resolve({ ok: true, said: 'Saved (demo)' });
}

