/* =====================================================================
   RESTAURANT EFES · Écriture à la main (Playball), chargée une fois la page
   affichée : la page et la photo du haut ne l'attendent pas. Les titres
   (Bebas Neue) sont déclarés dans la feuille de style.
   ===================================================================== */
(function () {
  'use strict';
  if (!('fonts' in document) || typeof FontFace !== 'function') return;
  const base = document.querySelector('base') ? '/' : '';
  const polices = [
    ['Playball', 'assets/fonts/playball-400.woff2', {}],
  ];
  function charger() {
    polices.forEach(([famille, fichier, details]) => {
      new FontFace(famille, `url(${base}${fichier})`, Object.assign({ display: 'swap' }, details))
        .load().then(f => document.fonts.add(f)).catch(() => {});
    });
  }
  if (document.readyState === 'complete') charger();
  else window.addEventListener('load', charger, { once: true });
})();
