/*! Pricing Tables: the moving pictures of the Overview (the turning tables, the templates that follow each other, the
 *  switch that changes the prices, the phone) and the live pictures of the tables changed last. They run only while
 *  they are on screen, and not at all for visitors who ask for less motion. The same behaviour as the Photo Gallery
 *  Overview. */
(function (init) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(function () {
  'use strict';
  var root = document.querySelector('[data-pts-ov]');
  if (!root) {
    return;
  }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timers = [];
  function every(ms, fn, box) {
    fn();
    if (still) {
      return;
    }
    var id = null;
    function start() { if (!id) { id = setInterval(fn, ms); } }
    function stop() { clearInterval(id); id = null; }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { entries[0].isIntersecting && !document.hidden ? start() : stop(); }).observe(box);
    } else {
      start();
    }
    timers.push({ start: start, stop: stop });
  }
  document.addEventListener('visibilitychange', function () {
    timers.forEach(function (t) { document.hidden ? t.stop() : t.start(); });
  });

  // the tables that turn
  var flow = root.querySelector('[data-pts-ov-flow]');
  if (flow) {
    var imgs = [].slice.call(flow.querySelectorAll('img')), c = 0;
    every(3000, function () {
      imgs.forEach(function (im, i) {
        var d = ((i - c) % imgs.length + imgs.length) % imgs.length;
        if (d > imgs.length / 2) { d -= imgs.length; }
        var a = Math.abs(d);
        im.style.transform = 'translate(-50%,-50%) translateX(' + d * 34 + '%) translateZ(' + -a * 150 + 'px) rotateY(' + -d * 28 + 'deg)';
        im.style.zIndex = 10 - a;
        im.style.opacity = a > 2 ? 0 : 1 - a * 0.12;
        im.style.filter = a ? 'saturate(.85)' : 'none';
      });
      c++;
    }, flow);
  }

  // plans and comparisons: the next template every few seconds
  [].forEach.call(root.querySelectorAll('[data-pts-ov-fade]'), function (box, k) {
    var s = 0, pics = box.querySelectorAll('img'), first = true;
    setTimeout(function () {
      every(3600, function () {
        if (first) { first = false; return; }
        s++;
        [].forEach.call(pics, function (x, i) { x.classList.toggle('is-on', i === s % pics.length); });
      }, box);
    }, k * 900);
  });

  // the switch: Monthly and Yearly by turns, every price follows
  [].forEach.call(root.querySelectorAll('[data-pts-ov-sw]'), function (box) {
    var yearly = false, first = true, opts = box.querySelectorAll('.pts-ov-sw-pill i'), prices = box.querySelectorAll('b[data-m]');
    every(2600, function () {
      if (first) { first = false; return; }
      yearly = !yearly;
      box.classList.toggle('is-y', yearly);
      [].forEach.call(opts, function (o, i) { o.classList.toggle('is-on', (i === 1) === yearly); });
      [].forEach.call(prices, function (p) {
        p.classList.add('is-flip');
        setTimeout(function () {
          p.textContent = '$' + p.getAttribute(yearly ? 'data-y' : 'data-m');
          p.classList.remove('is-flip');
        }, still ? 0 : 220);
      });
    }, box);
  });

  // the phone: two tables made for phones by turns, each scrolls (CSS)
  [].forEach.call(root.querySelectorAll('[data-pts-ov-ph]'), function (box) {
    var s = 0, pics = box.querySelectorAll('.pts-ov-screen img'), first = true;
    every(18000, function () {
      if (first) { first = false; return; }
      s++;
      [].forEach.call(pics, function (x, i) { x.classList.toggle('is-on', i === s % pics.length); });
    }, box);
  });

  // Continue editing: the live picture of each table (the page of Show All Tables that prints a table alone), loaded
  // when its card comes into view, scaled so the whole table fits; only a picture: no focus, no clicks
  function fit(box, frame) {
    try {
      var doc = frame.contentDocument,
        shell = doc && doc.querySelector('.ptsThumbBox');
      if (!shell) {
        return false;
      }
      var block = shell.querySelector('.ptsBlock'),
        card = (block && (block.querySelector('.ptsContainer') || block)) || shell.querySelector('.ptsTableFrontedShell');
      if (!card) {
        return false;
      }
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height || (!(card.innerText || '').trim() && !card.querySelector('img, svg, video, iframe, i, button'))) {
        return false;
      }
      var bw = box.clientWidth, bh = box.clientHeight, pad = 8,
        s = Math.min((bw - pad * 2) / r.width, (bh - pad * 2) / r.height, 1),
        x = (bw - r.width * s) / 2 - r.left * s,
        y = (bh - r.height * s) / 2 - r.top * s;
      frame.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + s + ')';
      return true;
    } catch (e) {
      return false;
    }
  }
  function load(box) {
    var frame = document.createElement('iframe');
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('title', '');
    frame.addEventListener('load', function () {
      var refit = function () { box.classList.toggle('is-ready', fit(box, frame)); };
      setTimeout(function () {
        refit();
        try {
          var win = frame.contentWindow, doc = frame.contentDocument;
          if (win && win.ResizeObserver && doc && doc.body) {
            var t = null;
            new win.ResizeObserver(function () { clearTimeout(t); t = setTimeout(refit, 120); }).observe(doc.body);
          }
          if (doc && doc.fonts && doc.fonts.ready) {
            doc.fonts.ready.then(refit);
          }
        } catch (e) {}
        setTimeout(refit, 2500);
      }, 900);
    });
    frame.src = box.getAttribute('data-pts-ov-live');
    box.appendChild(frame);
  }
  var lives = [].slice.call(root.querySelectorAll('[data-pts-ov-live]'));
  if (lives.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { io.unobserve(en.target); load(en.target); }
        });
      }, { rootMargin: '200px' });
      lives.forEach(function (b) { io.observe(b); });
    } else {
      lives.forEach(load);
    }
    window.addEventListener('resize', function () {
      clearTimeout(window.ptsOvResize);
      window.ptsOvResize = setTimeout(function () {
        lives.forEach(function (b) { var f = b.querySelector('iframe'); if (f) { b.classList.toggle('is-ready', fit(b, f)); } });
      }, 160);
    });
  }

  // What's new: the Changelog of readme.txt in a window (the button of the help row and the link of the strip)
  var news = root.querySelector('[data-pts-ov-news-box]');
  [].forEach.call(root.querySelectorAll('[data-pts-ov-news]'), function (btn) {
    if (!news || typeof news.showModal !== 'function') {
      btn.hidden = true;
      return;
    }
    btn.addEventListener('click', function () {
      news.showModal();
      var body = news.querySelector('.pts-ov-news-body');
      if (body) { body.scrollTop = 0; }
    });
  });
  if (news) {
    news.addEventListener('click', function (e) {
      // the close button, or a click on the dimmed page around the window
      if (e.target.closest('[data-pts-ov-news-close]') || e.target === news) { news.close(); }
    });
  }

  // The strip of the latest version: open and fold it; the cross closes it for this version
  var strip = root.querySelector('[data-pts-ov-wn]');
  if (strip) {
    var toggle = strip.querySelector('[data-pts-ov-wn-toggle]');
    var body = strip.querySelector('.pts-ov-wn-body');
    toggle.addEventListener('click', function () {
      var open = body.hidden;
      body.hidden = !open;
      strip.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    strip.querySelector('[data-pts-ov-wn-close]').addEventListener('click', function () {
      strip.style.maxHeight = strip.offsetHeight + 'px';
      requestAnimationFrame(function () { strip.classList.add('is-gone'); });
      setTimeout(function () { strip.remove(); }, still ? 0 : 400);
      var data = new URLSearchParams();
      data.append('action', 'pts_ov_news_close');
      data.append('nonce', strip.getAttribute('data-nonce'));
      data.append('version', strip.getAttribute('data-version'));
      if (window.fetch) {
        window.fetch(strip.getAttribute('data-ajax-url'), { method: 'POST', credentials: 'same-origin', body: data }).catch(function () {});
      }
    });
  }
  root.classList.add('is-ready');

  // Server check: the details open under the line
  var sys = root.querySelector('[data-pts-ov-sys]');
  var server = document.getElementById('pts-ov-server');
  if (sys && server) {
    sys.addEventListener('click', function () {
      server.hidden = !server.hidden;
      sys.setAttribute('aria-expanded', server.hidden ? 'false' : 'true');
    });
  }
});
