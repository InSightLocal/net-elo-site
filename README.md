# Site Net Élo — net-elo.fr

Site vitrine statique de **Net Élo (Élodie Massin E.I.)**, publié via GitHub Pages depuis le dépôt `InSightLocal/net-elo-site` sur `main`.

## Contenu

Pages principales : `index.html`, `aide-menagere.html`, `vitres.html`, `sap.html`, `secteur-intervention.html`, `a-propos.html`, `faq.html`, `contact.html`.

Pages de transparence : `mentions-legales.html`, `confidentialite.html`, `cookies.html`, `404.html`. Sitemap des pages principales et du blog ; la page 404 est exclue de l'index.

## Interface, contact et confidentialité

- Menu mobile accessible avec ouverture par bouton et fermeture par touche Échap.
- Formulaire de devis sur `contact.html` : transmet la demande après un clic explicite via Formspark à net.elo@icloud.com ; copie locale et contact par e-mail/téléphone en secours. Offre gratuite de 250 demandes au total (sans renouvellement automatique), domaine autorisé net-elo.fr, filtre antispam et champ piège. Vérifier le quota régulièrement ; ne pas acheter de crédits sans accord. Supprimer manuellement les demandes Formspark au plus tard 90 jours après leur réception ; supprimer les e-mails et exports locaux au plus tard 90 jours après clôture, hors justificatifs nécessaires. Vérifier régulièrement les échéances. Le workflow `formspark-retention.yml` est désactivé : l’API de lecture a renvoyé `upgrade_required`. Ne pas le réactiver sans accès API valide et test en lecture seule réussi, ni changer d’offre sans accord.
- Google Analytics 4 est chargé **uniquement après consentement** (script `site.js` / identifiant `site-config.js`). Les préférences sont accessibles via `cookies.html`. Ne pas installer de nouveaux traceurs sans revoir les informations RGPD.
- Bandeau mobile appel/devis conservé.
- Tarifs indiqués à titre commercial selon devis : 25 €/h en régulier jusqu’au 31 décembre 2026, puis 26 €/h dès le 1er janvier 2027 ; 28 €/h en ponctuel à Clermont et alentours proches ; 30 €/h hors secteur proche lorsque l’intervention est réalisable ; majoration de 5 €/h les jours fériés ; lavage de vitres minimum 50 € sur devis. Crédit d’impôt SAP 50 % **sous conditions** ; avance immédiate Urssaf proposée à titre facultatif, sous réserve d’éligibilité et d’activation.

## Performances

- Logo et photographies de prestations : fichiers WebP déjà présents à la racine.
- Accueil : `hero-interieur.webp` (ordinateur) et `hero-interieur-mobile.webp` (mobile), stockés directement dans le dépôt.
- Source distante retirée du CSS.
- `width` / `height` sur les images pour limiter les décalages.
- Ne pas annoncer de score PageSpeed ou Core Web Vitals sans mesure externe.

## Vérification et publication

La GitHub Action `.github/workflows/quality.yml` vérifie la syntaxe JS et lance `scripts/site_check.py` sur les liens, titres, images, canoniques, sitemap, données structurées et invariants de sécurité du site statique. PHP/Composer/vendor et plusieurs constructions JavaScript dangereuses sont explicitement interdits.

Une modification du contenu doit être contrôlée dans l'action **pages build and deployment**. Le sitemap et les dates `lastmod` doivent être mis à jour pour les changements significatifs. `.github/workflows/indexnow.yml` informe IndexNow des pages modifiées, mais l'indexation effective n'est jamais garantie.

Les anciens générateurs SEO et d’assets ont été supprimés. Le dépôt conserve les automatisations de validation qualité/sécurité et d’IndexNow, ainsi que le workflow de rétention Formspark actuellement désactivé.

## Données à vérifier par l'exploitante

- Les conditions particulières de devis, le statut SAP, la validité de la couverture géographique et les informations fiscales doivent correspondre à la pratique réelle.
- Le médiateur mentionné est la Société de la Médiation Professionnelle – Alteritae (coordonnées reprises du choix antérieurement communiqué et vérifiées sur son site officiel).
- Adresse physique complète de domiciliation non publiée ici afin de ne pas divulguer une adresse privée sans décision expresse ; contrôler les obligations des mentions légales.


## Blog Net Élo

Le blog utilise les pages statiques dans `blog/`, publiées sur le domaine existant à l’adresse `/blog/`. Il reprend la navigation, le logo, les préférences de cookies et les styles de Net Élo. Aucun CMS ou service supplémentaire n’est requis.

1. Partir d’un article de `blog/` et choisir un nouveau nom de fichier descriptif. Adapter le titre, la description, l’URL canonique, les métadonnées sociales, les dates et le JSON-LD.
2. Ajouter la carte dans `blog/index.html` et mettre à jour le sitemap (y compris la date de modification de l’accueil du blog) et, si utile, `llms.txt`. Modifier `dateModified` et `lastmod` uniquement pour des changements significatifs.
3. Vérifier les liens et sources, les textes alternatifs des illustrations, le menu mobile et le lien de devis. Lancer `python3 scripts/site_check.py` et `node --check site.js` avant mise en ligne.
4. Après le déploiement GitHub Pages, contrôler les URLs canoniques sur net-elo.fr. Ne pas confondre soumission et indexation. Pour revenir en arrière, annuler le commit de publication sans réécrire l’historique.

## Données structurées

Le JSON-LD est intégré directement dans les pages pertinentes : identité de l’entreprise et du site sur l’accueil, services sur leurs pages respectives, Élodie sur la page À propos, FAQ sur les pages qui affichent leurs réponses. Les identifiants `@id` relient les entités. Le fichier JSON-LD global redondant a été retiré ; le contrôle qualité compare les offres et les identités publiées dans les pages. Ajouter uniquement des URL de profils individuels authentiques à `sameAs` ; ne pas utiliser de pages de résultats génériques ou de liens non confirmés. Lors d’une évolution tarifaire, mettre à jour le contenu visible, les offres JSON-LD, `llms.txt` et les assertions tarifaires du contrôle qualité.


## Sécurité du site statique

- Le site public fonctionne sans backend, base de données ni proxy externe : aucun identifiant privé ne doit être ajouté au dépôt. Le fichier public IndexNow et l'identifiant de mesure GA4 ne sont pas des mots de passe et sont nécessaires à leurs intégrations respectives.
- Chaque page applique une politique CSP par balise meta, limitée aux ressources locales et aux endpoints nécessaires à la mesure d’audience consentie. La page Contact seule autorise l’envoi HTTPS vers submit-form.com ; les autres pages gardent la CSP inchangée. Le retrait du consentement bloque immédiatement GA4 et supprime ses cookies de première partie identifiés lorsque le navigateur le permet.
- GitHub Pages : conserver le domaine personnalisé `net-elo.fr` et activer l’option Enforce HTTPS. Une CSP dans une balise meta ne permet pas de définir les en-têtes HTTP HSTS, X-Frame-Options ni la directive frame-ancestors ; ne pas simuler ces protections avec des fichiers de configuration destinés à un autre hébergeur.
- Le contrôle qualité s’exécute sur tous les pushs de main et les pull requests. Ne jamais déposer de dossiers de gestion, sauvegardes client, secrets, exports privés ou fichiers d’environnement dans ce dépôt public. Les secrets éventuellement publiés dans un ancien commit doivent être révoqués ; la suppression du fichier courant ne purge pas l’historique.
