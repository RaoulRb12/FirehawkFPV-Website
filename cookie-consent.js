/* ==========================================================================
   Firehawk FPV — cookie consent (UK PECR / UK GDPR)
   - Nothing non-essential runs until the visitor chooses. Google Tag Manager
     (which loads Google Analytics + Google Ads measurement) is only injected
     after consent for at least one optional category.
   - "Reject all" is as easy and as prominent as "Accept all".
   - Choices are stored in localStorage for 12 months, then asked again.
   - Google Consent Mode v2 signals are set so tags honour the categories.
   - A footer link with class "cc-open" re-opens the banner at any time.
   - Region gate: the banner is only shown where opt-in consent is required
     (UK, EEA, Switzerland), judged from the device timezone — no location
     lookup, no extra request. Everywhere else the tags run immediately and the
     footer link still lets anyone opt out.
   - The browser's Global Privacy Control signal is honoured as "reject all".
   ========================================================================== */
(function () {
  var GTM_ID = 'GTM-NJ7WKGR6';
  var KEY = 'fh_cookie_consent';
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // 12 months
  var POLICY_URL = 'privacy.html#website';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  // Default: everything optional denied, before any Google script exists.
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
    security_storage: 'granted',
    wait_for_update: 500
  });

  function readConsent() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      if (!v || typeof v.ts !== 'number') return null;
      if (Date.now() - v.ts > MAX_AGE_MS) return null; // expired: ask again
      return { analytics: !!v.analytics, ads: !!v.ads };
    } catch (e) { return null; }
  }
  function writeConsent(c) {
    try { localStorage.setItem(KEY, JSON.stringify({ analytics: !!c.analytics, ads: !!c.ads, ts: Date.now() })); } catch (e) {}
  }

  var gtmLoaded = false;
  function loadGtm() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(s);
  }

  // Best-effort removal of Google cookies when consent is withdrawn.
  function clearGoogleCookies() {
    var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); });
    var host = location.hostname;
    var domains = [host, '.' + host];
    var parts = host.split('.');
    if (parts.length > 2) domains.push('.' + parts.slice(-2).join('.'));
    names.forEach(function (n) {
      if (/^(_ga|_gid|_gat|_gcl|_gac|__gads|__gpi|_dc_gtm)/.test(n)) {
        domains.forEach(function (d) {
          document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + d;
        });
        document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      }
    });
  }

  function applyConsent(c) {
    gtag('consent', 'update', {
      analytics_storage: c.analytics ? 'granted' : 'denied',
      ad_storage: c.ads ? 'granted' : 'denied',
      ad_user_data: c.ads ? 'granted' : 'denied',
      ad_personalization: c.ads ? 'granted' : 'denied'
    });
    if (c.analytics || c.ads) loadGtm();
    else clearGoogleCookies();
  }

  // ---- Region gate -------------------------------------------------------
  // Timezones used in the UK, EEA and Switzerland (plus EU outermost regions).
  // Over-inclusive on purpose: a few non-EU "Europe/" zones also get the banner,
  // which is harmless. Unknown or missing timezone => ask, the safe default.
  var CONSENT_ZONE_PREFIXES = ['Europe/'];
  var CONSENT_ZONES = {
    'Atlantic/Canary': 1, 'Atlantic/Madeira': 1, 'Atlantic/Azores': 1, 'Atlantic/Faroe': 1,
    'Atlantic/Faeroe': 1, 'Atlantic/Reykjavik': 1, 'Atlantic/Jan_Mayen': 1, 'Arctic/Longyearbyen': 1,
    'Asia/Nicosia': 1, 'Asia/Famagusta': 1,
    'America/Guadeloupe': 1, 'America/Martinique': 1, 'America/Cayenne': 1, 'America/Marigot': 1,
    'America/St_Barthelemy': 1, 'Indian/Reunion': 1, 'Indian/Mayotte': 1,
    'GB': 1, 'GB-Eire': 1, 'Eire': 1, 'Portugal': 1, 'Poland': 1, 'Iceland': 1, 'WET': 1, 'CET': 1, 'MET': 1, 'EET': 1
  };
  function deviceTimeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  }
  function needsConsent() {
    var tz = deviceTimeZone();
    if (!tz) return true;
    if (CONSENT_ZONES[tz]) return true;
    for (var i = 0; i < CONSENT_ZONE_PREFIXES.length; i++) {
      if (tz.indexOf(CONSENT_ZONE_PREFIXES[i]) === 0) return true;
    }
    // "UTC", "Etc/*", "GMT" etc. tell us nothing about location: ask.
    if (/^(UTC|GMT|Etc\/|Universal|Zulu)/.test(tz)) return true;
    return false;
  }
  function globalPrivacyControl() {
    try { return navigator.globalPrivacyControl === true; } catch (e) { return false; }
  }

  var gpc = globalPrivacyControl();
  var askFirst = needsConsent();

  // ---- Banner ------------------------------------------------------------
  var banner = null;

  function buildBanner() {
    if (banner) return banner;
    banner = document.createElement('div');
    banner.className = 'cc-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('tabindex', '-1');
    banner.setAttribute('aria-labelledby', 'cc-title');
    banner.setAttribute('aria-describedby', 'cc-desc');
    banner.innerHTML =
      '<div class="cc-inner">' +
        '<div class="cc-text">' +
          '<p class="cc-title" id="cc-title">Cookies on firehawkfpv.com</p>' +
          '<p class="cc-desc" id="cc-desc">We use optional cookies to see how the site is used (analytics) and whether our ads lead people to the Steam page (advertising measurement). None of them run until you choose. Essential cookies are not used. <a href="' + POLICY_URL + '">Read our privacy policy</a>.</p>' +
        '</div>' +
        '<div class="cc-options" hidden>' +
          '<label class="cc-option cc-option--locked"><input type="checkbox" checked disabled> <span><strong>Essential</strong><small>Remembering your cookie choice. Stored on your device only.</small></span></label>' +
          '<label class="cc-option"><input type="checkbox" id="cc-analytics"> <span><strong>Analytics</strong><small>Google Analytics — pages viewed, how you arrived, device type.</small></span></label>' +
          '<label class="cc-option"><input type="checkbox" id="cc-ads"> <span><strong>Advertising measurement</strong><small>Google Ads conversion tracking — whether an ad click led to Steam.</small></span></label>' +
        '</div>' +
        '<div class="cc-actions">' +
          '<button type="button" class="cc-btn cc-btn--choice" data-cc="accept">Accept all</button>' +
          '<button type="button" class="cc-btn cc-btn--choice" data-cc="reject">Reject all</button>' +
          '<button type="button" class="cc-btn cc-btn--choice" data-cc="save" hidden>Save choices</button>' +
          '<button type="button" class="cc-link" data-cc="manage">Manage choices</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(banner);

    banner.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cc]');
      if (!btn) return;
      var action = btn.getAttribute('data-cc');
      if (action === 'accept') finish({ analytics: true, ads: true });
      else if (action === 'reject') finish({ analytics: false, ads: false });
      else if (action === 'manage') showOptions();
      else if (action === 'save') finish({
        analytics: banner.querySelector('#cc-analytics').checked,
        ads: banner.querySelector('#cc-ads').checked
      });
    });
    return banner;
  }

  function showOptions() {
    var opts = banner.querySelector('.cc-options');
    opts.hidden = false;
    banner.querySelector('[data-cc="save"]').hidden = false;
    banner.querySelector('[data-cc="manage"]').hidden = true;
    // Prefill with the choice in force: the saved one, or (outside consent
    // regions, with no GPC signal) the implied "on" state the tags are running under.
    var current = readConsent() || (!askFirst && !gpc ? { analytics: true, ads: true } : { analytics: false, ads: false });
    banner.querySelector('#cc-analytics').checked = current.analytics;
    banner.querySelector('#cc-ads').checked = current.ads;
    banner.querySelector('#cc-analytics').focus();
  }

  function openBanner(withOptions) {
    buildBanner();
    banner.classList.add('cc-banner--visible');
    if (withOptions) showOptions();
    else banner.focus(); // land keyboard users on the dialog, not on either button
  }

  function closeBanner() {
    if (banner) banner.classList.remove('cc-banner--visible');
  }

  function finish(c) {
    writeConsent(c);
    applyConsent(c);
    closeBanner();
  }

  // ---- Boot --------------------------------------------------------------
  var stored = readConsent();
  var showBanner = false;

  if (stored) {
    applyConsent(stored);                     // any region: an explicit choice always wins
  } else if (gpc) {
    applyConsent({ analytics: false, ads: false }); // browser says "do not track/sell": treat as reject
  } else if (askFirst) {
    showBanner = true;                        // UK / EEA / CH: nothing runs until they choose
  } else {
    applyConsent({ analytics: true, ads: true }); // elsewhere: run immediately, no banner (footer link opts out)
  }

  function onReady() {
    if (showBanner) openBanner(false);
    // "Cookie settings" links (footer) re-open the banner with the options shown.
    document.addEventListener('click', function (e) {
      var a = e.target.closest('.cc-open');
      if (!a) return;
      e.preventDefault();
      openBanner(true);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();

  // Expose for debugging / tests.
  window.FirehawkCookieConsent = {
    open: function () { openBanner(true); },
    read: readConsent,
    timeZone: deviceTimeZone(),
    consentRequired: askFirst,
    gpc: gpc
  };
})();
