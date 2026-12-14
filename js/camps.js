/* Biblical Justice: renders updates, tracker, archive, Knowledge Base and the homepage preview
   from data/camps-updates.json. Static site; no build step. */
(function () {
  'use strict';
  var CAMP = { 'abolition': 'Abolition', 'pro-life': 'Pro-Life', 'pro-choice': 'Pro-Choice', 'cross-camp': 'Cross-camp' };
  var TYPE = { 'legislation': 'Legislation', 'litigation': 'Court case', 'ballot': 'Ballot measure', 'rally': 'Rally / event', 'campaign': 'Campaign', 'statement': 'Statement' };
  var PAGE = 12;
  var TOPICS = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ok(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function fmt(d) {
    if (!d) return '—';
    var m;
    if ((m = /^(\d{4})-(\d{4})$/.exec(d))) return m[1] + '–' + m[2];
    if ((m = /^(\d{4})-(\d{2})$/.exec(d))) return MONTHS[+m[2] - 1] + ' ' + m[1];
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d))) return MONTHS[+m[2] - 1].slice(0, 3) + ' ' + (+m[3]) + ', ' + m[1];
    if (/^\d{4}$/.test(d)) return d;
    return d;
  }
  function sortKey(d) {
    if (/^\d{4}-\d{4}$/.test(d)) return d.slice(5) + '-12-31';
    if (/^\d{4}-\d{2}$/.test(d)) return d + '-15';
    if (/^\d{4}$/.test(d)) return d + '-07-01';
    return d;
  }
  function ext(src) {
    var u = ok(src && src.url);
    return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(src.name) + '<span class="visually-hidden"> (external site, opens in a new tab)</span></a>' : esc(src && src.name);
  }
  function kbLinks(it) {
    if (!it.topics || !it.topics.length) return '<a class="kb-link" href="knowledge-base.html">Learn more in the Knowledge Base →</a>';
    return it.topics.map(function (t) { return '<a class="kb-link" href="knowledge-base.html#' + esc(t) + '">Knowledge Base: ' + esc(TOPICS[t] || t) + ' →</a>'; }).join('');
  }
  function card(it) {
    var src = (it.sources || []).map(ext).join(' ');
    return '<article class="item" id="item-' + esc(it.id) + '">' +
      '<div class="meta"><span class="badge camp-' + esc(it.camp) + '">' + esc(CAMP[it.camp] || it.camp) + '</span>' +
      '<span class="badge type">' + esc(TYPE[it.type] || it.type) + '</span>' +
      (it.verification === 'attributed' ? '<span class="badge flag">Attributed</span>' : '') +
      '<time datetime="' + esc(it.date) + '">' + esc(fmt(it.date)) + '</time><span>· ' + esc(it.jurisdiction) + '</span></div>' +
      '<h3>' + esc(it.title) + '</h3><p>' + esc(it.summary) + '</p>' +
      (it.attribution ? '<p class="note">' + esc(it.attribution) + '</p>' : '') +
      '<div class="foot"><span class="sources">Source: ' + src + '</span>' + kbLinks(it) + '</div></article>';
  }
  function byDateDesc(a, b) { return sortKey(b.date).localeCompare(sortKey(a.date)); }
  function set(sel, html) { var el = document.querySelector(sel); if (el) el.innerHTML = html; }
  function published(D) { return (D.items || []).filter(function (i) { return i.publish && i.verification !== 'unverified'; }); }

  fetch('data/camps-updates.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (D) {
    ((D.knowledge_base && D.knowledge_base.topics) || []).forEach(function (t) { TOPICS[t.slug] = t.title; });
    var live = published(D);
    var digests = D.digests || [];
    var params = new URLSearchParams(location.search);
    var wanted = params.get('digest');
    var digest = digests.filter(function (d) { return d.id === wanted; })[0] || digests.filter(function (d) { return d.id === D.latest_digest; })[0] || digests[0];

    // Homepage preview
    var prev = document.querySelector('[data-week-preview]');
    if (prev) {
      var latest = digests.filter(function (d) { return d.id === D.latest_digest; })[0];
      var feat = live.filter(function (i) { return i.digest_id === D.latest_digest && i.featured; }).slice(0, 3);
      prev.innerHTML = '<p class="preview-label">This week · ' + esc(latest ? latest.title.replace(/^Week of /, '') : '') + '</p>' +
        '<div class="item-grid">' + feat.map(card).join('') + '</div>' +
        '<div class="week-preview-foot"><a href="updates.html">See all updates →</a><a href="tracker.html">Bill Tracker →</a><a href="knowledge-base.html">Knowledge Base →</a></div>';
    }

    // Weekly digest page
    if (document.querySelector('[data-digest-title]') && digest) {
      document.title = digest.title + ' — Updates — Biblical Justice';
      set('[data-digest-title]', esc(digest.title));
      set('[data-digest-kind]', digest.kind === 'baseline' ? 'Updates · Baseline Digest' : 'Updates · Weekly Digest');
      set('[data-overview]', '<p>' + esc(digest.overview) + '</p>');
      var wk = live.filter(function (i) { return i.digest_id === digest.id; });
      var feat2 = wk.filter(function (i) { return i.featured; });
      var featSection = document.querySelector('[data-featured-section]');
      if (feat2.length) set('[data-featured]', feat2.map(card).join(''));
      else if (featSection) featSection.hidden = true;
      ['abolition', 'pro-life', 'pro-choice'].forEach(function (c) {
        var rows = wk.filter(function (i) { return i.camp === c && !i.featured; }).sort(byDateDesc);
        set('[data-camp-col="' + c + '"]', rows.map(card).join('') || '<p class="noscript-note">No additional items in this digest.</p>');
      });
      var cross = wk.filter(function (i) { return i.camp === 'cross-camp'; }).sort(byDateDesc);
      set('[data-cross]', cross.map(card).join('') || '<p class="noscript-note">No cross-camp items in this digest.</p>');
      if (digest.kind === 'baseline') {
        document.querySelectorAll('[data-latest-only]').forEach(function (el) { el.hidden = true; });
      }
      var others = digests.filter(function (d) { return d.id !== digest.id; });
      set('[data-other-digests]', others.map(function (d) { return '<a href="updates.html?digest=' + esc(d.id) + '">' + esc(d.title) + ' →</a>'; }).join(' '));
    }
    set('[data-numbers]', (D.key_numbers || []).map(function (n) { return '<div class="num"><div class="v">' + esc(n.value) + '</div><div class="l">' + esc(n.label) + '</div><div class="a">' + esc(n.attribution) + ' · ' + ext(n.source) + '</div></div>'; }).join(''));
    set('[data-watch]', (D.watch_list || []).map(function (w) { return '<li><span class="d">' + esc(w.date_label) + '</span><span>' + esc(w.item) + ' · ' + ext(w.source) + '</span></li>'; }).join(''));

    // Filterable feed
    var feed = document.querySelector('[data-feed]');
    if (feed) {
      var state = { camp: 'all', type: 'all', digest: params.get('digest') && document.querySelector('[data-digest-select]') ? params.get('digest') : 'all', topic: params.get('topic') || 'all' };
      var shown = PAGE;
      var sel = document.querySelector('[data-digest-select]');
      if (sel) {
        sel.innerHTML = '<option value="all">All digests</option>' + digests.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.title) + '</option>'; }).join('');
        sel.value = state.digest;
        sel.addEventListener('change', function () { state.digest = sel.value; shown = PAGE; draw(); });
      }
      var tsel = document.querySelector('[data-topic-select]');
      if (tsel) {
        tsel.innerHTML = '<option value="all">All topics</option>' + Object.keys(TOPICS).map(function (k) { return '<option value="' + esc(k) + '">' + esc(TOPICS[k]) + '</option>'; }).join('');
        if (!TOPICS[state.topic]) state.topic = 'all';
        tsel.value = state.topic;
        tsel.addEventListener('change', function () { state.topic = tsel.value; shown = PAGE; draw(); });
      }
      var draw = function () {
        var rows = live.filter(function (i) {
          return (state.camp === 'all' || i.camp === state.camp) && (state.type === 'all' || i.type === state.type) &&
            (state.digest === 'all' || i.digest_id === state.digest) && (state.topic === 'all' || (i.topics || []).indexOf(state.topic) >= 0);
        }).sort(byDateDesc);
        feed.innerHTML = rows.slice(0, shown).map(card).join('') || '<p class="noscript-note">No updates match these filters.</p>';
        var c = document.querySelector('[data-count]');
        if (c) c.textContent = 'Showing ' + Math.min(shown, rows.length) + ' of ' + rows.length + ' update' + (rows.length === 1 ? '' : 's');
        var more = document.querySelector('[data-more]');
        if (more) more.hidden = shown >= rows.length;
        document.querySelectorAll('[data-filter]').forEach(function (g) {
          var k = g.getAttribute('data-filter');
          g.querySelectorAll('button[data-val]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-val') === state[k] ? 'true' : 'false'); });
        });
      };
      document.querySelectorAll('[data-filter]').forEach(function (g) {
        g.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-val]'); if (!b) return;
          state[g.getAttribute('data-filter')] = b.getAttribute('data-val'); shown = PAGE; draw();
        });
      });
      var moreBtn = document.querySelector('[data-more]');
      if (moreBtn) moreBtn.addEventListener('click', function () { shown += PAGE; draw(); });
      draw();
    }

    // Tracker
    var tb = document.querySelector('[data-tracker]');
    if (tb) {
      var tstate = 'all';
      var tdraw = function () {
        var rows = (D.tracker || []).filter(function (t) { return tstate === 'all' || t.alignment === tstate; });
        tb.innerHTML = rows.map(function (t) {
          return '<tr><td><strong>' + esc(t.bill) + '</strong><br><span class="noscript-note">' + esc(t.name) + '</span></td><td>' + esc(t.jurisdiction) + '</td>' +
            '<td><span class="badge camp-' + esc(t.alignment) + '">' + esc(CAMP[t.alignment]) + '</span></td><td><span class="stage">' + esc(t.stage) + '</span></td>' +
            '<td>' + esc(t.status) + '</td><td>' + esc(fmt(t.last_action_date)) + '</td><td>' + ext(t.source) + '</td></tr>';
        }).join('');
        var c = document.querySelector('[data-tracker-count]'); if (c) c.textContent = rows.length + ' bills, resolutions and measures shown';
      };
      document.querySelectorAll('[data-tfilter] button[data-val]').forEach(function (b) {
        b.addEventListener('click', function () {
          tstate = b.getAttribute('data-val');
          document.querySelectorAll('[data-tfilter] button[data-val]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          tdraw();
        });
      });
      tdraw();
    }

    // Archive
    set('[data-archive]', digests.map(function (d) {
      var n = live.filter(function (i) { return i.digest_id === d.id; }).length;
      return '<article class="digest"><div class="meta"><span class="badge type">' + esc(d.kind === 'baseline' ? 'Baseline' : 'Weekly') + '</span><span>' + esc(fmt(d.period_start)) + ' – ' + esc(fmt(d.period_end)) + '</span></div>' +
        '<h2>' + esc(d.title) + '</h2><p>' + esc(d.overview) + '</p><div class="links"><span>' + n + ' updates</span><a href="updates.html?digest=' + esc(d.id) + '">Read this digest →</a><a href="updates.html?digest=' + esc(d.id) + '#feed">Browse its updates →</a></div></article>';
    }).join(''));

    // Knowledge Base topic counts
    document.querySelectorAll('[data-kb-topic]').forEach(function (el) {
      var slug = el.getAttribute('data-kb-topic');
      var n = live.filter(function (i) { return (i.topics || []).indexOf(slug) >= 0; }).length;
      var r = el.querySelector('[data-related]');
      if (r) r.innerHTML = n ? 'Related updates: ' + n + ' · <a href="updates.html?topic=' + esc(slug) + '#feed">see in Updates</a>' : 'Related updates will be linked here as they are added.';
    });
  }).catch(function () {
    document.querySelectorAll('[data-overview],[data-feed],[data-tracker],[data-archive],[data-week-preview]').forEach(function (e) {
      e.innerHTML = '<p class="noscript-note">Updates could not be loaded right now. Please try again later.</p>';
    });
  });
})();
