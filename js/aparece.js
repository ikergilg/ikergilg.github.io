/* Aparición al bajar: los bloques con clase "ap" entran cuando llegan a la pantalla.
   Solo se activa si hay movimiento (clase "mueve" en <html>). Sin este script,
   o sin movimiento, todo el contenido está visible desde el principio. */
(function () {
  'use strict';
  var raiz = document.documentElement;
  if (!raiz.classList.contains('mueve') || !('IntersectionObserver' in window)) return;

  var bloques = document.querySelectorAll('.ap');
  raiz.classList.add('con-ap');                       // a partir de aquí el CSS los oculta hasta que se vean

  /* Salvaguarda: si el navegador no avisa (pestaña en segundo plano, por ejemplo),
     se enseña todo sin animación en vez de dejar la página en blanco. */
  var avisado = false;
  setTimeout(function () { if (!avisado) raiz.classList.remove('con-ap'); }, 2500);

  var ojo = new IntersectionObserver(function (entradas) {
    avisado = true;
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      ojo.unobserve(el);
      el.classList.add('visto');
      setTimeout(function () { el.classList.add('fin'); }, 1900);   // salvaguarda: nunca se queda a medias
    });
  }, { rootMargin: '0px 0px -16% 0px', threshold: 0.05 });

  /* La portada de cada ficha entra al abrir, quepa entera o no: si no, en una pantalla baja
     el botón principal no se veía hasta bajar. */
  function entra(el) {
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('visto'); }); });
    setTimeout(function () { el.classList.add('fin'); }, 1900);
  }
  for (var i = 0; i < bloques.length; i++) {
    if (bloques[i].closest('.portada')) entra(bloques[i]);
    else ojo.observe(bloques[i]);
  }
})();
