// A second, separate calculation, compared with the site's own. It is written straight from the
// rules and shares no code or figures with js/. That is why the weights and limits are typed
// again here: change them by hand after a rule change.
//
// Part 1 reads the decision table row by row, and compares it with js/decide.js for every
//        combination of facts, in all four nations, with and without a trailer, on both sides
//        of 1 April 2027.
// Part 2 invents real vehicles whose every detail is known, answers the site's questions
//        honestly for each (including "I don't know" at every step), and reads the answer the
//        visitor would see. No limit shown may be higher than the real one, unless the answer
//        says in words what it assumed.
//
// Use: node tools/second-opinion.js        both parts
//      node tools/second-opinion.js 1      only part 1 (or 2)
const path = require('path');
const site = require('./folder.js');
const load = name => require(path.join(site, 'js', name));
const Decide = load('decide.js'), Questions = load('questions.js'), Answers = load('answers.js');

const NATIONS = ['england', 'wales', 'scotland', 'northern-ireland'];
const DATES = ['2026-12-27', '2027-03-31', '2027-04-01', '2030-01-01'];
const mphFor = (kind, nation, date) => {           // the tables of limits
  const slow = nation === 'northern-ireland' || (nation === 'scotland' && date < '2027-04-01');
  return [nation === 'wales' ? 20 : 30].concat({
    car: [60, 70, 70], van: [50, 60, 70], trailer: [50, 60, 60], bus: [50, 60, 60], lorry: slow ? [40, 50, 60] : [50, 60, 60]
  }[kind]);
};

// ---------- Part 1: the decision table, first matching row wins ----------
const is = value => value !== null && value !== undefined;
function weight(v, line, camper) {
  if (is(v.unladenKg)) return v.unladenKg > line ? 'fails' : 'passes';
  if (camper && (v.plateKg || []).length && Math.max(...v.plateKg) <= line) return v.v5cG > line ? 'not certain' : 'passes';
  if (!is(v.v5cG)) return 'not certain';
  if (v.v5cG <= line && !v.heavyPartsSince) return 'passes';
  if (v.v5cG > line + 200 && !camper && !v.electric && !v.hybrid) return 'fails';
  return 'not certain';
}
const any = () => true;
const TABLE = [
  ['C2', 'heavy-passenger', 'car', v => v.unladenKg > 3050],
  ['C1', 'car', 'car', any],
  ['V1', 'lorry', 'van crew-van pickup-seats pickup-no-seats', v => v.loadedKg > 7500],
  ['V2', 'car-derived-van', 'van', v => is(v.loadedKg) && v.loadedKg <= 2000 && v.v5cBody === 'car-derived'],
  ['V3', 'unsure', 'van', v => v.fourWheelDrive === true && v.w !== 'fails'],
  ['V4', 'goods', 'van', v => v.loadedKg > 2000],
  ['V5', 'goods', 'van', v => is(v.loadedKg) && v.v5cBody === 'other'],
  ['V6', 'unsure', 'van', any],
  ['K1', 'goods', 'crew-van', v => v.w === 'fails'],
  ['K2', 'unsure', 'crew-van', v => v.w === 'not certain'],
  ['K3', 'dual-purpose', 'crew-van', v => v.fourWheelDrive === true],
  ['K8', 'unsure', 'crew-van', v => v.fourWheelDrive === null && !(v.windows && v.third)],
  ['K4', 'goods', 'crew-van', v => v.windows === false],
  ['K5', 'goods', 'crew-van', v => v.windows && v.third === false],
  ['K6', 'dual-purpose', 'crew-van', v => v.windows && v.third],
  ['K7', 'unsure', 'crew-van', any],
  ['P1', 'goods', 'pickup-seats', v => v.w === 'fails'],
  ['P2', 'unsure', 'pickup-seats', v => v.w === 'not certain'],
  ['P3', 'dual-purpose', 'pickup-seats', v => v.fourWheelDrive === true],
  ['P5', 'unsure', 'pickup-seats', v => v.fourWheelDrive === null],
  ['P4', 'unsure', 'pickup-seats', any],
  ['S1', 'goods', 'pickup-no-seats', v => v.fourWheelDrive === false || v.w === 'fails'],
  ['S2', 'unsure', 'pickup-no-seats', any],
  ['M1', 'ask-as-van', 'camper', v => !v.fixedEquipment],
  ['M2', 'goods', 'camper', v => v.tradeUse],
  ['M3', 'motorhome-light', 'camper', v => v.w === 'passes'],
  ['M4', 'unsure', 'camper', v => v.w === 'not certain'],
  ['M5', 'motorhome-heavy', 'camper', any],
  ['B2', 'minibus-long', 'minibus', v => v.lengthM > 12],
  ['B1', 'minibus', 'minibus', any]
].map(([row, type, vehicles, test]) => ({ row, type, vehicles: vehicles.split(' '), test }));

