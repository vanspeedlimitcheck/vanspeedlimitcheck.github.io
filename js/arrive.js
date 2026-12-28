/*
  Van Speed Limit Check: movement.

  - The moving road and its pause button
  - The van in the footer
  - The small road at the top of the guides: its van drives to the part you choose
  - Everything arriving as the page opens and as you scroll

  Nothing is hidden unless this file runs, and nothing moves for people who ask for less movement.
*/
(function () {
  'use strict';

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function all(selector, inside) { return [].slice.call((inside || document).querySelectorAll(selector)); }

  /* The same vehicle standing still, or with its wheels turning. The van's dog comes along */
  function still(name) { return 'img/' + (name === 'van' ? 'van-dog' : name) + '.svg'; }
  function moving(name) { return 'img/' + name + '-moving.svg'; }
  function nameOf(img) { return img.getAttribute('src').replace(/^img\/|-moving|-dog|\.svg$/g, ''); }

  var pause = document.getElementById('pause'), drive = document.getElementById('drive');
  if (pause) pause.addEventListener('click', function () {
    var off = drive.classList.toggle('paused');
    pause.setAttribute('aria-pressed', String(off));
    all('.hero-van', drive).forEach(function (img) { img.src = (off ? still : moving)(nameOf(img)); });
    pause.querySelector('path').setAttribute('d', off ? 'M4 2l10 6-10 6z' : 'M3 2h4v12H3zM9 2h4v12H9z');
  });

  /* Scrolls like a drive: sets off gently, slows down before it stops. Any touch or wheel takes over */
  var gliding = 0;
  function glide(top, done) {
    var from = window.scrollY, far = Math.min(top, document.documentElement.scrollHeight - window.innerHeight) - from;
    if (calm || Math.abs(far) < 4) { window.scrollTo(0, top); if (done) done(); return 0; }
    var time = Math.min(1500, 500 + Math.sqrt(Math.abs(far)) * 13), start = performance.now(), mine = gliding = start;
    (function step(now) {
      if (gliding !== mine) return;
      var part = Math.min(1, Math.max(0, (now - start) / time)), eased = part < .5 ? 4 * part * part * part : 1 - Math.pow(-2 * part + 2, 3) / 2;
      window.scrollTo(0, from + far * eased);
      if (part < 1) requestAnimationFrame(step); else { gliding = 0; if (done) done(); }
    })(start);
    return time;
  }
  ['wheel', 'touchstart', 'keydown'].forEach(function (name) { window.addEventListener(name, function () { gliding = 0; }, { passive: true }); });
  window.Glide = glide;   // the home page uses it too

  /* The small road */
  var bar = document.querySelector('.jump-bar');
  if (bar) (function () {
    var rail = bar.querySelector('.rail'), road = bar.querySelector('.jump'), links = all('a', road), van = document.createElement('img'), seat = document.createElement('span');
    var parts = links.map(function (link) { return document.getElementById(link.getAttribute('href').slice(1)); });
    var at = -1, heading = false, stop;
    van.src = still('van');
    van.alt = '';
    van.width = 322;
    van.height = 160;
    seat.className = 'jump-van';   // the seat moves along the road, the van in it can turn round
    seat.append(van);
    road.append(seat);

    function goTo(i, time) {
      if (i === at) return;
      var link = links[i], x = link.offsetLeft + link.offsetWidth / 2 - seat.offsetWidth / 2, back = at > i, first = at === -1;
      links.forEach(function (other, k) { if (k === i) other.setAttribute('aria-current', 'location'); else other.removeAttribute('aria-current'); });
      at = i;
      seat.style.transitionDuration = first || calm ? '0s' : (time || 520) + 'ms';
      seat.style.transform = 'translateX(' + x + 'px)';
      van.style.transform = back && !first && !calm ? 'scaleX(-1)' : '';   // on the way back it turns round at once
      if (!first && !calm) {
        van.src = moving('van');
        clearTimeout(stop);
        stop = setTimeout(function () { van.src = still('van'); van.style.transform = ''; }, (time || 520) + 60);
      }
      // Keep the chosen name in sight on a narrow screen
      rail.scrollTo({ left: link.offsetLeft - (rail.clientWidth - link.offsetWidth) / 2, behavior: calm || first ? 'auto' : 'smooth' });
    }
    function here() {
      if (heading) return;
      var line = bar.offsetHeight + window.innerHeight * .28, now = 0;
      parts.forEach(function (part, i) { if (part.getBoundingClientRect().top <= line) now = i; });
      if (window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 4) now = Math.max(now, at);
      goTo(now);
      bar.classList.toggle('stuck', bar.getBoundingClientRect().top <= 0);
    }
    function topOf(part) {
      var title = part.querySelector('h2') || part;
      return window.scrollY + title.getBoundingClientRect().top - bar.offsetHeight - 26;
    }
    function driveTo(part, i) {
      var title = part.querySelector('h2') || part;
      if (!title.hasAttribute('tabindex')) title.setAttribute('tabindex', '-1');
      heading = true;
      var time = glide(topOf(part), function () {
        heading = false;
        window.scrollTo(0, topOf(part));
        title.focus({ preventScroll: true });
        if (!calm) title.animate([{ transform: 'none' }, { transform: 'translateY(-7px)', offset: .35 }, { transform: 'none', offset: .7 }, { transform: 'translateY(-2px)', offset: .85 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
        here();
      });
      if (i > -1) goTo(i, time);
      setTimeout(function () { heading = false; }, time + 80);   // if the reader took over on the way
    }
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[href^="#"]');
      if (!link || link.classList.contains('skip') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var part = document.getElementById(link.getAttribute('href').slice(1));
      if (!part) return;
      event.preventDefault();
      history.pushState(null, '', link.getAttribute('href'));
      driveTo(part, parts.indexOf(part));
    });
    window.addEventListener('scroll', here, { passive: true });
    window.addEventListener('resize', function () { var i = at; at = -1; goTo(Math.max(0, i)); });
    window.addEventListener('load', here);
    here();
  })();

  if (calm || !window.IntersectionObserver) return;

  /* The van in the footer sets off when it comes into sight, and stops after a while */
  var cab = document.querySelector('.cab');
  var seeCab = new IntersectionObserver(function (seen) {
    if (!seen.some(function (one) { return one.isIntersecting; })) return;
    seeCab.disconnect();
    cab.src = moving('van');
    cab.classList.add('off-it-goes');
    setTimeout(function () { cab.src = still('van'); }, 4500);
  });
  seeCab.observe(cab);

  /* What arrives, and how. Things in one group follow each other */
  var KINDS = [
    ['.head2 > *', 'rise'], ['.under > *', 'rise'], ['.last > *', 'rise'], ['.links > *', 'rise'], ['.notice', 'rise'],
    ['.sheet', 'card'], ['.film-card', 'card'], ['.play', 'pop'], ['.cta', 'card'], ['.either > b', 'pop'], ['.roads > li', 'card'],
    ['.sheet > h3, .sheet > p, .sheet > ul:not([class]), .sheet > table, .sheet .exam', 'rise'],
    ['.sheet .figure', 'grow'], ['.readings li, .said li, .ticks li, .count li, .folds > details, .sheet > details, .tracks li, .types tbody tr', 'slide'], ['.limits-table tbody tr', 'slide'],
    ['.readings .tag, .count .ab, .ticks svg, .roads .sign, .limits-table .sign', 'pop']
  ];
  var waiting = [];
  function show(part, late) {
    if (!part.classList.contains('wait')) return;
    part.style.setProperty('--late', late + 'ms');
    part.classList.add('come');
    part.classList.remove('wait');
    waiting.splice(waiting.indexOf(part), 1);
    // Afterwards leave no trace, so that hover and other effects work as usual
    setTimeout(function () { part.classList.remove('come', 'a-rise', 'a-card', 'a-slide', 'a-grow', 'a-pop'); part.style.removeProperty('--late'); }, late + 1100);
  }
  var watch = new IntersectionObserver(function (seen) {
    seen.filter(function (one) { return one.isIntersecting; })
      .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left; })
      .forEach(function (one, i) {
        watch.unobserve(one.target);
        show(one.target, Math.min(i, 9) * 70 + (one.target.classList.contains('a-pop') ? 160 : 0));
      });
  }, { rootMargin: '0px 0px -9% 0px' });

  // As the page opens, what is already in sight joins in after the heading. Later, it is never hidden
  var opening = document.documentElement.classList.contains('arriving') && performance.now() < 1500, inSight = [];
  KINDS.forEach(function (kind) {
    all(kind[0]).forEach(function (part) {
      var box = part.getBoundingClientRect(), fold = part.closest('details');
      if (part.classList.contains('wait') || (fold && fold !== part) || !box.width || box.bottom < 0) return;
      var seen = box.top < window.innerHeight * .96;
      if (seen && !opening) return;
      part.classList.add('wait', 'a-' + kind[1]);
      waiting.push(part);
      if (seen) { inSight.push(part); return; }
      watch.observe(part);
    });
  });
  requestAnimationFrame(function () {
    inSight.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; }).forEach(function (part, i) { show(part, 520 + Math.min(i, 9) * 80); });
  });
  // Parts that were jumped over, the last ones on the page, and a printed page are simply there
  function catchUp() {
    var end = window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 8;
    waiting.slice().forEach(function (part) {
      if (end || part.getBoundingClientRect().bottom < 0) { watch.unobserve(part); show(part, 0); }
    });
  }
  window.addEventListener('scrollend', catchUp);
  setInterval(function () { if (waiting.length) catchUp(); }, 1500);   // for browsers without scrollend
  window.addEventListener('beforeprint', function () { waiting.slice().forEach(function (part) { watch.unobserve(part); part.classList.remove('wait'); }); });
})();
