/*
  Van Speed Limit Check: the 160 checks.

  Compares decide.js, the tool's own code, with data/test-cases.json.
  Used by the "Run all checks" button and by the files in tools/.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./decide.js'));
  else root.Checks = factory(root.Decide);
})(typeof self !== 'undefined' ? self : this, function (Decide) {
  'use strict';

  var TYPES = {
    car: 'car', 'heavy-passenger': 'heavy passenger vehicle', 'car-derived-van': 'car-derived van', 'dual-purpose': 'dual-purpose vehicle',
    goods: 'goods vehicle', lorry: 'lorry', unsure: 'can\'t be sure', 'motorhome-light': 'light motorhome', 'motorhome-heavy': 'heavy motorhome',
    minibus: 'minibus', 'minibus-long': 'long minibus', 'ask-as-van': 'not a motorhome, so ask as a van'
  };

  function runAll(data) {
    return data.cases.map(function (item) {
      var got;
      try {
        got = Decide.type(item.input);
        got.limits = Decide.limits(got.type, item.input);
      } catch (error) { got = { row: 'error', type: String(error), limits: null }; }
      var want = item.expect;
      return {
        id: item.id, title: item.title, source: item.source, from: item.from, input: item.input, want: want, got: got,
        pass: want.row === got.row && want.type === got.type && String(want.limits) === String(got.limits)
      };
    });
  }

  // Such as "goods vehicle: 30, 50, 60, 70"
  function inWords(answer) {
    return (TYPES[answer.type] || answer.type) + (answer.limits ? ': ' + answer.limits.join(', ') : '');
  }

  // Such as "Car towing one trailer, Northern Ireland"
  function title(result) {
    var text = result.title.replace(/\b(england|wales|scotland)\b/g, function (name) { return name.charAt(0).toUpperCase() + name.slice(1); }).replace('northern-ireland', 'Northern Ireland');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // How many of a set of results each kind of source accounts for
  function count(results) {
    var n = { official: 0, 'official-police': 0, ours: 0 };
    results.forEach(function (result) { n[result.source] += 1; });
    return n;
  }

  return { runAll: runAll, inWords: inWords, title: title, count: count };
});
