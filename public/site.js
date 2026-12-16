// Shared site chrome — injects:
//   1. Theme (light/dark) + early-init.
//   2. Favicon, manifest, og:image (so we don't have to repeat in every HTML).
//   3. The footer (owner, contact, related EU project).
//   4. A JSON-LD <SoftwareApplication> block per tool page (SEO).
//   5. A "Related tools" block at the bottom of each tool page.
//   6. Recently-used tracking (per slug, in localStorage).
//   7. Site-wide tool search.

(function () {
  // ---------------- Theme (light / dark) ----------------
  var THEME_KEY = 'utilitytools.theme';
  function getStoredTheme() {
    try { return localStorage.getItem(THEME_KEY); } catch (_) { return null; }
  }
  function applyTheme(t) {
    if (t === 'dark') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', 'light');
    var btn = document.querySelector('.theme-toggle');
    if (btn) {
      var isLight = t !== 'dark';
      btn.textContent = isLight ? '🌙' : '☀';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('title', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    }
  }
  applyTheme(getStoredTheme() === 'dark' ? 'dark' : 'light');

  function injectThemeToggle() {
    var btn = document.querySelector('.theme-toggle');
    if (btn && btn.dataset.bound) return;
    if (!btn) {
      var nav = document.querySelector('.topnav nav') || document.querySelector('.topnav');
      if (!nav) return;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-toggle';
      nav.appendChild(btn);
    }
    btn.dataset.bound = '1';
    btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
      applyTheme(next);
    });
    applyTheme(getStoredTheme() === 'dark' ? 'dark' : 'light');
  }
  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) applyTheme(e.newValue === 'dark' ? 'dark' : 'light');
  });

  // ---------------- Favicon / manifest / og:image ----------------
  (function injectHeadTags() {
    var head = document.head;
    function ensure(sel, build) {
      if (document.querySelector(sel)) return;
      head.appendChild(build());
    }
    ensure('link[rel="icon"]', function () {
      var l = document.createElement('link');
      l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = '/favicon.svg';
      return l;
    });
    ensure('link[rel="apple-touch-icon"]', function () {
      var l = document.createElement('link');
      l.rel = 'apple-touch-icon'; l.href = '/favicon.svg';
      return l;
    });
    ensure('link[rel="manifest"]', function () {
      var l = document.createElement('link');
      l.rel = 'manifest'; l.href = '/site.webmanifest';
      return l;
    });
    ensure('meta[name="theme-color"][media*="light"]', function () {
      var m = document.createElement('meta');
      m.name = 'theme-color'; m.media = '(prefers-color-scheme: light)'; m.content = '#ffffff';
      return m;
    });
    ensure('meta[name="theme-color"]:not([media])', function () {
      var m = document.createElement('meta');
      m.name = 'theme-color'; m.content = '#0a0e1a';
      return m;
    });
    ensure('meta[property="og:image"]', function () {
      var m = document.createElement('meta');
      m.setAttribute('property', 'og:image'); m.content = 'https://utilitytools.eu/og-image.svg';
      return m;
    });
    ensure('meta[property="og:site_name"]', function () {
      var m = document.createElement('meta');
      m.setAttribute('property', 'og:site_name'); m.content = 'UtilityTools.eu';
      return m;
    });
  })();

  // ---------------- Future banner placements ----------------
  (function injectBannerSlots() {
    if (document.querySelector('.banner-slot-top')) return;
    var main = document.querySelector('main');
    if (!main) return;

    var top = document.createElement('aside');
    top.className = 'banner-slot banner-slot-top';
    top.setAttribute('aria-label', 'Top banner placeholder');
    top.innerHTML = '<span>Banner space</span>';
    main.parentNode.insertBefore(top, main);

    ['left', 'right'].forEach(function (side) {
      var rail = document.createElement('aside');
      rail.className = 'banner-slot banner-slot-side banner-slot-' + side;
      rail.setAttribute('aria-label', side + ' side banner placeholder');
      rail.innerHTML = '<span>Banner<br>space</span>';
      document.body.appendChild(rail);
    });
  })();

  // ---------------- Page classification ----------------
  var path = (location.pathname || '/').toLowerCase().replace(/\/$/, '');
  var contentPaths = ['/about', '/privacy', '/terms', '/disclaimer', '/contact'];
  var isHome = path === '' || path === '/';
  var isContent = isHome || path.indexOf('/blog') === 0 || contentPaths.indexOf(path) !== -1;
  var isToolPage = !isContent;
  if (isToolPage) document.body.classList.add('tool-page');
  var currentSlug = isToolPage ? path.replace(/^\//, '').split('/')[0] : null;

  var toolsRequest;
  function getTools() {
    if (!toolsRequest) {
      toolsRequest = fetch('/api/tools').then(function (response) {
        if (!response.ok) throw new Error('Could not load tools');
        return response.json();
      }).then(function (data) {
        if (!data || !Array.isArray(data.tools)) throw new Error('Invalid tools response');
        return data.tools;
      }).catch(function (error) {
        toolsRequest = null;
        throw error;
      });
    }
    return toolsRequest;
  }

  // ---------------- Site-wide tool search ----------------
  (function injectToolSearch() {
    var nav = document.querySelector('.topnav');
    if (!nav) return;
    var form = document.createElement('form');
    form.className = 'nav-search';
    form.action = '/';
    form.method = 'get';
    form.setAttribute('role', 'search');
    form.setAttribute('aria-label', 'Search all tools');
    form.innerHTML = '<label class="visually-hidden" for="navToolSearch">Search all tools</label>'
      + '<input id="navToolSearch" name="q" type="search" placeholder="Search all tools" autocomplete="off"'
      + ' role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="navSearchResults">'
      + '<button type="submit">Search</button>'
      + '<ul id="navSearchResults" class="nav-search-results" role="listbox" aria-label="Tool suggestions" hidden></ul>'
      + '<span class="visually-hidden" role="status" aria-live="polite"></span>';
    nav.appendChild(form);

    var input = form.querySelector('input');
    var results = form.querySelector('ul');
    var status = form.querySelector('[role="status"]');
    var tools = null;
    var active = -1;
    var failed = false;

    function close() {
      results.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    }
    function render() {
      var query = input.value.trim().toLowerCase();
      close();
      results.textContent = '';
      status.textContent = '';
      if (!query || document.activeElement !== input) return;
      if (failed || !tools) {
        var message = document.createElement('li');
        message.className = 'nav-search-message';
        message.textContent = failed ? 'Suggestions unavailable. Press Search to view all results.' : 'Loading tools...';
        results.appendChild(message);
        results.hidden = false;
        status.textContent = message.textContent;
        return;
      }
      var terms = query.split(/\s+/);
      var matches = tools.filter(function (tool) {
        var haystack = (tool.name + ' ' + tool.desc + ' ' + tool.tags.join(' ') + ' ' + tool.slug).toLowerCase();
        return terms.every(function (term) { return haystack.indexOf(term) !== -1; });
      }).sort(function (a, b) {
        var aStarts = a.name.toLowerCase().indexOf(query) === 0;
        var bStarts = b.name.toLowerCase().indexOf(query) === 0;
        return Number(bStarts) - Number(aStarts) || a.name.localeCompare(b.name);
      });
      matches.slice(0, 8).forEach(function (tool, index) {
        var item = document.createElement('li');
        var link = document.createElement('a');
        link.id = 'nav-search-option-' + index;
        link.href = '/' + encodeURIComponent(tool.slug);
        link.setAttribute('role', 'option');
        link.setAttribute('aria-selected', 'false');
        link.tabIndex = -1;
        var title = document.createElement('strong');
        title.textContent = tool.name;
        var description = document.createElement('small');
        description.textContent = tool.desc;
        link.appendChild(title);
        link.appendChild(description);
        item.appendChild(link);
        results.appendChild(item);
      });
      if (!matches.length) {
        var empty = document.createElement('li');
        empty.className = 'nav-search-message';
        empty.textContent = 'No matching tools.';
        results.appendChild(empty);
      }
      results.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      status.textContent = matches.length + (matches.length === 1 ? ' tool found.' : ' tools found.') +
        (matches.length > 8 ? ' Press Search to see all results.' : '');
    }
    function load() {
      if (tools) return;
      failed = false;
      render();
      getTools().then(function (items) {
        tools = items;
        render();
      }).catch(function () {
        failed = true;
        render();
      });
    }
    input.addEventListener('focus', function () { load(); render(); });
    input.addEventListener('input', function () { if (!tools && !failed) load(); render(); });
    input.addEventListener('keydown', function (event) {
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.hidden) render();
      var options = results.querySelectorAll('[role="option"]');
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !results.hidden && options.length) {
        event.preventDefault();
        active = event.key === 'ArrowDown'
          ? (active + 1) % options.length
          : (active < 0 ? options.length - 1 : (active - 1 + options.length) % options.length);
        options.forEach(function (option, index) { option.setAttribute('aria-selected', String(index === active)); });
        input.setAttribute('aria-activedescendant', options[active].id);
        options[active].scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter' && active >= 0 && !results.hidden) {
        event.preventDefault();
        location.href = options[active].href;
      } else if (event.key === 'Escape' && !results.hidden) {
        event.preventDefault();
        close();
      }
    });
    results.addEventListener('mousedown', function (event) { event.preventDefault(); });
    input.addEventListener('blur', close);
  })();

  // ---------------- Back-to-tools link (tool pages only) ----------------
  (function injectBackLink() {
    if (!isToolPage) return;
    if (document.querySelector('.back-to-tools')) return;
    var main = document.querySelector('main.container') || document.querySelector('main');
    if (!main) return;
    var a = document.createElement('a');
    a.className = 'back-to-tools';
    a.href = '/';
    a.setAttribute('aria-label', 'Back to all tools');
    a.innerHTML = '<span aria-hidden="true">←</span> Back to all tools';
    main.insertBefore(a, main.firstChild);
  })();

  // ---------------- Track "recently used" ----------------
  (function trackRecent() {
    if (!currentSlug) return;
    try {
      var KEY = 'utilitytools.recent';
      var arr = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(arr)) arr = [];
      arr = arr.filter(function (s) { return s !== currentSlug; });
      arr.unshift(currentSlug);
      arr = arr.slice(0, 8);
      localStorage.setItem(KEY, JSON.stringify(arr));
    } catch (_) {}
  })();

  injectThemeToggle();

  // ---------------- Per-tool SEO + Related tools ----------------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function renderRelatedTools(tools, current) {
    if (!current || !Array.isArray(tools)) return;
    if (document.querySelector('.related-tools') || document.querySelector('.tool-guide')) return;
    var related = tools
      .filter(function (x) {
        if (x.slug === current.slug) return false;
        return x.tags.some(function (tag) { return current.tags.indexOf(tag) !== -1; });
      })
      .sort(function () { return Math.random() - 0.5; })
      .slice(0, 6);
    if (!related.length) return;
    var main = document.querySelector('main.container') || document.querySelector('main');
    if (!main) return;
    var sec = document.createElement('section');
    sec.className = 'related-tools';
    sec.innerHTML = '<h3>You might also like</h3><div class="related-grid">'
      + related.map(function (r) {
          return '<a href="/' + r.slug + '"><strong>' + escapeHtml(r.name) + '</strong><span>' + escapeHtml(r.desc) + '</span></a>';
        }).join('')
      + '</div>';
    main.appendChild(sec);
  }
  if (isToolPage && currentSlug) {
    getTools().then(function (tools) {
      var t = tools.find(function (x) { return x.slug === currentSlug; });
      if (!t) return;
      if (!document.querySelector('script[type="application/ld+json"][data-tool]')) {
        var ld = document.createElement('script');
        ld.type = 'application/ld+json';
        ld.setAttribute('data-tool', t.slug);
        ld.textContent = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          'name': t.name,
          'description': t.desc,
          'applicationCategory': 'UtilityApplication',
          'operatingSystem': 'Any (browser)',
          'url': 'https://utilitytools.eu/' + t.slug,
          'isAccessibleForFree': true,
          'browserRequirements': 'Requires JavaScript. Requires HTML5.',
          'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR' },
          'publisher': { '@type': 'Organization', 'name': 'UtilityTools.eu', 'url': 'https://utilitytools.eu/' }
        });
        document.head.appendChild(ld);
      }
      if (!document.querySelector('meta[name="description"]')) {
        var md = document.createElement('meta');
        md.name = 'description'; md.content = t.desc;
        document.head.appendChild(md);
      }
      renderRelatedTools(tools, t);
    }).catch(function () { /* offline - silent */ });
  }

  injectThemeToggle();

  // ---------------- Footer ----------------
  if (!document.querySelector('footer.site-footer')) {
    var footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `
    <div class="footer-inner">
      <div>
        <h4>UtilityTools.eu</h4>
        <p>A free European alternative for everyday online utilities. No analytics tracking, no accounts, and browser-first tools with clear privacy notes.</p>
        <p>Privately owned by <a class="inline" href="https://www.linkedin.com/in/nugzari/" rel="noopener" target="_blank">Nugzar Guliashvili</a>.</p>
      </div>
      <div>
        <h4>Tools</h4>
        <a href="/json">JSON Formatter</a>
        <a href="/password">Password Generator</a>
        <a href="/cv">CV Maker</a>
        <a href="/budget">Budget Calculator</a>
      </div>
      <div>
        <h4>Site</h4>
        <a href="/">All tools</a>
        <a href="/blog">Blog</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
      </div>
      <div>
        <h4>Related EU project</h4>
        <a href="https://secureeu.eu" rel="noopener" target="_blank" title="Secure file transfer — European alternative to WeTransfer">SecureEU.eu — EU file transfer</a>
      </div>
      <div>
        <h4>Advertise &amp; contact</h4>
        <p>Banner space may be offered as traffic grows — no tracking, ever.</p>
        <a href="mailto:itsnugzar@gmail.com">itsnugzar@gmail.com</a>
      </div>
      <div>
        <h4>Legal</h4>
        <a href="/disclaimer">Disclaimer</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; ${new Date().getFullYear()} UtilityTools.eu &middot; Made in the EU 🇪🇺</span>
      <span>Hosted on DigitalOcean · Frankfurt 🇩🇪 · No analytics tracking</span>
    </div>`;
    document.body.appendChild(footer);
  }
})();