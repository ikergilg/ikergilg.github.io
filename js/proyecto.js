/* Movimiento de las páginas de proyecto.
   1. Escaparate de la portada: los teléfonos se separan y giran un poco al bajar,
      y se ladean hacia el cursor.
   2. Recorrido: el teléfono fijo desliza sus pantallas siguiendo el scroll, como al
      cambiar de pestaña en la app. Cada pantalla se queda quieta mientras se lee su
      bloque y pasa a la siguiente justo entre un bloque y otro. */
(function () {
  'use strict';
  var raiz = document.documentElement;
  var mueve = raiz.classList.contains('mueve');
  var pasos = document.querySelectorAll('.paso[data-pantalla]');
  var pista = document.querySelector('.pista');
  var escaparate = document.querySelector('.escaparate');
  var pieza = document.querySelector('.pieza');             // un objeto suelto (el icono de +1)
  var avances = document.querySelectorAll('[data-avance]');  // líneas que se llenan al bajar


  /* Grosor de los teléfonos del escaparate: diez láminas apiladas hacia atrás. */
  var enAbanico = document.querySelectorAll('.escaparate .movil');
  for (var m = 0; m < enAbanico.length; m++) {
    for (var k = 1; k <= 10; k++) {
      var lomo = document.createElement('span');
      lomo.className = 'lomo';
      lomo.style.setProperty('--k', k);
      enAbanico[m].insertBefore(lomo, enAbanico[m].firstChild);
    }
  }

  /* Anuncio: al cambiar de idioma o de ancho, el vídeo que se oculta deja de sonar. */
  function paraOcultos() {
    var videos = document.querySelectorAll('.video video');
    for (var v = 0; v < videos.length; v++) if (!videos[v].offsetWidth && !videos[v].paused) videos[v].pause();
  }
  document.addEventListener('idioma', paraOcultos);
  var estrechoVideo = window.matchMedia('(max-width: 899px)');
  if (estrechoVideo.addEventListener) estrechoVideo.addEventListener('change', paraOcultos);

  function suave(v, a, b) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

  /* Sin movimiento: la pantalla cambia de golpe al llegar a cada bloque. */
  if (!mueve) {
    for (var a = 0; a < avances.length; a++) avances[a].style.setProperty('--p', 1);
    if (pista && pasos.length && 'IntersectionObserver' in window) {
      var ojo = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) { if (e.isIntersecting) pista.style.setProperty('--x', e.target.dataset.pantalla); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      for (var p = 0; p < pasos.length; p++) ojo.observe(pasos[p]);
    }
    return;
  }

  /* Qué pantalla toca, con decimales: 1.5 es a medio camino entre la segunda y la tercera. */
  function pantallaSegunScroll() {
    var centro = window.innerHeight / 2, anterior = null;
    for (var i = 0; i < pasos.length; i++) {
      var r = pasos[i].getBoundingClientRect(), c = r.top + r.height / 2;
      if (c >= centro) {
        if (anterior === null) return 0;
        return i - 1 + suave((centro - anterior) / (c - anterior), 0.34, 0.66);
      }
      anterior = c;
    }
    return pasos.length - 1;
  }

  var moviles = escaparate ? escaparate.querySelectorAll('.movil') : [];
  var cursor = [0, 0], meta = [0, 0], antes = performance.now(), puesto = '', xPuesta = -1, xActual = 0;
  var estrecho = window.matchMedia('(max-width: 899px)');
  var entrada = 0;                                    // 0 a 1: los teléfonos llegan al cargar

  if (window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', function (ev) {
      meta = [(ev.clientX / window.innerWidth - 0.5) * 2, (ev.clientY / window.innerHeight - 0.5) * 2];
    }, { passive: true });
  }

  function cuadro(ahora) {
    var dt = Math.min((ahora - antes) / 1000, 0.25);
    antes = ahora;

    if (pista && pasos.length && !estrecho.matches) {
      var x = pantallaSegunScroll();
      xActual += (x - xActual) * Math.min(1, dt * 14);            // un punto de inercia
      if (Math.abs(xActual - xPuesta) > 0.0005) { xPuesta = xActual; pista.style.setProperty('--x', xActual.toFixed(4)); }
    }

    entrada = Math.min(1, entrada + dt / 1.4);
    var e = 1 - Math.pow(1 - entrada, 3);
    cursor[0] += (meta[0] - cursor[0]) * Math.min(1, dt * 5);
    cursor[1] += (meta[1] - cursor[1]) * Math.min(1, dt * 5);

    /* Líneas de avance: 0 cuando el bloque asoma por abajo, 1 cuando ya ha subido a media pantalla. */
    for (var n = 0; n < avances.length; n++) {
      var caja = avances[n].getBoundingClientRect(), alto = window.innerHeight;
      var pr = Math.min(1, Math.max(0, (alto * 0.9 - caja.top) / (alto * 0.55)));
      if (avances[n]._p !== pr) { avances[n]._p = pr; avances[n].style.setProperty('--p', pr.toFixed(4)); }
    }

    if (pieza) {
      var sube = Math.min(1, window.scrollY / (window.innerHeight * 0.9));
      var giro = (cursor[0] * 14 - 10 * (1 - e)).toFixed(2) + 'deg|' + (-cursor[1] * 10 + sube * 14).toFixed(2) + 'deg|' + ((1 - e) * 50 - sube * 40).toFixed(1) + 'px';
      if (giro !== pieza._g) {
        pieza._g = giro;
        var gp = giro.split('|');
        pieza.style.setProperty('--ry', gp[0]);
        pieza.style.setProperty('--rx', gp[1]);
        pieza.style.setProperty('--y', gp[2]);
        pieza.style.opacity = e.toFixed(3);
      }
    }

    if (escaparate) {
      var bajado = Math.min(1, window.scrollY / (window.innerHeight * 0.9));   // 0 arriba, 1 al salir la portada
      var angosto = estrecho.matches, base = angosto ? escaparate.clientWidth * 0.28 : 150;   // 0.28: el mismo reparto que css/platan.css
      var valores = [
        (base * (0.35 + 0.65 * e) + (angosto ? 0 : bajado * 46)).toFixed(1) + 'px',   // separación de los laterales; en el móvil no crece al bajar: se saldrían
        ((1 - e) * 70 - bajado * 50).toFixed(1) + 'px',                        // subida
        (cursor[0] * 7).toFixed(2) + 'deg',                                    // giro hacia el cursor
        (-cursor[1] * 5 + bajado * 8).toFixed(2) + 'deg'
      ];
      var clave = valores.join('|');
      if (clave !== puesto) {
        puesto = clave;
        escaparate.style.setProperty('--sep', valores[0]);
        escaparate.style.setProperty('--y', valores[1]);
        escaparate.style.setProperty('--ry', valores[2]);
        escaparate.style.setProperty('--rx', valores[3]);
        escaparate.style.opacity = e.toFixed(3);                             // aparece el grupo entero: así un teléfono no se transparenta sobre otro
      }
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
})();
