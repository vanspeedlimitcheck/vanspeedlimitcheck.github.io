/*
  Van Speed Limit Check: runs in the head of every page.

  Without JavaScript the menu's links simply show, and the questions stay out of sight.
*/
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js', 'arriving');   // the entrance plays once, on opening
  if (document.referrer.indexOf(location.origin) === 0) root.classList.add('from-here');   // the header is already there
  setTimeout(function () { root.classList.remove('arriving'); }, 2600);

  // Coming straight to a question, or reloading one: don't flash the home page first
  if (document.currentScript.hasAttribute('data-tool') &&
      (/^#(van|crew-van|pick-up|campervan|other)$/.test(location.hash) || (history.state && history.state.route && history.state.route.length))) {
    root.classList.add('opening');
    window.addEventListener('load', function () { root.classList.remove('opening'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var panel = document.getElementById('menu');
    document.querySelector('.top .menu').addEventListener('click', function () { panel.showModal(); });
    panel.addEventListener('click', function (event) {
      // The close button, a link, or the dark area below
      if (event.target === panel || event.target.closest('.menu, a')) panel.close();
    });
    // A menu left open while the window grows would cover the wide layout
    window.matchMedia('(min-width: 900px)').addEventListener('change', function () { panel.close(); });
  });
})();
