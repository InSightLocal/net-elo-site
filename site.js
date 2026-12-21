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
  const readConsent = () => { try { return localStorage.getItem(STORAGE_KEY); } catch { return null; } };
  const saveConsent = (value) => { try { localStorage.setItem(STORAGE_KEY, value); } catch { /* navigateur privé */ } };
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
    if (analyticsLoaded || !measurementId) return;
    window[disableKey] = false;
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
  const saved = readConsent();
  if (saved === 'accepted') { hideBanner(); loadAnalytics(); }
  else { stopAnalytics(); if (saved === 'refused') hideBanner(); else showBanner(); }
  // Respecter également un refus effectué dans un autre onglet ouvert.
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY && event.newValue !== 'accepted') {
      stopAnalytics();
      if (analyticsLoaded) window.location.reload();
      else if (event.newValue === 'refused') hideBanner();
      else showBanner();
    }
  });

  // Préparation locale. Seul un choix explicite ouvre la messagerie.
  const form = document.getElementById('devis-form');
  if (!form) return;
  const prestation = document.getElementById('devis-prestation');
  if (prestation && !prestation.value) {
    const source = new URLSearchParams(location.search).get('prestation');
    if (source === 'menage') prestation.value = 'Ménage à préciser';
    if (source === 'vitres') prestation.value = 'Lavage de vitres';
  }
  const status = document.getElementById('devis-status');
  const preview = document.getElementById('devis-preview');
  const previewText = document.getElementById('devis-preview-text');
  const gmail = document.getElementById('devis-gmail');
  const mailto = document.getElementById('devis-mailto');
  const recipient = form.action.slice('mailto:'.length);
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
    .filter(field => field.willValidate);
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
    if (validity.valueMissing) return field.tagName === 'SELECT'
      ? 'Choisissez une prestation.' : 'Ce champ est obligatoire.';
    if (validity.typeMismatch && field.type === 'email')
      return 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.';
    if (validity.tooShort) return 'Ajoutez quelques précisions (au moins 10 caractères).';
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
    if (status) status.textContent = 'Vérifiez les champs signalés pour préparer votre demande.';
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
  const prepare = () => {
    if (!checkFields()) return null;
    const message = buildMessage();
    previewText.value = message.full;
    preview.hidden = false;
    return message;
  };
  const openMailApp = message => {
    status.textContent = 'Si le message est vide, utilisez « Copier ma demande ».';
    window.location.href = form.action + '?subject=' + encodeURIComponent(message.subject)
      + '&body=' + encodeURIComponent(message.body.replace(/\n/g, '\r\n'));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = prepare();
    if (!message) return;
    // L’ancienne page peut encore être en cache sans les deux boutons.
    if (!gmail || !mailto) return openMailApp(message);
    status.textContent = 'Choisissez votre messagerie, puis vérifiez le message avant de l’envoyer.';
    gmail.focus({preventScroll:true});
    gmail.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
  });
  gmail?.addEventListener('click', () => {
    const message = prepare();
    if (!message) return;
    // Le gestionnaire mailto de ChromeOS peut perdre les champs du brouillon.
    const url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(recipient)
      + '&su=' + encodeURIComponent(message.subject) + '&body=' + encodeURIComponent(message.body);
    status.textContent = 'Vérifiez votre brouillon dans Gmail. Si rien ne s’ouvre, copiez votre demande.';
    window.open(url, '_blank', 'noopener,noreferrer');
  });
  mailto?.addEventListener('click', () => {
    const message = prepare();
    if (message) openMailApp(message);
  });
  document.getElementById('devis-copy')?.addEventListener('click', async () => {
    const message = prepare();
    if (!message) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard not available');
      await navigator.clipboard.writeText(message.full);
      if (!preview.hidden) status.textContent = 'Demande copiée. Collez le texte dans votre messagerie et vérifiez le destinataire et l’objet.';
    } catch {
      if (preview.hidden) return;
      previewText.focus();
      previewText.select();
      status.textContent = 'Copiez le texte sélectionné et collez-le dans votre messagerie.';
    }
  });
})();
