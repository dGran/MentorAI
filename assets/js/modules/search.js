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
  const MINIMO_PARA_BUSCAR = 3;

  let promesaDeCarga = null;

  /* ---------- Carga bajo demanda ---------- */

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

  let indiceYaNormalizado = null;
  let indiceNormalizado = {};

  function textoNormalizado(slug) {
    const original = indice();

    if (original === null) return undefined;

    if (original !== indiceYaNormalizado) {
      indiceNormalizado = Object.fromEntries(
        Object.entries(original).map(([clave, texto]) => [clave, MentorAI.normalize(texto)])
      );
      indiceYaNormalizado = original;
    }

    return indiceNormalizado[slug];
  }

  function coincide(slug, terminos) {
    if (terminos.join("").length < MINIMO_PARA_BUSCAR) return false;

    const cuerpo = textoNormalizado(slug);

    return typeof cuerpo === "string" && MentorAI.containsAllTerms(cuerpo, terminos);
  }

  function fragmento(slug, terminos) {
    const normalizado = textoNormalizado(slug);

    if (typeof normalizado !== "string" || terminos.length === 0) return "";

    const original = indice()[slug];
    const cuerpo = original.length === normalizado.length ? original : normalizado;
    const consulta = terminos[0];
    const posicion = MentorAI.termPosition(normalizado, consulta);

    if (posicion === -1) return "";

    const desde = Math.max(0, posicion - CONTEXTO);
    const hasta = Math.min(cuerpo.length, posicion + consulta.length + CONTEXTO);
    const recorte = cuerpo.slice(desde, hasta);

    const inicioLimpio = desde > 0 ? recorte.indexOf(" ") + 1 : 0;
    const finLimpio = hasta < cuerpo.length ? recorte.lastIndexOf(" ") : recorte.length;
    const texto = recorte.slice(inicioLimpio, finLimpio);

    const relativa = posicion - desde - inicioLimpio;
    const escapeHtml = MentorAI.escapeHtml;

    const html =
      escapeHtml(texto.slice(0, relativa)) +
      `<mark>${escapeHtml(texto.slice(relativa, relativa + consulta.length))}</mark>` +
      escapeHtml(texto.slice(relativa + consulta.length));

    return `${desde > 0 ? "…" : ""}${html}${hasta < cuerpo.length ? "…" : ""}`;
  }

  /* Engancha un input a la carga perezosa: en cuanto se escribe algo con
     sustancia se pide el índice y, al llegar, se repite la búsqueda. */
  function alBuscar(input, volverAFiltrar) {
    if (!input) return;

    input.addEventListener("input", () => {
      if (estaListo() || input.value.trim().length < MINIMO_PARA_BUSCAR) return;

      cargar().then(volverAFiltrar);
    });
  }

  /* ---------- API pública ---------- */

  MentorAI.Search = { cargar, estaListo, coincide, fragmento, alBuscar };
})();
