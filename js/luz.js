/* Luz: el sol, las estrellas y la curva de datos como puntos de luz (WebGL).
   Hay dos tipos de punto:
     - "dato": nace en el sol y, cuando llega su cuarto de hora, cae hasta su sitio
       en la curva de irradiancia de la banda inferior. Hay más puntos en las
       barras más altas, así que la curva la dibuja la propia luz.
     - "sol": se queda formando el sol; de noche se dispersa y pasa a ser estrella.
   Todo el movimiento se calcula en la tarjeta gráfica (vertex shader);
   js/sol.js solo le pasa la hora, la posición del sol y el cursor. */
(function () {
  'use strict';

  var PRIMERA = 16, BARRAS = 64;      // muestras 04:00 a 20:00, las que tienen sol

  var VERT = [
    'attribute vec3 a_esfera;',
    'attribute vec4 a_dato;',          // x: posición 0..1 en el eje de 24 h, y: altura 0..1, z: nº de barra, w: 1 dato / 0 sol
    'attribute vec4 a_azar;',
    'attribute vec2 a_estrella;',
    'uniform vec2 u_res;uniform float u_dpr;uniform float u_t;',
    'uniform vec2 u_sol;uniform float u_radio;uniform vec2 u_raton;',
    'uniform vec4 u_barras;',          // izquierda, derecha, base y altura de la gráfica, en px
    'uniform float u_visible;uniform float u_noche;uniform vec3 u_color;',
    'uniform float u_caida[' + BARRAS + '];',
    'varying vec4 v_color;',
    'void main(){',
    // El sol: una esfera de puntos que gira despacio y respira; algunos se alejan y hacen de corona.
    '  float g=u_t*0.11;float c=cos(g),s=sin(g);',
    '  vec3 d=vec3(a_esfera.x*c+a_esfera.z*s,a_esfera.y,-a_esfera.x*s+a_esfera.z*c);',
    '  float onda=sin(d.y*5.0+u_t*0.8+a_azar.x*6.2832)*0.5+0.5;',
    '  float lejos=1.0+step(0.7,a_azar.y)*2.1*pow(a_azar.z,3.0);',
    '  vec2 pSol=u_sol+d.xy*u_radio*(0.9+0.12*onda)*lejos;',
    '  float frente=d.z*0.5+0.5;',
    '  float brillo=(0.22+0.6*frente)/lejos;',
    '  vec2 p;float tam;float alfa;vec3 col;',
    '  if(a_dato.w>0.5){',
    // Dato: cae del sol a su barra. Acelera al bajar y se abre un poco por el camino.
    '    float k=u_caida[int(a_dato.z)];',
    '    float e=smoothstep(a_azar.x*0.4,a_azar.x*0.4+0.6,k);',
    '    vec2 dest=vec2(u_barras.x+a_dato.x*(u_barras.y-u_barras.x),u_barras.z-a_dato.y*u_barras.w);',
    '    float ex=1.0-(1.0-e)*(1.0-e);',
    '    p=vec2(mix(pSol.x,dest.x,ex),mix(pSol.y,dest.y,e*e));',
    '    p.x+=sin(e*3.1416)*(a_azar.y-0.5)*u_radio*1.5;',
    '    tam=mix(1.5+1.7*frente,1.55,e);',
    '    alfa=mix(brillo*u_visible,0.5+0.4*a_azar.z,e);',
    '    col=mix(u_color,vec3(1.0,0.945,0.84),e);',
    '  }else{',
    // Sol: de noche cada punto viaja a su sitio en el cielo y titila como estrella.
    '    float n=smoothstep(a_azar.x*0.5,a_azar.x*0.5+0.5,u_noche);',
    '    p=mix(pSol,a_estrella*u_res,n);',
    '    p+=sin(n*3.1416)*(a_azar.yz-0.5)*150.0;',
    '    float titila=0.62+0.38*sin(u_t*(0.5+a_azar.z*1.5)+a_azar.w*6.2832);',
    '    float queda=step(a_azar.w,0.5);',
    '    tam=mix(1.5+1.9*frente,0.9+1.7*a_azar.y*a_azar.y,n);',
    '    alfa=mix(brillo*u_visible,queda*titila*(0.3+0.7*a_azar.z*a_azar.z),n);',
    '    col=mix(u_color,vec3(0.86,0.91,1.0),n);',
    '  }',
    // El cursor aparta los puntos que tiene cerca.
    '  vec2 dm=p-u_raton;',
    '  p+=normalize(dm+0.0001)*52.0*exp(-dot(dm,dm)/9500.0);',
    '  vec2 q=p/u_res*2.0-1.0;',
    '  gl_Position=vec4(q.x,-q.y,0.0,1.0);',
    '  gl_PointSize=tam*u_dpr;',
    '  v_color=vec4(col,alfa);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'varying vec4 v_color;',
    'void main(){',
    '  float a=smoothstep(0.5,0.1,length(gl_PointCoord-0.5))*v_color.a;',
    '  gl_FragColor=vec4(v_color.rgb*a,a);',
    '}'
  ].join('\n');

  /* Prepara un lienzo. Con soloDatos = true dibuja solo los puntos de la curva. */
  function crea(lienzo, muestras, soloDatos) {
    if (!lienzo) return null;
    var gl = null;
    try { gl = lienzo.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) {}
    if (!gl) return null;

    function sombreador(tipo, fuente) {
      var s = gl.createShader(tipo);
      gl.shaderSource(s, fuente);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var v = sombreador(gl.VERTEX_SHADER, VERT), f = sombreador(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    var movil = window.innerWidth < 768;
    var nDatos = movil ? 2600 : 5400, nSol = movil ? 1700 : 3000, n = nDatos + nSol;
    var esfera = new Float32Array(n * 3), dato = new Float32Array(n * 4);
    var azares = new Float32Array(n * 4), estrella = new Float32Array(n * 2);

    var semilla = 11;                                  // generador determinista: misma imagen en cada visita
    function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }

    /* Reparto de los puntos "dato": proporcional a la irradiancia de cada cuarto de hora. */
    var pesos = [], total = 0, k;
    for (k = 0; k < BARRAS; k++) { total += muestras[PRIMERA + k]; pesos.push(total); }

    for (var i = 0; i < n; i++) {
      var z = azar() * 2 - 1, fi = azar() * 6.2832, r = Math.sqrt(1 - z * z);
      var dentro = azar() < 0.5 ? Math.sqrt(azar()) : 1;          // la mitad rellena el interior: núcleo más denso y brillante
      esfera[i * 3] = r * Math.cos(fi) * dentro; esfera[i * 3 + 1] = r * Math.sin(fi) * dentro; esfera[i * 3 + 2] = z * dentro;
      for (var j = 0; j < 4; j++) azares[i * 4 + j] = azar();
      estrella[i * 2] = azar(); estrella[i * 2 + 1] = azar();
      if (i < nDatos) {
        var tiro = azar() * total;
        for (k = 0; k < BARRAS - 1 && pesos[k] < tiro; k++) {}
        dato[i * 4] = (PRIMERA + k + 0.12 + 0.76 * azar()) / 96;
        dato[i * 4 + 1] = azar() * muestras[PRIMERA + k] / 1000;
        dato[i * 4 + 2] = k;
        dato[i * 4 + 3] = 1;
      }
    }

    function atributo(nombre, datos, tam) {
      var b = gl.createBuffer(), lugar = gl.getAttribLocation(prog, nombre);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(lugar);
      gl.vertexAttribPointer(lugar, tam, gl.FLOAT, false, 0, 0);
    }
    atributo('a_esfera', esfera, 3);
    atributo('a_dato', dato, 4);
    atributo('a_azar', azares, 4);
    atributo('a_estrella', estrella, 2);

    var u = {};
    ['res', 'dpr', 't', 'sol', 'radio', 'raton', 'barras', 'visible', 'noche', 'color', 'caida'].forEach(function (nombre) {
      u[nombre] = gl.getUniformLocation(prog, 'u_' + nombre);
    });

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);                      // la luz se suma
    gl.clearColor(0, 0, 0, 0);

    return {
      /* altoLienzo: alto real del lienzo si solo cubre la franja de abajo de la pantalla. */
      tamano: function (ancho, alto, altoLienzo) {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        lienzo.width = Math.round(ancho * dpr);
        lienzo.height = Math.round((altoLienzo || alto) * dpr);
        gl.viewport(0, 0, Math.round(ancho * dpr), Math.round(alto * dpr));
        gl.uniform2f(u.res, ancho, alto);
        gl.uniform1f(u.dpr, dpr);
      },
      pinta: function (e) {
        gl.uniform1f(u.t, e.t);
        gl.uniform2f(u.sol, e.sol[0], e.sol[1]);
        gl.uniform1f(u.radio, e.radio);
        gl.uniform2f(u.raton, e.raton[0], e.raton[1]);
        gl.uniform4f(u.barras, e.barras[0], e.barras[1], e.barras[2], e.barras[3]);
        gl.uniform1f(u.visible, e.visible);
        gl.uniform1f(u.noche, e.noche);
        gl.uniform3f(u.color, e.color[0] / 255, e.color[1] / 255, e.color[2] / 255);
        gl.uniform1fv(u.caida, e.caida);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.POINTS, 0, soloDatos ? nDatos : n);
      }
    };
  }

  /* Dos lienzos con la misma escena: uno detrás del contenido (sol, estrellas, caída)
     y otro solo en la banda inferior, por delante, para que la curva no quede tapada. */
  function inicia(muestras) {
    var fondo = crea(document.getElementById('luz'), muestras, false);
    if (!fondo) return null;
    var lienzoBanda = document.getElementById('luz2');
    var banda = crea(lienzoBanda, muestras, true);
    document.documentElement.classList.add(banda ? 'gl' : 'gl-sin-banda');
    if (!banda) document.documentElement.classList.add('gl');
    return {
      tamano: function (ancho, alto) {
        fondo.tamano(ancho, alto);
        if (banda) banda.tamano(ancho, alto, lienzoBanda.clientHeight);
      },
      pinta: function (e) { fondo.pinta(e); if (banda) banda.pinta(e); }
    };
  }

  window.Luz = { inicia: inicia, PRIMERA: PRIMERA, BARRAS: BARRAS };
})();
