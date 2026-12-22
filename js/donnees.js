/* =====================================================================
   RESTAURANT EFES · Réglages du restaurant + carte
   C'est le seul fichier à modifier au quotidien (prix, horaires, plats).
   Carte et prix recopiés de la carte papier du restaurant.
   ===================================================================== */

window.EFES = {

  /* ---------- Réglages ---------- */
  reglages: {
    nom: 'Efes',
    adresse: '88 rue Jean Jaurès',
    codePostal: '77130',
    ville: 'Montereau-Fault-Yonne',
    telephone: '01 64 70 03 66',
    telephoneIntl: '+33164700366',
    /* Numéro MOBILE qui reçoit les commandes sur WhatsApp (format international, sans +), ex. '33612345678'.
       Vide = pas de WhatsApp : le client voit sa commande à l'écran et appelle le restaurant pour la passer. */
    /* ▼▼▼ LA SEULE LIGNE À CHANGER À LA SIGNATURE : le mobile WhatsApp du restaurant (ex. 06 12 34 56 78 → '33612345678') ▼▼▼ */
    whatsapp: '33763676191',
    email: null,                      // ['nom', 'domaine.fr'] : écrit en deux morceaux contre les robots de spam
    uberEats: '',
    googleMaps: 'https://www.google.com/maps/search/?api=1&query=Efes+88+rue+Jean+Jaur%C3%A8s+77130+Montereau-Fault-Yonne',
    titresRestaurant: [],             // ex. ['Swile', 'Pluxee'] : vide = la ligne n'est pas affichée

    /* Horaires : 0 = dimanche … 6 = samedi. Plusieurs créneaux possibles : [['11:00','14:30'],['18:00','23:00']]
       Les mêmes horaires tous les jours s'affichent sur une ligne, sinon le site affiche un tableau par jour. */
    horaires: {
      0: [['11:00', '24:00']],
      1: [['11:00', '24:00']],
      2: [['11:00', '24:00']],
      3: [['11:00', '24:00']],
      4: [['11:00', '24:00']],
      5: [['11:00', '24:00']],
      6: [['11:00', '24:00']],
    },
    delaiPreparation: 15,             // minutes, pour le premier créneau de retrait proposé
    diviseurPrix: 1,
    apercu: true,                     // APERÇU avant signature : bandeau + commande par téléphone seulement. À la signature : false.

    /* Mesure d'audience GoatCounter (gratuite, sans cookie). Vide = aucune mesure. */
    analytics: { goatcounter: '' },
  },

  /* « Formule » des sandwichs : avec ou sans frites (champ « menu » des plats = prix avec frites) */
  formule: { question: 'Avec des frites ?', seul: 'Sans frites', menu: 'Avec frites', court: 'avec frites', photo: 'frites' },

  /* Listes de choix : le site pose la question en grand, le client touche sa réponse.
     couleurs = la couleur de chaque sauce · images = la photo de chaque boisson (assets/img/boissons) */
  options: {
    sauces: { question: 'Quelle sauce ?', etiquette: 'Sauce', liste: ['Sauce blanche', 'Harissa', 'Ketchup', 'Mayonnaise', 'Moutarde', 'Samouraï', 'Algérienne', 'Barbecue', 'Sans sauce'],
      couleurs: { 'Sauce blanche': '#fdfcf8', 'Harissa': '#a81c10', 'Ketchup': '#d3241b', 'Mayonnaise': '#f6e7a8', 'Moutarde': '#dba514', 'Samouraï': '#ee7b3a', 'Algérienne': '#d8913f', 'Barbecue': '#4d1d10' } },
    boissons: { question: 'Quelle boisson ?', etiquette: 'Boisson', liste: ['Coca-Cola Light', 'Coca Zero', 'Coca Cherry', 'Orangina', 'Oasis Tropical', 'Oasis Orange', 'Ice-Tea Pêche', 'Fanta Orange', 'Fanta Citron', 'Minute Maid Orange', 'Minute Maid Pomme', 'Gini', 'Sprite', 'Perrier', 'Ayran', 'Cristaline (50 cl)'],
      images: { 'Coca-Cola Light': 'coca-light', 'Coca Zero': 'coca-zero', 'Coca Cherry': 'coca-cherry', 'Orangina': 'orangina', 'Oasis Tropical': 'oasis-tropical', 'Oasis Orange': 'oasis-orange', 'Ice-Tea Pêche': 'ice-tea', 'Fanta Orange': 'fanta-orange', 'Fanta Citron': 'fanta-citron', 'Minute Maid Orange': 'minute-maid-orange', 'Minute Maid Pomme': 'minute-maid-pomme', 'Gini': 'gini', 'Sprite': 'sprite', 'Perrier': 'perrier', 'Ayran': 'ayran', 'Cristaline (50 cl)': 'eau' } },
  },
  /* Suppléments proposés sur les sandwichs */
  supplements: [
    { id: 'fromage', nom: 'Supplément fromage', prix: 0.50 },
    { id: 'oeuf', nom: 'Supplément œuf', prix: 1.00 },
  ],

  /* ---------- Rayons (ordre d'affichage) ----------
     nom et vignette = dans la barre du haut · titre = grand titre doré · texte = sous le titre · note = en bas du rayon
     affichage : 'liste' (photo, nom, points, prix), 'photos' (pareil, photos plus grandes), 'choix' (une case par choix)
     photo = grande photo du rayon (facultatif) */
  categories: [
    { id: 'assiettes', nom: 'Assiettes', vignette: 'p:assiette-classique', titre: 'Nos assiettes', affichage: 'liste', photo: 'p:assiette-mixte',
      texte: 'Toutes servies avec salade, tomates, oignons, frites et blé cassé.' },
    { id: 'sandwichs', nom: 'Sandwichs', vignette: 'p:kebab', titre: 'Nos sandwichs', affichage: 'photos', supplements: true },
    { id: 'salades-pizzas', nom: 'Pizzas', vignette: 'p:pizza-turque', titre: 'Pizzas et salade', affichage: 'liste' },
    { id: 'accompagnements', nom: 'Frites', vignette: 'frites', titre: 'Frites et blé', affichage: 'liste' },
    { id: 'desserts', nom: 'Desserts', vignette: 'p:baklava', titre: 'Nos desserts', affichage: 'liste',
      note: 'Glaces au choix de 2,00 à 2,50 €, à demander au comptoir.' },
    { id: 'boissons', nom: 'Boissons', vignette: 'p:coca', titre: 'Nos boissons', affichage: 'choix', texte: 'la canette de 33 cl.' },
  ],

  /* ---------- Produits ----------
     nom = dans le panier et sur WhatsApp · carte = nom affiché dans le rayon · detail = petite ligne sous le nom
     prix = prix seul · menu = prix avec frites (sandwichs) · option = liste de choix ci-dessus
     photo = photo d'illustration ('p:<nom>' = assets/img/plats, sinon assets/img/cut). Pas de photo qui ressemble = pas de photo. */
  produits: [
    // Assiettes
    { id: 'assiette-efes',      cat: 'assiettes', nom: 'Assiette Efes',              carte: 'Efes', detail: 'Brochettes poulet, agneau et adana, avec döner', desc: 'Brochettes poulet, agneau et adana, avec döner.', prix: 12.00, option: 'sauces', photo: 'p:grille-efes' },
    { id: 'assiette-mixte',     cat: 'assiettes', nom: 'Assiette Mixte',             carte: 'Mixte', detail: 'Brochette de poulet, merguez, côtelette d’agneau et döner', desc: 'Brochette de poulet, merguez, côtelette d’agneau et döner.', prix: 11.00, option: 'sauces', photo: 'p:grille-mixte' },
    { id: 'assiette-cotelette', cat: 'assiettes', nom: 'Côtelettes d’agneau',        carte: 'Côtelettes d’agneau', detail: '2 pièces', desc: '2 côtelettes d’agneau.', prix: 10.00, option: 'sauces', photo: 'p:grille-cotelettes' },
    { id: 'assiette-doner',     cat: 'assiettes', nom: 'Assiette Döner kebab',       carte: 'Döner kebab', detail: 'Veau et dinde', desc: 'Döner veau et dinde.', prix: 8.50, option: 'sauces', photo: 'p:grille-doner' },
    { id: 'assiette-kofte',     cat: 'assiettes', nom: 'Assiette Köfte kebab',       carte: 'Köfte kebab', detail: 'Bœuf, 4 pièces', desc: '4 köfte de bœuf.', prix: 8.50, option: 'sauces', photo: 'p:grille-kofte' },
    { id: 'assiette-adana',     cat: 'assiettes', nom: 'Assiette Adana kebab',       carte: 'Adana kebab', detail: 'Brochette de viande hachée de bœuf', desc: 'Brochette de viande hachée de bœuf.', prix: 8.50, option: 'sauces', photo: 'p:grille-adana' },
    { id: 'assiette-poulet',    cat: 'assiettes', nom: 'Assiette Brochette de poulet', carte: 'Brochette de poulet', desc: 'Brochette de poulet grillée.', prix: 8.50, option: 'sauces', photo: 'p:grille-poulet' },
    { id: 'assiette-agneau',    cat: 'assiettes', nom: 'Assiette Brochette d’agneau',  carte: 'Brochette d’agneau', desc: 'Brochette d’agneau grillée.', prix: 9.00, option: 'sauces', photo: 'p:grille-agneau' },
    { id: 'assiette-merguez',   cat: 'assiettes', nom: 'Assiette Merguez',           carte: 'Merguez', detail: '3 pièces', desc: '3 merguez.', prix: 8.50, option: 'sauces', photo: 'p:grille-merguez' },
    { id: 'assiette-chika',     cat: 'assiettes', nom: 'Assiette Chicken Chika fromage', carte: 'Chicken Chika fromage', desc: 'Poulet et fromage.', prix: 9.00, option: 'sauces', photo: 'p:grille-chika' },
    { id: 'assiette-escalope',  cat: 'assiettes', nom: 'Assiette Escalope de poulet', carte: 'Escalope de poulet', desc: 'Escalope de poulet.', prix: 9.00, option: 'sauces', photo: 'p:grille-escalope' },
    { id: 'assiette-steak',     cat: 'assiettes', nom: 'Assiette Steak haché',       carte: 'Steak haché', detail: '3 pièces', desc: '3 steaks hachés.', prix: 8.50, option: 'sauces', photo: 'p:grille-steak' },
    { id: 'assiette-ailes',     cat: 'assiettes', nom: 'Assiette Ailes de poulet',   carte: 'Ailes de poulet', desc: 'Ailes de poulet.', prix: 8.50, option: 'sauces', photo: 'p:grille-ailes' },
    { id: 'plat-du-jour',       cat: 'assiettes', nom: 'Plat du jour',               carte: 'Plat du jour', detail: 'Demandez-le au comptoir ou par téléphone', desc: 'Demandez le plat du jour au comptoir ou par téléphone.', prix: 8.50 },

    // Sandwichs (prix sans frites / avec frites)
    { id: 'doner',      cat: 'sandwichs', nom: 'Sandwich Döner kebab',       carte: 'Döner kebab', detail: 'Veau et dinde, salade, tomates, oignons', desc: 'Döner veau et dinde, salade, tomates, oignons.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'p:kebab' },
    { id: 'kofte',      cat: 'sandwichs', nom: 'Sandwich Köfte',             carte: 'Köfte', detail: 'Köfte de bœuf', desc: 'Köfte de bœuf.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'p:kefta' },
    { id: 'adana',      cat: 'sandwichs', nom: 'Sandwich Adana',             carte: 'Adana', detail: 'Brochette de viande hachée de bœuf', desc: 'Brochette de viande hachée de bœuf.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'kebab' },
    { id: 'poulet',     cat: 'sandwichs', nom: 'Sandwich Brochette poulet',  carte: 'Brochette poulet', detail: 'Brochette de poulet grillée', desc: 'Brochette de poulet grillée.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'p:paprika' },
    { id: 'agneau',     cat: 'sandwichs', nom: 'Sandwich Brochette agneau',  carte: 'Brochette agneau', detail: 'Brochette d’agneau grillée', desc: 'Brochette d’agneau grillée.', prix: 5.50, menu: 6.00, option: 'sauces', photo: 'p:agneau' },
    { id: 'merguez',    cat: 'sandwichs', nom: 'Sandwich Merguez',           carte: 'Merguez', detail: 'Merguez grillées', desc: 'Merguez grillées.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'p:merguez' },
    { id: 'chika',      cat: 'sandwichs', nom: 'Sandwich Chicken Chika fromage', carte: 'Chicken Chika fromage', detail: 'Poulet et fromage fondu', desc: 'Poulet et fromage fondu.', prix: 5.50, menu: 6.00, option: 'sauces', photo: 'p:chicken-curry' },
    { id: 'americain',  cat: 'sandwichs', nom: 'Sandwich Américain',         carte: 'Américain', detail: 'Steak haché dans une baguette', desc: 'Steak haché dans une baguette.', prix: 5.00, menu: 5.50, option: 'sauces', photo: 'p:americain' },
    { id: 'hamburger',  cat: 'sandwichs', nom: 'Hamburger',                  carte: 'Hamburger', detail: 'Steak haché dans un pain burger', desc: 'Steak haché dans un pain burger.', prix: 3.00, menu: 4.00, option: 'sauces', photo: 'p:cheese' },
    { id: 'panini',     cat: 'sandwichs', nom: 'Panini',                     carte: 'Panini', detail: 'Pressé et servi bien chaud', desc: 'Pressé et servi bien chaud.', prix: 4.00, menu: 5.00, option: 'sauces', photo: 'p:panini-viande' },

    // Pizzas turques et salade
    { id: 'pizza-turque',        cat: 'salades-pizzas', nom: 'Pizza turque',                 detail: 'Pâte fine, viande hachée et épices', desc: 'Pâte fine à la viande hachée et aux épices.', prix: 2.50, photo: 'p:pizza-turque' },
    { id: 'pizza-turque-doner',  cat: 'salades-pizzas', nom: 'Pizza turque + Döner',         detail: 'Garnie de döner', desc: 'La pizza turque garnie de döner.', prix: 3.50, photo: 'p:pizza-turque' },
    { id: 'pizza-turque-frites', cat: 'salades-pizzas', nom: 'Pizza turque + Döner + frites', detail: 'Garnie de döner, avec des frites', desc: 'Garnie de döner, avec des frites.', prix: 4.00, photo: 'p:pizza-turque' },
    { id: 'salade',              cat: 'salades-pizzas', nom: 'Salade composée',              desc: 'Salade fraîche composée.', prix: 5.50, photo: 'p:salade-mixte' },

    // Accompagnements
    { id: 'frites', cat: 'accompagnements', nom: 'Assiette de frites',     desc: 'Frites dorées.', prix: 2.50, photo: 'frites' },
    { id: 'ble',    cat: 'accompagnements', nom: 'Assiette de blé cassé', detail: 'Boulgour', desc: 'Boulgour, l’accompagnement des assiettes.', prix: 2.50, photo: 'p:boulgour' },

    // Desserts
    { id: 'baklava',      cat: 'desserts', nom: 'Baklava à la pistache', detail: 'Feuilleté, la portion', desc: 'Feuilleté à la pistache, la portion.', prix: 4.00, photo: 'p:baklava' },
    { id: 'fromage-turc', cat: 'desserts', nom: 'Fromage turc',          desc: 'Dessert turc.', prix: 4.50 },

    // Boissons
    { id: 'canette', cat: 'boissons', nom: 'Boisson au choix', desc: 'Canette 33 cl : Coca, Orangina, Oasis, Ice-Tea, Fanta, Sprite, Ayran…', prix: 1.50, option: 'boissons', photo: 'p:coca' },
  ],

  /* Bières : affichées pour information, servies au restaurant uniquement (pas de vente en ligne ni à emporter :
     il faudrait une licence à emporter, le contrôle de l'âge et, après 22 h, le permis de vente de nuit).
     Liste vide = le bloc disparaît. Prix recopiés de la carte papier. */
  bieres: [
    { nom: 'Heineken', volume: '25 cl', prix: 2.50 },
    { nom: '1664', volume: '25 cl', prix: 2.50 },
    { nom: 'Kronenbourg', volume: '25 cl', prix: 2.00 },
    { nom: 'Efes', volume: 'bière turque, 33 cl', prix: 3.00 },
    { nom: 'Bavaria 8.6', volume: '50 cl', prix: 3.00 },
    { nom: 'Desperados', volume: '33 cl', prix: 3.50 },
    { nom: 'Smirnoff', volume: '', prix: 3.50 },
  ],
};
