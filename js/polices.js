/* =====================================================================
   RESTAURANT EFES · Polices de la carte (titres à empattements et écriture
   calligraphiée), chargées une fois la page affichée : la page et la photo
   du haut n'attendent pas ces 70 Ko. En attendant, Georgia prend le relais.
   ===================================================================== */
(function () {
  'use strict';
  if (!('fonts' in document) || typeof FontFace !== 'function') return;
  const base = document.querySelector('base') ? '/' : '';
  const polices = [
    ['Playfair Display', 'assets/fonts/playfair-display-400-900.woff2', { weight: '400 900' }],
    ['Playfair Display', 'assets/fonts/playfair-display-italique-400-900.woff2', { weight: '400 900', style: 'italic' }],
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
