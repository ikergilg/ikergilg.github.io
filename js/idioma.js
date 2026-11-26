/* Cambio de idioma ES / EN. El idioma inicial lo fija el script del <head>. */
(function () {
  'use strict';
  var raiz = document.documentElement;
  var botones = document.querySelectorAll('[data-idioma]');
  var titulos = {
    es: 'Iker Gil García · Ingeniero de la Energía',
    en: 'Iker Gil García · Energy Engineer'
  };

  function aplica(idioma, guardar) {
    raiz.lang = idioma;
    document.title = raiz.getAttribute('data-titulo-' + idioma) || titulos[idioma];   // cada página puede traer el suyo
    for (var i = 0; i < botones.length; i++) {
      botones[i].setAttribute('aria-pressed', botones[i].dataset.idioma === idioma ? 'true' : 'false');
    }
    if (guardar) { try { localStorage.setItem('idioma', idioma); } catch (e) {} }
    document.dispatchEvent(new CustomEvent('idioma', { detail: idioma }));
  }

  for (var i = 0; i < botones.length; i++) {
    botones[i].addEventListener('click', function () { aplica(this.dataset.idioma, true); });
  }
  aplica(raiz.lang === 'en' ? 'en' : 'es', false);
})();
