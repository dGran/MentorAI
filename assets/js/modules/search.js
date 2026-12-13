/* ============================================================
   MentorAI — Búsqueda dentro del contenido (full-text)
   El índice (tutorials/search-index.js) pesa ~3 MB, así que no se
   carga con la página: se inyecta como <script> la primera vez que
   alguien escribe en un buscador. Inyectar un <script> sí funciona
   por file://, a diferencia de fetch.
   Sin dependencias. Funciona por file://. Parte de window.MentorAI.
   ============================================================ */

(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const FICHERO = "tutorials/search-index.js";
  const CONTEXTO = 70;
  const MINIMO_PARA_PREFIJO_EN_CUERPO = 3;
  const PALABRA_CON_UNIONES = /[a-z0-9ñ]+(?:[-_][a-z0-9ñ]+)*/g;
  const PARTE_DE_PALABRA = /[a-z0-9ñ]+/g;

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

  function coincidencias(indiceDePalabras, termino) {
    if (!termino.isPlainWord) return coincidenciasDeSimbolo(indiceDePalabras.textos, termino);

    const porClave = new Map();

    for (const entrada of indiceDePalabras.palabras) {
      const tipo = MentorAI.wordMatch(termino, entrada);

      if (tipo === null) continue;

      for (const [clave, veces] of entrada.apariciones) {
        const cuenta = porClave.get(clave) ?? porClave.set(clave, MentorAI.emptyMatchCounts()).get(clave);

        cuenta[tipo] += veces;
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

  function tramosDePalabras(texto) {
    return Array.from(texto.matchAll(PALABRA_CON_UNIONES), (compuesta) => {
      const partes = Array.from(compuesta[0].matchAll(PARTE_DE_PALABRA), (parte) => ({
        inicio: compuesta.index + parte.index,
        fin: compuesta.index + parte.index + parte[0].length,
        palabra: parte[0],
      }));

      if (partes.length === 1) return partes;

      const unida = partes.map((parte) => parte.palabra).join("");

      return [...partes, { inicio: compuesta.index, fin: compuesta.index + compuesta[0].length, palabra: unida }];
    }).flat();
  }

  function tramosDeSimbolo(texto, termino) {
    const comparable = termino.hasEnye ? texto : MentorAI.withoutEnye(texto);

    return Array.from(comparable.matchAll(termino.pattern), (coincidencia) => {
      const inicio = coincidencia.index + coincidencia[1].length;

      return { inicio, fin: inicio + termino.text.length };
    });
  }

  function tramosDelTermino(texto, tramos, termino) {
    if (!termino.isPlainWord) return tramosDeSimbolo(texto, termino);

    const { WHOLE, END, PREFIX } = MentorAI.WORD_MATCH;
    const porTipo = { [WHOLE]: [], [END]: [], [PREFIX]: [] };

    for (const tramo of tramos) {
      const tipo = MentorAI.wordMatch(termino, MentorAI.wordEntry(tramo.palabra));

      if (tipo !== null) porTipo[tipo].push(tramo);
    }

    const exactos = [...porTipo[WHOLE], ...porTipo[END]];

    if (exactos.length > 0 || termino.text.length < MINIMO_PARA_PREFIJO_EN_CUERPO) return exactos;

    return porTipo[PREFIX];
  }

  function sinSolapes(tramos) {
    const ordenados = [...tramos].sort((uno, otro) => uno.inicio - otro.inicio || otro.fin - uno.fin);

    return ordenados.filter((tramo, posicion) => posicion === 0 || tramo.inicio >= ordenados[posicion - 1].fin);
  }

  function conMarcas(texto, desde, tramos) {
    const escapeHtml = MentorAI.escapeHtml;
    let html = "";
    let cursor = desde;

    for (const tramo of tramos) {
      html += `${escapeHtml(texto.slice(cursor, tramo.inicio))}<mark>${escapeHtml(texto.slice(tramo.inicio, tramo.fin))}</mark>`;
      cursor = tramo.fin;
    }

    return html;
  }

  function fragmento(slug, terminos) {
    const normalizado = cuerpo()?.textos.get(slug);

    if (typeof normalizado !== "string" || terminos.length === 0) return "";

    const original = indice()[slug];
    const texto = original.length === normalizado.length ? original : normalizado;
    const tramos = tramosDePalabras(normalizado);
    const porTermino = terminos
      .map((termino) => tramosDelTermino(normalizado, tramos, MentorAI.searchTerm(termino)))
      .filter((encontrados) => encontrados.length > 0);

    if (porTermino.length === 0) return "";

    const ancla = [...porTermino].sort((uno, otro) => uno.length - otro.length)[0][0];
    const desde = Math.max(0, ancla.inicio - CONTEXTO);
    const hasta = Math.min(texto.length, ancla.fin + CONTEXTO);
    const recorte = texto.slice(desde, hasta);
    const inicioVisible = desde + (desde > 0 ? recorte.indexOf(" ") + 1 : 0);
    const finVisible = desde + (hasta < texto.length ? recorte.lastIndexOf(" ") : recorte.length);
    const visibles = sinSolapes(porTermino.flat().filter((tramo) => tramo.inicio >= inicioVisible && tramo.fin <= finVisible));
    const html = conMarcas(texto, inicioVisible, visibles) + MentorAI.escapeHtml(texto.slice(visibles.at(-1)?.fin ?? inicioVisible, finVisible));

    return `${desde > 0 ? "…" : ""}${html}${hasta < texto.length ? "…" : ""}`;
  }

  function alBuscar(input, volverAFiltrar) {
    if (!input) return;

    input.addEventListener("input", () => {
      if (estaListo() || MentorAI.searchTerms(input.value).length === 0) return;

      cargar().then(volverAFiltrar);
    });
  }

  MentorAI.Search = { cargar, estaListo, cuerpo, indexar, coincidencias, fragmento, alBuscar };
})();