function byTable(v) {
  const camper = v.vehicle === 'camper';
  const third = is(v.steeringToSeatCm) ? Math.round(v.steeringToFloorEndCm * 10) <= 3 * Math.round(v.steeringToSeatCm * 10) : v.seatTest;   // whole tenths: 120.1 x 3 is exactly 360.3
  const all = { ...v, w: weight(v, camper ? 3050 : 2040, camper), third };
  return TABLE.find(line => line.vehicles.includes(v.vehicle) && line.test(all));
}
function limitsFor(type, loadedKg, trailerKg, towing, nation, date) {
  if (type === 'ask-as-van') return null;
  const total = (loadedKg || 0) + (towing ? trailerKg : 0), goods = ['goods', 'unsure', 'lorry'].includes(type);
  if (type === 'lorry' || (goods && total > 7500)) return mphFor('lorry', nation, date);
  if (towing) return mphFor('trailer', nation, date);
  if (type === 'minibus-long') return mphFor('bus', nation, date);
  return mphFor(['car', 'car-derived-van', 'dual-purpose', 'motorhome-light'].includes(type) ? 'car' : 'van', nation, date);
}

const EMPTY = [null, 1500, 2039, 2040, 2041, 3000, 3050, 3051, 4000], BOX_G = [null, 1500, 2040, 2041, 2240, 2241, 3050, 3051, 3300];
const LOADED = [null, 1500, 2000, 2001, 3500, 3501, 4001, 7500, 7501, 12000], DRIVE = [true, false, null];
const weights = { unladenKg: EMPTY, v5cG: BOX_G, heavyPartsSince: [false, true], electric: [false, true], hybrid: [false, true] };
const SPACE = {
  car: { unladenKg: EMPTY },
  minibus: { lengthM: [6, 12, 12.1] },
  van: { ...weights, loadedKg: LOADED, v5cBody: ['car-derived', 'other', null], fourWheelDrive: DRIVE },
  'crew-van': { ...weights, loadedKg: [null, 3500, 7500, 7501], fourWheelDrive: DRIVE, windows: DRIVE, seats: [true, false, null, [120, 360], [119, 360], [120.1, 360.3], [120.1, 360.4]] },
  'pickup-seats': { ...weights, loadedKg: LOADED, fourWheelDrive: DRIVE },
  'pickup-no-seats': { ...weights, loadedKg: LOADED, fourWheelDrive: DRIVE },
  camper: { ...weights, loadedKg: LOADED, plateKg: [null, [2800], [3050], [3051], [3050, 3500]], fixedEquipment: DRIVE.slice(0, 2), tradeUse: DRIVE.slice(0, 2) }
};
function* every(space, names = Object.keys(space), made = {}) {
  if (!names.length) return yield { ...made };
  const [name, ...rest] = names;
  for (const value of space[name]) {
    if (name !== 'seats') yield* every(space, rest, { ...made, [name]: value });
    else yield* every(space, rest, Array.isArray(value) ? { ...made, steeringToSeatCm: value[0], steeringToFloorEndCm: value[1] } : { ...made, seatTest: value });
  }
}

