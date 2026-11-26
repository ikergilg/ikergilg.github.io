/* El sol de la página.
   Mientras se recorre la jornada (la portada, que queda fija), el scroll es la hora
   solar de un 21 de junio en Barcelona. Con ella se calcula la posición real del sol
   (altura y acimut) y de ahí sale todo lo demás:
     1. dónde está el sol, de qué color es y cómo está el cielo,
     2. las sombras, con la geometría de un reloj de sol,
     3. hacia dónde mira la foto, que sigue al sol como un seguidor solar,
     4. la irradiancia de cielo despejado: cada cuarto de hora, la luz cae del sol
        y se queda en la curva de la banda inferior (lo dibuja js/luz.js).
   Fórmulas: declinación de Cooper, altura y acimut solares estándar,
   irradiancia global horizontal de cielo despejado de Haurwitz (1945). */
(function () {
  'use strict';

  var LATITUD = 41.39;          // Barcelona, grados norte
  var DIA = 172;                // 21 de junio
  var HORA_INICIO = 7.0;        // hora solar al empezar la jornada
  var HORA_FIN = 21.0;          // hora solar al terminarla (noche cerrada)
  var HORA_FIJA = 10.5;         // estado quieto si se pide menos movimiento

  var G = Math.PI / 180;
  var fi = LATITUD * G;
  var decl = 23.45 * G * Math.sin(360 / 365 * (284 + DIA) * G);
  var ALTURA_MAX = (90 - LATITUD) * G + decl;
  var ORTO = 12 - Math.acos(-Math.tan(fi) * Math.tan(decl)) / G / 15;

  function limita(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* Transición suave entre a y b (0 por debajo de a, 1 por encima de b). */
  function suave(v, a, b) { var t = limita((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mezcla(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c) { return Math.round(c[0]) + ' ' + Math.round(c[1]) + ' ' + Math.round(c[2]); }

  /* Posición del sol e irradiancia para una hora solar. */
  function sol(hora) {
    var w = 15 * (hora - 12) * G;                                   // ángulo horario
    var senAlt = Math.sin(fi) * Math.sin(decl) + Math.cos(fi) * Math.cos(decl) * Math.cos(w);
    var alt = Math.asin(senAlt);
    var cosAz = (senAlt * Math.sin(fi) - Math.sin(decl)) / (Math.cos(alt) * Math.cos(fi));
    var az = Math.acos(limita(cosAz, -1, 1)) * (w < 0 ? -1 : 1);     // 0 = sur, negativo = este
    var ghi = senAlt > 0 ? 1098 * senAlt * Math.exp(-0.057 / senAlt) : 0;   // W/m2
    return { alt: alt, az: az, ghi: ghi };
  }

  /* 96 muestras cuarto-horarias del día y su energía acumulada. */
  var muestras = [], acumulado = [], suma = 0, i;
  for (i = 0; i < 96; i++) {
    var g = sol(i / 4 + 0.125).ghi;
    muestras.push(g);
    suma += g * 0.25 / 1000;                                         // kWh/m2
    acumulado.push(suma);
  }

  var raiz = document.documentElement;
  var quieto = !raiz.classList.contains('mueve');        // lo decide el <head>: sistema o botón
  function todos(sel) { return document.querySelectorAll(sel); }
  var elJornada = document.querySelector('.jornada');
  var elFoto = document.querySelector('.foto');
  var elSol = document.querySelector('.sol');
  var elDisco = document.querySelector('.disco');
  var elCorona = document.querySelector('.corona');
  var haloBlanco = document.querySelector('.halo.blanco');
  var haloCalido = document.querySelector('.halo.calido');
  var capasCrep = todos('.capa.crep'), capasDorada = todos('.capa.dorada'), capasDia = todos('.capa.dia');
  var elHora = document.getElementById('r-hora');
  var elGhi = document.getElementById('r-ghi');
  var elKwh = document.getElementById('r-kwh');
  var elBarras = document.getElementById('barras');

  var luz = window.Luz ? window.Luz.inicia(muestras) : null;       // null si no hay WebGL
  var PRIMERA = window.Luz ? window.Luz.PRIMERA : 16, BARRAS = window.Luz ? window.Luz.BARRAS : 64;

  /* Sin WebGL la curva se dibuja con barras normales. */
  var barras = [];
  if (!luz) {
    for (i = 0; i < 96; i++) {
      var b = document.createElement('i');
      b.style.setProperty('--v', (muestras[i] / 1000).toFixed(3));
      elBarras.appendChild(b);
      barras.push(b);
    }
  }

  /* Sombra del titular: dos copias del texto, una dura y otra de ambiente. */
  var titulares = todos('.titular');
  for (i = 0; i < titulares.length; i++) {
    var t = titulares[i], html = t.innerHTML;
    ['a', 'b'].forEach(function (clase) {
      var s = document.createElement('span');
      s.className = 'sombra ' + clase;
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = html;
      t.appendChild(s);
    });
  }

  var ancho = 0, alto = 0, cajaBarras = [0, 0, 0, 0];

  function mide() {
    ancho = window.innerWidth;
    alto = window.innerHeight;
    var r = elBarras.getBoundingClientRect();
    cajaBarras = [r.left, r.right, r.bottom, r.height];
    if (luz) luz.tamano(ancho, alto);
  }

  /* Del cielo real a la pantalla: el acimut reparte el sol de izquierda (este) a
     derecha (oeste) y la altura lo sube. Dibuja un arco por encima de la portada. */
  function enPantalla(s) {
    var movil = ancho < 768;
    var yHorizonte = movil ? 0.36 : 0.5, yCenit = movil ? 0.13 : 0.16;
    return [
      ancho * (0.5 + s.az / (125 * G) * (movil ? 0.4 : 0.45)),
      alto * (yHorizonte - s.alt / ALTURA_MAX * (yHorizonte - yCenit))
    ];
  }

  function opacidad(lista, v) { v = v.toFixed(3); for (var q = 0; q < lista.length; q++) lista[q].style.opacity = v; }

  var ultimaMuestra = -2, ultimoMinuto = -1;
  var estado = { sol: [0, 0], visible: 0, noche: 1, color: [255, 246, 232], giro: [0, 0] };

  /* Todo lo que depende de la hora y se pinta con CSS. */
  function pinta(hora) {
    var s = sol(hora), p = enPantalla(s), a = s.alt / G;              // a: altura en grados
    var lugar = 'translate3d(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px,0)';
    var visible = suave(a, -1.4, 0.6);
    var alto01 = suave(a, 5, 30);                                      // 0 sol rasante, 1 sol alto
    var rasante = 1 - suave(a, 0, 8);
    var dia = suave(a, -2, 6);

    /* Cielo: cada capa tapa a la anterior a medida que sube el sol. */
    opacidad(capasCrep, suave(a, -10, -2));
    opacidad(capasDorada, suave(a, -3, 5));
    opacidad(capasDia, suave(a, 5, 28));

    /* Sol: cuanto más bajo, más atmósfera atraviesa su luz: más rojo y más tenue. */
    var color = mezcla(mezcla([255, 112, 62], [255, 200, 132], suave(a, 0, 9)), [255, 234, 196], suave(a, 7, 30));
    raiz.style.setProperty('--solrgb', rgb(color));
    haloBlanco.style.transform = lugar;
    haloBlanco.style.opacity = (visible * alto01).toFixed(3);
    haloCalido.style.transform = lugar + ' scale(' + (1 + 0.55 * rasante).toFixed(3) + ',1)';
    haloCalido.style.opacity = (suave(a, -5, 1) * (1 - alto01)).toFixed(3);
    elSol.style.transform = lugar;                                     // resplandor detrás de los puntos
    elSol.style.opacity = (visible * (0.5 + 0.5 * suave(a, 0, 12))).toFixed(3);
    if (!luz) {                                                        // disco de reserva, sin WebGL
      raiz.style.setProperty('--nucleo', rgb(mezcla(color, [255, 255, 255], suave(a, 1, 14))));
      elDisco.style.transform = 'scaleY(' + (1 - 0.15 * rasante).toFixed(3) + ')';
      elCorona.style.opacity = (0.45 + 0.55 * suave(a, 0, 14)).toFixed(3);
    }

    /* Sombras de reloj de sol: longitud = altura del objeto / tan(altura solar),
       dirección contraria al acimut. Con el sur arriba: x = -sen(az), y = cos(az). */
    var cot = Math.min(1 / Math.tan(Math.max(s.alt, 5 * G)), 5.5);
    var ux = -Math.sin(s.az), uy = Math.cos(s.az);
    raiz.style.setProperty('--sx1', (ux * cot).toFixed(3));
    raiz.style.setProperty('--sy1', (uy * cot).toFixed(3));
    raiz.style.setProperty('--so', (suave(a, 0, 7) * (0.7 + 0.3 * alto01)).toFixed(3));
    raiz.style.setProperty('--ang', (Math.atan2(uy, ux) / G).toFixed(1) + 'deg');
    raiz.style.setProperty('--noche', (1 - suave(a, -8, 6)).toFixed(3));

    /* Seguidor solar: la foto gira hacia el acimut del sol y se inclina con su altura. */
    estado.giro = [limita(s.az / (110 * G), -1, 1) * 17 * dia, (2 + 8 * limita(s.alt / ALTURA_MAX, 0, 1)) * dia];

    estado.sol = p;
    estado.visible = suave(a, -4, 3) * (0.55 + 0.45 * suave(a, 0, 14));
    estado.noche = 1 - suave(a, -8, 1);
    estado.color = color;

    /* Lecturas de la banda inferior. */
    var n = Math.floor(hora * 4);
    if (!luz && n !== ultimaMuestra) {
      for (var j = 0; j < 96; j++) {
        barras[j].classList.toggle('on', j <= n);
        barras[j].classList.toggle('ahora', j === n);
      }
    }
    ultimaMuestra = n;
    var minuto = Math.round(hora * 60);
    if (minuto !== ultimoMinuto) {
      ultimoMinuto = minuto;
      var idioma = raiz.lang === 'en' ? 'en-GB' : 'es-ES';
      var kwh = n < 0 ? 0 : acumulado[Math.min(n, 95)];
      elHora.textContent = ('0' + Math.floor(minuto / 60)).slice(-2) + ':' + ('0' + minuto % 60).slice(-2);
      elGhi.textContent = Math.round(s.ghi) + ' W/m²';
      elKwh.textContent = kwh.toLocaleString(idioma, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kWh/m²';
    }
  }

  /* ---- Estado que avanza con el tiempo ---- */
  var caida = new Float32Array(BARRAS);       // 0 = la luz de ese cuarto de hora sigue en el sol, 1 = ya es dato
  var horaActual = HORA_FIJA, horaPintada = -99;
  var raton = [-9999, -9999], ratonMeta = [-9999, -9999];
  var cursor = [0, 0], cursorMeta = [0, 0], giroPuesto = '';
  var antes = 0, intro = null;

  function horaDelScroll() {
    /* El día dura el tramo fijo de la portada y media pantalla más: el atardecer
       ocurre mientras la portada ya se está yendo. */
    var recorrido = elJornada.offsetHeight - alto + alto * 0.55;
    return HORA_INICIO + (recorrido > 0 ? limita(window.scrollY / recorrido, 0, 1) : 0) * (HORA_FIN - HORA_INICIO);
  }

  function caidaObjetivo(k, hora) { return hora >= (PRIMERA + k) / 4 + 0.125 ? 1 : 0; }

  function ponGiro() {
    var v = (estado.giro[1] + cursor[1]).toFixed(2) + 'deg|' + (estado.giro[0] + cursor[0]).toFixed(2) + 'deg';
    if (v === giroPuesto) return;
    giroPuesto = v;
    var partes = v.split('|');
    elFoto.style.setProperty('--rx', partes[0]);
    elFoto.style.setProperty('--ry', partes[1]);
  }

  function dibuja(segundos) {
    if (luz) luz.pinta({ t: segundos, sol: estado.sol, radio: Math.min(ancho, alto) * (ancho < 768 ? 0.15 : 0.14),
      raton: raton, barras: cajaBarras, visible: estado.visible, noche: estado.noche, color: estado.color, caida: caida });
  }

  function cuadro(ahora) {
    var dt = Math.min((ahora - antes) / 1000, 0.25), k;       // tope alto: si el navegador pinta lento, la animación no se retrasa
    antes = ahora;

    if (intro) {                                                       // amanecer al cargar
      var t = limita((ahora - intro.t0) / intro.dur, 0, 1), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      horaActual = intro.desde + (HORA_INICIO - intro.desde) * e;
      if (t >= 1 || window.scrollY > 8) intro = null;
    } else {                                                           // la hora persigue al scroll con algo de inercia
      var meta = horaDelScroll();
      horaActual += (meta - horaActual) * Math.min(1, dt * 7);
      if (Math.abs(meta - horaActual) < 0.002) horaActual = meta;
    }
    if (Math.abs(horaActual - horaPintada) > 0.0005) { pinta(horaActual); horaPintada = horaActual; }

    /* Cada cuarto de hora suelta su luz (o la recoge si se vuelve atrás). */
    for (k = 0; k < BARRAS; k++) {
      var falta = caidaObjetivo(k, horaActual) - caida[k];
      if (falta) caida[k] += limita(falta, -dt / 1.1, dt / 1.9);
    }

    /* Cursor: aparta los puntos y ladea un poco la foto. */
    raton[0] += (ratonMeta[0] - raton[0]) * Math.min(1, dt * 12);
    raton[1] += (ratonMeta[1] - raton[1]) * Math.min(1, dt * 12);
    cursor[0] += (cursorMeta[0] - cursor[0]) * Math.min(1, dt * 5);
    cursor[1] += (cursorMeta[1] - cursor[1]) * Math.min(1, dt * 5);
    ponGiro();

    dibuja(ahora / 1000);
    requestAnimationFrame(cuadro);
  }

  /* Entrada de la portada: cada bloque sube y aparece con un pequeño retraso. */
  function entrada() {
    var els = todos('.entra'), t0 = performance.now(), k;
    if (!els.length) return;
    for (k = 0; k < els.length; k++) els[k].style.opacity = 0;
    function fin() { for (var n = 0; n < els.length; n++) { els[n].style.opacity = ''; els[n].style.translate = ''; } }
    var seguro = setTimeout(fin, 6000);                               // por si la pestaña no pinta
    (function paso(ahora) {
      var vivo = false;
      for (var n = 0; n < els.length; n++) {
        var retraso = 1500 + (parseFloat(els[n].style.getPropertyValue('--i')) || 0) * 130;
        var t = limita((ahora - t0 - retraso) / 1200, 0, 1), e = 1 - Math.pow(1 - t, 4);
        els[n].style.opacity = e.toFixed(3);
        els[n].style.translate = '0 ' + (24 * (1 - e)).toFixed(1) + 'px';
        if (t < 1) vivo = true;
      }
      if (vivo) requestAnimationFrame(paso); else { clearTimeout(seguro); fin(); }
    })(t0);
  }

  /* Estado fijo: sin animación ni bucle. */
  function fija(hora) {
    for (var k = 0; k < BARRAS; k++) caida[k] = caidaObjetivo(k, hora);
    horaActual = hora;
    ultimoMinuto = -1;
    pinta(hora);
    estado.giro = [0, 0];                                  // sin movimiento, la foto se queda recta
    ponGiro();
    dibuja(0);
  }

  mide();
  if (quieto) {
    fija(HORA_FIJA);
    window.addEventListener('resize', function () { mide(); fija(HORA_FIJA); });
  } else {
    if (window.scrollY < 8) {
      intro = { t0: performance.now(), desde: ORTO - 1.2, dur: 4600 };  // empieza de noche, con estrellas
      horaActual = intro.desde;
      entrada();
    } else {
      horaActual = horaDelScroll();
      for (i = 0; i < BARRAS; i++) caida[i] = caidaObjetivo(i, horaActual);
    }
    window.addEventListener('resize', function () { mide(); horaPintada = -99; });
    window.addEventListener('load', mide);
    if (window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', function (ev) {
        ratonMeta = [ev.clientX, ev.clientY];
        if (raton[0] < -9000) raton = [ev.clientX, ev.clientY];
        cursorMeta = [(ev.clientX / ancho - 0.5) * 9, -(ev.clientY / alto - 0.5) * 7];
      }, { passive: true });
    }
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }
  document.addEventListener('idioma', function () { ultimoMinuto = -1; horaPintada = -99; if (quieto) fija(HORA_FIJA); });

  /* Botón para activar o quitar el movimiento a mano. */
  var boton = document.getElementById('mov');
  if (boton) boton.addEventListener('click', function () {
    try { localStorage.setItem('movimiento', quieto ? 'si' : 'no'); } catch (e) {}
    location.reload();
  });
})();
