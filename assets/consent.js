(function () {
  'use strict';
  var cfg = document.documentElement.dataset;
  var GTM_ID = cfg.gtm || '';
  var CLARITY_ID = cfg.clarity || '';
  // Optional data-ga: the Google Analytics property id(s) the Tag Manager container loads, comma separated
  // (e.g. G-XXXXXXXXXX). Only ids starting with G- are used. Without it withdrawal still stops Clarity.
  var GA_IDS = (cfg.ga || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x.indexOf('G-') === 0; });
  var PRIVACY_URL = cfg.privacy || '/privacy/';
  var TEXT = 'We use cookies to understand how this site is used (Google Analytics and Microsoft Clarity). Accept?';
  var KEY = 'site-consent';
  var VERSION = 1;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  function readChoice() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === VERSION && (s.choice === 'granted' || s.choice === 'denied')) return s.choice;
    } catch (e) { /* storage unavailable or malformed */ }
    return null;
  }
  function saveChoice(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({ choice: choice, v: VERSION })); } catch (e) { /* ignore */ }
  }

  var stored = readChoice();
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });

  // Consent Mode "basic": Google Tag Manager loads only after the visitor accepts,
  // now or on an earlier visit, so nothing reaches Google before that.
  var gtmLoaded = false;
  function loadGtm() {
    if (gtmLoaded || !GTM_ID) return;
    gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var gtm = document.createElement('script');
    gtm.async = true;
    gtm.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    document.head.appendChild(gtm);
  }

  var clarityLoaded = false;
  function loadClarity() {
    if (clarityLoaded || !CLARITY_ID) return;
    clarityLoaded = true;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(i);
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
  }

  function apply(choice) {
    if (choice === 'granted') {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      loadGtm();
      loadClarity();
      if (CLARITY_ID && typeof window.clarity === 'function') {
        window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      }
    } else {
      gtag('consent', 'update', { analytics_storage: 'denied' });
      if (clarityLoaded && typeof window.clarity === 'function') window.clarity('consent', false);
    }
  }

  if (stored === 'granted') apply('granted');

  // Withdrawal: remove first-party analytics cookies for this host and its parent domains.
  function clearAnalyticsCookies() {
    var names = ['_ga', '_gid', '_gat', '_clck', '_clsk'];
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].replace(/^\s+/, '');
      if ((n.indexOf('_ga_') === 0 || n.indexOf('_gat_') === 0) && names.indexOf(n) < 0) names.push(n);
    });
    var parts = location.hostname.split('.');
    var domains = [null];
    for (var i = 0; i <= parts.length - 2; i++) domains.push(parts.slice(i).join('.'));
    try { sessionStorage.removeItem('_cltk'); } catch (e) { /* storage unavailable */ }
    names.forEach(function (n) {
      domains.forEach(function (d) {
        document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/' +
          (d ? '; domain=' + d : '');
      });
    });
  }
  // The scripts are already running in this page and cannot be unloaded. Stop them first, so neither can
  // send a last ping or flush on the way out, then clear what they set and reload without them.
  function withdraw() {
    GA_IDS.forEach(function (id) { window['ga-disable-' + id] = true; });
    if (clarityLoaded && typeof window.clarity === 'function') {
      try { window.clarity('stop'); } catch (e) { /* ignore */ }
    }
    apply('denied');
    clearAnalyticsCookies();
    window.location.reload();
  }

  var banner = null;
  var acceptBtn = null;
  var opener = null;
  function close() {
    // Closing removes the focused button: hand the keyboard back to the link that opened the banner, or to the page.
    var back = banner && banner.contains(document.activeElement) ? opener || document.getElementById('content') : null;
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
    acceptBtn = null;
    opener = null;
    if (back && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }
  function choose(choice) {
    var was = stored;
    stored = choice;
    saveChoice(choice);
    close();
    if (was === 'granted' && choice === 'denied') { withdraw(); return; }
    // Every Decline clears the analytics cookies, not only one after an Accept here: another host name of the same
    // site (www and the apex) keeps its own choice but shares these cookies.
    if (choice === 'denied') clearAnalyticsCookies();
    apply(choice);
  }
  function button(label, kind, choice) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'consent-btn consent-btn--' + kind;
    b.textContent = label;
    b.addEventListener('click', function () { choose(choice); });
    return b;
  }
  function show(focus) {
    if (!GTM_ID && !CLARITY_ID) return;
    // Already open: "Cookie settings" moves the keyboard into it instead of doing nothing.
    if (banner) { if (focus && acceptBtn) acceptBtn.focus(); return; }
    banner = document.createElement('div');
    banner.className = 'consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Cookie consent');
    var p = document.createElement('p');
    p.className = 'consent-text';
    p.textContent = TEXT + ' ';
    if (PRIVACY_URL) {
      var a = document.createElement('a');
      a.className = 'consent-link';
      a.href = PRIVACY_URL;
      a.textContent = 'Privacy';
      p.appendChild(a);
    }
    var actions = document.createElement('div');
    actions.className = 'consent-actions';
    var accept = button('Accept', 'accept', 'granted');
    acceptBtn = accept;
    actions.appendChild(accept);
    actions.appendChild(button('Decline', 'decline', 'denied'));
    banner.appendChild(p);
    banner.appendChild(actions);
    document.body.appendChild(banner);
    if (focus) accept.focus();
  }

  // A choice made in another tab applies here too.
  function syncFromStorage() {
    var next = readChoice();
    var was = stored;
    if (next === was) return;
    stored = next;
    if (was === 'granted' && next !== 'granted') { withdraw(); return; }
    if (next) { close(); if (next === 'denied') clearAnalyticsCookies(); apply(next); } else show(false);
  }
  window.addEventListener('storage', function (e) {
    if (e.key === null || e.key === KEY) syncFromStorage();
  });
  // Pages restored from the back-forward cache never receive the storage event.
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) syncFromStorage();
  });

  function init() {
    if (!stored) show(false);
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('[data-egg]')) { window.location.href = 'https://ameyaholdingsllc.com'; return; }
      var el = t && t.closest ? t.closest('[data-consent-open]') : null;
      if (!el) return;
      e.preventDefault();
      opener = el;
      show(true);
    });
  }
  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init);
})();