const only = process.argv[2];
let facts = 0, compared = 0, different = 0;
const limitsDone = new Set();   // limits depend only on the type and the loaded weight
function report(...words) { if (different++ < 10) console.log('DIFFERENT', ...words.map(w => typeof w === 'string' ? w : JSON.stringify(w))); }
if (only !== '2') for (const vehicle of Object.keys(SPACE)) for (const made of every(SPACE[vehicle])) {
  const v = { vehicle, ...made }, want = byTable(v), got = Decide.type(v);
  facts++;
  if (want.row !== got.row || want.type !== got.type) { report(v, `table ${want.row}`, `site ${got.row}`); continue; }
  const key = want.type + v.loadedKg;
  if (limitsDone.has(key)) continue;
  limitsDone.add(key);
  for (const nation of NATIONS) for (const date of DATES) for (const trailerKg of [0, 750, 3500]) {
    const towing = trailerKg > 0;
    const a = limitsFor(want.type, v.loadedKg, trailerKg, towing, nation, date), b = Decide.limits(got.type, { loadedKg: v.loadedKg, trailerKg, towing, nation, date });
    compared++;
    if (String(a) !== String(b)) report(v, nation, date, trailerKg, `table ${a}`, `site ${b}`);
  }
}
if (only !== '2') console.log(`Part 1: ${facts.toLocaleString('en-GB')} combinations of facts, and ${compared.toLocaleString('en-GB')} sets of limits for their types and weights. ${different} different.`);

