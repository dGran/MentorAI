#!/usr/bin/env node
/* ============================================================
   MentorAI — Verificación del modo offline, de extremo a extremo
   ------------------------------------------------------------
     node scripts/verificar-offline.js

   Monta el sitio bajo un subdirectorio (como hace GitHub Pages con
   /MentorAI/), lo sirve, conduce Chrome por CDP, descarga toda la
   academia, **mata el servidor** y comprueba que todo sigue funcionando.

   Matar el servidor es el único offline honesto: `Network.emulateNetwork
   Conditions` de CDP NO afecta a las peticiones del service worker, solo
   a las de la página. Con él puesto, el worker sigue llegando a la red y
   el test pasa sin probar nada.

   Requiere google-chrome y Node 22+ (por el WebSocket nativo). No añade
   dependencias al proyecto. Corre en CI (los runners ubuntu-latest traen
   Chrome de serie) y también a mano, que fue su primer uso.
   ============================================================ */

"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PUERTO_WEB = 8899;
const PUERTO_CDP = 9336;
const SUBDIR = "MentorAI";
const ANCHOS_MOVILES = [320, 375, 600, 640];
const ALTO_MOVIL = 800;
const LIMITE_VISTA_MOVIL_MS = 6000;
const ESPERA_DATOS_BAJO_DEMANDA_MS = 2000;
const SONDEO_VISTA_MOVIL_MS = 50;
const DOCUMENTO_CARGADO = "complete";
const TITULO_PAGINA_SIN_CONEXION = /^sin conexión$/i;
const BASE = `http://127.0.0.1:${PUERTO_WEB}/${SUBDIR}/`;

const PAGINAS = [
  "index.html",
  "rutas.html",
  "cursos.html",
  "articulos.html",
  "curso.html",
  "repaso.html",
  "perfil.html",
  "offline.html",
  "manifest.webmanifest",
  "sw.js",
];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/* El primer arranque de Chrome puede superar cualquier espera fija (en los
   runners de CI tarda más que en local): se sondea el CDP hasta que responda. */
async function esperarCdp() {
  const limite = Date.now() + 30_000;

  while (true) {
    try {
      return await cdpGet("/json/list");
    } catch (fallo) {
      if (Date.now() > limite) throw fallo;

      await esperar(500);
    }
  }
}

/* ---------- Sitio servido bajo subdirectorio ---------- */

function prepararSitio() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "mentorai-offline-"));
  const destino = path.join(base, SUBDIR);

  fs.mkdirSync(destino);

  for (const pagina of PAGINAS) {
    fs.copyFileSync(path.join(ROOT, pagina), path.join(destino, pagina));
  }

  fs.cpSync(path.join(ROOT, "assets"), path.join(destino, "assets"), { recursive: true });
  fs.cpSync(path.join(ROOT, "tutorials"), path.join(destino, "tutorials"), { recursive: true });

  return base;
}

/* ---------- Protocolo de Chrome ---------- */

function cdpGet(ruta) {
  return new Promise((ok, mal) => {
    http
      .get({ host: "127.0.0.1", port: PUERTO_CDP, path: ruta }, (res) => {
        let datos = "";
        res.on("data", (trozo) => (datos += trozo));
        res.on("end", () => ok(JSON.parse(datos)));
      })
      .on("error", mal);
  });
}

class Sesion {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pendientes = new Map();

    ws.addEventListener("message", (evento) => {
      const mensaje = JSON.parse(evento.data);

      if (!mensaje.id || !this.pendientes.has(mensaje.id)) return;

      const { ok, mal } = this.pendientes.get(mensaje.id);

      this.pendientes.delete(mensaje.id);
      mensaje.error ? mal(new Error(JSON.stringify(mensaje.error))) : ok(mensaje.result);
    });
  }

  enviar(metodo, parametros = {}) {
    this.id += 1;

    const id = this.id;

    return new Promise((ok, mal) => {
      this.pendientes.set(id, { ok, mal });
      this.ws.send(JSON.stringify({ id, method: metodo, params: parametros }));
    });
  }

  async evaluar(expresion) {
    const resultado = await this.enviar("Runtime.evaluate", {
      expression: expresion,
      awaitPromise: true,
      returnByValue: true,
    });

    if (resultado.exceptionDetails) {
      throw new Error(resultado.exceptionDetails.exception?.description ?? "excepción");
    }

    return resultado.result.value;
  }

  navegar(url) {
    return this.enviar("Page.navigate", { url }).then(() => esperar(2500));
  }

  async textoDe(selector) {
    return this.evaluar(
      `((document.querySelector(${JSON.stringify(selector)}) || {}).textContent || "")` +
        `.replace(/\\s+/g, " ").trim().slice(0, 50)`
    );
  }
}

