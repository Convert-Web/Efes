/* =====================================================================
   RESTAURANT EFES · Moteur du site
   Carte, questions sur le plat (une à la fois), panier, commande WhatsApp
   ou par téléphone, horaires. Aucune dépendance, aucun cookie : le panier reste dans le
   navigateur.
   ===================================================================== */
(function () {
  'use strict';

  const T = window.EFES;
  const F = T.formule;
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
  const icone = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const lire = (cle, defaut) => { try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (e) { return defaut; } };
  const suivre = nom => { if (window.mesure) window.mesure(nom); };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* navigation privée */ } };

  /* Plats détourés (fond transparent) : assets/img/cut/<cle>-420.webp… ou assets/img/plats/<id>-420.webp… ('p:<id>') */
  const photoDe = p => p.photo || '';
  /* Dimensions (version 420 px) de chaque plat détouré, pour réserver la place avant le chargement */
  const DIMS = {"frites":[414,420],"kebab":[420,225]};
  const PLATS = {"agneau":[420,205],"baklava":[420,239],"boulgour":[361,420],"grille-adana":[420,188],"grille-agneau":[420,255],"grille-ailes":[420,356],"grille-chika":[420,308],"grille-cotelettes":[420,301],"grille-doner":[420,190],"grille-efes":[420,357],"grille-escalope":[420,329],"grille-kofte":[420,331],"grille-merguez":[310,420],"grille-mixte":[420,378],"grille-poulet":[420,282],"grille-steak":[420,269],"merguez":[420,211],"americain":[420,265],"assiette-classique":[420,301],"assiette-mixte":[420,270],"cheese":[420,306],"chicken-curry":[420,218],"coca":[229,420],"kebab":[420,223],"kefta":[420,219],"panini-viande":[420,223],"paprika":[420,202],"pizza-turque":[420,270],"salade-mixte":[420,308]};
  function detour(c, { alt = '', lazy = true, cls = '', sizes = '(min-width: 768px) 240px, 45vw' } = {}) {
    const plat = c.startsWith('p:') ? c.slice(2) : null;
    const base = plat ? `assets/img/plats/${plat}` : `assets/img/cut/${c}`;
    const [w, h] = (plat ? PLATS[plat] : DIMS[c]) || [420, 420];
    return `<img${cls ? ` class="${cls}"` : ''} src="${base}-420.webp" srcset="${base}-160.webp 160w, ${base}-420.webp 420w, ${base}-600.webp 600w, ${base}-840.webp 840w" sizes="${sizes}" width="${w}" height="${h}" alt="${echap(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''}>`;
  }

  /* ---------- Horaires (heure de Paris) ---------- */
  function maintenantParis() {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
    return { date: d, jour: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
  }
  const enMinutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const enHeure = min => { if (min === 1440) return 'minuit'; const h = Math.floor(min / 60) % 24, m = min % 60; return `${h}h${String(m).padStart(2, '0')}`; };
  const heureCourte = min => enHeure(min).replace(/h00$/, 'h');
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
    if (s.ouvert) return `Ouvert jusqu’à ${heureCourte(s.fermeA)}`;
    if (s.ouvreA == null) return 'Fermé';
    const quand = s.jourOffset === 0 ? '' : s.jourOffset === 1 ? 'demain ' : JOURS[s.jour].toLowerCase() + ' ';
    return `Fermé, ouvre ${quand}à ${heureCourte(s.ouvreA)}`;
  }
  function majStatut() {
    const s = statut();
    $$('[data-statut]').forEach(el => { el.textContent = texteStatut(s); el.classList.toggle('ouvert', s.ouvert); el.classList.toggle('ferme', !s.ouvert); });
    const delai = R.delaiPreparation || 20;
    $$('[data-delai]').forEach(el => { el.textContent = s.ouvert && statutPermetImmediat(s, delai) ? `Prête en ${delai} minutes environ.` : 'C’est fermé : commandez pour plus tard.'; });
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
    const resultat = liste.slice(0, 40);
    resultat.differe = !immediat;
    return resultat;
  }

  /* ---------- La carte : partout le même geste, on touche le plat ou son « + » ---------- */
  const suppsDe = p => (catParId[p.cat].supplements ? SUPPS : []);
  const prixSupps = (p, ids) => arrondi((ids || []).reduce((t, id) => t + ((SUPPS.find(x => x.id === id) || {}).prix || 0), 0));
  const nomCarte = p => p.carte || p.nom;
  // Questions à poser pour ce plat, dans l'ordre. Aucune question = il part directement dans la commande.
  const questionsDe = p => [p.menu && 'frites', p.option && OPTIONS[p.option] && 'option'].filter(Boolean);

  const vignette = (p, sizes) => `<span class="vignette">${photoDe(p) ? detour(photoDe(p), { sizes }) : icone('assiette', 'vignette-vide')}</span>`;
  /* « + », puis « − 1 + » dès que le plat est dans la commande */
  const pas = nom => `<span class="pas"><button class="pas-moins" type="button" data-moins aria-label="Retirer un : ${echap(nom)}" hidden>−</button><output hidden>0</output><button class="pas-plus" type="button" data-plus aria-label="Ajouter : ${echap(nom)}">+</button></span>`;

  /* Une ligne comme sur la carte papier (nom, points, prix), avec la photo du plat */
  const ligneCarte = p => `<li class="lc${(p.detail || '').length < 15 && !p.menu ? ' court' : ''}" data-prod="${p.id}"><button class="lc-corps" type="button" data-toucher>
      ${vignette(p, '(min-width: 700px) 140px, 92px')}
      <span class="lc-haut"><span class="lc-nom">${echap(nomCarte(p))}</span><i aria-hidden="true"></i><b class="prix">${euros(prixDe(p))}</b></span>
      <span class="lc-bas">${p.detail ? `<small>${echap(p.detail)}</small>` : ''}${p.menu ? `<small class="lc-menu">${F.menu} : <b class="prix">${euros(prixDe(p, 'menu'))}</b></small>` : ''}</span></button>${pas(nomCarte(p))}</li>`;

  /* Les boissons : une case par boisson */
  const imageOption = (o, v) => (o.images && o.images[v] ? `<img src="assets/img/boissons/${o.images[v]}.webp" alt="" height="220" width="${o.images[v] === 'eau' ? 74 : 116}" loading="lazy" decoding="async">` : '');
  const casesChoix = p => (OPTIONS[p.option] || { liste: [] }).liste.map(v =>
    `<li class="case" data-prod="${p.id}" data-valeur="${echap(v)}"><button class="case-corps" type="button" data-toucher>${imageOption(OPTIONS[p.option], v)}<span>${echap(v)}</span></button>${pas(v)}</li>`).join('');

  function rendreRayon(c) {
    const plats = T.produits.filter(p => p.cat === c.id);
    if (!plats.length) return '';
    const tete = `<div class="rayon-tete"><h2 id="titre-${c.id}">${echap(c.titre || c.nom)}</h2>${c.texte ? `<p>${c.affichage === 'choix' ? `<b class="rayon-prix prix">${euros(prixDe(plats[0]))}</b> ` : ''}${echap(c.texte)}</p>` : ''}</div>`;
    const photo = c.photo ? `<div class="rayon-photo">${detour(c.photo, { sizes: '(min-width: 1080px) 460px, (min-width: 700px) 50vw, 88vw' })}</div>` : '';
    const note = c.note ? `<p class="rayon-note">${echap(c.note)}</p>` : '';
    const corps = c.affichage === 'choix' ? `<ul class="cases">${plats.map(casesChoix).join('')}</ul>`
      : `<ul class="lignes-carte${plats.length > 3 ? ' sur-deux' : ''}">${plats.map(ligneCarte).join('')}</ul>`;
    return `<section class="rayon rayon-${c.id}${c.photo ? ' avec-photo' : ''}" id="rayon-${c.id}" data-section="${c.id}" aria-labelledby="titre-${c.id}">${tete}${photo}${corps}${note}</section>`;
  }
  function rendreCarte() {
    $('[data-carte]').innerHTML = T.categories.map(rendreRayon).join('');
    $('[data-rayons]').innerHTML = T.categories.map(c => `<a href="#rayon-${c.id}" data-rayon="${c.id}"><span class="rail-photo">${c.vignette ? detour(c.vignette, { sizes: '56px', lazy: false }) : ''}</span>${echap(c.nom)}</a>`).join('');
  }

  /* Le rayon qu'on est en train de regarder s'allume dans la barre pendant qu'on fait défiler la carte */
  let rayonActif = '';
  function majRayonActif() {
    const rail = $('[data-rayons]');
    const limite = $('.rail').getBoundingClientRect().bottom + 80;
    let actif = '';
    $$('[data-section]').forEach(s => { if (s.getBoundingClientRect().top <= limite) actif = s.dataset.section; });
    /* Téléphone : « Touchez le plat que vous voulez » reste affiché tant qu'on est dans la carte */
    const carte = $('#carte').getBoundingClientRect();
    document.body.classList.toggle('dans-carte', carte.top < window.innerHeight * .6 && carte.bottom > window.innerHeight * .5);
    if (actif === rayonActif) return;
    rayonActif = actif;
    $$('[data-rayon]').forEach(b => { if (b.dataset.rayon === actif) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const lien = $(`[data-rayon="${actif}"]`);
    if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: lien ? lien.offsetLeft - rail.clientWidth / 2 + lien.clientWidth / 2 : 0, behavior: mouvementReduit ? 'auto' : 'smooth' });
  }
  let rafRayon = 0;
  window.addEventListener('scroll', () => { if (!rafRayon) rafRayon = requestAnimationFrame(() => { rafRayon = 0; majRayonActif(); }); }, { passive: true });

  /* Le « + » touché reste sous le doigt, même si la ligne du plat grandit */
  const surPlace = (li, action) => {
    const pas = $('.pas', li), avant = pas.getBoundingClientRect().bottom;
    action();
    window.scrollBy({ top: pas.getBoundingClientRect().bottom - avant, behavior: 'instant' });
  };
  $('[data-carte]').addEventListener('click', e => {
    const li = e.target.closest('[data-prod]'); if (!li) return;
    const { prod, valeur } = li.dataset;
    if (e.target.closest('[data-moins]')) {
      surPlace(li, () => retirerUn(prod, valeur));
      if (!li.classList.contains('pris')) $('[data-plus]', li).focus({ preventScroll: true });
      return;
    }
    if (!e.target.closest('[data-toucher], [data-plus]')) return;
    if (!valeur && questionsDe(parId[prod]).length) return ouvrirFiche(prod);
    surPlace(li, () => ajouterAuPanier(prod, { ...ligneVide, option: valeur || '' }));
    toast(`${valeur || parId[prod].nom}, c’est ajouté`);
  });
  function retirerUn(id, valeur) {
    for (let i = panier.length - 1; i >= 0; i--) {
      if (panier[i].id !== id || (valeur && panier[i].option !== valeur)) continue;
      panier[i].qte -= 1;
      if (panier[i].qte <= 0) panier.splice(i, 1);
      commandeEnvoyee = false;
      return sauver();
    }
  }

  /* Quantités déjà commandées, affichées sur chaque plat */
  function majQuantites() {
    $$('[data-prod]').forEach(li => {
      const { prod, valeur } = li.dataset;
      const n = panier.reduce((s, l) => s + (l.id === prod && (!valeur || l.option === valeur) ? l.qte : 0), 0);
      li.classList.toggle('pris', n > 0);
      const out = $('output', li); out.textContent = n; out.hidden = !n; $('[data-moins]', li).hidden = !n;
    });
  }

  /* ---------- Horaires ---------- */
  function rendreHoraires() {
    const auj = maintenantParis().jour;
    const semaine = [1, 2, 3, 4, 5, 6, 0];
    const texte = j => creneaux(j).map(([a, b]) => `${heureCourte(a)} à ${heureCourte(b)}`).join(' et ') || 'fermé';
    const pareil = semaine.every(j => texte(j) === texte(1));
    const table = $('[data-horaires]');
    table.hidden = pareil;
    $('[data-ouverture]').hidden = !pareil;
    if (pareil) $('[data-ouverture]').textContent = `Ouvert\u00a07j/7 de\u00a0${texte(1).replace(' à minuit', ' jusqu’à\u00a0minuit')}`;
    else $('tbody', table).innerHTML = semaine.map(j => `<tr${j === auj ? ' class="aujourdhui"' : ''}><th scope="row">${JOURS[j]}</th><td>${texte(j)}</td></tr>`).join('');
    const titres = R.titresRestaurant || [];
    $$('[data-titres]').forEach(el => { el.textContent = `Titres-restaurant acceptés : ${titres.join(', ')}`; el.hidden = !titres.length; });
  }

  /* Bières : liste d'information (servies au restaurant, pas de commande en ligne) */
  function rendreBieres() {
    const bloc = $('[data-bieres-bloc]'); if (!bloc) return;
    const liste = T.bieres || [];
    bloc.hidden = !liste.length;
    bloc.querySelector('[data-bieres]').innerHTML = liste.map(b => `<li><span>${echap(b.nom)}${b.volume ? ` <small>(${echap(b.volume)})</small>` : ''}</span><i aria-hidden="true"></i><b class="prix">${euros(b.prix)}</b></li>`).join('');
  }

  /* ---------- Fiche du plat : une seule question par écran, on touche la réponse et on avance ---------- */
  const fiche = $('#fiche');
  const ficheForm = $('[data-fiche-form]');
  let choix = null;

  function ouvrirFiche(id) {
    const p = parId[id]; if (!p) return;
    const direct = catParId[p.cat].affichage === 'choix';           // une boisson : sa réponse suffit
    choix = { p, etapes: [...questionsDe(p), ...(direct ? [] : ['fin'])], i: 0, ...ligneVide, supp: [] };
    rendreFiche();
    if (!fiche.open) ouvrirDialog(fiche);
    viserTitre(fiche);
  }
  /* Une fois l'écran affiché, on vise sa question (ou le champ du prénom, pour ouvrir le clavier) */
  const viserTitre = d => { const h = $('#c-nom:placeholder-shown', d) || $('h2[tabindex]', d); if (h) h.focus({ preventScroll: true }); };

  const ETAPES_FICHE = {
    frites: p => `<h2 id="fiche-titre" tabindex="-1">${F.question}</h2>
      <div class="grands-choix">${['seul', 'menu'].map(f => `<button class="grand-choix" type="button" data-reponse="${f}"${choix.vu && choix.formule === f ? ' aria-pressed="true"' : ''}>
        <span class="grand-choix-photo">${f === 'menu' ? detour(F.photo, { lazy: false, cls: 'avec', sizes: '110px' }) : ''}${photoDe(p) ? detour(photoDe(p), { lazy: false, sizes: '180px' }) : ''}</span>
        <b>${F[f]}</b><span class="prix">${euros(prixDe(p, f))}</span></button>`).join('')}</div>`,
    option: p => {
      const o = OPTIONS[p.option];
      return `<h2 id="fiche-titre" tabindex="-1">${echap(o.question)}</h2>
      <div class="${o.images ? 'choix-images' : 'choix-couleurs'}">${o.liste.map(v => `<button type="button" data-reponse="${echap(v)}"${choix.option === v ? ' aria-pressed="true"' : ''}>${o.images ? imageOption(o, v) : `<i class="sauce${o.couleurs[v] ? '' : ' sans'}"${o.couleurs[v] ? ` style="background-color:${o.couleurs[v]}"` : ''} aria-hidden="true"></i>`}<span>${echap(v)}</span></button>`).join('')}</div>`;
    },
    fin: p => `<h2 id="fiche-titre" tabindex="-1">C’est bien ça ?</h2>
      <div class="fin-plat">${vignette(p, '150px')}<p><b>${echap(p.nom)}</b>${[p.menu ? F[choix.formule] : '', choix.option].filter(Boolean).map(x => `<span>${echap(x)}</span>`).join('')}${!p.menu && p.cat === 'assiettes' && choix.option ? '<span>Salade, tomates, oignons, frites et blé cassé</span>' : ''}</p></div>
      ${suppsDe(p).length ? `<fieldset class="champ"><legend>Un supplément ?</legend><div class="supplements">${suppsDe(p).map(x => `<label class="option"><input type="checkbox" name="supp" value="${x.id}"${choix.supp.includes(x.id) ? ' checked' : ''}><span>${echap(x.nom.replace(/^Supplément (.)/, (m, a) => a.toUpperCase()))}<small class="prix">+ ${euros(x.prix)}</small></span></label>`).join('')}</div></fieldset>` : ''}
      <div class="combien"><b id="fiche-combien">Combien ?</b><div class="quantite" role="group" aria-labelledby="fiche-combien"><button type="button" data-qte="-1" aria-label="Un de moins">−</button><output aria-live="polite">${choix.qte}</output><button type="button" data-qte="1" aria-label="Un de plus">+</button></div></div>
      <details class="demande"${choix.note ? ' open' : ''}><summary>Une demande ? (sans oignons, bien cuit…)</summary><label class="sr" for="f-note">Votre demande</label><textarea class="zone" id="f-note" name="note" maxlength="160">${echap(choix.note)}</textarea></details>`,
  };

  function rendreFiche() {
    const { p, i, etapes } = choix, etape = etapes[i];
    ficheForm.innerHTML = `
      <div class="fiche-tete">
        ${i > 0 ? `<button class="rond" type="button" data-fiche-retour aria-label="Revenir à la question d’avant">${icone('retour')}</button>` : '<span class="fiche-tete-vide"></span>'}
        <b>${echap(p.cat === 'boissons' ? 'Une boisson' : p.nom)}</b>
        <button class="rond" type="button" data-fermer-fiche aria-label="Fermer">${icone('fermer')}</button>
      </div>
      <div class="fiche-corps">${ETAPES_FICHE[etape](p)}</div>
      ${etape === 'fin' ? '<div class="fiche-pied"><button class="btn btn-plein" type="submit"><span>Oui, ajouter</span><span class="prix" data-fiche-total></span></button></div>' : ''}`;
    if (etape === 'fin') majFiche();
    $('.fiche-corps', ficheForm).scrollTop = 0;
  }
  function majFiche() {
    $('[data-fiche-total]', ficheForm).textContent = euros((prixDe(choix.p, choix.formule) + prixSupps(choix.p, choix.supp)) * choix.qte);
    $('[data-qte="-1"]', ficheForm).disabled = choix.qte <= 1;
  }
  function reculerFiche() {
    if (!choix || choix.i <= 0) return false;
    choix.i -= 1; rendreFiche(); viserTitre(fiche);
    return true;
  }
  function validerFiche() {
    const { p, formule, option, supp, note, qte } = choix;
    ajouterAuPanier(p.id, { ...ligneVide, formule, option, supp: SUPPS.map(x => x.id).filter(id => supp.includes(id)), note: note.trim(), qte });
    fermerDialog(fiche);
    toast(`${qte > 1 ? qte + ' × ' : ''}${p.cat === 'boissons' ? option : p.nom}, c’est ajouté`);
  }

  ficheForm.addEventListener('click', e => {
    const r = e.target.closest('[data-reponse]');
    if (r) {
      if (choix.etapes[choix.i] === 'frites') { choix.formule = r.dataset.reponse; choix.vu = true; } else choix.option = r.dataset.reponse;
      if (choix.i + 1 >= choix.etapes.length) return validerFiche();
      choix.i += 1; rendreFiche();
      return viserTitre(fiche);
    }
    const q = e.target.closest('[data-qte]');
    if (q) {
      choix.qte = Math.min(20, Math.max(1, choix.qte + Number(q.dataset.qte)));
      $('.quantite output', ficheForm).textContent = choix.qte;
      return majFiche();
    }
    if (e.target.closest('[data-fiche-retour]')) return reculerFiche();
    if (e.target.closest('[data-fermer-fiche]')) fermerDialog(fiche);
  });
  ficheForm.addEventListener('change', e => {
    if (e.target.name === 'supp') { choix.supp = $$('input[name="supp"]:checked', ficheForm).map(c => c.value); majFiche(); }
  });
  ficheForm.addEventListener('input', e => { if (e.target.name === 'note') choix.note = e.target.value; });
  ficheForm.addEventListener('submit', e => { e.preventDefault(); if (choix.etapes[choix.i] === 'fin') validerFiche(); });

  /* ---------- Fenêtres ---------- */
  /* Affiche ou efface l'erreur d'un champ ; renvoie true si le champ est valide */
  function verifierChamp(champ, valide) {
    if (!champ) return true;
    const msg = (champ.getAttribute('aria-describedby') || '').split(' ').map(id => document.getElementById(id)).find(el => el && el.matches('.erreur'));
    champ.toggleAttribute('aria-invalid', !valide);
    if (!valide) champ.setAttribute('aria-invalid', 'true');
    if (msg) msg.hidden = valide;
    return valide;
  }
  /* Le bouton « retour » du téléphone revient à la question d'avant, ou ferme la fenêtre, sans quitter le site */
  let retourPret = false, hauteur = 0;
  const armerRetour = () => { if (!retourPret) { hauteur = window.scrollY; history.scrollRestoration = 'manual'; history.pushState({ efes: 1 }, ''); retourPret = true; } };
  /* La page reste exactement où elle était quand la fenêtre se ferme */
  const remettre = () => { const y = hauteur; const f = () => window.scrollTo({ top: y, behavior: 'instant' }); f(); requestAnimationFrame(() => { f(); if (!retourPret) history.scrollRestoration = 'auto'; }); };
  window.addEventListener('popstate', () => {
    if (!retourPret) return;
    retourPret = false;
    remettre();
    if (fiche.open) { if (!reculerFiche()) fermerDialog(fiche); }
    else if (panierDlg.open && !reculerPanier()) fermerDialog(panierDlg);
    if (fiche.open || panierDlg.open) armerRetour();
  });

  const dernierFocus = new Map();
  function ouvrirDialog(d) {
    dernierFocus.set(d, document.activeElement);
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
        if (retourPret) { retourPret = false; window.addEventListener('popstate', remettre, { once: true }); history.back(); }
      }
      const f = dernierFocus.get(d);
      if (f && document.contains(f)) f.focus({ preventScroll: true });
    });
    d.addEventListener('click', e => { if (e.target === d) fermerDialog(d); });
  });

  /* ---------- Commande : 1. les plats, 2. l'heure, 3. le prénom ---------- */
  let panier = lire(CLE_PANIER, []).filter(l => parId[l.id]);
  let commandeEnvoyee = false;
  let etapePanier = 0;
  let toutesLesHeures = false;
  let dernierRecap = { retrait: '', texte: '' };
  let panierOuvertA = Date.now();

  const cleLigne = (id, o) => [id, o.formule, o.boisson, o.base, o.viandes, o.option || '', (o.supp || []).join('+'), o.note].join('|');
  const ligneVide = { formule: 'seul', boisson: '', base: '', viandes: '', option: '', supp: [], note: '', qte: 1 };
  function ajouterAuPanier(id, o) {
    const k = cleLigne(id, o);
    const existante = panier.find(l => l.k === k);
    if (existante) existante.qte = Math.min(20, existante.qte + o.qte);
    else panier.push({ k, id, formule: o.formule, boisson: o.boisson, base: o.base, viandes: o.viandes, option: o.option || '', supp: o.supp || [], note: o.note, qte: o.qte });
    commandeEnvoyee = false;
    suivre('ajout-panier');
    sauver();
  }
  const prixLigne = l => arrondi((prixDe(parId[l.id], l.formule) + prixSupps(parId[l.id], l.supp)) * l.qte);
  const totalPanier = () => arrondi(panier.reduce((s, l) => s + prixLigne(l), 0));
  const nbArticles = () => panier.reduce((s, l) => s + l.qte, 0);

  function sauver() { ecrire(CLE_PANIER, panier); majCompteurs(); rendrePanier(); rendreCote(); rendreReprise(); }

  function majCompteurs() {
    const n = nbArticles();
    $$('[data-compteur]').forEach(el => {
      if (el.textContent !== String(n)) { el.classList.remove('saut'); void el.offsetWidth; el.classList.add('saut'); }
      el.textContent = n;
      el.classList.toggle('zero', n === 0);
    });
    $$('[data-total-nav]').forEach(el => { el.textContent = euros(totalPanier()); });
    $$('[data-si-plein]').forEach(el => { el.hidden = n === 0; });
    $$('[data-si-vide]').forEach(el => { el.hidden = n > 0; });
    majQuantites();
  }

  function detailLigne(l) {
    const d = [];
    const p = parId[l.id];
    if (l.formule === 'menu') d.push(`${F.menu}`);
    else if (p.menu) d.push(F.seul);
    if (l.option) d.push(`${(OPTIONS[p.option] || {}).etiquette || 'Choix'} : ${l.option}`);
    (l.supp || []).forEach(id => { const x = SUPPS.find(y => y.id === id); if (x) d.push(x.nom); });
    if (l.base) d.push('Base : ' + l.base);
    if (l.viandes) d.push('Viande : ' + l.viandes);
    if (l.note) d.push('« ' + l.note + ' »');
    return d;
  }

  const brouillon = lire('efes.client.v1', { nom: '', retrait: '', remarque: '' });
  const garderBrouillon = () => ecrire('efes.client.v1', brouillon);

  /* À l'écran, une boisson porte son nom, et les réponses s'affichent sans étiquette */
  const nomLigne = l => (parId[l.id].cat === 'boissons' && l.option ? l.option : parId[l.id].nom);
  const reponses = l => [parId[l.id].menu ? F[l.formule] : '', parId[l.id].cat === 'boissons' ? '' : l.option, ...(l.supp || []).map(id => (SUPPS.find(x => x.id === id) || {}).nom), l.note ? `« ${l.note} »` : ''].filter(Boolean);

  function ouvrirPanier(etape = 0) {
    suivre('ouverture-panier');
    etapePanier = panier.length && !apercu ? etape : 0;
    toutesLesHeures = false;
    panierOuvertA = Date.now();
    rendrePanier();
    if (!panierDlg.open) ouvrirDialog(panierDlg);
    viserTitre(panierDlg);
  }
  function allerEtape(n) { etapePanier = n; rendrePanier(); viserTitre(panierDlg); }
  function reculerPanier() {
    if (commandeEnvoyee || etapePanier <= 0) return false;
    allerEtape(etapePanier - 1);
    return true;
  }

  const appelDiscret = () => `<p class="petit-texte">Vous préférez téléphoner ? <a href="tel:${R.telephoneIntl}">${R.telephone}</a></p>`;

  function rendrePanier() {
    const corps = $('[data-panier-corps]'), pied = $('[data-panier-pied]');
    if (!panier.length && !commandeEnvoyee) etapePanier = 0;
    $('[data-panier-retour]').hidden = commandeEnvoyee || etapePanier === 0;
    $('[data-panier-etape]').textContent = commandeEnvoyee || !panier.length || apercu ? '' : `${etapePanier + 1} sur 3`;
    if (commandeEnvoyee && !parWhatsApp) {
      corps.innerHTML = `<div class="envoye">
        <span class="envoye-icone envoye-tel">${icone('tel')}</span>
        <h2 tabindex="-1">Appelez-nous pour la passer</h2>
        <p>Votre commande est prête à lire. On la prépare pour <b>${echap(dernierRecap.retrait)}</b>.</p>
        <a class="btn btn-plein" href="tel:${R.telephoneIntl}">${icone('tel')}Appeler le ${R.telephone}</a>
        <div class="recap" aria-label="Votre commande">${echap(dernierRecap.texte)}</div>
      </div>`;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est commandé</button>
        <button class="lien-discret" type="button" data-modifier>Revenir à ma commande</button>`;
      return;
    }
    if (commandeEnvoyee) {
      corps.innerHTML = `<div class="envoye">
        <span class="envoye-icone">${icone('envoi')}</span>
        <h2 tabindex="-1">Dans WhatsApp, appuyez sur ce bouton vert</h2>
        <p>Votre commande est déjà écrite. Elle part quand vous appuyez sur <b>Envoyer</b>.</p>
        <p class="petit-texte">WhatsApp ne s’est pas ouvert ? Appelez le <a href="tel:${R.telephoneIntl}">${R.telephone}</a>.</p>
      </div>`;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est envoyé</button>
        <button class="lien-discret" type="button" data-modifier>Revenir à ma commande</button>`;
      return;
    }
    if (!panier.length) {
      corps.innerHTML = `${blocReprise('panier')}<div class="panier-vide"><h2 tabindex="-1">Rien pour le moment</h2><p>Touchez un plat de la carte, il s’ajoute ici.</p><a class="btn" href="#carte" data-fermer-panier>Voir la carte</a></div>`;
      pied.innerHTML = appelDiscret();
      return;
    }
    ETAPES_PANIER[etapePanier](corps, pied);
    corps.scrollTop = etapePanier ? 0 : corps.scrollTop;
  }

  const ETAPES_PANIER = [
    /* 1. Les plats */
    (corps, pied) => {
      corps.innerHTML = `
      <ul class="lignes">${panier.map((l, i) => {
        const p = parId[l.id], o = OPTIONS[p.option];
        const img = o && o.images && l.option ? `<span class="vignette">${imageOption(o, l.option)}</span>` : vignette(p, '72px');
        return `<li class="ligne">${img}
          <p class="ligne-haut"><b>${echap(nomLigne(l))}</b><b class="prix">${euros(prixLigne(l))}</b></p>
          <p class="ligne-detail">${reponses(l).map(echap).join('<br>')}</p>
          <div class="quantite" role="group" aria-label="Quantité de ${echap(p.nom)}">
            <button type="button" data-ligne-qte="${i}" data-delta="-1" aria-label="${l.qte > 1 ? 'Un de moins' : 'Retirer de la commande'}">${l.qte > 1 ? '−' : icone('poubelle')}</button>
            <output>${l.qte}</output>
            <button type="button" data-ligne-qte="${i}" data-delta="1" aria-label="Un de plus">+</button>
          </div></li>`;
      }).join('')}</ul>
      ${suggestions()}`;
      const total = `<div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
        ${economie() > 0 ? `<p class="economie">${icone('check')}Vous économisez <b>${euros(economie())}</b> par rapport à la livraison Uber Eats</p>` : ''}`;
      /* APERÇU : tant que le gérant n'a pas signé, pas de commande en ligne, seulement par téléphone
         (sauf avec ?essai dans l'adresse, pour la démonstration au gérant) */
      pied.innerHTML = apercu ? `${total}
        <p class="apercu-panier">Ce site est un aperçu : la commande en ligne n’est pas encore ouverte. Pour commander, appelez le <b>${R.telephone}</b>.</p>
        <a class="btn btn-plein" href="tel:${R.telephoneIntl}">${icone('tel')}Commander par téléphone</a>`
        : `${total}<button class="btn btn-plein" type="button" data-etape="1">Continuer</button>`;
    },
    /* 2. L'heure : on touche la sienne */
    (corps, pied) => {
      const options = creneauxRetrait();
      const heure = o => o.replace(/^(\S+ )(?=\d|minuit)/, '');
      const bouton = o => `<button type="button" data-heure="${echap(o)}"${o === brouillon.retrait ? ' aria-pressed="true"' : ''}>${echap(heure(o))}</button>`;
      const suite = options.differe ? options : options.slice(1);
      const montrees = toutesLesHeures ? suite : suite.slice(0, 9);
      const jour = options.differe && /^(\S+) \d/.test(options[0]) ? options[0].split(' ')[0] : '';
      const immediat = options.differe ? null : options[0].match(/^(.+) \((.+)\)$/);
      corps.innerHTML = `<h2 class="question" tabindex="-1">Vous venez quand ?</h2>
        ${options.differe ? `<p class="alerte">${statut().ouvert ? 'Il est trop tard pour ce soir.' : 'C’est fermé pour le moment.'} Choisissez une heure, votre commande sera prête.</p>` : `<button class="tout-de-suite" type="button" data-heure="${echap(options[0])}"><b>${echap(immediat[1])}</b><span>${echap(immediat[2])}</span></button>`}
        ${montrees.length ? `<h3 class="heures-titre">${jour || (options.differe ? 'Aujourd’hui' : 'Ou plus tard')}</h3><div class="heures">${montrees.map(bouton).join('')}</div>` : ''}
        ${suite.length > montrees.length ? '<button class="lien-discret" type="button" data-toutes-heures>Voir les autres heures</button>' : ''}`;
      pied.innerHTML = '';
    },
    /* 3. Le prénom, puis WhatsApp */
    (corps, pied) => {
      corps.innerHTML = `<form class="commande" data-commande novalidate>
        <h2 class="question" tabindex="-1"><label for="c-nom">Votre prénom ?</label></h2>
        <div class="champ"><input class="saisie saisie-grande" id="c-nom" name="nom" autocomplete="given-name" enterkeyhint="send" required minlength="2" maxlength="40" value="${echap(brouillon.nom)}" placeholder=" " aria-describedby="aide-nom err-nom"><p class="erreur" id="err-nom" role="alert" hidden>Écrivez votre prénom ici.</p><p class="petit-texte" id="aide-nom">On vous appelle par votre prénom au comptoir.</p></div>
        <div class="piege" aria-hidden="true"><label for="c-site">Ne pas remplir</label><input id="c-site" name="site" tabindex="-1" autocomplete="off"></div>
        <details class="demande"${brouillon.remarque ? ' open' : ''}><summary>Un mot pour la cuisine ?</summary><label class="sr" for="c-remarque">Votre mot pour la cuisine</label><input class="saisie" id="c-remarque" name="remarque" maxlength="140" value="${echap(brouillon.remarque)}" placeholder="Ex. couverts, sauces à part"></details>
        <p class="erreur" id="err-envoi" role="alert" hidden></p>
      </form>`;
      pied.innerHTML = `<div class="total"><span>${echap(brouillon.retrait.replace(/^Dès que possible \((.+)\)$/, 'Dès que possible, $1'))}</span><strong class="prix">${euros(totalPanier())}</strong></div>
        ${parWhatsApp ? `<button class="btn btn-whatsapp btn-plein" type="button" data-envoyer>${icone('whatsapp')}Envoyer ma commande</button>
        <p class="petit-texte">WhatsApp s’ouvre avec votre commande déjà écrite. Vous payez au comptoir.</p>${appelDiscret()}`
        : `<button class="btn btn-plein" type="button" data-envoyer>${icone('tel')}Commander par téléphone</button>
        <p class="petit-texte">Votre commande s’affiche, prête à lire au téléphone. Vous payez au comptoir.</p>`}`;
    },
  ];

  /* Ordinateur : la commande reste visible à côté de la carte */
  function rendreCote() {
    const zone = $('[data-cote]'); if (!zone) return;
    zone.innerHTML = panier.length ? `<ul class="cote-lignes">${panier.map((l, i) => {
      const p = parId[l.id], d = reponses(l).join(', ');
      return `<li><span class="cote-nom">${echap(nomLigne(l))}${d ? `<small>${echap(d)}</small>` : ''}</span><b class="prix">${euros(prixLigne(l))}</b>
        <div class="quantite" role="group" aria-label="Quantité de ${echap(p.nom)}"><button type="button" data-ligne-qte="${i}" data-delta="-1" aria-label="${l.qte > 1 ? 'Un de moins' : 'Retirer de la commande'}">${l.qte > 1 ? '−' : icone('poubelle')}</button><output>${l.qte}</output><button type="button" data-ligne-qte="${i}" data-delta="1" aria-label="Un de plus">+</button></div></li>`;
    }).join('')}</ul>
      <div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
      <button class="btn btn-plein" type="button" data-ouvrir-panier data-vers="1">Commander</button>`
      : `<p class="cote-vide">Touchez un plat de la carte, il s’ajoute ici.</p>`;
  }

  /* Ce qu'il manque à la commande : une boisson, un dessert, des frites */
  const SUGGESTIONS = { boisson: 'canette', dessert: 'baklava', accompagnement: 'frites' };
  function suggestions() {
    const rayons = new Set(panier.map(l => parId[l.id].cat));
    const manque = {
      boisson: !rayons.has('boissons'),
      dessert: !rayons.has('desserts'),
      accompagnement: !panier.some(l => l.formule === 'menu' || l.id === 'pizza-turque-frites') && !rayons.has('accompagnements') && !rayons.has('assiettes'),
    };
    const liste = Object.keys(SUGGESTIONS).filter(t => manque[t] && parId[SUGGESTIONS[t]]).map(t => parId[SUGGESTIONS[t]]);
    if (!liste.length) return '';
    return `<div class="suggestions"><h3>Avec ça ?</h3><div class="suggestions-liste">${liste.map(p =>
      `<button class="suggestion" type="button" data-suggestion="${p.id}">${vignette(p, '80px')}<span>${echap(p.cat === 'boissons' ? 'Une boisson' : p.id === 'frites' ? 'Des frites' : 'Un baklava')}</span><b class="prix">+ ${euros(prixDe(p))}</b></button>`).join('')}</div></div>`;
  }

  /* Économie par rapport à Uber Eats : seulement quand le site affiche les prix comptoir (diviseurPrix > 1) */
  const economie = () => (R.diviseurPrix || 1) > 1
    ? arrondi(panier.reduce((s, l) => s + ((l.formule === 'menu' ? parId[l.id].menu : parId[l.id].prix) || 0) * l.qte, 0) - totalPanier())
    : 0;

  /* ---------- « Comme la dernière fois » : la dernière commande envoyée, à recommander en un geste ---------- */
  const CLE_DERNIERE = 'efes.derniere-commande.v1';
  const derniereCommande = () => {
    const d = lire(CLE_DERNIERE, null);
    if (!d || !Array.isArray(d.lignes)) return null;
    const lignes = d.lignes.filter(l => parId[l.id] && l.qte > 0);
    return lignes.length ? { date: d.date, lignes } : null;
  };
  function blocReprise(ou) {
    const d = derniereCommande();
    if (!d) return '';
    const total = arrondi(d.lignes.reduce((s, l) => s + prixLigne(l), 0));
    const noms = d.lignes.map(l => `${l.qte} × ${parId[l.id].nom}${l.formule === 'menu' ? ` (${F.court})` : ''}`);
    const resume = noms.slice(0, 2).join(', ') + (noms.length > 2 ? ` et ${noms.length - 2} autre${noms.length > 3 ? 's' : ''}` : '');
    return `<div class="reprise reprise-${ou}">
      <div class="reprise-texte"><b>Comme la dernière fois ?</b><span>${echap(resume)} · <span class="prix">${euros(total)}</span></span></div>
      <button class="btn reprise-btn" type="button" data-recommander>Reprendre la même commande</button>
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

  function envoyerCommande() {
    const form = $('[data-commande]', panierDlg); if (!form) return;
    const errEnvoi = $('#err-envoi', panierDlg);
    errEnvoi.hidden = true;
    const nom = form.nom.value.trim().replace(/\s+/g, ' ');
    if (!verifierChamp(form.nom, /^[\p{L}][\p{L}' -]{1,39}$/u.test(nom))) { form.nom.focus(); return; }
    // Anti-robot : le champ piège doit rester vide et un humain met au moins 3 s à remplir
    if (form.site.value || Date.now() - panierOuvertA < 3000) {
      errEnvoi.textContent = 'Tout est bon ? Appuyez encore une fois sur le bouton.';
      errEnvoi.hidden = false;
      return;
    }
    // L'heure choisie est peut-être passée pendant ce temps
    const options = creneauxRetrait();
    if (!options.includes(brouillon.retrait)) {
      if (options.differe || !brouillon.retrait.startsWith('Dès que possible')) return allerEtape(1);
      brouillon.retrait = options[0]; garderBrouillon();
    }
    // Une commande par minute au maximum
    const derniere = Number(lire('efes.dernier-envoi.v1', 0));
    const attente = Math.ceil((60000 - (Date.now() - derniere)) / 1000);
    if (attente > 0) {
      errEnvoi.textContent = `Une commande vient d’être envoyée. Patientez ${attente} s avant d’en envoyer une autre, ou appelez-nous.`;
      errEnvoi.hidden = false;
      return;
    }
    const f = { nom, retrait: brouillon.retrait, remarque: form.remarque.value.trim() };
    ecrire('efes.dernier-envoi.v1', Date.now());
    if (parWhatsApp) {
      window.open(`https://wa.me/${R.whatsapp}?text=${encodeURIComponent(messageWhatsApp(f))}`, '_blank', 'noopener');
      suivre('commande-whatsapp');
    } else {
      dernierRecap = { retrait: f.retrait.replace(/^Dès que possible \((vers [^)]+)\)$/, 'dès que possible, $1'), texte: messageWhatsApp(f).split('\n').slice(2).join('\n') };
      suivre('commande-telephone');
    }
    ecrire(CLE_DERNIERE, { date: Date.now(), lignes: panier.map(({ id, formule, boisson, base, viandes, option, supp, note, qte }) => ({ id, formule, boisson, base, viandes, option, supp, note, qte })) });
    commandeEnvoyee = true;
    rendrePanier();
    viserTitre(panierDlg);
  }

  /* − et + d'une ligne de la commande (fenêtre et colonne de droite) */
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-ligne-qte]'); if (!q) return;
    const i = Number(q.dataset.ligneQte), l = panier[i]; if (!l) return;
    const zone = q.closest('[data-cote]') ? '[data-cote]' : '[data-panier-corps]', delta = q.dataset.delta;
    l.qte = Math.min(20, l.qte + Number(delta));
    if (l.qte <= 0) panier.splice(i, 1);
    commandeEnvoyee = false;
    sauver();
    const meme = $(`${zone} [data-ligne-qte="${Math.min(i, panier.length - 1)}"][data-delta="${delta}"]`);
    if (meme) meme.focus({ preventScroll: true });
  });

  panierDlg.addEventListener('click', e => {
    const et = e.target.closest('[data-etape]');
    if (et) return allerEtape(Number(et.dataset.etape));
    const h = e.target.closest('[data-heure]');
    if (h) { brouillon.retrait = h.dataset.heure; garderBrouillon(); return allerEtape(2); }
    if (e.target.closest('[data-toutes-heures]')) { toutesLesHeures = true; return rendrePanier(); }
    if (e.target.closest('[data-panier-retour]')) return reculerPanier();
    const sug = e.target.closest('[data-suggestion]');
    if (sug) {
      const p = parId[sug.dataset.suggestion];
      if (questionsDe(p).length) return ouvrirFiche(p.id);
      return ajouterAuPanier(p.id, { ...ligneVide });
    }
    if (e.target.closest('[data-fermer-panier]')) return fermerDialog(panierDlg);
    if (e.target.closest('[data-vider]')) { panier = []; commandeEnvoyee = false; sauver(); fermerDialog(panierDlg); return toast('Merci, à tout de suite !'); }
    if (e.target.closest('[data-modifier]')) { commandeEnvoyee = false; return allerEtape(0); }
    if (e.target.closest('[data-envoyer]')) envoyerCommande();
  });
  panierDlg.addEventListener('submit', e => { e.preventDefault(); envoyerCommande(); });
  panierDlg.addEventListener('input', e => {
    const form = e.target.closest('[data-commande]'); if (!form) return;
    brouillon.nom = form.nom.value; brouillon.remarque = form.remarque.value;
    if (e.target.name === 'nom' && e.target.value.trim().length >= 2) verifierChamp(e.target, true);
    garderBrouillon();
  });

  /* ---------- Message court en bas d'écran ---------- */
  let minuteurToast;
  function toast(txt) {
    const t = $('[data-toast]');
    t.innerHTML = `${icone('check')}<span>${echap(txt)}</span>`;
    t.classList.add('visible');
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => t.classList.remove('visible'), 2400);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ouvrir-panier]');
    if (b) ouvrirPanier(Number(b.dataset.vers || 0));
  });

  /* « Efes » s'écrit à la plume à l'arrivée ; une fois fini, on retire le masque */
  const plume = $('[data-plume]');
  if (plume) {
    const fini = () => plume.classList.add('ecrit');
    if (mouvementReduit) fini(); else { const t = $$('.trait', plume).pop(); t.addEventListener('animationend', fini, { once: true }); setTimeout(fini, 4000); }
  }

  /* ---------- Démarrage ---------- */
  rendreCarte();
  rendreBieres();
  rendreHoraires();
  majStatut();
  majCompteurs();
  rendrePanier();
  rendreCote();
  rendreReprise();
  majRayonActif();
  /* Suivi des contacts : appel, itinéraire, livraison */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.href.startsWith('tel:')) suivre('appel');
    else if (a.href.includes('ubereats.com')) suivre('uber-eats');
    else if (a.href.includes('google.com/maps')) suivre(a.dataset.suivi || 'itineraire');
  });
  setInterval(majStatut, 60 * 1000);

  /* Pour les tests */
  window.__efes = { ouvrirPanier, statut, creneauxRetrait, messageWhatsApp, panier: () => panier };
})();