// ---------- Part 2: real vehicles, answered honestly ----------
// What the law makes of a vehicle when everything about it is known
function inLaw(t) {
  if (t.body === 'car') return t.empty > 3050 ? 'heavy-passenger' : 'car';
  if (t.body === 'minibus') return t.length > 12 ? 'minibus-long' : 'minibus';
  if (t.body === 'camper' && t.fixed && !t.trade) return t.empty <= 3050 ? 'motorhome-light' : 'motorhome-heavy';
  // From here on, a camper used for trade is a goods vehicle like any other, unless it passes the dual-purpose tests
  if (!t.backSeats && t.fromCar && t.loaded <= 2000) return 'car-derived-van';
  if (t.empty > 2040 || !t.backSeats) return 'goods';                 // a 4x4 with front seats only isn't settled, so take the lower limits
  if (t.fourWheelDrive) return 'dual-purpose';
  if (t.body === 'pick-up') return 'goods';                           // not settled, so take the lower limits
  return t.hardRoof && t.glass && 3 * t.a >= t.b ? 'dual-purpose' : 'goods';
}
// Every choice an honest driver could tap at a question
function honest(at, t) {
  const g = t.boxG, close = [];
  switch (at) {
    case 'start': return [{ van: t.backSeats ? 'crew-van' : 'van', camper: 'campervan', 'pick-up': 'pick-up' }[t.body] || 'other'];
    case 'other': return [t.body === 'car' ? 'car' : t.length > 12 ? 'long-minibus' : 'minibus'];
    case 'loaded': return [t.loaded <= 2000 ? 'small' : t.loaded <= 3500 ? 'medium' : t.loaded <= 7500 ? 'large' : 'lorry', 'unknown'];
    case 'body': return [t.registered ? 'car-derived' : 'something-else', 'unknown'];
    case 'pick-up-seats': return [t.backSeats ? 'seats' : 'no-seats'];
    case 'empty':
      if (g <= 2040) close.push(t.parts ? 'light-then-parts' : 'light');
      if (g > 2040 && g <= 2240) close.push('close');
      if (g > 2040 && t.battery) close.push('battery');
      if (g > 2240 && !t.battery) close.push('heavy');
      return [...close, 'unknown', 'true-weight'];
    case 'true-empty': return [t.empty <= 2040 ? 'under' : 'over'];
    case 'drive': return [t.fourWheelDrive ? 'four' : 'two', 'unknown'];
    case 'glass': return [t.glass ? 'glass' : 'no-glass', 'unknown'];
    case 'seats': return [`measured:${t.a}:${t.b}`, 'not-measured'];
    case 'fixed': return [t.fixed ? 'fixed' : 'not-fixed', 'not-sure'];
    case 'camper-seats': return [t.backSeats ? 'back' : 'front'];
    case 'use': return [t.trade ? 'trade' : 'no-trade'];
    case 'camper-weight':
      if (g > 3050) close.push('heavy'); else { close.push(t.parts ? 'light-then-parts' : 'light'); if (t.plates.every(kg => kg <= 3050)) close.push('plates'); }
      return [...close, 'unknown', 'true-weight'];
    case 'true-camper': return [t.empty <= 3050 ? 'under' : 'over'];
  }
  throw new Error('No honest answer to ' + at);
}
// Reads the answer as a visitor would: the number, or the small plate beside it
function shown(answer, nation, towing) {
  if (answer.lorry) return answer.lorry.rows.map((road, i) => nation === 'wales' && i === 0 ? parseInt(road.note, 10) : road.mph[{ england: 0, wales: 0, scotland: 1, 'northern-ireland': 2 }[nation]]);
  return answer.rows.map(road => (nation === 'wales' && / in Wales$/.test(road.note)) || (towing && / with trailer$/.test(road.note)) ? parseInt(road.note, 10) : road.mph);
}
function saysSo(answer, t, trailerKg) {
  const line = answer.load.replace(/<[^>]+>/g, ''), why = answer.why.join(' ');
  return (/We assumed it's 3,500.kg or less fully loaded/.test(line) && t.loaded > 3500) ||
    (/Over 7,500.kg fully loaded, counting any trailer\?/.test(line) && t.loaded + trailerKg > 7500) ||
    (/Towing, and the two plates add up to more than 7,500.kg\?/.test(line) && trailerKg > 0 && t.loaded + trailerKg > 7500) ||
    (answer.tap && /Over 3,050.kg empty\?/.test(answer.tap.text) && t.empty > 3050) ||
    (/only right if it has a fixed hard roof/.test(why) && !t.hardRoof);
}

function* vehicles() {
  const empties = [1400, 1960, 2040, 2041, 2241, 3050, 3051, 4300], loads = [2000, 2001, 3050, 3051, 3500, 3501, 4001, 7500, 7501];
  for (const empty of [1400, 3050, 3051]) yield { body: 'car', empty, loaded: empty + 500 };
  for (const length of [7, 12, 12.5]) yield { body: 'minibus', length, empty: 3000, loaded: 5000 };
  for (const empty of empties) for (const loaded of loads) for (const battery of [0, 60, 450]) for (const parts of [0, 150]) for (const extra of [0, 160]) {
    if (empty + battery > loaded || empty - parts < 1200) continue;   // heavier empty than it may be full
    const base = { empty, loaded, battery, parts, boxG: empty - parts + battery + extra };
    for (const fourWheelDrive of [true, false]) {
      for (const [fromCar, registered] of [[false, false], [true, false], [true, true]]) yield { ...base, body: 'van', backSeats: false, fromCar, registered: registered && loaded <= 2000, fourWheelDrive };
      for (const backSeats of [true, false]) yield { ...base, body: 'pick-up', backSeats, fourWheelDrive };
      for (const glass of [true, false]) for (const [a, b] of [[120, 360], [119, 360]]) for (const hardRoof of [true, false]) {
        yield { ...base, body: 'van', backSeats: true, fourWheelDrive, glass, a, b, hardRoof };
        for (const [fixed, trade] of [[true, false], [true, true], [false, false]]) for (const plates of [[loaded], [Math.min(loaded, 3050), loaded]]) for (const backSeats of [true, false])
          if (backSeats || (glass && hardRoof && a === 120)) yield { ...base, body: 'camper', backSeats, fourWheelDrive, glass, a, b, hardRoof, fixed, trade, plates, fromCar: false, registered: false };
      }
    }
  }
}

let real = 0, routes = 0, read = 0, tooHigh = 0, warned = 0, lower = 0;
const seen = new Set(), rowsSeen = new Set(), lowerWhy = {};
const cache = new Map();
const answerFor = (route, date) => { const key = route + '|' + date; if (!cache.has(key)) cache.set(key, Answers.answerTo(route, date)); return cache.get(key); };
const walks = new Map();
const follow = route => { const key = String(route); if (!walks.has(key)) walks.set(key, Questions.follow(route)); return walks.get(key); };
// Everything that depends only on the route, worked out once
const CASES = DATES.flatMap(date => NATIONS.flatMap(nation => [0, 750, 3500].map(trailerKg => ({ date, nation, trailerKg }))));
const reads = new Map(), truths = new Map();
const readAll = route => { const key = String(route); if (!reads.has(key)) reads.set(key, CASES.map(c => { const answer = answerFor(route, c.date); return { answer, sees: shown(answer, c.nation, c.trailerKg > 0) }; })); return reads.get(key); };
const truthAll = (type, loaded) => { const key = type + loaded; if (!truths.has(key)) truths.set(key, CASES.map(c => limitsFor(type, loaded, c.trailerKg, c.trailerKg > 0, c.nation, c.date))); return truths.get(key); };
function check(route, t, type) {
  routes++; seen.add(String(route));
  const told = readAll(route), law = truthAll(type, t.loaded);
  rowsSeen.add(told[0].answer.row);
  CASES.forEach(({ nation, date, trailerKg }, n) => {
    const { answer, sees } = told[n], truth = law[n];
    read++;
    if (sees.some((mph, i) => mph > truth[i])) {
      if (saysSo(answer, t, trailerKg)) warned++;
      else if (tooHigh++ < 10) console.log('TOO HIGH', route.join(' > '), answer.row, nation, date, trailerKg, 'shown', sees, 'law', truth, JSON.stringify(t));
    } else if (!answer.unsure && sees.some((mph, i) => mph < truth[i])) { lower++; lowerWhy[answer.row] = (lowerWhy[answer.row] || 0) + 1; }
  });
}
function drive(route, t, type) {
  const visit = follow(route);
  if (!visit) throw new Error('The site refused an honest route: ' + route);
  if (visit.at) return honest(visit.at, t).forEach(id => drive(route.concat(id), t, type));
  check(route, t, type);
  if (t.fourWheelDrive && ['V4', 'V5', 'V6'].includes(visit.row)) check(route.concat('four-wheel-drive'), t, type);
  if (visit.row === 'C1' && t.empty > 3050) check(route.concat('very-heavy'), t, type);
}
if (only !== '1') for (const t of vehicles()) { real++; drive([], t, inLaw(t)); }
const missing = only === '1' ? [] : TABLE.map(line => line.row).filter(row => row !== 'M1' && !rowsSeen.has(row));
if (only !== '1') console.log(`Part 2: ${real.toLocaleString('en-GB')} vehicles, ${routes.toLocaleString('en-GB')} visits over ${seen.size} different routes, ${read.toLocaleString('en-GB')} answers read.\n` +
  `  Too high without saying so: ${tooHigh}. Too high, but the answer names the assumption: ${warned.toLocaleString('en-GB')}.\n` +
  `  Lower than the law allows, in a clear answer: ${lower.toLocaleString('en-GB')} ${JSON.stringify(lowerWhy)}.\n` +
  `  Rows no vehicle reached: ${missing.join(' ') || 'none'}.`);
process.exitCode = different || tooHigh || missing.length ? 1 : 0;