async function desplegarVersionNueva(raizServida, sesion) {
  const rutaSw = path.join(raizServida, SUBDIR, "sw.js");
  const versionNueva = `verificacion-${Date.now()}`;

  fs.writeFileSync(
    rutaSw,
    fs.readFileSync(rutaSw, "utf8").replace(/var VERSION = "[^"]+";/, `var VERSION = "${versionNueva}";`)
  );

  await sesion.evaluar(
    `navigator.serviceWorker.getRegistration().then(function (r) { return r.update() }).then(function () { return 1 })`
  );

  for (let intento = 0; intento < 30; intento += 1) {
    await esperar(1000);

    const claves = await sesion.evaluar(`caches.keys()`);
    const shells = claves.filter((clave) => clave.startsWith("academia-shell-"));

    if (shells.length === 1 && shells[0] === `academia-shell-${versionNueva}`) return versionNueva;
  }

  return null;
}

/* ---------- Comprobaciones ---------- */

const resultados = [];

function anotar(nombre, valor, bien) {
  resultados.push({ nombre, bien });
  console.log(`  ${bien ? "✓" : "✗"} ${nombre.padEnd(38)} ${valor}`);
}

const PROCESO_YA_TERMINADO = "ESRCH";

async function vistaPintada(sesion, url) {
  try {
    return await sesion.evaluar(`
      location.href === ${JSON.stringify(url)} && document.readyState === ${JSON.stringify(DOCUMENTO_CARGADO)}
        ? new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))
        : false
    `);
  } catch {
    return false;
  }
}

async function esperarVistaPintada(sesion, url) {
  const limite = Date.now() + LIMITE_VISTA_MOVIL_MS;

  while (Date.now() < limite) {
    if (await vistaPintada(sesion, url)) return true;

    await esperar(SONDEO_VISTA_MOVIL_MS);
  }

  return false;
}

async function medirDesbordesMoviles(sesion) {
  const cursos = await sesion.evaluar(`(window.MENTORAI_COURSES || []).map((curso) => curso.slug)`);
  const tutoriales = await sesion.evaluar(`(window.ACADEMIA_TUTORIALS || []).map((tutorial) => tutorial.href)`);
  const vistas = ["articulos.html", ...cursos.map((slug) => `curso.html?slug=${slug}`), ...tutoriales];
  const desbordes = [];
  const sinPintar = [];

  try {
    for (const ancho of ANCHOS_MOVILES) {
      await sesion.enviar("Emulation.setDeviceMetricsOverride", {
        width: ancho,
        height: ALTO_MOVIL,
        deviceScaleFactor: 1,
        mobile: true,
      });

      for (const vista of vistas) {
        await sesion.enviar("Page.navigate", { url: BASE + vista });
        const isPintada = await esperarVistaPintada(sesion, BASE + vista);

        if (!isPintada) {
          sinPintar.push(`${vista} a ${ancho}px`);
          continue;
        }

        const { exceso, excesoCabecera, titulo } = await sesion.evaluar(`({
          exceso: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          excesoCabecera: (function (cabecera) {
            return cabecera ? cabecera.scrollWidth - cabecera.clientWidth : 0;
          })(document.querySelector(".nav__inner")),
          titulo: (document.querySelector("h1") || {}).textContent || "",
        })`);

        if (!titulo.trim() || TITULO_PAGINA_SIN_CONEXION.test(titulo.trim())) sinPintar.push(`${vista} a ${ancho}px`);

        if (exceso > 0) desbordes.push(`${vista} a ${ancho}px: +${exceso}px`);

        if (excesoCabecera > 0) desbordes.push(`cabecera de ${vista} a ${ancho}px: +${excesoCabecera}px`);
      }
    }
  } finally {
    await sesion.enviar("Emulation.clearDeviceMetricsOverride");
  }

  return {
    cursos: cursos.length,
    tutoriales: tutoriales.length,
    vistas: vistas.length * ANCHOS_MOVILES.length,
    desbordes,
    sinPintar,
  };
}

