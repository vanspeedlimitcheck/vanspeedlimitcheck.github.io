// Copies the figures in js/rules.js, and the 160 checks, into the pages.
// Use:   node tools/update-pages.js           change the pages
//        node tools/update-pages.js --check   change nothing, only say whether they match
//
// In a page, <span data-f="kg motorhome"></span> is filled in from the data. The words a figure
// can start with are listed under "figures" below. A figure that is meant to stay as it is, such
// as a model's weight or a question people ask, goes inside <span data-fixed> or in FIXED below.
// It stops without changing anything if a check fails, a figure is unknown, or a current weight,
// limit or date has been typed by hand.
const fs = require('fs'), path = require('path');
const site = require('./folder.js');
const load = name => require(path.join(site, 'js', name));
const Rules = load('rules.js'), Decide = load('decide.js'), Questions = load('questions.js'), Answers = load('answers.js'), Checks = load('checks.js');
const results = Checks.runAll(JSON.parse(fs.readFileSync(path.join(site, 'data', 'test-cases.json'), 'utf8'))), count = Checks.count(results);

const problems = [], W = Rules.weights, ROADS = ['builtup', 'single', 'dual', 'motorway'];
const EXAMPLE = results.find(r => r.id === 'T29');
const dayBefore = iso => new Date(Date.parse(iso) - 864e5).toISOString().slice(0, 10);
const builtUp = nation => Decide.onDate(Rules.builtUp[nation], Rules.lastChecked).mph;
const scotland = Rules.lorry.scotland[Rules.lorry.scotland.length - 1];
const TYPE = { van: ['goods', false], car: ['car', false], trailer: ['goods', true], bus: ['minibus-long', false] };
const mph = (kind, road) => Decide.limits(TYPE[kind][0], { nation: 'england', date: Rules.lastChecked, towing: TYPE[kind][1] })[ROADS.indexOf(road)];
const lorry = (nation, date) => Decide.limits('lorry', { nation, date });

// The pages describe Great Britain and Northern Ireland in one table, so these must stay true
if (String(lorry('england', '2099-01-01')) !== String([30, ...lorry('wales', '2099-01-01').slice(1)])) problems.push('England and Wales no longer share the same lorry limits, and the pages say they do');
for (const nation of Rules.nations) for (const type of ['goods', 'car']) {
  const all = Decide.limits(type, { nation, date: Rules.lastChecked });
  if (String(all.slice(1)) !== String(Decide.limits(type, { nation: 'england', date: Rules.lastChecked }).slice(1))) problems.push(`${nation} no longer has the same ${type} limits as England`);
}
if (mph('car', 'single') - mph('van', 'single') !== 10 || mph('car', 'dual') - mph('van', 'dual') !== 10) problems.push('Vans are no longer 10 mph slower than cars, and the home page says they are');

const figures = {
  mph: (kind, road) => mph(kind, road),
  wales: () => `${builtUp('wales')} in Wales`,
  slower: () => `${mph('car', 'single') - mph('van', 'single')}\u00a0mph`,
  lorry: (which, road) => (which === 'scotland-before' ? lorry('scotland', dayBefore(scotland.from)) : lorry(which, which === 'scotland' ? scotland.from : Rules.lastChecked))[ROADS.indexOf(road)],
  kg: which => Questions.kg(which === 'margin' ? W.dualPurpose + W.boxGMargin : which === 'gap' ? W.boxGMargin : W[which]),
  range: (from, to) => Questions.range(W[from] + 1, to === 'margin' ? W[from] + W.boxGMargin : W[to]),
  glass: which => String(Rules.glass[which]).replace(/\B(?=(\d{3})+$)/g, ','),
  date: (which, before) => Answers.date(before ? dayBefore(scotland.from) : scotland.from),
  checked: () => Answers.date(Rules.lastChecked),
  checks: which => which === 'all' ? results.length : count[which],
  example: which => which === 'title' ? Checks.title(EXAMPLE) : EXAMPLE.want.limits[which]
};
function figure(key, page) {
  const [name, ...rest] = key.split(' ');
  let text;
  try { text = String(figures[name](...rest)); } catch { /* reported below */ }
  if (!text || /NaN|undefined/.test(text)) { problems.push(`${page}: there is no figure called "${key}"`); return '?'; }
  return text;
}

// Descriptions sit in the page's head, where a <span> can't go
const DESCRIPTIONS = {
  'index.html': 'Free UK van speed limit checker. Most vans must go {slower} slower than cars on single and dual carriageways. See which limits your van, pick-up or camper has.',
  'vans-with-side-windows.html': 'Side windows alone don\'t change a van\'s speed limits. Check weight, four-wheel drive, glass and seats to see if a crew van or pick-up has car limits.',
  'campervan-speed-limits.html': 'Campervans have car speed limits only if the living equipment is fixed in and they weigh {kg motorhome} or less empty. See how to check yours, and what to keep.',
  'how-it-works.html': 'How Van Speed Limit Check decides a vehicle\'s legal type: {checks all} checks you can run, every source, where officials disagree, and what nobody has settled.'
};
// Wording that people search for, history and penalties. These aren't copies of a figure
const FIXED = ['£60 and 3 points', 'within 30 days', 'Can I do 70 mph in a van?', 'Do vans have to do 50 in a 60?', 'covered 20 mph limits', '20 mph in built-up areas', 'If B is 360 cm, A must be at least 120 cm'];

