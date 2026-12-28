/*
  Van Speed Limit Check: the "Run all checks" button. The checking itself is in checks.js.

  The answers are ready at once. They are then shown over a few seconds, with some of the
  vehicles in turn, so that a visitor can see what is being compared.
*/
(function () {
  'use strict';

  var SHOWN = ['O6', 'T29', 'O38', 'T14', 'T36', 'T58', 'T29'];   // easy to picture, and a mix of answers
  var TIME = 4200;
  var button = document.getElementById('run-checks'), summary = document.getElementById('checks-summary');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function get(id) { return document.getElementById(id); }
  function fill(id, answer) {
    get(id).querySelectorAll('.sign').forEach(function (sign, i) { sign.textContent = answer.limits ? answer.limits[i] : '–'; });
  }
  function showVehicle(result) {
    get('q-text').textContent = Checks.title(result);
    fill('q-want', result.want);
    fill('q-got', result.got);
    get('q-mark').textContent = result.pass ? 'Same answer, so it passes' : 'Different answer, so it fails';
  }
  // part: how far through, from 0 to 1. The three sources fill side by side
  function showTracks(results, part) {
    document.querySelectorAll('[data-track]').forEach(function (row) {
      var mine = results.filter(function (result) { return result.source === row.dataset.track; });
      var right = mine.slice(0, Math.round(mine.length * part)).filter(function (result) { return result.pass; }).length;
      row.querySelector('.score').textContent = right + ' of ' + mine.length + ' passed';
      row.querySelector('.bar span').style.width = 100 * right / mine.length + '%';
    });
  }
  function showRow(result) {
    var cell = get('got-' + result.id), mark = document.createElement('strong');
    mark.textContent = result.pass ? '✓ Same. ' : '✗ Different. ';
    cell.textContent = '';
    cell.append(mark, Checks.inWords(result.got));
  }
  function finish(results) {
    var passed = results.filter(function (result) { return result.pass; }), n = Checks.count(passed);
    var time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    showTracks(results, 1);
    results.filter(function (result) { return !result.pass; }).slice(0, 1).forEach(showVehicle);
    summary.textContent = passed.length + ' of ' + results.length + ' checks passed on your device at ' + time + ': ' +
      n.official + ' from government, ' + n['official-police'] + ' from police and ' + n.ours + ' our own.';
    button.disabled = false;
    button.textContent = 'Run them again';
  }
  function play(results) {
    var start = performance.now(), last = -1;
    var shown = SHOWN.map(function (id) { return results.filter(function (result) { return result.id === id; })[0]; }).filter(Boolean);
    (function step(time) {
      var part = Math.max(0, Math.min(1, (time - start) / TIME)), at = Math.min(shown.length - 1, Math.floor(part * shown.length));
      if (at !== last) { last = at; showVehicle(shown[at]); }
      if (part < 1) { showTracks(results, part); requestAnimationFrame(step); } else finish(results);
    })(start);
  }
  function run() {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = 'Running the checks';
    summary.textContent = '';
    fetch('data/test-cases.json').then(function (response) {
      if (!response.ok) throw new Error('No test data');
      return response.json();
    }).then(function (data) {
      var results = Checks.runAll(data);
      results.forEach(showRow);
      if (calm || document.hidden) finish(results); else play(results);
    }).catch(function () {
      summary.textContent = 'The example vehicles didn\'t load, so nothing was checked. Check your connection and try again.';
      button.disabled = false;
      button.textContent = 'Try again';
    });
  }

  button.addEventListener('click', run);
  get('run-area').hidden = false;
  // The home page's "Run all checks" button leads here
  if (location.hash === '#run') {
    get('checks').scrollIntoView();
    run();
  }
})();