function terminarSiSigueVivo(terminar) {
  try {
    terminar();
  } catch (error) {
    if (error.code !== PROCESO_YA_TERMINADO) throw error;
  }
}

function borrarSinAlterarElResultado(directorio) {
  try {
    fs.rmSync(directorio, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch (error) {
    console.warn(`  aviso  no se pudo borrar ${directorio}: ${error.message}`);
  }
}

async function main() {
  const raizServida = prepararSitio();

  const servidor = spawn("python3", ["-m", "http.server", String(PUERTO_WEB), "--bind", "127.0.0.1"], {
    cwd: raizServida,
    stdio: "ignore",
    detached: true,
  });

  const chrome = spawn(
    "google-chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${PUERTO_CDP}`,
      `--user-data-dir=${path.join(raizServida, "perfil")}`,
      BASE + "offline.html",
    ],
    { stdio: "ignore" }
  );

  const limpiar = async () => {
    const chromeMuerto = new Promise((fin) => {
      if (chrome.exitCode !== null) return fin();

      chrome.once("exit", fin);
      setTimeout(fin, 5000);
    });

    terminarSiSigueVivo(() => chrome.kill());
    terminarSiSigueVivo(() => process.kill(-servidor.pid));

    await chromeMuerto;

    borrarSinAlterarElResultado(raizServida);
  };

  try {
    const pestanas = await esperarCdp();

    await esperar(4000);
    const ws = new WebSocket(pestanas.find((p) => p.type === "page").webSocketDebuggerUrl);

    await new Promise((ok) => ws.addEventListener("open", ok, { once: true }));

    const sesion = new Sesion(ws);

    await sesion.enviar("Page.enable");
    await sesion.enviar("Runtime.enable");

    const scope = await sesion.evaluar(
      `navigator.serviceWorker.ready.then(function (r) { return r.scope })`
    );
    anotar("service worker bajo el subdirectorio", scope, scope.includes(`/${SUBDIR}/`));

    /* Descargar toda la academia y esperar a que la caché se estabilice */
    await sesion.evaluar(`document.getElementById("offline-all-btn").click(); 1`);

    let anterior = -1;
    let estable = 0;
    let total = 0;

    for (let vuelta = 0; vuelta < 300 && estable < 4; vuelta += 1) {
      await esperar(1000);

      total = await sesion.evaluar(`
        caches.keys().then(function (claves) {
          return Promise.all(claves.map(function (clave) {
            return caches.open(clave).then(function (cache) { return cache.keys() });
          })).then(function (listas) { return listas.flat().length });
        })
      `);

      estable = total === anterior ? estable + 1 : 0;
      anterior = total;
    }

    const publicados = JSON.parse(
      execFileSync("node", [
        "-e",
        `const fs=require("fs"),vm=require("vm");const s={window:{}};` +
          `vm.runInNewContext(fs.readFileSync(${JSON.stringify(path.join(ROOT, "tutorials/manifest.js"))},"utf8"),s);` +
          `process.stdout.write(String(s.window.ACADEMIA_TUTORIALS.filter(t=>t.status!=="soon").length))`,
      ]).toString()
    );

    anotar("academia descargada", `${total} entradas`, total >= publicados);

    const versionNueva = await desplegarVersionNueva(raizServida, sesion);

    anotar("SW nuevo activo tras subir VERSION", versionNueva || "(no activó)", Boolean(versionNueva));

    const contenidoTrasDespliegue = await sesion.evaluar(`
      caches.open("academia-content").then(function (cache) { return cache.keys() })
        .then(function (claves) { return claves.length })
    `);

    anotar(
      "contenido intacto tras subir VERSION",
      `${contenidoTrasDespliegue} entradas`,
      contenidoTrasDespliegue >= publicados
    );

    await sesion.navegar(BASE + "offline.html");

    const estadoDescarga = await sesion.textoDe(".offline-all__copy");

    anotar("UI sabe que sigue descargada", estadoDescarga, /ya la tienes entera/i.test(estadoDescarga));

    const marca = `contenido-actualizado-${Date.now()}`;
    const rutaTutorial = path.join(raizServida, SUBDIR, "tutorials", "regex.html");

    fs.writeFileSync(rutaTutorial, fs.readFileSync(rutaTutorial, "utf8").replace("</body>", `<p id="${marca}"></p></body>`));
    await sesion.navegar(BASE + "tutorials/regex.html");

    const servidoFresco = await sesion.evaluar(`Boolean(document.getElementById(${JSON.stringify(marca)}))`);

    anotar("lo guardado se refresca con red", servidoFresco ? "versión nueva" : "versión congelada", servidoFresco);

    /* El offline honesto: se apaga el servidor */
    process.kill(-servidor.pid);
    await esperar(1500);

    const muerto = await new Promise((ok) => {
      http
        .get({ host: "127.0.0.1", port: PUERTO_WEB, path: "/", timeout: 2000 }, () => ok(false))
        .on("error", () => ok(true));
    });

    anotar("servidor apagado", muerto ? "no responde" : "SIGUE VIVO", muerto);

    const paginas = [
      [BASE + "index.html", ".hero__title, h1", "inicio"],
      [BASE + "tutorials/pr-sse.html", ".tutorial-hero__title", "un tutorial"],
      [BASE + "curso.html?slug=infraestructura", ".course-hero__title", "curso.html?slug="],
      [BASE + "rutas.html", "h1", "rutas"],
      [BASE + "repaso.html", ".page-head__title", "repaso"],
    ];

    for (const [url, selector, etiqueta] of paginas) {
      await sesion.navegar(url);

      const texto = await sesion.textoDe(selector);

      anotar(`${etiqueta} sin servidor`, texto || "(vacío)", texto.length > 0);
    }

    await sesion.navegar(BASE + "tutorials/inf-tls.html");

    const contenido = await sesion.evaluar(`
      JSON.stringify({
        secciones: document.querySelectorAll(".prose h2").length,
        bloques: document.querySelectorAll("pre code").length,
        estilos: getComputedStyle(document.body).backgroundColor
      })
    `);
    const { secciones } = JSON.parse(contenido);

    anotar("tutorial íntegro y con estilos", contenido, secciones > 0);

    const checksBajoDemanda = await sesion.evaluar(`
      new Promise((resolver) => {
        window.scrollTo(0, document.body.scrollHeight);
        setTimeout(() => resolver(document.querySelectorAll(".check__item").length), ${ESPERA_DATOS_BAJO_DEMANDA_MS});
      })
    `);

    anotar("checks cargados bajo demanda sin red", `${checksBajoDemanda} preguntas`, checksBajoDemanda > 0);

    await sesion.navegar(BASE + "index.html");

    const busqueda = await sesion.evaluar(`
      (function () {
        document.getElementById("home-search").click();
        var input = document.getElementById("search-palette-input");
        input.value = "cerebro dividido";
        input.dispatchEvent(new Event("input"));
        return new Promise(function (ok) {
          setTimeout(function () {
            ok("abierta=" + document.getElementById("search-palette").open +
               " indice=" + (window.MENTORAI_SEARCH ? "SI" : "NO") +
               " resultados=" + document.querySelectorAll("#search-palette-list .search-palette__match").length);
          }, 3500);
        });
      })()
    `);
    anotar("buscador full-text sin servidor", busqueda, busqueda.includes("abierta=true") && !busqueda.includes("resultados=0"));

    const movil = await medirDesbordesMoviles(sesion);
    const problemasMoviles = [...movil.sinPintar.map((vista) => `sin pintar: ${vista}`), ...movil.desbordes];
    const isMovilMedido = movil.cursos > 0 && movil.tutoriales > 0 && problemasMoviles.length === 0;

    anotar(
      `sin scroll horizontal a ${ANCHOS_MOVILES.join(", ")} px`,
      isMovilMedido ? `${movil.vistas} vistas` : problemasMoviles.slice(0, 3).join(" · ") || "sin cursos ni tutoriales que medir",
      isMovilMedido
    );

    await sesion.navegar(BASE + "no-existe.html");

    const fallback = await sesion.textoDe("h1");

    anotar("fallback de página no cacheada", fallback, /sin conexi/i.test(fallback));
  } finally {
    await limpiar();
  }

  const fallos = resultados.filter((r) => !r.bien);

  console.log(
    `\n  ${fallos.length === 0 ? "Offline verificado de extremo a extremo." : `${fallos.length} fallos.`}\n`
  );

  process.exit(fallos.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("  error ejecutando la verificación:", error.message);
  process.exit(2);
});
