(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const FICHERO = "tutorials/search-index.js";
  const CONTEXTO = 70;
  const MINIMO_PARA_PREFIJO_EN_CUERPO = 3;
  const CARACTER_DE_PALABRA = /[a-z0-9ñ_-]/;
  const UNIONES = /[-_]/g;
  const UNION_OPCIONAL = "[-_]?";
  const SIN_LETRA_ANTES = "(?<![a-z0-9ñ])";
  const SIN_LETRA_DESPUES = "(?![a-z0-9ñ])";

  let promesaDeCarga = null;

  function rutaDelIndice() {
    return `${MentorAI.basePath()}${FICHERO}`;
  }

  function inyectar(src) {
    return new Promise((resolver, rechazar) => {
      const etiqueta = document.createElement("script");

      etiqueta.src = src;
      etiqueta.onload = () => resolver();
      etiqueta.onerror = () => {
        etiqueta.remove();
        rechazar(new Error(`no se pudo cargar ${src}`));
      };
      document.head.appendChild(etiqueta);
    });
  }

  function cargar() {
    if (promesaDeCarga) return promesaDeCarga;

    promesaDeCarga = inyectar(rutaDelIndice()).catch(() => {
      promesaDeCarga = null;
    });

    return promesaDeCarga;
  }

  const indice = () => window.MENTORAI_SEARCH ?? null;
  const estaListo = () => indice() !== null;

  const ESTADOS_DE_CARGA = { SIN_PEDIR: "sin-pedir", CARGANDO: "cargando", LISTO: "listo", FALLIDO: "fallido" };

  function crearCargador({
    cargarIndice = cargar,
    estaCargado = estaListo,
    programar = (alVencer, demora) => window.setTimeout(alVencer, demora),
    cancelar = (temporizador) => window.clearTimeout(temporizador),
    plazoMs,
    alCambiar,
  }) {
    let estado = ESTADOS_DE_CARGA.SIN_PEDIR;

    const cambiarA = (siguiente) => {
      estado = siguiente;
      alCambiar();
    };

    function empezar() {
      cambiarA(ESTADOS_DE_CARGA.CARGANDO);

      const temporizador = programar(() => {
        if (estado === ESTADOS_DE_CARGA.CARGANDO) cambiarA(ESTADOS_DE_CARGA.FALLIDO);
      }, plazoMs);

      cargarIndice().then(() => {
        cancelar(temporizador);
        cambiarA(estaCargado() ? ESTADOS_DE_CARGA.LISTO : ESTADOS_DE_CARGA.FALLIDO);
      });
    }

    return {
      estado: () => (estaCargado() ? ESTADOS_DE_CARGA.LISTO : estado),
      pedir() {
        if (estado === ESTADOS_DE_CARGA.SIN_PEDIR && !estaCargado()) empezar();
      },
      reintentar() {
        if (estado === ESTADOS_DE_CARGA.FALLIDO && !estaCargado()) empezar();
      },
    };
  }

  function entradaNueva(palabras, palabra) {
    const entrada = { ...MentorAI.wordEntry(palabra), apariciones: [] };

    palabras.set(palabra, entrada);

    return entrada;
  }

  function indexar(textosPorClave) {
    const palabras = new Map();

    for (const [clave, texto] of textosPorClave) {
      for (const [palabra, veces] of MentorAI.wordCounts(texto)) {
        const entrada = palabras.get(palabra) ?? entradaNueva(palabras, palabra);

        entrada.apariciones.push([clave, veces]);
      }
    }

    return { palabras: [...palabras.values()], textos: textosPorClave };
  }

  function coincidenciasDeSimbolo(textos, termino) {
    const porClave = new Map();

    for (const [clave, texto] of textos) {
      const cuenta = MentorAI.symbolMatches(termino, texto);

      if (Object.values(cuenta).some((veces) => veces > 0)) porClave.set(clave, cuenta);
    }

    return porClave;
  }

  function cuentaDe(porClave, clave) {
    if (!porClave.has(clave)) porClave.set(clave, MentorAI.emptyMatchCounts());

    return porClave.get(clave);
  }

  function coincidencias(indiceDePalabras, termino) {
    if (!termino.isPlainWord) return coincidenciasDeSimbolo(indiceDePalabras.textos, termino);

    const porClave = new Map();

    for (const entrada of indiceDePalabras.palabras) {
      const tipo = MentorAI.wordMatch(termino, entrada);

      if (tipo === null) continue;

      for (const [clave, veces] of entrada.apariciones) {
        cuentaDe(porClave, clave)[tipo] += veces;
      }
    }

    return porClave;
  }

  let indiceYaPreparado = null;
  let palabrasDelCuerpo = null;

  function cuerpo() {
    const original = indice();

    if (original === null) return null;

    if (original !== indiceYaPreparado) {
      const normalizados = Object.entries(original).map(([clave, texto]) => [clave, MentorAI.normalize(texto)]);

      palabrasDelCuerpo = indexar(new Map(normalizados));
      indiceYaPreparado = original;
    }

    return palabrasDelCuerpo;
  }

  function tramosDeSimbolo(texto, termino) {
    const comparable = termino.hasEnye ? texto : MentorAI.withoutEnye(texto);

    return Array.from(comparable.matchAll(termino.pattern), (coincidencia) => {
      const inicio = coincidencia.index + coincidencia[1].length;

      return { start: inicio, end: inicio + termino.text.length };
    });
  }

  function palabraQueContiene(texto, inicio, fin) {
    let desde = inicio;
    let hasta = fin;

    while (desde > 0 && CARACTER_DE_PALABRA.test(texto[desde - 1])) desde -= 1;

    while (hasta < texto.length && CARACTER_DE_PALABRA.test(texto[hasta])) hasta += 1;

    return { desde, hasta };
  }

  function tramosDeLaPalabra(texto, desde, hasta) {
    return MentorAI.wordSpans(texto.slice(desde, hasta)).map((tramo) => ({
      ...tramo,
      start: tramo.start + desde,
      end: tramo.end + desde,
    }));
  }

  function tramosAlrededorDeLaRaiz(texto, termino) {
    const comparable = termino.hasEnye ? texto : MentorAI.withoutEnye(texto);
    const tramos = [];
    let posicion = comparable.indexOf(termino.stem);

    while (posicion !== -1) {
      const { desde, hasta } = palabraQueContiene(comparable, posicion, posicion + termino.stem.length);

      tramos.push(...tramosDeLaPalabra(texto, desde, hasta));
      posicion = comparable.indexOf(termino.stem, hasta);
    }

    return tramos;
  }

  const soloCuentaEnteroEnElCuerpo = (termino) => termino.text.length < MINIMO_PARA_PREFIJO_EN_CUERPO;

  function tramosDeLaPalabraCorta(texto, termino) {
    const comparable = termino.hasEnye ? texto : MentorAI.withoutEnye(texto);
    const entera = new RegExp(`${SIN_LETRA_ANTES}${[...termino.text].join(UNION_OPCIONAL)}${SIN_LETRA_DESPUES}`, "g");

    return Array.from(comparable.matchAll(entera), (coincidencia) => {
      const { desde, hasta } = palabraQueContiene(comparable, coincidencia.index, coincidencia.index + coincidencia[0].length);

      return tramosDeLaPalabra(texto, desde, hasta);
    }).flat();
  }

  function vecesQueAparece(texto, raiz) {
    let veces = 0;
    let posicion = texto.indexOf(raiz);

    while (posicion !== -1) {
      veces += 1;
      posicion = texto.indexOf(raiz, posicion + raiz.length);
    }

    return veces;
  }

  function apareceAlQuitarLosGuiones(texto, termino) {
    const comparable = termino.hasEnye ? texto : MentorAI.withoutEnye(texto);

    return vecesQueAparece(comparable.replace(UNIONES, ""), termino.stem) > vecesQueAparece(comparable, termino.stem);
  }

  function tramosDelTermino(texto, termino, regla) {
    if (!termino.isPlainWord) return tramosDeSimbolo(texto, termino);

    if (soloCuentaEnteroEnElCuerpo(termino)) return tramosQueCoinciden(tramosDeLaPalabraCorta(texto, termino), termino, regla);

    const candidatos = tramosAlrededorDeLaRaiz(texto, termino);
    const encontrados = tramosQueCoinciden(candidatos, termino, regla);

    if (encontrados.length > 0 || !apareceAlQuitarLosGuiones(texto, termino)) return encontrados;

    return tramosQueCoinciden(MentorAI.wordSpans(texto), termino, regla);
  }

  function tramosQueCoinciden(tramos, termino, regla) {
    const { WHOLE, END, PREFIX } = MentorAI.WORD_MATCH;
    const porTipo = { [WHOLE]: [], [END]: [], [PREFIX]: [] };

    for (const tramo of tramos) {
      const tipo = MentorAI.wordMatch(termino, MentorAI.wordEntry(tramo.word));

      if (tipo !== null) porTipo[tipo].push(tramo);
    }

    const exactos = [...porTipo[WHOLE], ...(regla.isEndAllowed ? porTipo[END] : [])];

    if (exactos.length > 0 || !regla.isPrefixAllowed) return exactos;

    return porTipo[PREFIX];
  }

  function fusionados(tramos) {
    const ordenados = [...tramos].sort((uno, otro) => uno.start - otro.start || otro.end - uno.end);
    const unidos = [];

    for (const { start, end } of ordenados) {
      const ultimo = unidos.at(-1);

      if (ultimo && start <= ultimo.end) {
        ultimo.end = Math.max(ultimo.end, end);
        continue;
      }

      unidos.push({ start, end });
    }

    return unidos;
  }

  function conMarcas(texto, ventana, tramos) {
    const escapeHtml = MentorAI.escapeHtml;
    const inicios = [ventana.inicio, ...tramos.map((tramo) => tramo.end)];
    const marcados = tramos.map(
      (tramo, posicion) =>
        `${escapeHtml(texto.slice(inicios[posicion], tramo.start))}<mark>${escapeHtml(texto.slice(tramo.start, tramo.end))}</mark>`
    );

    return marcados.join("") + escapeHtml(texto.slice(inicios.at(-1), ventana.fin));
  }

  const primerTramoDelTerminoMasRaro = (porTermino) =>
    [...porTermino].sort((uno, otro) => uno.length - otro.length)[0][0];

  function ventanaAlrededor(texto, ancla) {
    const desde = Math.max(0, ancla.start - CONTEXTO);
    const hasta = Math.min(texto.length, ancla.end + CONTEXTO);
    const isRecortadoAlPrincipio = desde > 0;
    const isRecortadoAlFinal = hasta < texto.length;
    const espacioAntes = texto.slice(desde, ancla.start).indexOf(" ");
    const espacioDespues = texto.slice(ancla.end, hasta).lastIndexOf(" ");

    return {
      inicio: isRecortadoAlPrincipio && espacioAntes !== -1 ? desde + espacioAntes + 1 : desde,
      fin: isRecortadoAlFinal && espacioDespues !== -1 ? ancla.end + espacioDespues : hasta,
      isRecortadoAlPrincipio,
      isRecortadoAlFinal,
    };
  }

  function fragmento(slug, busqueda) {
    const reglasDelMotor = [...busqueda.contentRules];
    const normalizado = cuerpo()?.textos.get(slug);

    if (typeof normalizado !== "string" || reglasDelMotor.length === 0) return "";

    const original = indice()[slug];
    const texto = original.length === normalizado.length ? original : normalizado;
    const porTermino = reglasDelMotor
      .map(([termino, regla]) => tramosDelTermino(normalizado, MentorAI.searchTerm(termino), regla))
      .filter((encontrados) => encontrados.length > 0);

    if (porTermino.length === 0) return "";

    const ventana = ventanaAlrededor(texto, primerTramoDelTerminoMasRaro(porTermino));
    const isDentro = (tramo) => tramo.start >= ventana.inicio && tramo.end <= ventana.fin;
    const html = conMarcas(texto, ventana, fusionados(porTermino.flat().filter(isDentro)));

    return `${ventana.isRecortadoAlPrincipio ? "…" : ""}${html}${ventana.isRecortadoAlFinal ? "…" : ""}`;
  }

  function alBuscar(input, volverAFiltrar) {
    if (!input) return;

    input.addEventListener("input", () => {
      if (estaListo() || MentorAI.searchTerms(input.value).length === 0) return;

      cargar().then(volverAFiltrar);
    });
  }

  MentorAI.Search = { MINIMO_PARA_PREFIJO_EN_CUERPO, ESTADOS_DE_CARGA, cargar, crearCargador, estaListo, cuerpo, indexar, coincidencias, fragmento, alBuscar };
})();
