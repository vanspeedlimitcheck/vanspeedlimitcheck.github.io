// Runs the 160 checks against the site's own decision file.
// Use: node tools/run-checks.js
const path = require('path');
const site = require('./folder.js');
const { runAll, count, inWords } = require(path.join(site, 'js', 'checks.js'));
const results = runAll(require(path.join(site, 'data', 'test-cases.json')));

const failed = results.filter(r => !r.pass), n = count(results), ok = count(results.filter(r => r.pass));
failed.forEach(r => console.log(`FAIL ${r.id}, ${r.title}\n  expected ${r.want.row} ${inWords(r.want)}\n  got      ${r.got.row} ${inWords(r.got)}`));
const all = 'C1 C2 V1 V2 V3 V4 V5 V6 K1 K2 K3 K4 K5 K6 K7 K8 P1 P2 P3 P4 P5 S1 S2 M1 M2 M3 M4 M5 B1 B2'.split(' ');
const uncovered = all.filter(row => !results.some(r => r.want.row === row));
console.log(`${results.length - failed.length} of ${results.length} checks passed: ` +
  `${ok.official} of ${n.official} from government, ${ok['official-police']} of ${n['official-police']} from police, ${ok.ours} of ${n.ours} our own.`);
console.log(`Rows of the decision table without a check: ${uncovered.join(' ') || 'none'}.`);
process.exitCode = failed.length || uncovered.length ? 1 : 0;
