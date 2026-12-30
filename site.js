(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const menuButton = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-navigation');
  const closeMenu = () => {
    nav?.classList.remove('is-open');
    menuButton?.setAttribute('aria-expanded', 'false');
  };
  menuButton?.addEventListener('click', () => {
    const willOpen = menuButton.getAttribute('aria-expanded') !== 'true';
    nav?.classList.toggle('is-open', willOpen);
    menuButton.setAttribute('aria-expanded', String(willOpen));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
      closeMenu(); menuButton.focus();
    }
  });
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('focusin', (e) => {
    if (menuButton && nav && !menuButton.contains(e.target) && !nav.contains(e.target)) closeMenu();
  });
  document.addEventListener('click', (e) => {
    if (menuButton && nav && !menuButton.contains(e.target) && !nav.contains(e.target)) closeMenu();
  });
  const desktop = window.matchMedia('(min-width: 1151px)');
  const resetMenu = (event) => { if (event.matches) closeMenu(); };
  if (desktop.addEventListener) desktop.addEventListener('change', resetMenu);
  else desktop.addListener?.(resetMenu);

  const STORAGE_KEY = 'netelo_cookie_consent';
  const cfg = window.NET_ELO_CONFIG || {};
  const measurementId = /^G-[A-Z0-9]+$/.test(cfg.gaMeasurementId || '') ? cfg.gaMeasurementId : null;
  const disableKey = measurementId ? 'ga-disable-' + measurementId : null;
  const stopAnalytics = () => {
    if (!disableKey) return;
    window[disableKey] = true;
    // Supprimer seulement les cookies GA de ce site (hôte et domaine racine).
    try {
      const analyticsCookies = new Set(['_ga', '_ga_' + measurementId.slice(2)]);
      document.cookie.split(';').forEach(part => {
        const name = part.split('=')[0].trim();
        if (!analyticsCookies.has(name)) return;
        document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax';
        if (location.hostname === 'net-elo.fr' || location.hostname === 'www.net-elo.fr') {
          document.cookie = name + '=; Max-Age=0; Path=/; Domain=net-elo.fr; SameSite=Lax; Secure';
        }
      });
    } catch { /* le navigateur peut bloquer les cookies */ }
  };
  const banner = document.getElementById('cookie-banner');
  let analyticsLoaded = false;
  let cookieTrigger = null;
  // Six mois calendaires depuis le choix, sans prolongation à chaque visite.
  const expiryFor = timestamp => {
    const date = new Date(timestamp);
    const day = date.getDate();
    date.setMonth(date.getMonth() + 7, 0);
    date.setDate(Math.min(day, date.getDate()));
    return date.getTime();
  };
  let consentTimer;
  let sessionChoice = null;
  const readConsent = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const record = JSON.parse(raw);
      const now = Date.now();
      if (['accepted', 'refused'].includes(record?.value) &&
          Number.isSafeInteger(record.chosenAt) && record.chosenAt <= now &&
          Number.isSafeInteger(record.expiresAt) && record.expiresAt > now &&
          record.expiresAt <= record.chosenAt + 185 * 86400000) return record;
    } catch { /* Ancien format sans date ou stockage indisponible. */ }
    return null;
  };
  const saveConsent = value => {
    const chosenAt = Date.now();
    const record = { value, chosenAt, expiresAt: expiryFor(chosenAt) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      sessionChoice = null;
    } catch { sessionChoice = record; }
    activeChoice = value + ':' + chosenAt;
    scheduleExpiry(record);
  };
  const showBanner = () => {
    if (!banner) return;
    banner.hidden = false;
    document.body.classList.add('cookie-open');
  };
  const hideBanner = () => {
    if (banner) banner.hidden = true;
    document.body.classList.remove('cookie-open');
  };
  const loadAnalytics = () => {
    if (!measurementId) return;
    window[disableKey] = false;
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId);
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
  };
  const choice = (value) => {
    const wasLoaded = analyticsLoaded;
    const keyboardChoice = document.activeElement?.matches(':focus-visible');
    saveConsent(value); hideBanner();
    const status = document.getElementById('cookie-choice-status');
    if (status) status.textContent = value === 'accepted' ? 'Mesure d’audience acceptée.' : 'Mesure d’audience refusée.';
    if (value === 'accepted') loadAnalytics();
    else stopAnalytics();
    // Si un script d'audience a déjà été chargé, recharge la page pour appliquer le refus.
    if (value === 'refused' && wasLoaded) window.location.reload();
    else if (keyboardChoice) (cookieTrigger || document.getElementById('contenu'))?.focus();
    cookieTrigger = null;
  };
  document.getElementById('cookie-accept')?.addEventListener('click', () => choice('accepted'));
  document.getElementById('cookie-refuse')?.addEventListener('click', () => choice('refused'));
  document.querySelectorAll('[data-cookie-settings]').forEach(button => {
    button.addEventListener('click', () => {
      cookieTrigger = button;
      showBanner();
      document.getElementById('cookie-refuse')?.focus();
    });
  });
  // Les minuteurs du navigateur sont limités à environ 24 jours.
  function scheduleExpiry(record) {
    clearTimeout(consentTimer);
    if (record) consentTimer = setTimeout(syncConsent,
      Math.max(0, Math.min(record.expiresAt - Date.now(), 2147483647)));
  }
  let activeChoice;
  function syncConsent() {
    if (sessionChoice && sessionChoice.expiresAt <= Date.now()) sessionChoice = null;
    const record = sessionChoice || readConsent();
    if (!record) {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* Stockage bloqué. */ }
    }
    scheduleExpiry(record);
    const key = record ? record.value + ':' + record.chosenAt : null;
    if (activeChoice === key) return;
    activeChoice = key;
    const status = document.getElementById('cookie-choice-status');
    if (status) status.textContent = !record ? '' :
      (record.value === 'accepted' ? 'Mesure d’audience acceptée.' : 'Mesure d’audience refusée.');
    if (record) hideBanner();
    else showBanner();
    if (record?.value === 'accepted') loadAnalytics();
    else stopAnalytics();
  }
  syncConsent();
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) {
      sessionChoice = null;
      syncConsent();
    }
  });
  window.addEventListener('pageshow', syncConsent);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncConsent();
  });

  // Simulateur local : aucune requête, stockage ou collecte depuis ce bloc.
  const simulator = document.getElementById('simulateur');
  if (simulator) {
    const hours = document.getElementById('sim-hours');
    const service = document.getElementById('sim-service');
    const zone = document.getElementById('sim-zone');
    const period = document.getElementById('sim-period');
    const holiday = document.getElementById('sim-holiday');
    const money = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
    const dateParis = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris',
      year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const date = Object.fromEntries(dateParis.map(part => [part.type, part.value]));
    if (Number(date.year) >= 2027) {
      period.value = '2027';
      period.querySelector('option[value="2026"]').remove();
    } else period.value = '2026';
    const updateEstimate = () => {
      const rate = (zone.value === 'hors' ? 30 : service.value === 'ponctuel' ? 28 :
        period.value === '2026' ? 25 : 26) + (holiday.checked ? 5 : 0);
      const gross = Number(hours.value) * rate;
      document.getElementById('sim-rate').textContent = money.format(rate) + ' / h';
      const duration = document.getElementById('sim-duration');
      if (duration) duration.textContent = 'Durée : ' + Number(hours.value) + ' heures';
      document.getElementById('sim-gross').textContent = money.format(gross);
      document.getElementById('sim-net').textContent = money.format(gross / 2);
      const quoteLink = document.getElementById('sim-quote');
      quoteLink.href = '/contact.html?prestation=' + (service.value === 'ponctuel' ? 'ponctuel' : 'regulier') + '#formulaire-devis';
      quoteLink.textContent = service.value === 'ponctuel' ? 'Demander un devis ménage ponctuel' : 'Demander un devis ménage régulier';
    };
    [hours, service, zone, period, holiday].forEach(field => field.addEventListener('change', updateEstimate));
    updateEstimate();
    simulator.hidden = false;
  }

  // Envoi explicite vers Formspark. La copie locale reste disponible en secours.
  const form = document.getElementById('devis-form');
  if (!form) return;
  const prestation = document.getElementById('devis-prestation');
  if (prestation && !prestation.value) {
    const source = new URLSearchParams(location.search).get('prestation');
    if (source === 'menage') prestation.value = 'Ménage à préciser';
    if (source === 'vitres') prestation.value = 'Lavage de vitres';
    if (source === 'regulier') prestation.value = 'Ménage régulier';
    if (source === 'ponctuel') prestation.value = 'Ménage ponctuel';
  }
  const status = document.getElementById('devis-status');
  const preview = document.getElementById('devis-preview');
  const previewText = document.getElementById('devis-preview-text');
  const recipient = 'net.elo@icloud.com';
  const submitButton = form.querySelector('button[type=submit]');
  const copyButton = document.getElementById('devis-copy');
  let sending = false;
  const buildMessage = () => {
    const data = new FormData(form);
    const val = name => String(data.get(name) || '').trim();
    const rows = [
      ['Nom', val('nom')], ['E-mail', val('email')],
      ['Commune', val('commune')], ['Téléphone', val('telephone')],
      ['Prestation', val('prestation')], ['Fréquence ou volume', val('frequence')],
      ['Détails', val('message')]
    ];
    const subject = 'Demande de devis Net Élo — ' + val('prestation');
    const body = 'Bonjour Élodie,\n\nJe vous contacte pour une demande de devis.\n\n'
      + rows.map(([k,v]) => k + ' : ' + (v || 'Non précisé')).join('\n')
      + '\n\nCordialement,\n' + val('nom');
    const full = 'Destinataire : ' + recipient + '\nObjet : ' + subject + '\n\n' + body;
    return { subject, body, full };
  };
  // Conserver la validation HTML si le JavaScript est désactivé.
  const fields = Array.from(form.querySelectorAll('input, select, textarea'))
    .filter(field => field.willValidate && !field.hidden);
  form.noValidate = true;
  const clearError = field => {
    const id = field.id + '-error';
    document.getElementById(id)?.remove();
    field.removeAttribute('aria-invalid');
    const ids = (field.getAttribute('aria-describedby') || '').split(/\s+/)
      .filter(token => token && token !== id);
    if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
    else field.removeAttribute('aria-describedby');
  };
  const errorFor = field => {
    const validity = field.validity;
    if (validity.valueMissing || (field.required && !field.value.trim())) return field.tagName === 'SELECT'
      ? 'Choisissez une prestation.' : 'Ce champ est obligatoire.';
    if (validity.typeMismatch && field.type === 'email')
      return 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.';
    if (validity.tooShort || (field.id === 'devis-message' && field.value.trim().length < 10)) return 'Ajoutez quelques précisions (au moins 10 caractères).';
    return validity.valid ? '' : 'Vérifiez la valeur saisie dans ce champ.';
  };
  const checkFields = () => {
    let first = null;
    fields.forEach(field => {
      clearError(field);
      const message = errorFor(field);
      if (!message) return;
      const error = document.createElement('p');
      error.className = 'quote-error';
      error.id = field.id + '-error';
      error.textContent = message;
      field.after(error);
      field.setAttribute('aria-invalid', 'true');
      const current = field.getAttribute('aria-describedby');
      field.setAttribute('aria-describedby', current ? current + ' ' + error.id : error.id);
      if (!first) first = field;
    });
    if (!first) return true;
    if (status) status.textContent = 'Vérifiez les champs signalés avant d’envoyer votre demande.';
    first.focus({preventScroll:true});
    first.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
    return false;
  };
  fields.forEach(field => {
    const onEdit = () => {
      if (!errorFor(field)) clearError(field);
      preview.hidden = true;
      previewText.value = '';
      status.textContent = '';
    };
    field.addEventListener('input', onEdit);
    field.addEventListener('change', onEdit);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || !checkFields()) return;
    const data = new FormData(form);
    const payload = {};
    for (const key of ['nom', 'email', 'commune', 'telephone', 'prestation', 'frequence', 'message', '_honeypot']) {
      payload[key] = String(data.get(key) || '').trim();
    }
    payload._language = 'fr';
    payload._email = { subject: 'Nouvelle demande de devis Net Élo' };
    sending = true;
    submitButton.disabled = true;
    copyButton.disabled = true;
    fields.forEach(field => { field.disabled = true; });
    preview.hidden = true;
    status.textContent = 'Envoi de votre demande en cours…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error'
      });
      if (response.status === 402 || response.status === 403) {
        status.textContent = 'La demande n’a pas été acceptée. Vous pouvez la copier et l’envoyer par e-mail ou appeler Élodie.';
        return;
      }
      if (response.status !== 200 || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Envoi non confirmé');
      }
      const result = await response.json();
      if (!result || result.message !== payload.message) throw new Error('Envoi non confirmé');
      form.reset();
      previewText.value = '';
      status.textContent = 'Merci ! Votre demande a bien été transmise. Élodie pourra vous répondre à l’adresse indiquée.';
    } catch {
      status.textContent = 'Impossible de confirmer la transmission. Votre saisie est conservée. Avant de renvoyer votre demande, contactez-moi par téléphone ou par e-mail pour éviter un doublon.';
    } finally {
      clearTimeout(timeout);
      sending = false;
      fields.forEach(field => { field.disabled = false; });
      submitButton.disabled = false;
      copyButton.disabled = false;
      status.focus();
    }
  });
  copyButton?.addEventListener('click', async () => {
    if (!checkFields()) return;
    const { full } = buildMessage();
    previewText.value = full;
    preview.hidden = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard not available');
      await navigator.clipboard.writeText(full);
      if (!preview.hidden) status.textContent = 'Demande copiée. Collez le texte dans votre messagerie et vérifiez le destinataire et l’objet.';
    } catch {
      if (preview.hidden) return;
      previewText.focus();
      previewText.select();
      status.textContent = 'Copiez le texte sélectionné et collez-le dans votre messagerie.';
    }
  });
})();