const safe = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const data = JSON.parse(fs.readFileSync(path.join(site, 'data', 'test-cases.json'), 'utf8'));
const SOURCE = { limits: 'limits page', vanpage: 'van page', ni1989: '1989 Regulations', nidirect: 'nidirect', scotland2026: '2026 Regulations', police: 'West Yorkshire Police', camera: 'Avon and Somerset Police', dft: 'Department for Transport' };
const row = r => `<tr role="row"><th role="rowheader" scope="row">${safe(Checks.title(r))}` + (r.source === 'ours' ? '' :
  ` <span class="sub"><a href="${data.about.sources[r.from]}" target="_blank" rel="noopener">${SOURCE[r.from]}<span class="vh"> (opens in a new tab)</span></a></span>`) +
  `</th><td role="cell" data-label="Right answer">${safe(Checks.inWords(r.want))}</td><td role="cell" data-label="The tool says" id="got-${r.id}">${safe(Checks.inWords(r.got))}</td></tr>`;

results.filter(r => !r.pass).forEach(r => problems.push(`check ${r.id} fails: expected ${Checks.inWords(r.want)}, got ${Checks.inWords(r.got)}`));

const changed = {};
for (const page of Object.keys(DESCRIPTIONS)) {
  const file = path.join(site, page), before = fs.readFileSync(file, 'utf8');
  let html = before.replace(/(<(\w+)[^>]*\sdata-f="([^"]+)"[^>]*>)[^<]*(<\/\2>)/g, (all, open, tag, key, close) => open + figure(key, page) + close);

  const about = DESCRIPTIONS[page].replace(/\{([^}]+)\}/g, (all, key) => figure(key, page)).replace(/\u00a0/g, ' ');
  if (about.length > 165) problems.push(`${page}: the description is ${about.length} characters long, and Google shows about 160`);
  let places = 0;
  html = html.replace(/(<meta (?:name|property)="(?:og:)?description" content=")[^"]*(">)/g, (all, open, close) => { places++; return open + safe(about) + close; });
  if (places !== 2) problems.push(`${page}: expected two description tags and found ${places}`);

  if (page === 'how-it-works.html') for (const source of ['official', 'official-police', 'ours']) {
    const place = new RegExp(`<!-- ${source}:start -->[^]*?<!-- ${source}:end -->`);
    if (!place.test(html)) problems.push(`${page}: the place for the "${source}" checks is missing`);
    html = html.replace(place, () => `<!-- ${source}:start -->\n${results.filter(r => r.source === source).map(row).join('\n')}\n<!-- ${source}:end -->`);
  }

  let words = html.replace(/<!--[^]*?-->/g, '').replace(/<script[^]*?<\/script>/g, '').replace(/<table[^>]*class="checks[^]*?<\/table>/g, '')
    .replace(/<(\w+)[^>]*\sdata-f(?:ixed)?(?:="[^"]*")?[^>]*>[^<]*<\/\1>/g, '#').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0|\s+/g, ' ');
  FIXED.forEach(text => { words = words.split(text).join(' '); });
  // Any weight in kg, any speed, the date of the last check, and the number of checks
  for (const found of words.matchAll(/\b\d,\d{3} ?(?:kg|cm²)|\b(?:20|30|40|50|60|70)\b(?! ?(?:kg|%|cm| points))|\b160\b/g)) {
    problems.push(`${page}: "${found[0]}" is typed by hand near "...${words.slice(Math.max(0, found.index - 40), found.index + 40).trim()}..."`);
  }
  if (words.includes(Answers.date(Rules.lastChecked))) problems.push(`${page}: the date of the last check is typed by hand`);
  if (html !== before) changed[page] = [file, html];
}

const names = Object.keys(changed);
if (problems.length) {
  console.error(`Nothing was changed. ${problems.length} to fix:\n- ` + [...new Set(problems)].join('\n- '));
  process.exitCode = 1;
} else if (process.argv.includes('--check')) {
  console.log(names.length ? `Out of date: ${names.join(', ')}. Run: node tools/update-pages.js` : 'Every page matches the data.');
  process.exitCode = names.length ? 1 : 0;
} else {
  for (const [file, html] of Object.values(changed)) fs.writeFileSync(file, html);
  console.log(names.length ? `Updated ${names.join(', ')}.` : 'Every page already matched the data.');
}
