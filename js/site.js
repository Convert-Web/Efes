/* =====================================================================
   RESTAURANT EFES · Moteur du site
   Diaporama, rayons, carte, fiche produit, panier, commande WhatsApp
   ou par téléphone, horaires. Aucune dépendance, aucun cookie : le panier reste dans le
   navigateur.
   ===================================================================== */
(function () {
  'use strict';

  const T = window.EFES;
  const F = T.formule || { seul: 'Seul', seulDetail: 'Le plat uniquement', menu: 'En menu', menuDetail: 'frites + boisson', court: 'en menu' };
  const OPTIONS = T.options || {};
  const SUPPS = T.supplements || [];
  const R = T.reglages;
  const apercu = !!R.apercu && !/[?&]essai\b/.test(location.search);
  const parWhatsApp = !!R.whatsapp;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const parId = Object.fromEntries(T.produits.map(p => [p.id, p]));
  const catParId = Object.fromEntries(T.categories.map(c => [c.id, c]));
  const CLE_PANIER = 'efes.panier.v1';
  const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Utilitaires ---------- */
  const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const euros = n => fmt.format(n);
  const arrondi = n => Math.round(n * 100) / 100;
  const prixDe = (p, formule) => arrondi(((formule === 'menu' ? p.menu : p.prix) || 0) / (R.diviseurPrix || 1));
  const echap = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  /* Recherche : « baklavas », « boeuf » ou « brochette agneau » trouvent aussi leur plat */
  const cherchable = s => norm(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
  const motsDe = s => cherchable(s).split(' ').filter(Boolean).map(m => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
  const icone = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const lire = (cle, defaut) => { try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (e) { return defaut; } };
  const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);
  const suivre = nom => { if (window.mesure) window.mesure(nom); };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* navigation privée */ } };

  /* Plats détourés (fond transparent) : assets/img/cut/<cle>-420.webp et -840.webp */
  const DETOUR = {};
  const detourDe = cle => DETOUR[cle] || cle;
  const detourPlat = p => detourDe(p.photo || catParId[p.cat].photo);
  /* Dimensions (version 420 px) de chaque plat détouré, pour réserver la place avant le chargement */
  const DIMS = {"assiette":[420,171],"frites":[414,420],"kebab":[420,225],"pide":[420,420],"sans-photo":[420,419]};
  /* Photos propres à chaque plat (assets/img/plats/<id>-420.webp…) : utilisées en priorité */
  const PLATS = {"agneau":[420,205],"americain":[420,265],"assiette-classique":[420,301],"assiette-mixte":[420,270],"cheese":[420,306],"chicken-curry":[420,218],"coca":[229,420],"kebab":[420,223],"kefta":[420,219],"panini-viande":[420,223],"paprika":[420,202],"pizza-turque":[420,270],"salade-mixte":[420,308],"assiette-cotelettes":[420,299],"assiette-kofte":[420,302],"assiette-adana":[420,286],"assiette-poulet":[420,289],"assiette-agneau":[420,286],"assiette-merguez":[420,310],"assiette-chika":[420,289],"assiette-escalope":[420,305],"assiette-steak":[420,286],"assiette-ailes":[420,286],"ble":[420,229],"baklava":[420,238],"merguez":[420,212],"mixte":[420,295]};
  /* Plats du grand bandeau : une version 1200 px en plus, pour les grands écrans très fins (MacBook, iMac) */
  const GRANDES = new Set(['assiette-mixte', 'kebab', 'pizza-turque']);
  /* Photos de la carte : chacune se charge un écran avant d'arriver sous les yeux, au lieu de toutes à l'ouverture du site */
  const guetteur = 'IntersectionObserver' in window ? new IntersectionObserver(vus => vus.forEach(({ isIntersecting, target: img }) => {
    if (!isIntersecting) return;
    guetteur.unobserve(img);
    img.srcset = img.dataset.srcset; img.src = img.dataset.src;
    img.removeAttribute('data-srcset'); img.removeAttribute('data-src');
  }), { rootMargin: '900px 0px' }) : null;
  const guetterPhotos = racine => {
    if (!guetteur) return;
    guetteur.disconnect();
    $$('img[data-src]', racine).forEach(img => guetteur.observe(img));
  };
  function detour(cle, { alt = '', lazy = true, plusTard = false, cls = '', sizes = '(min-width: 768px) 240px, 45vw' } = {}) {
    const c = detourDe(cle);
    const plat = c.startsWith('p:') ? c.slice(2) : null;
    const base = plat ? `assets/img/plats/${plat}` : `assets/img/cut/${c}`;
    const [w, h] = (plat ? PLATS[plat] : DIMS[c]) || [420, 420];
    const attend = plusTard && guetteur;
    const d = attend ? `src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'/%3E" data-` : '';
    return `<img class="${cls}" ${d}src="${base}-420.webp" ${attend ? 'data-' : ''}srcset="${base}-160.webp 160w, ${base}-420.webp 420w, ${base}-600.webp 600w, ${base}-840.webp 840w${GRANDES.has(plat) ? `, ${base}-1200.webp 1200w` : ''}" sizes="${sizes}" width="${w}" height="${h}" alt="${echap(alt)}"${attend ? ' decoding="async"' : lazy ? ' loading="lazy" decoding="async"' : ''}>`;
  }

  const BADGES = { n1: ['badge-n1', 'N°1 des ventes'], populaire: ['badge-populaire', 'Populaire'], maison: ['badge-maison', 'Signature'], vege: ['badge-vege', 'Végétarien'] };
  const badges = p => (p.tags || []).map(t => BADGES[t] ? `<span class="badge ${BADGES[t][0]}">${BADGES[t][1]}</span>` : '').join('');

  /* ---------- Horaires (heure de Paris) ---------- */
  function maintenantParis() {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
    return { date: d, jour: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
  }
  const enMinutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const enHeure = min => { if (min === 1440) return 'minuit'; const h = Math.floor(min / 60) % 24, m = min % 60; return `${h}h${String(m).padStart(2, '0')}`; };
  const creneaux = jour => (R.horaires[jour] || []).map(([a, b]) => [enMinutes(a), enMinutes(b)]);

  function statut() {
    const { jour, minutes } = maintenantParis();
    for (const [a, b] of creneaux(jour)) if (minutes >= a && minutes < b) return { ouvert: true, fermeA: b };
    for (let i = 0; i < 8; i++) {
      const j = (jour + i) % 7;
      for (const [a] of creneaux(j)) if (i > 0 || a > minutes) return { ouvert: false, jourOffset: i, jour: j, ouvreA: a };
    }
    return { ouvert: false };
  }
  function texteStatut(s) {
    if (s.ouvert) return `Ouvert · jusqu’à ${enHeure(s.fermeA)}`;
    if (s.ouvreA == null) return 'Fermé';
    const quand = s.jourOffset === 0 ? '' : s.jourOffset === 1 ? 'demain ' : JOURS[s.jour].toLowerCase() + ' ';
    return `Fermé · ouvre ${quand}à ${enHeure(s.ouvreA)}`;
  }
  function majStatut() {
    const s = statut();
    $$('[data-statut]').forEach(el => { el.textContent = texteStatut(s); el.classList.toggle('ouvert', s.ouvert); el.classList.toggle('ferme', !s.ouvert); });
    const delai = R.delaiPreparation || 20;
    $$('[data-delai]').forEach(el => { el.textContent = s.ouvert && statutPermetImmediat(s, delai) ? `Prêt en ~${delai} min` : 'Commandez à l’avance'; });
    return s;
  }

  const statutPermetImmediat = (s, delai) => s.ouvert && maintenantParis().minutes + delai <= s.fermeA;

  /* Créneaux de retrait proposés */
  function creneauxRetrait() {
    const s = statut();
    const { jour, minutes } = maintenantParis();
    const pas = 15, delai = R.delaiPreparation || 20;
    const liste = [];
    const ajouterJour = (offset, j, depuis) => {
      for (const [a, b] of creneaux(j)) {
        let t = Math.max(a + delai, depuis + delai);
        t = Math.ceil(t / pas) * pas;
        for (; t <= b; t += pas) {
          const prefixe = offset === 0 ? '' : offset === 1 ? 'Demain ' : JOURS[j] + ' ';
          liste.push(prefixe + enHeure(t));
        }
      }
    };
    // Retrait immédiat possible seulement si la commande est prête avant la fermeture
    const immediat = s.ouvert && minutes + delai <= s.fermeA;
    if (immediat) {
      liste.push(`Dès que possible (vers ${enHeure(Math.ceil((minutes + delai) / 5) * 5)})`);
      ajouterJour(0, jour, minutes + 10);
    } else {
      for (let i = 0; i < 8 && !liste.length; i++) ajouterJour(i, (jour + i) % 7, i === 0 ? minutes : 0);
    }
    liste.differe = !immediat;
    return liste;
  }

  /* ---------- Diaporama du haut ---------- */
  function prixBadge(n) {
    const [e, c] = euros(n).replace(/\s?€/, '').split(',');
    return `${e}<sup>,${c} €</sup>`;
  }
  /* Titre avec la fin mise en valeur en jaune (champ « accent », sinon le dernier mot) */
  function titreDiapo(d) {
    const accent = d.accent && d.titre.endsWith(d.accent) ? d.accent : d.titre.split(' ').pop();
    const debut = d.titre.slice(0, d.titre.length - accent.length).trim();
    return `${debut ? echap(debut) + ' ' : ''}<span class="accent">${echap(accent)}</span>`;
  }
  /* Grand bandeau rouge : la barre jaune du point actif sert de minuteur (fin de l'animation = plat suivant) */
  function rendreDiapos() {
    const diapos = T.diaporama.filter(d => parId[d.id]);
    $('[data-diapos]').innerHTML = diapos.map((d, i) => {
      const p = parId[d.id];
      return `<div class="diapo${i === 0 ? ' active' : ''}" id="diapo-${i}" role="tabpanel" aria-roledescription="diapositive" aria-label="${i + 1} sur ${diapos.length}"${i ? ' aria-hidden="true"' : ''}>
        <div class="diapo-texte">
          <span class="diapo-sur">${echap(d.surtitre)}</span>
          <h2>${titreDiapo(d)}</h2>
          <p>${echap(d.texte)}</p>
          <button class="btn btn-faim btn-hero" type="button" data-plat="${p.id}" data-formule="${d.formule}"${i ? ' tabindex="-1"' : ''}>Commander</button>
        </div>
        <div class="diapo-visuel">
          <span class="soleil" aria-hidden="true"></span>
          ${detour(d.photo || detourPlat(p), { alt: p.nom, lazy: i > 0, sizes: '(min-width: 768px) 560px, 278px' })}
          <div class="badge-prix"><small>${d.formule === 'menu' ? 'Avec frites' : 'Seulement'}</small><strong>${prixBadge(prixDe(p, d.formule))}</strong></div>
        </div>
      </div>`;
    }).join('');
    $('[data-points]').innerHTML = diapos.map((d, i) =>
      `<button type="button" role="tab" aria-controls="diapo-${i}" aria-selected="${i === 0}" aria-label="${echap(d.titre)}" data-point="${i}"></button>`).join('');

    const hero = $('.hero');
    const btnPause = $('[data-pause]');
    let courant = 0;
    let pauseVoulue = mouvementReduit; // choix du visiteur (ou réglage « réduire les animations »)
    let survol = false, focusClavier = false;
    const majLecture = () => {
      hero.classList.toggle('en-pause', pauseVoulue || survol || focusClavier);
      btnPause.setAttribute('aria-label', pauseVoulue ? 'Reprendre le défilement' : 'Mettre en pause le défilement');
      btnPause.innerHTML = icone(pauseVoulue ? 'lecture' : 'pause');
    };
    const aller = i => {
      const avant = courant, sens = i < avant ? -1 : 1;
      courant = (i + diapos.length) % diapos.length;
      if (courant === avant) return;
      /* Le nouveau plat arrive d'un côté, l'ancien repart de l'autre */
      const entre = $('#diapo-' + courant), sort = $('#diapo-' + avant);
      entre.classList.add('pose'); entre.style.setProperty('--cote', sens); void entre.offsetWidth; entre.classList.remove('pose');
      sort.style.setProperty('--cote', -sens);
      $$('.diapo').forEach((el, k) => {
        const actif = k === courant;
        el.classList.toggle('active', actif);
        el.setAttribute('aria-hidden', String(!actif));
        $$('button', el).forEach(b => { b.tabIndex = actif ? 0 : -1; });
      });
      $$('[data-point]').forEach((b, k) => b.setAttribute('aria-selected', String(k === courant)));
    };
    if (diapos.length < 2) { $('.hero-commandes').hidden = true; return; }
    if (mouvementReduit) btnPause.hidden = true;
    $('[data-points]').addEventListener('animationend', e => { if (e.animationName === 'minuteur') aller(courant + 1); });
    $('[data-points]').addEventListener('click', e => { const b = e.target.closest('[data-point]'); if (b) aller(Number(b.dataset.point)); });
    btnPause.addEventListener('click', () => { pauseVoulue = !pauseVoulue; majLecture(); });
    /* Survol à la souris seulement : sur un téléphone, un simple toucher laisserait le défilé en pause */
    hero.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { survol = true; majLecture(); } });
    hero.addEventListener('pointerleave', () => { if (survol) { survol = false; majLecture(); } });
    hero.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { focusClavier = true; majLecture(); } });
    hero.addEventListener('focusout', e => { if (!hero.contains(e.relatedTarget)) { focusClavier = false; majLecture(); } });
    // glisser du doigt
    let depart = null;
    hero.addEventListener('touchstart', e => { depart = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (!depart) return;
      const dx = e.changedTouches[0].clientX - depart[0], dy = e.changedTouches[0].clientY - depart[1]; depart = null;
      /* Un vrai glissé de côté : faire défiler la page ne change pas de plat */
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) aller(courant + (dx < 0 ? 1 : -1));
    });
    hero.addEventListener('touchcancel', () => { depart = null; });
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => hero.classList.toggle('hors-ecran', !e.isIntersecting)).observe(hero);
    majLecture();
  }


  /* ---------- Rayons, filtres et grille de plats ---------- */
  const PAR_PAGE = 12;
  let filtre = 'tout', limite = PAR_PAGE, recherche = '';
  let favoris = new Set(lire('efes.favoris.v1', []).filter(id => parId[id]));

  function rendreRayons() {
    $('[data-rayons]').innerHTML = T.categories.map(c =>
      `<button class="rayon" type="button" role="tab" data-rayon="${c.id}" aria-selected="false">${detour(c.photo, { alt: '', sizes: '(min-width: 768px) 74px, 60px' })}<span>${c.nom}</span></button>`).join('');
    $$('[data-defiler]').forEach(b => b.addEventListener('click', () => {
      const l = $('[data-rayons]'); l.scrollBy({ left: Number(b.dataset.defiler) * l.clientWidth * .7, behavior: mouvementReduit ? 'auto' : 'smooth' });
    }));
    majFleches();
    window.addEventListener('resize', majFleches);
  }
  /* Les flèches n'apparaissent que si tous les rayons ne tiennent pas à l'écran */
  function majFleches() {
    const l = $('[data-rayons]'), tient = l.scrollWidth <= l.clientWidth + 1;
    $$('[data-defiler]').forEach(b => { b.hidden = tient; });
    l.classList.toggle('tient', tient);
  }

  function rendreFiltres() {
    const pilules = T.categories.map(c => [c.id, c.nom]);
    if (favoris.size) pilules.push(['favoris', `<svg class="coeur-mini" aria-hidden="true"><use href="#i-coeur"/></svg>Mes favoris (${favoris.size})`]);
    $('[data-filtres]').innerHTML = pilules.map(([id, nom]) =>
      `<button class="filtre" type="button" role="tab" data-filtre="${id}" aria-selected="${enSections() ? id === rayonActif : id === filtre && !recherche}">${nom}</button>`).join('');
  }

  // Vue « Tout » : un plat de chaque rayon à tour de rôle, pour une grille variée
  const melange = (() => {
    const files = T.categories.map(c => T.produits.filter(p => p.cat === c.id));
    const out = [];
    for (let i = 0; out.length < T.produits.length; i++) files.forEach(f => { if (f[i]) out.push(f[i]); });
    return out;
  })();

  // Plat sans option à choisir : il part directement au panier
  const ajoutDirect = p => !p.menu && !p.choix && !p.base && !p.option && !suppsDe(p).length;
  const suppsDe = p => (catParId[p.cat].supplements ? SUPPS : []);
  const prixSupps = (p, ids) => arrondi((ids || []).reduce((t, id) => t + ((SUPPS.find(x => x.id === id) || {}).prix || 0), 0));

  function cartePlat(p) {
    const fav = favoris.has(p.id);
    const note = p.avis
      ? `<span class="etoiles">${icone('etoile')}</span><span title="% de clients Uber Eats qui recommandent ce plat">${p.avis[0]} % · ${p.avis[1]} avis</span>`
      : badges({ tags: (p.tags || []).slice(0, 1) });
    return `<article class="plat" data-plat-ligne="${p.id}">
      <button class="coeur" type="button" data-favori="${p.id}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${echap(p.nom)}">${icone('coeur')}</button>
      <button class="plat-image" type="button" data-plat="${p.id}" tabindex="-1" aria-hidden="true">${detour(detourPlat(p), { alt: p.nom, plusTard: true, sizes: '(min-width: 1100px) 230px, (min-width: 768px) 210px, 150px' })}</button>
      <div class="plat-note">${note}</div>
      <h3>${echap(p.nom)}</h3>
      <p>${echap(p.desc || catParId[p.cat].accroche)}</p>
      <div class="plat-prix"><strong class="prix">${euros(prixDe(p))}</strong>${p.menu ? `<small class="prix">ou ${euros(prixDe(p, 'menu'))} ${F.court}</small>` : ''}</div>
      <div class="plat-actions">
        <button class="btn-oeil" type="button" data-plat="${p.id}" aria-label="Voir le détail : ${echap(p.nom)}">${icone('oeil')}</button>
        <button class="btn-ajouter" type="button" ${ajoutDirect(p) ? `data-ajout-direct="${p.id}"` : `data-plat="${p.id}"`} aria-label="Ajouter au panier : ${echap(p.nom)}">${icone('sac')}Ajouter</button>
      </div>
    </article>`;
  }

  function platsVisibles() {
    if (recherche) {
      const mots = motsDe(recherche);
      return T.produits.filter(p => {
        const texte = ' ' + cherchable([p.nom, p.desc, catParId[p.cat].nom, ...(p.option === 'boissons' ? OPTIONS.boissons.liste : [])].join(' '));
        /* Un mot court doit être au début d'un mot de la carte : « œuf » ne doit pas trouver « bœuf » */
        return mots.every(m => texte.includes(m.length > 4 ? m : ' ' + m));
      });
    }
    if (filtre === 'favoris') return T.produits.filter(p => favoris.has(p.id));
    if (filtre === 'tout') return melange;
    return T.produits.filter(p => p.cat === filtre);
  }

  /* Sans recherche ni favoris : toute la carte, rayon par rayon, chaque rayon avec son titre */
  let rayonActif = T.categories[0].id;
  const enSections = () => filtre === 'tout' && !recherche;
  function rendreCarte() {
    const plus = $('[data-voir-plus]');
    if (enSections()) {
      $('[data-carte]').innerHTML = T.categories.map(c => {
        const plats = T.produits.filter(p => p.cat === c.id);
        return plats.length ? `<h3 class="rayon-titre" id="rayon-${c.id}" data-section="${c.id}">${echap(c.nom)}</h3>${c.accroche ? `<p class="rayon-accroche">${echap(c.accroche)}</p>` : ''}${plats.map(cartePlat).join('')}` : '';
      }).join('');
      $('[data-vide]').hidden = true;
      plus.hidden = true;
    } else {
      const liste = platsVisibles();
      $('[data-carte]').innerHTML = liste.slice(0, limite).map(cartePlat).join('');
      $('[data-vide]').hidden = liste.length > 0;
      plus.hidden = liste.length <= limite;
      plus.textContent = `Voir plus (${liste.length - Math.min(limite, liste.length)})`;
    }
    guetterPhotos($('[data-carte]'));
    rendreFiltres();
    majRayonActif(true);
  }

  /* Le bouton du rayon qu'on est en train de regarder s'allume tout seul pendant qu'on fait défiler la carte */
  function majRayonActif(force) {
    if (enSections()) {
      const limiteHaut = ($('.filtres').getBoundingClientRect().bottom || 0) + 40;
      let actif = T.categories[0].id;
      $$('[data-section]').forEach(h => { if (h.getBoundingClientRect().top <= limiteHaut) actif = h.dataset.section; });
      if (actif === rayonActif && !force) return;
      rayonActif = actif;
    }
    const choisi = enSections() ? rayonActif : (recherche ? '' : filtre);
    $$('[data-filtre]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.filtre === choisi)));
    $$('[data-rayon]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rayon === choisi)));
    const pilule = $(`[data-filtre="${choisi}"]`), rail = $('[data-filtres]');
    if (pilule && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: pilule.offsetLeft - rail.clientWidth / 2 + pilule.clientWidth / 2, behavior: mouvementReduit ? 'auto' : 'smooth' });
  }
  let rafRayon = 0;
  window.addEventListener('scroll', () => { if (!rafRayon) rafRayon = requestAnimationFrame(() => { rafRayon = 0; majRayonActif(); }); }, { passive: true });

  function choisirFiltre(id, defiler = true) {
    if (id !== 'favoris' && id !== 'tout' && !catParId[id]) return;
    const avant = enSections();
    recherche = ''; limite = PAR_PAGE;
    $('[data-recherche]').value = '';
    if (catParId[id]) {
      /* Un rayon : on descend jusqu'à son titre dans la carte */
      filtre = 'tout';
      if (!avant) rendreCarte();
      rayonActif = id;
      majRayonActif(true);
      const titre = document.getElementById('rayon-' + id);
      if (titre) titre.scrollIntoView({ behavior: mouvementReduit ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    filtre = id;
    rendreCarte();
    if (defiler) $('#carte').scrollIntoView({ behavior: mouvementReduit ? 'auto' : 'smooth', block: 'start' });
  }

  function brancherCarte() {
    const champ = $('[data-recherche]');
    let minuteur;
    champ.addEventListener('input', () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => { recherche = motsDe(champ.value).length ? champ.value.trim() : ''; limite = PAR_PAGE; rendreCarte(); }, 120);
    });
    $('[data-voir-plus]').addEventListener('click', () => { limite += PAR_PAGE; rendreCarte(); });
    $('[data-filtres]').addEventListener('click', e => { const f = e.target.closest('[data-filtre]'); if (f) choisirFiltre(f.dataset.filtre, false); });
    $('[data-carte]').addEventListener('click', e => {
      const c = e.target.closest('[data-favori]');
      if (c) {
        const id = c.dataset.favori;
        if (favoris.has(id)) favoris.delete(id); else favoris.add(id);
        ecrire('efes.favoris.v1', [...favoris]);
        if (filtre === 'favoris') { if (!favoris.size) filtre = 'tout'; rendreCarte(); }
        else {
          const oui = favoris.has(id);
          c.setAttribute('aria-pressed', String(oui));
          c.setAttribute('aria-label', `${oui ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${parId[id].nom}`);
          rendreFiltres();
        }
        return toast(favoris.has(id) ? `Ajouté aux favoris : ${parId[id].nom}` : 'Retiré des favoris');
      }
      const d = e.target.closest('[data-ajout-direct]');
      if (d) {
        const p = parId[d.dataset.ajoutDirect];
        ajouterAuPanier(p.id, { ...ligneVide });
        toast(`Ajouté : ${p.nom}`, { panier: true });
      }
    });
    $('[data-pied-carte]').innerHTML = T.categories.slice(0, 7).map(c => `<li><a href="#carte" data-aller-rayon="${c.id}">${c.nom}</a></li>`).join('');
  }

  /* ---------- Avis, horaires, prix affichés ---------- */
  /* Les plats les mieux notés (au moins 4 avis), 2 par rayon au maximum, hors boissons */
  function rendrePalmares() {
    const parRayon = {};
    const avecAvis = T.produits.some(p => p.avis);
    const liste = avecAvis ? T.produits.filter(p => p.avis && p.avis[1] >= 4 && p.cat !== 'boissons')
      .sort((a, b) => b.avis[0] - a.avis[0] || b.avis[1] - a.avis[1])
      .filter(p => (parRayon[p.cat] = (parRayon[p.cat] || 0) + 1) <= 2)
      .slice(0, 5) : (T.incontournables || []).map(id => parId[id]).filter(Boolean).slice(0, 5);
    $('[data-palmares]').innerHTML = liste.map(p => `<li class="fav">
      <span class="fav-img">${detour(detourPlat(p), { alt: '', sizes: '64px' })}</span>
      <span class="fav-texte">
        <b>${echap(p.nom)}</b>
        <span class="fav-note">${p.avis ? `${icone('etoile')}${p.avis[0]} % recommandé · ${p.avis[1]} avis` : echap(p.desc || '')}</span>
        <span class="fav-prix prix">${euros(prixDe(p))}${p.menu ? ` · ${F.court} ${euros(prixDe(p, 'menu'))}` : ''}</span>
      </span>
      <button class="btn-ajouter" type="button" data-plat="${p.id}" aria-label="Ajouter au panier : ${echap(p.nom)}">${icone('plus')}<span>Ajouter</span></button>
    </li>`).join('');
  }

  function rendreHoraires() {
    const auj = maintenantParis().jour;
    $('[data-horaires] tbody').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(j => {
      const c = creneaux(j);
      const txt = c.length ? c.map(([a, b]) => `${enHeure(a)} – ${enHeure(b)}`).join(' · ') : 'Fermé';
      return `<tr class="${j === auj ? 'aujourdhui' : ''}"><td>${JOURS[j]}${j === auj ? ' (aujourd’hui)' : ''}</td><td>${txt}</td></tr>`;
    }).join('');
    const titres = R.titresRestaurant || [];
    $$('[data-titres]').forEach(el => { el.textContent = titres.join(', '); const bloc = el.closest('.titres'); if (bloc) bloc.hidden = !titres.length; });
  }

  function majPrixAffiches() {
    $$('[data-prix-de]').forEach(el => { const p = parId[el.dataset.prixDe]; if (p) el.textContent = euros(prixDe(p, el.dataset.formulePrix)); });
  }

  /* Bières : liste d'information (servies au restaurant, pas de commande en ligne) */
  function rendreBieres() {
    const bloc = $('[data-bieres-bloc]'); if (!bloc) return;
    const liste = T.bieres || [];
    bloc.hidden = !liste.length;
    bloc.querySelector('[data-bieres]').innerHTML = liste.map(b => `<li><span>${echap(b.nom)}${b.volume ? ` <small>(${echap(b.volume)})</small>` : ''}</span><i aria-hidden="true"></i><b>${euros(b.prix)}</b></li>`).join('');
  }
  rendreBieres();

  /* ---------- Fiche produit ---------- */
  const fiche = $('#fiche');
  const ficheForm = $('[data-fiche-form]');
  let ficheProduit = null;
  const QTE_MAX = 20;

  function ouvrirFiche(id, formule) {
    const p = parId[id]; if (!p) return;
    ficheProduit = p;
    const enMenu = !!p.menu && formule === 'menu';
    ficheForm.innerHTML = `
      <div class="fiche-visuel">
        ${detour(detourPlat(p), { alt: p.nom, lazy: false, sizes: '(min-width: 640px) 390px, 280px' })}
        <button class="rond" type="button" data-fermer-fiche aria-label="Fermer">${icone('fermer')}</button>
      </div>
      <div class="fiche-corps">
        <div>
          <div class="plat-badges">${badges(p)}</div>
          <h2 id="fiche-titre">${echap(p.nom)}</h2>
          ${p.desc ? `<p class="desc">${echap(p.desc)}</p>` : ''}
        </div>
        ${p.menu ? `<fieldset class="champ">
          <legend>Formule</legend>
          <div class="choix-formule">
            <label class="option"><input type="radio" name="formule" value="seul"${enMenu ? '' : ' checked'}><span><b>${F.seul}</b><small>${F.seulDetail}</small><span class="prix">${euros(prixDe(p))}</span></span></label>
            <label class="option"><input type="radio" name="formule" value="menu"${enMenu ? ' checked' : ''}><span><b>${F.menu}</b><small>+ ${euros(arrondi(prixDe(p, 'menu') - prixDe(p)))} : ${F.menuDetail}</small><span class="prix">${euros(prixDe(p, 'menu'))}</span></span></label>
          </div>
        </fieldset>
        ${T.boissonsMenu.length ? `<fieldset class="champ" data-bloc-boisson hidden>
          <legend>Boisson du menu</legend>
          <div class="pastilles-choix">${T.boissonsMenu.map((b, i) => `<label class="option"><input type="radio" name="boisson" value="${echap(b)}"${i === 0 ? ' checked' : ''}><span>${echap(b)}</span></label>`).join('')}</div>
        </fieldset>` : ''}` : ''}
        ${p.option && OPTIONS[p.option] ? blocOption(OPTIONS[p.option]) : ''}
        ${suppsDe(p).length ? `<fieldset class="champ">
          <legend>Suppléments <small>(facultatif)</small></legend>
          <div class="pastilles-choix">${suppsDe(p).map(x => `<label class="option"><input type="checkbox" name="supp" value="${x.id}"><span>${echap(majuscule(x.nom.replace(/^Supplément /, '')))} <small class="prix">+ ${euros(x.prix)}</small></span></label>`).join('')}</div>
        </fieldset>` : ''}
        ${p.base ? `<div class="champ"><label for="f-base">Base de la pizza <small>(obligatoire)</small></label><input class="saisie" id="f-base" name="base" placeholder="Ex. tomate ou crème fraîche" maxlength="60" required aria-describedby="err-base"><p class="erreur" id="err-base" hidden>Indiquez la base de votre pizza.</p></div>` : ''}
        ${p.choix ? `<div class="champ"><label for="f-viandes">${p.choix > 1 ? `Vos ${p.choix} viandes` : 'Votre viande'} <small>(obligatoire)</small></label><input class="saisie" id="f-viandes" name="viandes" placeholder="${p.choix > 1 ? 'Ex. kebab et poulet' : 'Ex. kebab'}" maxlength="90" required aria-describedby="err-viandes"><p class="erreur" id="err-viandes" hidden>${p.choix > 1 ? `Indiquez vos ${p.choix} viandes.` : 'Indiquez votre viande.'}</p></div>` : ''}
        <div class="champ"><label for="f-note">Une précision ? <small>${p.option === 'sauces' ? '(sans oignons, bien cuit…)' : '(facultatif)'}</small></label><textarea class="zone" id="f-note" name="note" maxlength="160" placeholder="${p.option === 'sauces' ? 'Ex. sans oignons, sauce à part' : ''}"></textarea></div>
      </div>
      <div class="fiche-pied">
        <div class="quantite" role="group" aria-label="Quantité">
          <button type="button" data-qte="-1" aria-label="Retirer un">−</button>
          <output name="qte" aria-live="polite">1</output>
          <button type="button" data-qte="1" aria-label="Ajouter un">+</button>
        </div>
        <button class="btn" type="submit"><span>Ajouter</span><span class="prix" data-fiche-total></span></button>
      </div>`;
    majFiche();
    ouvrirDialog(fiche);
  }

  /* Liste de choix de la fiche. Sans « max » : boutons à choix unique (le premier est choisi).
     Avec « max » (ex. sauces) : jusqu'à max choix, rien de choisi d'avance, un bouton « sans »,
     et une phrase sous les boutons qui dit où on en est. */
  const choixMultiple = o => (o && o.max > 1 ? o : null);
  function blocOption(o) {
    if (!choixMultiple(o)) return `<fieldset class="champ">
          <legend>${echap(o.titre)}</legend>
          <div class="pastilles-choix">${o.liste.map((b, i) => `<label class="option"><input type="radio" name="option" value="${echap(b)}"${i === 0 ? ' checked' : ''}><span>${echap(b)}</span></label>`).join('')}</div>
        </fieldset>`;
    return `<fieldset class="champ choix-multiple" data-choix-max="${o.max}" aria-describedby="aide-choix">
          <legend>${echap(o.titre)} <small>(${o.max} maximum)</small></legend>
          <div class="pastilles-choix">${o.liste.map(b => `<label class="option"><input type="checkbox" name="option" value="${echap(b)}"><span>${echap(b)}</span></label>`).join('')}${o.sans ? `<label class="option option-sans"><input type="checkbox" name="option-sans" value="1"><span>${echap(o.sans)}</span></label>` : ''}</div>
          <p class="aide-choix" id="aide-choix" aria-live="polite">${echap((o.aides || {}).zero || '')}</p>
        </fieldset>`;
  }
  function valeurOption(f) {
    const o = OPTIONS[ficheProduit.option];
    if (choixMultiple(o) && f.querySelector('input[name="option-sans"]:checked')) return o.sans;
    return $$('input[name="option"]:checked', f).map(c => c.value).join(', ');
  }
  /* Règle du maximum : un choix de trop est refusé tout de suite, avec une phrase qui dit quoi faire */
  function regleChoix(fs, touche) {
    const o = OPTIONS[ficheProduit.option], aides = o.aides || {};
    const max = Number(fs.dataset.choixMax), sans = $('input[name="option-sans"]', fs), boites = $$('input[name="option"]', fs);
    let trop = false;
    if (touche && touche === sans && sans.checked) boites.forEach(b => { b.checked = false; });
    else if (touche && touche.name === 'option' && touche.checked) {
      if (sans) sans.checked = false;
      if (boites.filter(b => b.checked).length > max) { touche.checked = false; trop = true; }
    }
    const n = boites.filter(b => b.checked).length, sansCoche = !!(sans && sans.checked);
    boites.forEach(b => b.closest('.option').classList.toggle('complet', n >= max && !b.checked));
    if (n || sansCoche) fs.classList.remove('invalide');
    const aide = $('.aide-choix', fs);
    aide.textContent = trop ? aides.trop : sansCoche ? aides.sans : n >= max ? aides.max : n === 1 ? aides.une : aides.zero;
    aide.classList.toggle('alerte', trop);
    return trop;
  }
  /* Avant d'ajouter : un choix multiple demande au moins une réponse (une sauce, ou « sans ») */
  function choixManquant() {
    const fs = $('[data-choix-max]', ficheForm);
    if (!fs || $$('input:checked', fs).length) return null;
    fs.classList.add('invalide');
    const aide = $('.aide-choix', fs);
    aide.textContent = (OPTIONS[ficheProduit.option].aides || {}).oubli || '';
    aide.classList.add('alerte');
    return fs;
  }

  function lireFiche() {
    const f = ficheForm;
    const formule = (f.querySelector('input[name="formule"]:checked') || {}).value || 'seul';
    const val = n => ((f.querySelector(`[name="${n}"]`) || {}).value || '').trim();
    return {
      formule,
      boisson: formule === 'menu' ? (f.querySelector('input[name="boisson"]:checked') || {}).value || '' : '',
      base: val('base'), viandes: val('viandes'), note: val('note'),
      option: valeurOption(f),
      supp: $$('input[name="supp"]:checked', f).map(c => c.value),
      qte: Number(f.querySelector('output[name="qte"]').textContent) || 1,
    };
  }

  function majFiche() {
    const o = lireFiche();
    const bloc = $('[data-bloc-boisson]', ficheForm);
    if (bloc) bloc.hidden = o.formule !== 'menu';
    $('[data-fiche-total]', ficheForm).textContent = euros((prixDe(ficheProduit, o.formule) + prixSupps(ficheProduit, o.supp)) * o.qte);
    $('[data-qte="-1"]', ficheForm).disabled = o.qte <= 1;
    $('[data-qte="1"]', ficheForm).disabled = o.qte >= QTE_MAX;
  }

  ficheForm.addEventListener('change', e => {
    const fs = e.target.closest('[data-choix-max]');
    if (fs) regleChoix(fs, e.target);
    majFiche();
  });
  ficheForm.addEventListener('click', e => {
    const b = e.target.closest('[data-qte]');
    if (b) {
      const out = $('output[name="qte"]', ficheForm);
      out.textContent = Math.min(QTE_MAX, Math.max(1, Number(out.textContent) + Number(b.dataset.qte)));
      majFiche();
    }
    if (e.target.closest('[data-fermer-fiche]')) fermerDialog(fiche);
  });
  /* Affiche ou efface l'erreur d'un champ ; renvoie true si le champ est valide */
  function verifierChamp(champ, valide) {
    if (!champ) return true;
    const msg = document.getElementById(champ.getAttribute('aria-describedby'));
    champ.toggleAttribute('aria-invalid', !valide);
    if (!valide) champ.setAttribute('aria-invalid', 'true');
    if (msg) msg.hidden = valide;
    return valide;
  }
  ficheForm.addEventListener('input', e => {
    if (e.target.matches('[required]') && e.target.value.trim()) verifierChamp(e.target, true);
  });

  ficheForm.addEventListener('submit', e => {
    e.preventDefault();
    const manque = choixManquant();
    if (manque) {
      manque.scrollIntoView({ block: 'center', behavior: mouvementReduit ? 'auto' : 'smooth' });
      $('input', manque).focus({ preventScroll: true });
      return;
    }
    const obligatoires = $$('[required]', ficheForm);
    const invalides = obligatoires.filter(c => !verifierChamp(c, c.value.trim().length > 0));
    if (invalides.length) { invalides[0].focus(); return; }
    const o = lireFiche();
    ajouterAuPanier(ficheProduit.id, o);
    fermerDialog(fiche);
    toast(`Ajouté : ${o.qte > 1 ? o.qte + ' × ' : ''}${ficheProduit.nom}${o.formule === 'menu' ? ' ' + F.court : ''}`, { panier: !panierDlg.open });
  });

  /* ---------- Fenêtres ---------- */
  /* Le bouton « retour » du téléphone ferme la fenêtre ouverte au lieu de quitter le site */
  let retourPret = false, retourEnCours = false, hauteur = 0;
  const armerRetour = () => { if (!retourPret && !retourEnCours) { hauteur = window.scrollY; history.scrollRestoration = 'manual'; history.pushState({ efes: 1 }, ''); retourPret = true; } };
  /* La page reste exactement où elle était quand la fenêtre se ferme */
  const remettre = () => {
    if (Math.abs(window.scrollY - hauteur) > 1) window.scrollTo({ top: hauteur, behavior: 'instant' });
    requestAnimationFrame(() => { if (!retourPret) history.scrollRestoration = 'auto'; });
  };
  let apresRetour = null; // ce qu'il reste à faire une fois la fenêtre refermée (ex. aller à la carte)
  window.addEventListener('popstate', () => {
    if (retourEnCours) {
      /* C'est nous qui venons de reculer, après avoir fermé une fenêtre */
      retourEnCours = false;
      remettre();
      if (apresRetour) { requestAnimationFrame(apresRetour); apresRetour = null; }
    } else {
      if (!retourPret) return;
      retourPret = false;
      remettre();
      fermerDialog(fiche.open ? fiche : panierDlg);
    }
    if (fiche.open || panierDlg.open) armerRetour();
  });

  const retourFocus = new Map();
  function ouvrirDialog(d) {
    if (d.open) return;
    retourFocus.set(d, document.activeElement);
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    document.body.classList.add('verrou');
    armerRetour();
  }
  function fermerDialog(d) {
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
  }
  const panierDlg = $('#panier');
  [fiche, panierDlg].forEach(d => {
    d.addEventListener('close', () => {
      if (!fiche.open && !panierDlg.open) {
        document.body.classList.remove('verrou');
        if (retourPret) { retourPret = false; retourEnCours = true; history.back(); }
      }
      const f = retourFocus.get(d);
      if (f && document.contains(f)) f.focus({ preventScroll: true });
    });
    /* Clic à côté de la fenêtre = fermer, mais pas si on a commencé à appuyer dedans (ex. en sélectionnant du texte) */
    let appuiDehors = false;
    d.addEventListener('pointerdown', e => { appuiDehors = e.target === d; });
    d.addEventListener('click', e => { if (e.target === d && appuiDehors) fermerDialog(d); });
  });

  /* La poignée en haut de la fiche (téléphone) : on la tire vers le bas pour fermer */
  (() => {
    let depart = null, dernier = 0, vitesse = 0, quand = 0;
    const poignee = e => e.touches.length === 1 && window.innerWidth < 640 && e.target.closest('.fiche-visuel') && !e.target.closest('button');
    fiche.addEventListener('touchstart', e => { if (poignee(e)) { depart = dernier = e.touches[0].clientY; vitesse = 0; quand = e.timeStamp; fiche.classList.add('tiree'); } }, { passive: true });
    fiche.addEventListener('touchmove', e => {
      if (depart == null) return;
      const y = e.touches[0].clientY; vitesse = (y - dernier) / Math.max(1, e.timeStamp - quand); dernier = y; quand = e.timeStamp;
      fiche.style.translate = `0 ${Math.max(0, y - depart)}px`;
    }, { passive: true });
    const lacher = () => {
      if (depart == null) return;
      const tire = dernier - depart; depart = null;
      fiche.classList.remove('tiree'); void fiche.offsetWidth;
      fiche.style.translate = '';
      if (tire > 110 || (tire > 30 && vitesse > .6)) fermerDialog(fiche);
    };
    fiche.addEventListener('touchend', lacher);
    fiche.addEventListener('touchcancel', () => { dernier = depart; lacher(); });
  })();

  /* ---------- Panier ---------- */
  const cleLigne = (id, o) => [id, o.formule, o.boisson, o.base, o.viandes, o.option || '', (o.supp || []).join('+'), o.note].join('|');
  const ligneVide = { formule: 'seul', boisson: '', base: '', viandes: '', option: '', supp: [], note: '', qte: 1 };
  /* Panier gardé dans le navigateur : relu avec prudence (ancienne version du site, plat retiré
     de la carte, donnée abîmée). Une ligne douteuse est réparée ou écartée, le site ne casse jamais. */
  const texteSur = v => (typeof v === 'string' ? v.slice(0, 140) : '');
  function ligneSure(l) {
    if (!l || typeof l !== 'object' || !parId[l.id]) return null;
    const o = {
      id: l.id,
      formule: l.formule === 'menu' && parId[l.id].menu ? 'menu' : 'seul',
      boisson: texteSur(l.boisson), base: texteSur(l.base), viandes: texteSur(l.viandes), option: texteSur(l.option),
      supp: Array.isArray(l.supp) ? l.supp.filter(x => typeof x === 'string') : [],
      note: texteSur(l.note),
      qte: Math.min(QTE_MAX, Math.max(1, Math.floor(Number(l.qte)) || 1)),
    };
    o.k = cleLigne(o.id, o);
    return o;
  }
  const lignesSures = v => (Array.isArray(v) ? v.map(ligneSure).filter(Boolean) : []);
  let panier = lignesSures(lire(CLE_PANIER, []));
  let commandeEnvoyee = false;
  let dernierRecap = { retrait: '', texte: '' };
  let panierOuvertA = Date.now();
  function ajouterAuPanier(id, o) {
    const k = cleLigne(id, o);
    const existante = panier.find(l => l.k === k);
    if (existante) existante.qte = Math.min(QTE_MAX, existante.qte + o.qte);
    else panier.push({ k, id, formule: o.formule, boisson: o.boisson, base: o.base, viandes: o.viandes, option: o.option || '', supp: o.supp || [], note: o.note, qte: o.qte });
    commandeEnvoyee = false;
    suivre('ajout-panier');
    sauver();
  }
  const prixLigne = l => arrondi((prixDe(parId[l.id], l.formule) + prixSupps(parId[l.id], l.supp)) * l.qte);
  const totalPanier = () => arrondi(panier.reduce((s, l) => s + prixLigne(l), 0));
  const nbArticles = () => panier.reduce((s, l) => s + l.qte, 0);

  function sauver() { ecrire(CLE_PANIER, panier); majCompteurs(); rendrePanier(); rendreReprise(); }

  /* Changer une quantité ne redessine que la ligne concernée : rien ne clignote et le doigt (ou le clavier) reste sur le bouton */
  function changerQuantite(i, delta) {
    const l = panier[i]; if (!l) return;
    if (l.qte + delta <= 0) return supprimerLigne(i);
    l.qte = Math.min(QTE_MAX, l.qte + delta);
    ecrire(CLE_PANIER, panier);
    majCompteurs();
    const li = $$('.ligne', panierDlg)[i];
    $('output', li).textContent = l.qte;
    $('.ligne-prix', li).textContent = euros(prixLigne(l));
    const plus = $('[data-delta="1"]', li);
    if (l.qte >= QTE_MAX) { if (document.activeElement === plus) $('[data-delta="-1"]', li).focus(); plus.disabled = true; } else plus.disabled = false;
    const menu = $('.passer-menu', li); if (menu) menu.outerHTML = propositionMenu(l, i);
    $('.total .prix', panierDlg).textContent = euros(totalPanier());
    const eco = $('.economie b', panierDlg); if (eco) eco.textContent = euros(economie());
  }
  function supprimerLigne(i) {
    panier.splice(i, 1);
    sauver();
    if (!panierDlg.open) return;
    const suivante = $$('.ligne', panierDlg)[Math.min(i, panier.length - 1)];
    (suivante ? $('[data-ligne-suppr]', suivante) : $('[data-fermer-panier]', panierDlg)).focus({ preventScroll: true });
  }

  function majCompteurs() {
    const n = nbArticles();
    $$('[data-compteur]').forEach(el => {
      if (el.textContent !== String(n)) { el.classList.remove('saut'); void el.offsetWidth; el.classList.add('saut'); }
      el.textContent = n;
      el.classList.toggle('zero', n === 0);
    });
    $$('[data-total-nav]').forEach(el => { el.textContent = n > 0 ? euros(totalPanier()) : 'Panier'; });
    $$('.nav-panier').forEach(b => b.classList.toggle('plein', n > 0));
  }

  function detailLigne(l) {
    const d = [];
    const p = parId[l.id];
    if (l.formule === 'menu') d.push(`${F.menu}${l.boisson ? ' · ' + l.boisson : ''}`);
    else if (p.menu && T.boissonsMenu.length === 0) d.push(F.seul);
    if (l.option) {
      const o = OPTIONS[p.option] || {};
      if (o.sans && l.option === o.sans) d.push(o.sans);
      else d.push(`${(o.etiquettes && l.option.includes(', ') ? o.etiquettes : o.etiquette) || 'Choix'} : ${l.option}`);
    }
    (l.supp || []).forEach(id => { const x = SUPPS.find(y => y.id === id); if (x) d.push(x.nom); });
    if (l.base) d.push('Base : ' + l.base);
    if (l.viandes) d.push('Viande : ' + l.viandes);
    if (l.note) d.push('« ' + l.note + ' »');
    return d;
  }

  /* Le prénom est retenu d'une fois sur l'autre ; l'heure et le mot pour la cuisine seulement pour la commande en cours (3 h) */
  const brouillonLu = lire('efes.client.v1', {}) || {};
  const brouillon = { nom: texteSur(brouillonLu.nom), retrait: texteSur(brouillonLu.retrait), remarque: texteSur(brouillonLu.remarque), date: Number(brouillonLu.date) || 0 };
  if (!(Date.now() - brouillon.date < 3 * 3600 * 1000)) brouillon.retrait = brouillon.remarque = '';
  const garderBrouillon = () => { brouillon.date = Date.now(); ecrire('efes.client.v1', brouillon); };

  /* L'heure avance pendant qu'on remplit le panier : la liste des heures suit. Renvoie false si l'heure choisie est passée. */
  function majRetrait() {
    const champ = $('#c-retrait', panierDlg); if (!champ) return true;
    const options = creneauxRetrait(), choisie = champ.value;
    if (options.length === champ.options.length && options.every((o, i) => o === champ.options[i].value)) return true;
    const immediat = /^Dès que possible/.test(choisie);
    const garde = options.includes(choisie) ? choisie : immediat && !options.differe ? options[0] : '';
    champ.innerHTML = options.map(o => `<option>${echap(o)}</option>`).join('');
    champ.value = garde || options[0];
    brouillon.retrait = garde;
    return !!garde;
  }

  function rendrePanier() {
    const corps = $('[data-panier-corps]'), pied = $('[data-panier-pied]');
    if (commandeEnvoyee && !parWhatsApp) {
      corps.innerHTML = `<div class="envoye">
        <div class="envoye-icone envoye-tel">${icone('tel')}</div>
        <strong>Appelez-nous pour la passer</strong>
        <p>Votre commande est prête. Appelez le <b>${R.telephone}</b> et lisez-la : on la prépare pour <b>${echap(dernierRecap.retrait)}</b>.</p>
        <a class="btn btn-plein btn-appel" href="tel:${R.telephoneIntl}">${icone('tel')}Appeler le ${R.telephone}</a>
        <div class="recap" aria-label="Votre commande">${echap(dernierRecap.texte)}</div>
      </div>`;
      corps.scrollTop = 0;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est commandé, vider le panier</button>
        <button class="lien-discret" type="button" data-retour style="justify-self:center">Revenir à ma commande</button>`;
      return;
    }
    if (commandeEnvoyee) {
      corps.innerHTML = `<div class="envoye">
        <div class="envoye-icone">${icone('whatsapp')}</div>
        <strong>Plus qu’une étape</strong>
        <p>WhatsApp s’est ouvert avec votre commande déjà écrite. Appuyez sur <b>Envoyer</b> dans WhatsApp pour nous la transmettre.</p>
        <p>WhatsApp ne s’est pas ouvert ? <a href="${echap(lienWhatsApp(dernierMessage))}" target="_blank" rel="noopener"><b>Ouvrir WhatsApp</b></a> ou appelez-nous au <a href="tel:${R.telephoneIntl}"><b>${R.telephone}</b></a>.</p>
      </div>`;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est envoyé, vider le panier</button>
        <button class="lien-discret" type="button" data-retour style="justify-self:center">Revenir à ma commande</button>`;
      return;
    }
    if (!panier.length) {
      corps.innerHTML = `${blocReprise('panier')}<div class="panier-vide"><img src="assets/img/cut/frites-420.webp" width="414" height="420" alt="" loading="lazy"><strong>Votre panier est vide</strong><p>Ajoutez un plat depuis la carte pour commencer votre commande.</p><a class="btn" href="#carte" data-fermer-panier>Voir la carte</a></div>`;
      pied.innerHTML = R.uberEats ? `<p class="petit-texte">Envie d’être livré ? <a href="${R.uberEats}" target="_blank" rel="noopener">Commandez sur Uber Eats</a></p>`
        : `<p class="petit-texte">Une question ? Appelez le <a href="tel:${R.telephoneIntl}">${R.telephone}</a></p>`;
      return;
    }
    const s = statut();
    const options = creneauxRetrait();
    const retraitChoisi = options.includes(brouillon.retrait) ? brouillon.retrait : options[0];
    corps.innerHTML = `
      <h3 class="etape-panier"><span aria-hidden="true">1</span>Votre commande</h3>
      <ul class="lignes">${panier.map((l, i) => {
        const p = parId[l.id];
        return `<li class="ligne">
          <span class="ligne-img">${detour(detourPlat(p), { alt: '', lazy: false, sizes: '62px' })}</span>
          <div><div class="ligne-nom">${echap(p.nom)}</div>${detailLigne(l).map(t => `<div class="ligne-detail">${echap(t)}</div>`).join('')}</div>
          <div class="ligne-prix prix">${euros(prixLigne(l))}</div>
          <div class="ligne-actions">
            <div class="quantite petite" role="group" aria-label="Quantité de ${echap(p.nom)}">
              <button type="button" data-ligne-qte="${i}" data-delta="-1" aria-label="Retirer un">−</button>
              <output>${l.qte}</output>
              <button type="button" data-ligne-qte="${i}" data-delta="1" aria-label="Ajouter un"${l.qte >= QTE_MAX ? ' disabled' : ''}>+</button>
            </div>
            <button class="lien-discret" type="button" data-ligne-suppr="${i}">Supprimer</button>
          </div>
          ${propositionMenu(l, i)}
        </li>`;
      }).join('')}</ul>
      ${suggestions()}
      <form class="commande" data-commande novalidate>
        <h3 class="etape-panier"><span aria-hidden="true">2</span>Votre prénom et l’heure</h3>
        ${options.differe ? `<p class="alerte">${s.ouvert ? 'Il est trop tard pour un retrait ce soir.' : 'Nous sommes fermés pour le moment.'} Votre commande sera préparée pour l’heure choisie.</p>` : ''}
        <div class="champ"><label for="c-nom">Votre prénom <small>(obligatoire)</small></label><input class="saisie" id="c-nom" name="nom" autocomplete="given-name" required minlength="2" maxlength="40" value="${echap(brouillon.nom)}" placeholder="Pour vous appeler au comptoir" aria-describedby="err-nom"><p class="erreur" id="err-nom" hidden>Indiquez votre prénom (2 lettres minimum).</p></div>
        <div class="piege" aria-hidden="true"><label for="c-site">Ne pas remplir</label><input id="c-site" name="site" tabindex="-1" autocomplete="off"></div>
        <div class="champ"><label for="c-retrait">Heure de retrait</label>
          <select class="saisie" id="c-retrait" name="retrait">${options.map(o => `<option${o === retraitChoisi ? ' selected' : ''}>${echap(o)}</option>`).join('')}</select>
        </div>
        <div class="champ"><label for="c-remarque">Un mot pour la cuisine ? <small>(facultatif)</small></label><input class="saisie" id="c-remarque" name="remarque" maxlength="140" value="${echap(brouillon.remarque)}" placeholder="Ex. couverts, sauces à part"></div>
        <p class="erreur" id="err-envoi" role="alert" hidden></p>
      </form>`;
    pied.innerHTML = `
      <div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
      ${economie() > 0 ? `<p class="economie">${icone('check')}Vous économisez <b>${euros(economie())}</b> par rapport à la livraison Uber Eats</p>` : ''}
      ${parWhatsApp ? `<button class="btn btn-whatsapp btn-plein" type="button" data-envoyer>${icone('whatsapp')}Envoyer ma commande</button>
      <p class="petit-texte">WhatsApp s’ouvre avec votre commande déjà écrite : il suffit d’appuyer sur <b>Envoyer</b>. Vous payez au comptoir.</p>
      <p class="petit-texte">Vous n’avez pas WhatsApp ? Appelez le <a href="tel:${R.telephoneIntl}">${R.telephone}</a></p>`
      : `<button class="btn btn-plein" type="button" data-envoyer>${icone('tel')}Commander par téléphone</button>
      <p class="petit-texte">Votre commande s’affiche, prête à lire : vous appelez le ${R.telephone} et vous payez au comptoir.</p>`}`;
    /* APERÇU : tant que le gérant n'a pas signé, pas de commande en ligne, seulement par téléphone
       (sauf avec ?essai dans l'adresse, pour la démonstration au gérant) */
    if (apercu) pied.innerHTML = `
      <div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
      <p class="apercu-panier">Ce site est un aperçu : la commande en ligne n’est pas encore ouverte. Pour commander, appelez le <b>${R.telephone}</b>.</p>
      <a class="btn btn-plein" href="tel:${R.telephoneIntl}">${icone('tel')}Commander par téléphone</a>`;
  }

  function ouvrirPanier() {
    rendrePanier();
    if (panierDlg.open) return;
    panierOuvertA = Date.now();
    ouvrirDialog(panierDlg);
    $('[data-panier-corps]').scrollTop = 0;
  }

  /* Panier → menu en un geste : le client choisit juste sa boisson */
  function propositionMenu(l, i) {
    const p = parId[l.id];
    if (l.formule === 'menu' || !p.menu) return '';
    const supplement = arrondi(prixDe(p, 'menu') - prixDe(p));
    return `<div class="passer-menu">
      ${T.boissonsMenu.length ? `<p><b>${F.menu} pour + ${euros(supplement)}${l.qte > 1 ? ' chacun' : ''}</b> : ${F.menuDetail}. Votre boisson :</p>
      <div class="passer-menu-choix">${T.boissonsMenu.map(bo => `<button type="button" data-menu-ligne="${i}" data-boisson="${echap(bo)}">${echap(bo)}</button>`).join('')}</div>`
      : `<p><b>${F.menu} pour + ${euros(supplement)}${l.qte > 1 ? ' chacun' : ''}</b></p>
      <div class="passer-menu-choix"><button type="button" data-menu-ligne="${i}">Ajouter les ${F.menuDetail}</button></div>`}
    </div>`;
  }

  /* Suggestions selon ce qu'il manque à la commande : boisson, dessert, accompagnement */
  const SUGGESTIONS = { boisson: ['canette'], dessert: ['baklava', 'fromage-turc'], accompagnement: ['frites', 'ble'] };
  function suggestions() {
    const dans = new Set(panier.map(l => l.id));
    const rayons = new Set(panier.map(l => parId[l.id].cat));
    /* « En menu » = avec frites ; la boisson n'est comprise (et déjà proposée) que si « boissonsMenu » est rempli */
    const enMenu = panier.some(l => l.formule === 'menu');
    const peutMenu = panier.some(l => l.formule !== 'menu' && parId[l.id].menu);
    const boissonComprise = T.boissonsMenu.length > 0;
    const manque = {
      boisson: !rayons.has('boissons') && !(boissonComprise && (enMenu || peutMenu)),
      dessert: !rayons.has('desserts'),
      /* Un sandwich sans frites a déjà son bouton « Ajouter les frites » : pas de seconde proposition */
      accompagnement: !enMenu && !(peutMenu && !boissonComprise) && !rayons.has('accompagnements') && !rayons.has('assiettes') && !dans.has('pizza-turque-frites'),
    };
    const dispo = type => SUGGESTIONS[type].filter(id => parId[id] && !dans.has(id));
    const liste = [];
    for (const type of ['boisson', 'dessert', 'accompagnement']) if (manque[type] && dispo(type).length) liste.push(dispo(type)[0]);
    for (const type of ['dessert', 'boisson', 'accompagnement']) if (manque[type]) for (const id of dispo(type)) if (liste.length < 3 && !liste.includes(id)) liste.push(id);
    if (!liste.length) return '';
    /* Le titre dit ce qui est proposé : boissons seules, desserts seuls, sinon « Un petit plus ? » */
    const types = new Set(liste.slice(0, 3).map(id => Object.keys(SUGGESTIONS).find(t => SUGGESTIONS[t].includes(id))));
    const titre = types.size === 1 && types.has('boisson') ? 'Une boisson avec ça ?' : types.size === 1 && types.has('dessert') ? 'Un petit dessert ?' : 'Un petit plus ?';
    return `<div class="suggestions"><h3>${titre}</h3><div class="suggestions-liste">${liste.slice(0, 3).map(id => {
      const p = parId[id];
      return `<button class="suggestion" type="button" data-suggestion="${id}" aria-label="Ajouter ${echap(p.nom)}, ${euros(prixDe(p))}">
        ${detour(detourPlat(p), { alt: '', sizes: '48px' })}<span>${echap(p.nom)}</span><b class="prix">+ ${euros(prixDe(p))}</b></button>`;
    }).join('')}</div></div>`;
  }

  /* Économie par rapport à Uber Eats : seulement quand le site affiche les prix comptoir (diviseurPrix > 1) */
  const economie = () => (R.diviseurPrix || 1) > 1
    ? arrondi(panier.reduce((s, l) => s + ((l.formule === 'menu' ? parId[l.id].menu : parId[l.id].prix) || 0) * l.qte, 0) - totalPanier())
    : 0;

  /* ---------- « Comme la dernière fois » : la dernière commande envoyée, à recommander en un geste ---------- */
  const CLE_DERNIERE = 'efes.derniere-commande.v1';
  const derniereCommande = () => {
    const d = lire(CLE_DERNIERE, null);
    if (!d || typeof d !== 'object') return null;
    const lignes = lignesSures(d.lignes);
    return lignes.length ? { date: d.date, lignes } : null;
  };
  function blocReprise(ou) {
    const d = derniereCommande();
    if (!d) return '';
    const total = arrondi(d.lignes.reduce((s, l) => s + prixLigne(l), 0));
    const noms = d.lignes.map(l => `${l.qte} × ${parId[l.id].nom}${l.formule === 'menu' ? ` (${F.court})` : ''}`);
    const resume = noms.slice(0, 2).join(', ') + (noms.length > 2 ? ` et ${noms.length - 2} autre${noms.length > 3 ? 's' : ''}` : '');
    return `<div class="reprise reprise-${ou}">
      <span class="reprise-img">${detour(detourPlat(parId[d.lignes[0].id]), { alt: '', sizes: '64px' })}</span>
      <div class="reprise-texte"><b>Comme la dernière fois ?</b><span>${echap(resume)} · <span class="prix">${euros(total)}</span></span></div>
      <button class="btn btn-faim reprise-btn" type="button" data-recommander>Recommander</button>
    </div>`;
  }
  function rendreReprise() {
    const zone = $('[data-reprise]');
    if (!zone) return;
    const html = panier.length ? '' : blocReprise('carte');
    zone.innerHTML = html;
    zone.hidden = !html;
  }
  function recommander() {
    const d = derniereCommande();
    if (!d) return;
    d.lignes.forEach(l => ajouterAuPanier(l.id, { formule: l.formule, boisson: l.boisson || '', base: l.base || '', viandes: l.viandes || '', option: l.option || '', supp: l.supp || [], note: l.note || '', qte: l.qte }));
    suivre('recommander');
    ouvrirPanier();
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-recommander]')) recommander(); });

  let dernierMessage = '';
  const lienWhatsApp = texte => `https://wa.me/${R.whatsapp}?text=${encodeURIComponent(texte)}`;
  function messageWhatsApp(f) {
    const lignes = panier.map(l => {
      const p = parId[l.id];
      const d = detailLigne(l);
      return `• ${l.qte} × ${p.nom} — ${euros(prixLigne(l))}${d.length ? '\n   ' + d.join('\n   ') : ''}`;
    });
    return [
      `Bonjour ${R.nom}, je souhaite commander à emporter :`,
      '',
      ...lignes,
      '',
      `Total : ${euros(totalPanier())}`,
      `Retrait : ${f.retrait}`,
      `Prénom : ${f.nom}`,
      f.remarque ? `Remarque : ${f.remarque}` : '',
      '',
      'Paiement au comptoir. Merci !',
    ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n');
  }

  panierDlg.addEventListener('click', e => {
    const q = e.target.closest('[data-ligne-qte]');
    if (q) {
      return changerQuantite(Number(q.dataset.ligneQte), Number(q.dataset.delta));
    }
    const m = e.target.closest('[data-menu-ligne]');
    if (m) {
      const i = Number(m.dataset.menuLigne), l = panier[i];
      if (!l) return;
      /* La ligne garde sa place ; si le même plat avec frites est déjà dans le panier, les deux se rejoignent */
      l.formule = 'menu'; l.boisson = m.dataset.boisson || ''; l.k = cleLigne(l.id, l);
      const jumelle = panier.find(x => x !== l && x.k === l.k);
      if (jumelle) { jumelle.qte = Math.min(QTE_MAX, jumelle.qte + l.qte); panier.splice(i, 1); }
      sauver();
      const li = $$('.ligne', panierDlg)[panier.indexOf(jumelle || l)];
      if (li) $('[data-delta="1"]', li).focus({ preventScroll: true });
      suivre('passage-menu');
      return toast(`C’est noté : ${F.court}`);
    }
    const sug = e.target.closest('[data-suggestion]');
    if (sug) {
      const p = parId[sug.dataset.suggestion];
      if (!ajoutDirect(p)) return ouvrirFiche(p.id);
      ajouterAuPanier(p.id, { ...ligneVide });
      const li = $$('.ligne', panierDlg).pop(); if (li) $('[data-delta="1"]', li).focus({ preventScroll: true });
      return toast(`Ajouté : ${p.nom}`);
    }
    const s = e.target.closest('[data-ligne-suppr]');
    if (s) return supprimerLigne(Number(s.dataset.ligneSuppr));
    const fermer = e.target.closest('[data-fermer-panier]');
    if (fermer) {
      if (fermer.matches('a')) { e.preventDefault(); apresRetour = () => $('#carte').scrollIntoView({ behavior: mouvementReduit ? 'auto' : 'smooth' }); }
      return fermerDialog(panierDlg);
    }
    if (e.target.closest('[data-vider]')) { panier = []; commandeEnvoyee = false; brouillon.retrait = brouillon.remarque = ''; garderBrouillon(); sauver(); fermerDialog(panierDlg); return toast('Merci, à tout de suite !'); }
    if (e.target.closest('[data-retour]')) { commandeEnvoyee = false; return rendrePanier(); }
    if (e.target.closest('[data-envoyer]')) {
      const form = $('[data-commande]', panierDlg);
      const errEnvoi = $('#err-envoi', panierDlg);
      const refuser = texte => { errEnvoi.textContent = texte; errEnvoi.hidden = false; errEnvoi.scrollIntoView({ block: 'nearest' }); };
      errEnvoi.hidden = true;
      const nom = form.nom.value.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
      if (!verifierChamp(form.nom, /^[\p{L}][\p{L}' -]{1,39}$/u.test(nom))) { form.nom.focus(); return; }
      if (!majRetrait()) { refuser('L’heure choisie est passée. Voici les heures encore possibles : choisissez, puis appuyez à nouveau sur « Envoyer ».'); form.retrait.focus(); return; }
      // Anti-robot : le champ piège doit rester vide et un humain met au moins 1,5 s à lire son panier
      if (form.site.value || Date.now() - panierOuvertA < 1500) return refuser('Vérifiez votre commande puis appuyez à nouveau sur « Envoyer ».');
      // Une commande par minute au maximum
      const derniere = Number(lire('efes.dernier-envoi.v1', 0));
      const attente = Math.ceil((60000 - (Date.now() - derniere)) / 1000);
      if (attente > 0 && attente <= 60) return refuser(`Une commande vient d’être envoyée. Patientez ${attente} s avant d’en envoyer une autre, ou appelez-nous.`);
      const f = { nom, retrait: form.retrait.value, remarque: form.remarque.value.trim() };
      ecrire('efes.dernier-envoi.v1', Date.now());
      if (parWhatsApp) {
        window.open(lienWhatsApp(messageWhatsApp(f)), '_blank', 'noopener');
        suivre('commande-whatsapp');
      } else {
        dernierRecap = { retrait: f.retrait.replace(/^Dès que possible \((vers [^)]+)\)$/, 'dès que possible, $1'), texte: messageWhatsApp(f).split('\n').slice(2).join('\n') };
        suivre('commande-telephone');
      }
      dernierMessage = parWhatsApp ? messageWhatsApp(f) : '';
      ecrire(CLE_DERNIERE, { date: Date.now(), lignes: panier.map(({ id, formule, boisson, base, viandes, option, supp, note, qte }) => ({ id, formule, boisson, base, viandes, option, supp, note, qte })) });
      commandeEnvoyee = true;
      rendrePanier();
    }
  });
  panierDlg.addEventListener('input', e => {
    const form = e.target.closest('[data-commande]'); if (!form) return;
    brouillon.nom = form.nom.value; brouillon.retrait = form.retrait.value; brouillon.remarque = form.remarque.value;
    if (e.target.name === 'nom' && e.target.value.trim().length >= 2) verifierChamp(e.target, true);
    garderBrouillon();
  });
  panierDlg.addEventListener('change', e => { if (e.target.name === 'retrait') { brouillon.retrait = e.target.value; garderBrouillon(); } });

  /* ---------- Toast ---------- */
  let minuteurToast;
  function toast(txt, { panier = false } = {}) {
    const t = $('[data-toast]');
    /* Une fenêtre ouverte passe devant toute la page : le message s'affiche dedans, sinon on ne le verrait pas */
    const hote = panierDlg.open ? panierDlg : document.body;
    if (t.parentNode !== hote) { t.classList.remove('visible'); hote.append(t); void t.offsetWidth; }
    t.innerHTML = `${icone('check')}<span>${echap(txt)}</span>${panier ? '<button class="toast-action" type="button" data-ouvrir-panier>Voir le panier</button>' : ''}`;
    t.classList.toggle('avec-action', panier);
    t.classList.add('visible');
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => t.classList.remove('visible'), panier ? 4500 : 2400);
  }

  /* ---------- Barre de navigation basse : rubrique active ---------- */
  function brancherNavBasse() {
    const liens = $$('[data-nav-basse]');
    if (!liens.length || !('IntersectionObserver' in window)) return;
    const cibles = { haut: $('.hero'), carte: $('#carte'), infos: $('.duo') };
    const visibles = new Map();
    const obs = new IntersectionObserver(entrees => {
      entrees.forEach(e => visibles.set(e.target, e.intersectionRatio));
      let meilleur = 'haut', ratio = 0;
      Object.entries(cibles).forEach(([cle, el]) => { const r = visibles.get(el) || 0; if (r > ratio) { ratio = r; meilleur = cle; } });
      liens.forEach(l => l.classList.toggle('actif', l.dataset.navBasse === meilleur));
    }, { threshold: [0, .15, .3, .5, .7] });
    Object.values(cibles).forEach(el => el && obs.observe(el));
  }

  /* ---------- Délégation globale ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-plat]');
    if (b) { e.preventDefault(); return ouvrirFiche(b.dataset.plat, b.dataset.formule); }
    const o = e.target.closest('[data-ouvrir-plat]');
    if (o) { e.preventDefault(); return ouvrirFiche(o.dataset.ouvrirPlat, o.dataset.formule); }
    const r = e.target.closest('[data-rayon], [data-aller-rayon]');
    if (r) { e.preventDefault(); return choisirFiltre(r.dataset.rayon || r.dataset.allerRayon); }
    if (e.target.closest('[data-ouvrir-panier]')) { suivre('ouverture-panier'); return ouvrirPanier(); }
  });

  /* En-tête : fond rouge plein dès qu'on quitte le haut de page */
  const entete = $('#entete');
  const surDefilement = () => entete.classList.toggle('plein', window.scrollY > 10);
  window.addEventListener('scroll', surDefilement, { passive: true });

  /* ---------- Démarrage ---------- */
  rendreDiapos();
  rendreRayons();
  rendreCarte();
  rendrePalmares();
  rendreHoraires();
  majPrixAffiches();
  majStatut();
  majCompteurs();
  rendrePanier();
  rendreReprise();
  brancherCarte();
  /* Suivi des contacts : appel, itinéraire, livraison */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.href.startsWith('tel:')) suivre('appel');
    else if (a.href.includes('ubereats.com')) suivre('uber-eats');
    else if (a.href.includes('google.com/maps')) suivre(a.dataset.suivi || 'itineraire');
  });
  brancherNavBasse();
  surDefilement();
  setInterval(() => { majStatut(); if (panierDlg.open && document.activeElement.id !== 'c-retrait') majRetrait(); }, 60 * 1000);
  /* Retour sur l'onglet après un moment : l'horaire et les heures de retrait se remettent à jour tout de suite */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { majStatut(); rendreHoraires(); if (panierDlg.open) majRetrait(); } });

  /* Pour les tests */
  window.__efes = { statut, creneauxRetrait, messageWhatsApp, panier: () => panier };
})();
