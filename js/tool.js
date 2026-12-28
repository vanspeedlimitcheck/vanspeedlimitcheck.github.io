/*
  Van Speed Limit Check: the whole tool in one place on the home page.

  The van drives along the road at the top, past signs that say "?". Below, the question changes
  in place. When the answer is known, the signs on the road fill in as well. What was tapped is kept as a list, the "route", in the browser's own
  history entry, so Back and a reload work. Nothing is sent anywhere or saved.
*/
(function () {
  'use strict';

  function get(id) { return document.getElementById(id); }
  var app = get('app'), stage = get('stage'), drive = get('drive'), first = get('first'), visit = get('visit'), ride = get('ride');
  var STARTS = ['van', 'crew-van', 'pick-up', 'campervan', 'other'];
  var now = { route: [], depth: 0 }, shownBefore = null, shown = null;
  var wide = window.matchMedia('(min-width: 900px)');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CHEVRON = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';

  var SEND = document.querySelector('.foot .send').outerHTML;   // the same button as in the footer

  function capital(text) { return text.charAt(0).toUpperCase() + text.slice(1); }
  function tap(route, body, css, more) { return '<button type="button" class="' + css + '" data-route="' + route.join(' ') + '"' + (more || '') + '>' + body + '</button>'; }
  function image(file, width, height, alt, css) { return '<img' + (css ? ' class="' + css + '"' : '') + ' src="img/' + file + '.svg" width="' + width + '" height="' + height + '" alt="' + (alt || '') + '">'; }
  function lines(choice) { return '<span class="lab"><span class="name">' + choice.name + '</span>' + (choice.sub ? '<span class="sub">' + choice.sub + '</span>' : '') + '</span>'; }
  function p(text, css) { return text ? '<p' + (css ? ' class="' + css + '"' : '') + '>' + text + '</p>' : ''; }
  function pictureOf(route) {
    if (!route.length) return 'van';
    if (route[0] === 'pick-up' && route[1] === 'no-seats') return 'pick-up-single';
    if (route[0] !== 'other') return route[0];
    return { minibus: 'minibus', 'long-minibus': 'minibus', lorry: 'lorry' }[route[1]] || 'car';
  }

  /* What has been said so far. Tap one to change it */
  function said(route, steps) {
    return '<div class="said-so-far"><button type="button" class="back"><svg class="sm" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg><span>Back</span></button><ul aria-label="Your answers. Tap one to change it">' +
      steps.map(function (step, i) {
        return step.crumb ? '<li>' + tap(route.slice(0, i), '<span class="vh">Change: </span>' + capital(step.crumb) + '<svg class="sm" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>', 'chip') + '</li>' : '';
      }).join('') + '</ul></div>';
  }

  /* A question */
  function drawing(picture) { return image(picture.img, picture.width, picture.height, picture.alt, picture.paper ? 'paper' : ''); }
  function fold(more) { return '<details class="alt"><summary>' + more.name + '</summary>' + drawing(more.picture) + p(more.text) + '</details>'; }
  function choices(question, route) {
    if (question.pictures) {
      return '<ul class="picks two" aria-labelledby="q">' + question.choices.map(function (choice) {
        return '<li>' + tap(route.concat(choice.id), '<span class="pic">' + image(choice.img, 322, 160) + '</span>' + lines(choice), 'pick') + '</li>';
      }).join('') + '</ul>';
    }
    return '<ul class="opts" aria-labelledby="q">' + question.choices.map(function (choice, i) {
      if (!choice.group) return '<li>' + tap(route.concat(choice.id), lines(choice) + CHEVRON, 'one') + '</li>';
      return '<li class="split"><p class="name" id="group' + i + '">' + choice.group + '</p><div role="group" aria-labelledby="group' + i + '">' + choice.choices.map(function (one) {
        return '<button type="button" data-route="' + route.concat(one.id).join(' ') + '">' + one.name + '</button>';
      }).join('') + '</div></li>';
    }).join('') + '</ul>' + (question.choices.some(function (choice) { return choice.id === 'unknown'; }) ? p('Not sure? That\'s fine. If we can\'t tell, we show the lower limits, which are safe either way.', 'src calm') : '');
  }
  function measure(question, route) {
    function field(id, words) {
      return '<div class="pair"><label for="' + id + '"><span class="ab">' + id.toUpperCase() + '</span><span>' + words + '</span></label><span class="cm"><input id="' + id + '" inputmode="decimal" autocomplete="off" aria-describedby="u' + id + '"><span id="u' + id + '">cm</span></span></div>';
    }
    return '<form class="tape" novalidate data-from="' + route.join(' ') + '">' + field('a', 'Steering wheel to the back-rests of the last row') + field('b', 'Steering wheel to the back end of the floor') +
      '<button type="submit" class="btn main">Check</button></form><p class="after">' + tap(route.concat(question.choices[0].id), question.choices[0].name, 'btn') + '</p>';
  }
  function questionPart(route, step) {
    var question = Questions.all[step.at], help = question.help;
    // On a computer the words go beside the picture, under the question. On a phone they fold away with it
    var words = help ? p(help.text, wide.matches ? 'src' : '') + (help.instead ? fold(help.instead) : '') + (help.also ? fold(help.also) : '') : '';
    return said(route, step.steps) + '<div class="ask-one' + (help ? '' : ' alone') + '"><div class="asked"><h2 id="q" tabindex="-1">' + question.text + '</h2>' + p(question.hint) +
      (question.list ? '<ol class="count">' + question.list.map(function (item, i) { return '<li><span class="ab" aria-hidden="true">' + (i + 1) + '</span><span>' + item + '</span></li>'; }).join('') + '</ol>' : '') + (wide.matches ? words : '') + '</div>' +
      (help ? '<details class="help' + (step.at === 'glass' || step.at === 'fixed' || step.at === 'seats' ? ' needed' : '') + '"' + (wide.matches || step.at === 'glass' || step.at === 'fixed' || step.at === 'seats' ? ' open' : '') + '><summary>Show me where to look</summary>' + drawing(help.picture) + (wide.matches ? '' : words) + '</details>' : '') +
      '<div class="reply">' + p(question.note, 'note') + (question.measure ? measure(question, route) : choices(question, route)) +
      (question.link ? p(tap(route.concat(question.link.id), question.link.name, 'link'), 'after') : '') +
      (question.after ? p(question.after.text + ' ' + tap(question.after.route, question.after.name, 'link'), 'after') : '') + '</div></div>';
  }

  /* The answer: one sentence and four signs. Two buttons change the signs. The rest is folded away */
  var also = { wales: false, towing: false };
  function limitsNow(type) { return Decide.limits(type, { nation: also.wales ? 'wales' : 'england', towing: also.towing, date: Decide.today() }); }
  function slowerBy(answer) {   // how much slower than a car on each road, under the same conditions
    var mine = limitsNow(answer.type), cars = limitsNow('car');
    return mine.map(function (mph, i) { return cars[i] - mph; });
  }
  function headline(answer) {
    var by = slowerBy(answer), roads = by.filter(Boolean).length, count = ['', 'one road', 'two roads', 'three roads', 'four roads'][roads];
    if (answer.lorry) return 'Lorry limits, by nation';
    if (also.towing) return 'Your limits with a trailer';
    if (answer.unsure) return 'Use these limits for now';
    return roads ? Math.max.apply(null, by) + ' mph slower than a car on ' + count : 'The same limits as a car';
  }

  function lorryTable(lorry) {
    return '<table class="board nations plain"><caption class="vh">Lorry speed limits in miles per hour</caption><thead><tr><th scope="col"><span class="vh">Road</span></th>' + lorry.places.map(function (place) { return '<th scope="col">' + place + '</th>'; }).join('') + '</tr></thead><tbody>' +
      lorry.rows.map(function (row) {
        return '<tr><th scope="row"><span class="name">' + row.name + '</span>' + (row.note ? '<span class="plate">' + row.note + '</span>' : '') + '</th>' + row.mph.map(function (mph) { return '<td><span class="sign">' + mph + '</span></td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>' + p(lorry.change);
  }
  function fourRoads(answer) {
    var files = ['builtup', 'single', 'dual', 'motorway'], names = ['Built-up area', 'Single carriageway', 'Dual carriageway', 'Motorway'];
    return '<ul class="four">' + names.map(function (name, i) {
      return '<li><img src="img/road-' + files[i] + '.svg" width="360" height="260" alt=""><span class="sign" aria-hidden="true"></span><span class="label"><b>' + name + '</b><span class="vh"></span><small></small></span></li>';
    }).join('') + '</ul>';
  }
  function fillSigns(answer) {
    if (answer.lorry) return;
    var mine = limitsNow(answer.type), by = slowerBy(answer);
    visit.querySelectorAll('.four li').forEach(function (road, i) {
      var sign = road.querySelector('.sign');
      if (sign.textContent && sign.textContent !== String(mine[i]) && !calm) sign.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      sign.textContent = mine[i];
      road.querySelector('.vh').textContent = ': ' + mine[i] + ' miles per hour. ';
      road.querySelector('small').textContent = by[i] ? by[i] + ' slower than a car' : '';
    });
    drive.querySelectorAll('.sign').forEach(function (sign) { sign.textContent = mine[sign.dataset.road]; });
    get('q').textContent = headline(answer);
    visit.querySelectorAll('[data-also]').forEach(function (button) { button.setAttribute('aria-pressed', String(also[button.dataset.also])); });
    var heavy = visit.querySelector('.if-towing');
    if (heavy) heavy.hidden = !also.towing;
  }
  function answerPart(route, step) {
    var answer = Answers.answerTo(route, Decide.today()), missing = answer.missing, small = [], towingLine = /^Towing/.test(answer.load), plainOnes = { nation: 'england', date: Decide.today() };
    var trailer = !answer.lorry && String(Decide.limits(answer.type, plainOnes)) !== String(Decide.limits(answer.type, Object.assign({ towing: true }, plainOnes)));
    small.push('<strong>A lower road sign always comes first.</strong>');
    if (answer.load && !towingLine) small.push(answer.load);
    if (answer.tap) small.push(answer.tap.text + ' ' + tap(answer.tap.route, answer.tap.name, 'link'));

    // "One thing is missing: its true empty weight" becomes a short line with one button
    var lacks = missing && missing.title.split(': ')[1], explain = missing ? p(missing.text) + (missing.steps ? (missing.steps.length > 1 ? '<ol>' + missing.steps.map(function (one) { return '<li>' + one + '</li>'; }).join('') + '</ol>' : p(missing.steps[0])) : '') + p(missing.after) : '';
    var gap = missing ? '<div class="missing"><div class="line"><p><strong>' + (lacks ? 'To be sure, we need ' + lacks.replace(/^whether/, 'to know whether') + '.' : 'The rules don\'t settle this one.') + '</strong></p>' +
      (missing.button ? '<p class="acts">' + tap(missing.button.route, missing.button.name, 'btn main') + (missing.second ? tap(missing.second.route, missing.second.name, 'btn') : '') + '</p>' : '') + '</div><details><summary>' + (lacks ? 'How do I find out?' : 'Why not?') + '</summary>' + explain + '</details></div>' : '';

    return said(route, step.steps) + '<div class="result">' + (answer.unsure ? '<p class="now">' + image('for-now', 32, 32) + 'Not sure yet</p>' : '') +
      '<h2 id="q" tabindex="-1">' + headline(answer) + '</h2>' + (answer.unsure ? p('They\'re the lower ones, so you\'re safe either way.', 'big') : '') +
      (answer.lorry ? lorryTable(answer.lorry) : fourRoads(answer) +
        '<div class="also"><p>Lower in Wales' + (trailer ? ', and with a trailer' : '') + ':</p><div><button type="button" class="toggle" data-also="wales" aria-pressed="false">I\'m in Wales</button>' + (trailer ? '<button type="button" class="toggle" data-also="towing" aria-pressed="false">I\'m towing</button>' : '') + '</div></div>' +
        (towingLine ? '<p class="if-towing" hidden>' + answer.load.replace('Towing, and the', 'Do the') .replace('trailer add', 'trailer add').replace(/two plates add up to/, 'two weight plates add up to') + '</p>' : '')) +
      gap + '<p class="small-print">' + small.join(' ') + '</p>' +
      '<details class="extra"><summary>More about this answer</summary>' +
        (answer.why.length ? '<h3>Why</h3>' + p(capital(answer.why.join(' '))) : '') + (answer.unsure ? '' : p(answer.legal)) + answer.proof.map(function (line) { return p(line, 'src'); }).join('') +
        (answer.evidence.length ? '<h3>What to keep as proof</h3>' + answer.evidence.map(function (one) { return p(one); }).join('') : '') +
        (answer.buttons.length ? '<h3>Is it a 4x4?</h3><p class="acts">' + answer.buttons.map(function (one) { return tap(one.route, one.name, 'btn'); }).join('') + '</p>' : '') +
        '<h3>Sources</h3>' + p(capital(answer.sources.join(', ')) + '. Rules last checked ' + Answers.date(Rules.lastChecked) + '.', 'src') + '</details>' +
      '<div class="ends">' + tap([], 'Check another vehicle', 'btn') + SEND + '</div></div>';
  }

  /* The road at the top: the visitor's own vehicle, and question marks until the answer is known */
  // The next picture is loaded first, then the two fade into each other in the same spot
  function swapRide(src, softly) {
    if (!softly || calm) { ride.src = src; return; }
    var next = new Image();
    next.onload = function () {
      if (ride.dataset.want !== src) return;
      var old = ride.cloneNode();
      old.removeAttribute('id');
      old.setAttribute('aria-hidden', 'true');
      ride.after(old);
      ride.src = src;
      ride.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
      old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 }).onfinish = function () { old.remove(); };
    };
    ride.dataset.want = src;
    next.src = src;
  }
  function drawRoad(route, step) {
    var answer = step && !step.at ? Answers.answerTo(route, Decide.today()) : null, picture = pictureOf(route), paused = drive.classList.contains('paused');
    var src = 'img/' + (paused ? (picture === 'van' ? 'van-dog' : picture) : picture + '-moving') + '.svg';
    if (ride.getAttribute('src') !== src) swapRide(src, shownBefore !== null);
    drive.classList.toggle('no-signs', Boolean(answer && answer.lorry));   // those differ by nation, so the table shows them
    drive.querySelectorAll('.sign').forEach(function (sign) {
      var known = answer && !answer.lorry;
      sign.textContent = known ? answer.rows[sign.dataset.road].mph : '?';
      sign.classList.toggle('ask', !known);
    });
    shownBefore = picture;
  }

  var changedAt;
  function draw(moved) {
    changedAt = performance.now();
    var step = now.route.length ? Questions.follow(now.route) : null, talk = get('talk'), before = talk.offsetHeight;
    if (!step) now.route = [];
    also = { wales: false, towing: false };
    visit.innerHTML = step ? (step.at ? questionPart(now.route, step) : answerPart(now.route, step)) : '';
    visit.hidden = !step;
    first.hidden = Boolean(step);
    drawRoad(now.route, step);
    shown = step && !step.at ? Answers.answerTo(now.route, Decide.today()) : null;
    if (shown) fillSigns(shown);
    document.documentElement.classList.remove('opening');
    if (!moved) { changedAt = -1000; return; }
    (step ? get('q') : get('start')).focus({ preventScroll: true });
    var after = talk.offsetHeight, top = app.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: Math.max(0, window.scrollY + top - 12), behavior: calm ? 'auto' : 'smooth' });   // only if the start of the card is out of sight
    if (calm) return;
    talk.style.overflow = 'hidden';
    talk.animate([{ height: before + 'px' }, { height: after + 'px' }], { duration: 300, easing: 'cubic-bezier(.3, .1, .2, 1)' }).onfinish = function () { talk.style.overflow = ''; };
    (step ? visit : first).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  }
  function go(route) {
    now = { route: route, depth: now.depth + 1 };
    history.pushState(now, '', location.pathname);
    draw(true);
  }
  function startOf(hash) { return STARTS.indexOf(hash.slice(1)) === -1 ? null : [hash.slice(1)]; }
  // A folded part of this page, opened by a link
  function openPart(hash) {
    var part = hash.length > 1 && get(hash.slice(1));
    if (!part) return;
    if (part.tagName === 'DETAILS') part.open = true;
    if (window.Glide) window.Glide(window.scrollY + part.getBoundingClientRect().top - 16); else part.scrollIntoView({ block: 'start' });
    var summary = part.querySelector('summary, .film-words [data-film]');
    if (summary) summary.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    var button = event.target.closest('[data-route]'), link = event.target.closest('a[href^="#"], a.brand, [data-home]');
    var switched = event.target.closest('[data-also]');
    if (switched) {
      also[switched.dataset.also] = !also[switched.dataset.also];
      return fillSigns(shown);
    }
    // A double tap must not also answer the next question, which appears in the same spot
    if (button && event.isTrusted && performance.now() - changedAt < 300) return;
    if (button) return go(button.dataset.route ? button.dataset.route.split(' ') : []);
    if (event.target.closest('.back')) {
      if (now.depth > 0) return history.back();
      now = { route: now.route.slice(0, -1), depth: 0 };
      history.replaceState(now, '', location.pathname);
      return draw(true);
    }
    if (!link) return;
    if (link.classList.contains('brand') || link.dataset.home !== undefined) { event.preventDefault(); go([]); return window.scrollTo(0, 0); }
    var hash = link.getAttribute('href');
    if (link.classList.contains('skip')) return;
    event.preventDefault();
    if (startOf(hash)) go(startOf(hash)); else openPart(hash);
  });

  visit.addEventListener('submit', function (event) {
    event.preventDefault();
    var form = event.target, a = form.querySelector('#a'), b = form.querySelector('#b');
    clear(form);
    var typed = Questions.readMeasurements(a.value, b.value);
    if (!typed.error) return go(form.dataset.from.split(' ').concat('measured:' + typed.a + ':' + typed.b));
    var field = typed.field === 'a' ? a : b, error = document.createElement('p');
    error.className = 'error';
    error.id = 'error';
    error.textContent = typed.error;
    field.closest('.pair').append(error);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', 'u' + typed.field + ' error');
    field.focus();
  });
  visit.addEventListener('input', function (event) { if (event.target.form) clear(event.target.form); });
  function clear(form) {
    form.querySelectorAll('.error').forEach(function (error) { error.remove(); });
    form.querySelectorAll('[aria-invalid]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
      field.setAttribute('aria-describedby', 'u' + field.id);
    });
  }

  window.addEventListener('popstate', function (event) {
    if (!event.state) return startOf(location.hash) ? open() : openPart(location.hash);
    now = { route: event.state.route || [], depth: event.state.depth || 0 };
    draw(true);
  });
  history.scrollRestoration = 'manual';
  function open() {
    var asked = startOf(location.hash), kept = history.state && history.state.route;
    if (asked) now = { route: asked, depth: 0 };
    else if (kept) now = { route: kept, depth: history.state.depth || 0 };
    history.replaceState(now, '', asked ? location.pathname : location.href);
    draw(false);
    if (asked || !location.hash) return;
    openPart(location.hash);
    // The browser goes to the part by itself as well, and drops the focus on its way
    window.addEventListener('load', function () { setTimeout(function () { if (document.activeElement === document.body) openPart(location.hash); }); });
  }
  open();

  // Have the other vehicles ready, so that none appears late
  window.addEventListener('load', function () {
    ['crew-van', 'pick-up', 'pick-up-single', 'campervan', 'car', 'minibus', 'lorry'].forEach(function (name) { new Image().src = 'img/' + name + '-moving.svg'; });
    ['builtup', 'single', 'dual', 'motorway'].forEach(function (name) { new Image().src = 'img/road-' + name + '.svg'; });
  });
})();
