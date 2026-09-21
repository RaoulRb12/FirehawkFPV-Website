/* ==========================================================================
   Firehawk FPV — Steam store link UTM tagging
   Tags every Steam store link so Steamworks "UTM Analytics" shows which
   inbound campaign led to the click:
     utm_source   = website                       (always)
     utm_medium   = how the visitor reached the site (google_ads, youtube.com, direct…)
     utm_campaign = the inbound utm_campaign, else the same value as utm_medium
     utm_content  = <page>_<placement>            (index_hero, support_nav, …)
   - Nothing is stored on the device (no cookies / localStorage), so this needs
     no consent: the landing attribution is carried between pages on internal
     links as fh_ch / fh_cp query parameters instead.
   - The store URL path is left untouched — the GTM Google Ads conversion
     trigger matches "Click URL contains <store URL>", which still holds.
   ========================================================================== */
(function () {
  var STORE_PREFIX = 'https://store.steampowered.com/app/3365170';

  function clean(v) {
    return String(v || '').toLowerCase().replace(/[^a-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  // ---- How did this visitor arrive? ---------------------------------------
  var q = new URLSearchParams(location.search);
  var channel = clean(q.get('fh_ch'));   // carried over from an earlier page this visit
  var campaign = clean(q.get('fh_cp'));

  if (!channel) {
    var refHost = hostOf(document.referrer);
    if (refHost === location.hostname.replace(/^www\./, '')) refHost = '';
    if (q.get('utm_source')) channel = clean(q.get('utm_source'));
    else if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) channel = 'google_ads';
    else if (q.get('fbclid')) channel = 'facebook';
    else if (q.get('ttclid')) channel = 'tiktok';
    else if (refHost) channel = clean(refHost);
    else channel = 'direct';
    campaign = clean(q.get('utm_campaign')) || channel;
  }
  if (!campaign) campaign = channel;

  var page = clean((location.pathname.split('/').pop() || 'index').replace(/\.html$/, '')) || 'index';

  function placementOf(a) {
    if (a.closest('nav')) return 'nav';
    if (a.closest('footer')) return 'footer';
    var s = a.closest('section');
    if (s) return clean(s.id || (s.className || '').split(' ')[0]) || 'body';
    return 'body';
  }

  function tagLinks() {
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var href = a.getAttribute('href');

      if (href.indexOf(STORE_PREFIX) === 0) {
        var u = new URL(href);
        u.searchParams.set('utm_source', 'website');
        u.searchParams.set('utm_medium', channel);
        u.searchParams.set('utm_campaign', campaign);
        u.searchParams.set('utm_content', page + '_' + placementOf(a));
        a.setAttribute('href', u.toString());
        continue;
      }

      // Internal page links: carry the landing attribution forward. Direct
      // visits carry nothing, so ordinary browsing keeps clean URLs.
      if (channel === 'direct' || /^(#|mailto:|tel:|javascript:)/i.test(href)) continue;
      var t;
      try { t = new URL(href, location.href); } catch (e) { continue; }
      if (t.origin !== location.origin) continue;
      if (t.pathname === location.pathname && t.hash) continue; // same-page anchor
      t.searchParams.set('fh_ch', channel);
      t.searchParams.set('fh_cp', campaign);
      a.setAttribute('href', t.toString());
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tagLinks);
  else tagLinks();
})();
