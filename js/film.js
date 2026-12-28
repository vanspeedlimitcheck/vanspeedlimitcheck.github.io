/*
  Van Speed Limit Check: the film.

  The link to the film works without this file. With it, the film plays in its own place on the page.
  Nothing of it loads until someone asks. It starts with the small file, and changes to the sharp one
  in full screen, unless the visitor saves data. It pauses when it's scrolled out of sight, so it never
  lies over a question or an answer.
*/
(function () {
  'use strict';

  var SMALL = 'video/guide.mp4', SHARP = 'video/guide-1080.mp4', WORDS = 'video/guide.vtt';
  var card = document.getElementById('film-card'), player = document.getElementById('player');
  if (!card || !player.querySelector('video').canPlayType) return;
  var screen = player.querySelector('.screen'), video = player.querySelector('video'), poster = player.querySelector('.poster');
  var starters = card.querySelectorAll('[data-film]'), back = card.querySelector('.film-words [data-film]');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M8 5v14M16 5v14',
    again: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    less: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
    sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
    quiet: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
    words: 'M3 5h18v14H3zM10.500 10.500a2.200 2.200 0 1 0 0 3M17.500 10.500a2.200 2.200 0 1 0 0 3',
    close: 'M6 6l12 12M18 6L6 18'
  };
  var buttons = {}, bar, controls, road, time, words, track, still, wantsWords = true, changing = false, wasSeen = false, resting, tooLong;

  function make(tag, attributes) {
    var node = document.createElement(tag);
    Object.keys(attributes).forEach(function (key) { node.setAttribute(key, attributes[key]); });
    [].slice.call(arguments, 2).forEach(function (child) { node.append(child); });
    return node;
  }
  function dress(button, name, label) {
    if (button.dataset.icon === name) return;
    button.dataset.icon = name;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"' + (name === 'play' ? ' class="solid"' : '') + '><path d="' + ICONS[name] + '"/></svg>';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  function button(name, does) {
    buttons[name] = make('button', { type: 'button', 'class': 'film-button' });
    buttons[name].addEventListener('click', does);
    return buttons[name];
  }
  function isOpen() { return card.classList.contains('open'); }
  function isFull() { return document.fullscreenElement === player; }

  /* What the buttons and the road show */
  function clock(seconds) {
    var whole = Math.floor(seconds || 0);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }
  function showState() {
    if (changing) return;
    dress(buttons.play, video.ended ? 'again' : video.paused ? 'play' : 'pause', video.ended ? 'Play again' : video.paused ? 'Play' : 'Pause');
    dress(buttons.sound, video.muted ? 'quiet' : 'sound', video.muted ? 'Turn the sound on' : 'Turn the sound off');
    player.classList.toggle('stopped', video.paused);
  }
  function showTime() {
    if (changing) return;
    var long = video.duration || 87.4, at = video.currentTime;
    road.max = long;
    road.value = at;
    road.style.setProperty('--played', at / long);
    road.setAttribute('aria-valuetext', clock(at) + ' of ' + clock(long));
    time.textContent = clock(at) + ' / ' + clock(long);
  }
  // The words lie under the picture, or over it in full screen
  function showWords() {
    var cue = track.track.activeCues && track.track.activeCues[0];
    words.textContent = wantsWords && cue ? cue.text.replace(/\n/g, ' ') : '';
    words.hidden = !wantsWords;
    buttons.words.setAttribute('aria-pressed', String(wantsWords));
  }
  function fault() {
    if (changing) return changeTo(SMALL);
    words.hidden = false;
    words.textContent = 'The film didn\'t load. Check your connection and try again.';
  }
  // In full screen the buttons rest while the film plays. Any movement, tap or key brings them back
  function wake() {
    player.classList.add('awake');
    clearTimeout(resting);
    resting = setTimeout(function () { if (!video.paused) player.classList.remove('awake'); }, 2600);
  }

  function play() {
    var started = video.play();
    if (started) started.catch(function () { showState(); });
  }
  function turn() { if (video.paused) play(); else video.pause(); wake(); }
  function move(seconds) {
    video.currentTime = Math.max(0, Math.min((video.duration || 87) - .1, video.currentTime + seconds));
    showTime();
    wake();
  }

  /* The other file, from the same second. The last picture stays on the screen until the new file is there */
  function changeTo(file) {
    var at = changing ? changing.at : video.currentTime, playing = changing ? changing.playing : !video.paused;
    changing = { at: at, playing: playing };
    if (still.hidden && video.videoWidth) {
      still.width = video.videoWidth;
      still.height = video.videoHeight;
      still.getContext('2d').drawImage(video, 0, 0);
      still.hidden = false;
    }
    video.src = file;
    video.load();
    clearTimeout(tooLong);
    if (file === SHARP) tooLong = setTimeout(function () { if (changing) changeTo(SMALL); }, 6000);   // a slow connection
    video.onloadedmetadata = function () { video.currentTime = at; };
    video.onseeked = function () {
      video.onloadedmetadata = video.onseeked = null;
      clearTimeout(tooLong);
      changing = false;
      still.hidden = true;
      if (playing) play();
      showState();
      showTime();
    };
  }
  function wantsSharp() {
    var net = navigator.connection || {};
    return video.getAttribute('src') === SMALL && !net.saveData && !/2g|3g/.test(net.effectiveType || '') &&
      Math.max(window.screen.width, window.screen.height) * window.devicePixelRatio > 1300;
  }
  function full() {
    if (isFull()) document.exitFullscreen();
    else if (player.requestFullscreen) player.requestFullscreen().catch(function () {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();   // iPhone, with its own player
  }

  function build() {
    track = make('track', { kind: 'captions', srclang: 'en', label: 'English', src: WORDS, 'default': '' });
    video.append(track);
    still = make('canvas', { 'aria-hidden': 'true' });
    still.hidden = true;
    screen.append(still);
    words = make('p', { 'class': 'film-says' });
    road = make('input', { type: 'range', 'class': 'film-road', min: '0', max: '87', step: '0.1', value: '0', 'aria-label': 'Place in the film' });
    time = make('span', { 'class': 'film-time', 'aria-hidden': 'true' });
    controls = make('div', { 'class': 'film-controls' }, button('play', turn),
      button('sound', function () {
        video.muted = !video.muted;
        if (video.muted) { wantsWords = true; showWords(); }
      }),
      button('words', function () { wantsWords = !wantsWords; showWords(); }), time, button('full', full), button('close', close));
    bar = make('div', { 'class': 'film-bar' }, road, controls);
    player.append(words, bar);
    dress(buttons.words, 'words', 'Captions');
    dress(buttons.full, 'full', 'Full screen');
    dress(buttons.close, 'close', 'Close the film');

    track.track.mode = 'hidden';   // this player draws the words, not the browser
    track.track.addEventListener('cuechange', showWords);
    video.addEventListener('webkitbeginfullscreen', function () { track.track.mode = wantsWords ? 'showing' : 'hidden'; });
    video.addEventListener('webkitendfullscreen', function () { track.track.mode = 'hidden'; });
    ['play', 'pause', 'ended', 'volumechange'].forEach(function (name) { video.addEventListener(name, showState); });
    ['timeupdate', 'loadedmetadata', 'seeking'].forEach(function (name) { video.addEventListener(name, showTime); });
    ['loadstart', 'waiting', 'playing', 'canplay'].forEach(function (name) {
      video.addEventListener(name, function () { player.classList.toggle('fetching', name === 'waiting' || name === 'loadstart'); });
    });
    video.addEventListener('error', fault);
    screen.addEventListener('click', function (event) {
      // In full screen, a first tap only brings the buttons back
      if (isOpen() && !event.target.closest('a') && (!isFull() || player.classList.contains('awake'))) turn(); else wake();
    });
    ['pointermove', 'focusin'].forEach(function (name) { player.addEventListener(name, wake); });
    road.addEventListener('input', function () { video.currentTime = Number(road.value); showTime(); });
    player.addEventListener('keydown', function (event) {
      if (!isOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      wake();
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowLeft' ? -5 : 5); }
      else if (event.key === ' ' && event.target.tagName !== 'BUTTON') { event.preventDefault(); turn(); }
      else if (event.key === 'Escape' && !isFull()) { event.preventDefault(); close(); }
    });
    document.addEventListener('fullscreenchange', function () {
      player.classList.toggle('full', isFull());
      dress(buttons.full, isFull() ? 'less' : 'full', isFull() ? 'Leave full screen' : 'Full screen');
      wake();
      if (isFull() && wantsSharp()) changeTo(SHARP);
    });
    // Scrolled out of sight: pause. It waits there for the visitor
    if (window.IntersectionObserver) new IntersectionObserver(function (seen) {
      var now = seen[seen.length - 1];
      if (now.intersectionRatio > .5) wasSeen = true;
      else if (now.intersectionRatio < .25 && wasSeen && !isFull() && !changing) video.pause();
    }, { threshold: [0, .25, .5, .75] }).observe(screen);
  }

  // The picture grows from where it was to its new size
  function resize(open) {
    var before = screen.getBoundingClientRect();
    card.classList.toggle('open', open);
    var after = screen.getBoundingClientRect();
    if (calm || Math.abs(before.width - after.width) < 8) return;
    screen.animate([
      { transformOrigin: '0 0', transform: 'translate(' + (before.left - after.left) + 'px,' + (before.top - after.top) + 'px) scale(' + before.width / after.width + ')' },
      { transformOrigin: '0 0', transform: 'none' }
    ], { duration: 420, easing: 'cubic-bezier(.2, .8, .25, 1)' });
  }
  function open() {
    if (!bar) build();
    var from = screen.getBoundingClientRect();
    wasSeen = Math.min(from.bottom, window.innerHeight) - Math.max(from.top, 0) > from.height / 2;   // if not, wait until it's in sight
    video.removeAttribute('aria-hidden');
    if (video.ended) video.currentTime = 0;
    play();
    resize(true);
    showState();
    showTime();
    showWords();
    buttons.play.focus({ preventScroll: true });
    // Only as far as needed to see the whole player
    var box = player.getBoundingClientRect(), over = Math.min(box.top - 12, box.bottom - window.innerHeight + 12);
    if (box.top < 0) over = box.top - 12;
    if (over > 0 || box.top < 0) { if (window.Glide) window.Glide(window.scrollY + over); else window.scrollBy(0, over); }
    wake();
  }
  function close() {
    if (isFull()) document.exitFullscreen();
    video.pause();
    video.setAttribute('aria-hidden', 'true');
    resize(false);
    back.focus({ preventScroll: true });
    var box = card.getBoundingClientRect();
    if (box.top < 0) window.scrollBy(0, box.top - 12);
  }

  starters.forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open();
    });
  });
})();
