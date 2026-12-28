/*
  Van Speed Limit Check: sending the page to someone.

  A button beside the answer and in the footer. On a phone it opens the phone's own share menu.
  Elsewhere it opens a few plain links in the page itself, so it covers nothing. It sends the page's
  address, never the answers. Nothing loads from other sites, and nothing is sent until someone chooses.
  When the link is away, the van drives off with its parcel.
*/
(function () {
  'use strict';

  var ICONS = {
    copy: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
    whatsapp: 'M4 20l1.300-4A8 8 0 1 1 8.500 19zM9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200l.8-1-1-2z',
    email: 'M3 6h18v12H3zM3 6l9 7 9-7',
    facebook: 'M14 24V13.700h3.800l.6-4.200H14V6.800c0-1.200.6-2.100 2.300-2.100h2.200V1.200A20 20 0 0 0 15.300 1C12 1 9.700 3 9.700 6.400v3.100H6v4.200h3.700V24z',
    x: 'M18.900 1.200h3.700l-8 9.200L24 22.800h-7.400l-5.800-7.500-6.600 7.500H.5l8.600-9.800L0 1.200h7.600l5.200 6.900zM17.600 20.600h2L6.500 3.200H4.300z'
  };
  var SOLID = { facebook: true, x: true };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function page() {
    return { url: document.querySelector('link[rel=canonical]').href, title: document.title, text: document.querySelector('meta[property="og:title"]').content };
  }
  function icon(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (SOLID[name] ? ' class="solid"' : '') + '><path d="' + ICONS[name] + '"/></svg>'; }
  function openIn(box) { return box.querySelector('.send-ways'); }

  function ways(box) {
    var it = page(), both = encodeURIComponent(it.text + ' ' + it.url), list = document.createElement('div');
    var links = [
      ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + both],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(it.url)],
      ['x', 'X', 'https://x.com/intent/post?text=' + encodeURIComponent(it.text) + '&url=' + encodeURIComponent(it.url)],
      ['email', 'Email', 'mailto:?subject=' + encodeURIComponent(it.title) + '&body=' + both]
    ];
    list.className = 'send-ways';
    list.innerHTML = '<ul><li><button type="button" class="way" data-copy>' + icon('copy') + 'Copy link</button></li>' + links.map(function (link) {
      return '<li><a class="way" href="' + link[2].replace(/&/g, '&amp;') + '"' + (link[0] === 'email' ? '' : ' target="_blank" rel="noopener"') + '>' + icon(link[0]) + link[1] + (link[0] === 'email' ? '' : '<span class="vh"> (opens in a new tab)</span>') + '</a></li>';
    }).join('') + '</ul><p class="send-note" role="status">This sends the page, not your answers.</p>';
    box.append(list);
    box.querySelector('.send-open').setAttribute('aria-expanded', 'true');
    if (!calm) list.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    list.querySelector('button').focus({ preventScroll: true });
  }
  function close(box, focus) {
    if (openIn(box)) openIn(box).remove();
    var button = box.querySelector('.send-open');
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus({ preventScroll: true });
  }

  // Off with the parcel, and home again
  function away(box, words) {
    var label = box.querySelector('.send-words'), van = box.querySelector('.courier'), said = box.querySelector('[role="status"].vh'), width = box.querySelector('.send-open').offsetWidth;
    label.dataset.was = label.dataset.was || label.textContent;
    label.textContent = words;
    said.textContent = words;
    clearTimeout(box.timer);
    box.timer = setTimeout(function () { label.textContent = label.dataset.was; said.textContent = ''; }, 3200);
    if (calm) return;
    van.classList.add('loaded');
    van.animate([
      { transform: 'none', offset: 0 }, { transform: 'translateX(-5px)', offset: .12, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { transform: 'translateX(' + width + 'px)', opacity: 1, offset: .55 }, { transform: 'translateX(' + width + 'px)', opacity: 0, offset: .56 },
      { transform: 'translateX(-90px)', opacity: 0, offset: .6 }, { transform: 'translateX(-90px)', opacity: 1, offset: .61, easing: 'cubic-bezier(.15, .7, .3, 1)' }, { transform: 'none', offset: 1 }
    ], { duration: 2600 }).onfinish = function () { van.classList.remove('loaded'); };
  }

  function copy(box) {
    var url = page().url;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
      close(box, true);
      away(box, 'Link copied. Off it goes!');
    }).catch(function () { openIn(box).querySelector('.send-note').textContent = 'Copy this link: ' + url; });
  }

  document.addEventListener('click', function (event) {
    var box = event.target.closest('.send');
    if (!box) return;
    if (event.target.closest('.send-open')) {
      if (openIn(box)) return close(box);
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        navigator.share(page()).then(function () { away(box, 'Off it goes!'); }).catch(function (error) { if (error.name !== 'AbortError') ways(box); });
        return;
      }
      return ways(box);
    }
    if (event.target.closest('[data-copy]')) return copy(box);
    if (event.target.closest('a.way')) setTimeout(function () { close(box, true); away(box, 'Off it goes!'); });   // the link opens first
  });
  document.addEventListener('keydown', function (event) {
    var box = event.key === 'Escape' && event.target.closest && event.target.closest('.send');
    if (box && openIn(box)) close(box, true);
  });
})();
