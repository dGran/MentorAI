/* ============================================================
   MentorAI — Service Worker
   Cachea el shell (CSS, JS, páginas principales) en install.
   Los tutoriales se añaden al content cache bajo demanda
   cuando el usuario pulsa "Guardar para viajar".

   Todas las rutas son RELATIVAS al scope del registro: el sitio
   puede vivir en la raíz del dominio o bajo un subdirectorio
   (GitHub Pages lo sirve en /MentorAI/) sin tocar nada.

   Al desplegar cambios en el shell, subir VERSION para que los
   navegadores que ya lo tienen cacheado se traigan lo nuevo.
   ============================================================ */

var VERSION = "v123";
var SHELL = "academia-shell-" + VERSION;
var CACHE_PREFIX = "academia-";
var CONTENT = "academia-content";
var LEGACY_CONTENT_PREFIX = "academia-content-";
var SLOW_NETWORK_TIMEOUT_MS = 3000;
var SAVE_FETCH_TIMEOUT_MS = 30000;
var PATHS_CHANGED_ONLY_BY_VERSION = ["assets/fonts/", "assets/icons/"];

var SHELL_PATHS = [
  "index.html",
  "cursos.html",
  "rutas.html",
  "articulos.html",
  "offline.html",
  "repaso.html",
  "perfil.html",
  "curso.html",
  "assets/css/styles.css",
  "assets/fonts/inter-400-latin.woff2",
  "assets/fonts/inter-500-latin.woff2",
  "assets/fonts/inter-600-latin.woff2",
  "assets/fonts/inter-700-latin.woff2",
  "assets/fonts/inter-800-latin.woff2",
  "assets/fonts/jetbrains-mono-400-latin.woff2",
  "assets/fonts/jetbrains-mono-500-latin.woff2",
  "assets/fonts/jetbrains-mono-600-latin.woff2",
  "assets/js/modules/core.js",
  "assets/js/modules/theme.js",
  "assets/js/modules/storage.js",
  "assets/js/modules/ui-text.js",
  "assets/js/modules/data-loader.js",
  "assets/js/modules/ui-undo.js",
  "assets/js/modules/ui-icons.js",
  "assets/js/modules/catalog-card.js",
  "assets/js/modules/catalog-filters.js",
  "assets/js/modules/catalog.js",
  "assets/js/modules/courses.js",
  "assets/js/modules/practica.js",
  "assets/js/modules/exams.js",
  "assets/js/modules/paths.js",
  "assets/js/modules/examen-ruta.js",
  "assets/js/modules/home.js",
  "assets/js/modules/highlights.js",
  "assets/js/modules/perfil.js",
  "assets/js/modules/sync.js",
  "assets/js/modules/search.js",
  "assets/js/modules/search-engine.js",
  "assets/js/modules/modal.js",
  "assets/js/modules/search-palette-rows.js",
  "assets/js/modules/search-palette-results.js",
  "assets/js/modules/search-palette-view.js",
  "assets/js/modules/search-palette-interaction.js",
  "assets/js/modules/search-palette.js",
  "assets/js/modules/syntax.js",
  "assets/js/modules/audio-panel.js",
  "assets/js/modules/pronunciation.js",
  "assets/js/modules/narration-text.js",
  "assets/js/modules/lesson-video.js",
  "assets/js/modules/lesson-slides.js",
  "assets/js/modules/slide-render.js",
  "assets/js/modules/slides-viewer.js",
  "assets/js/modules/recorded-audio.js",
  "assets/js/modules/tutorial-audio.js",
  "assets/js/modules/tutorial-nav.js",
  "assets/js/modules/tutorial-feedback.js",
  "assets/js/modules/tutorial.js",
  "assets/js/modules/checks.js",
  "assets/js/modules/repaso.js",
  "assets/js/modules/quiz.js",
  "assets/js/modules/offline.js",
  "assets/js/modules/init.js",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/icons/apple-touch-icon.png",
  "tutorials/manifest.js",
  "tutorials/courses.js",
  "tutorials/paths.js",
  "tutorials/quiz-summary.js",
  "tutorials/quizzes.js",
  "tutorials/checks.js",
  "tutorials/pronunciacion.js",
  "tutorials/audios.js",
  "tutorials/videos.js",
  "tutorials/presentaciones.js",
  "tutorials/practica.js",
  "manifest.webmanifest",
];

function toScopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

function shellUrls() {
  return SHELL_PATHS.map(toScopeUrl);
}

function isChangedOnlyByVersion(path) {
  return PATHS_CHANGED_ONLY_BY_VERSION.some(function (prefix) {
    return path.indexOf(prefix) === 0;
  });
}

function refreshableShellUrls() {
  return SHELL_PATHS.filter(function (path) {
    return !isChangedOnlyByVersion(path);
  }).map(toScopeUrl);
}

function isObsoleteOwnCache(key) {
  return key.indexOf(CACHE_PREFIX) === 0 && key !== SHELL && key !== CONTENT;
}

function offlinePageUrl() {
  return new URL("offline.html", self.registration.scope).href;
}

/* ---------- Install: cachea el shell ---------- */
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(SHELL)
      .then(function (cache) {
        return Promise.all(
          shellUrls().map(function (url) {
            return cache.add(url).catch(function () {});
          })
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(keys.filter(isLegacyContent).map(moveIntoContent)).then(function () {
          return keys;
        });
      })
      .then(function (keys) {
        return Promise.all(
          keys.filter(isObsoleteOwnCache).map(function (key) {
            return caches.delete(key);
          })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

function isLegacyContent(key) {
  return key.indexOf(LEGACY_CONTENT_PREFIX) === 0;
}

function moveIntoContent(legacyKey) {
  return copyCache(legacyKey, CONTENT).catch(function () {});
}

function copyCache(sourceKey, targetKey) {
  return Promise.all([caches.open(sourceKey), caches.open(targetKey)]).then(function (opened) {
    var source = opened[0];
    var target = opened[1];

    return source.keys().then(function (requests) {
      return Promise.all(
        requests.map(function (request) {
          return source.match(request).then(function (response) {
            if (!response) return;

            return target.put(request, response);
          });
        })
      );
    });
  });
}

var shellRefreshed = false;

function refreshShell() {
  if (shellRefreshed) return Promise.resolve();

  shellRefreshed = true;

  return caches.open(SHELL).then(function (cache) {
    return Promise.all(
      refreshableShellUrls().map(function (url) {
        return fetch(url, { cache: "no-cache" })
          .then(function (response) {
            if (response.ok) return cache.put(url, response);
          })
          .catch(function () {});
      })
    );
  });
}

/* ---------- Fetch: content cache → shell cache → red ---------- */
self.addEventListener("fetch", function (event) {
  var request = event.request;

  if (request.method !== "GET") return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  var isNavigation =
    request.mode === "navigate" ||
    (request.headers.get("accept") || "").indexOf("text/html") !== -1;

  if (isNavigation) {
    event.waitUntil(refreshShell());
  }

  event.respondWith(respond(request, isNavigation));
});

/* Las páginas se enlazan con query string (curso.html?slug=go), así que la
   caché tiene que casar ignorando la query: si no, nada acierta nunca. */
function matchIn(cacheName, request, isNavigation) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request).then(function (exact) {
      if (exact || !isNavigation) return exact;

      return cache.match(request, { ignoreSearch: true });
    });
  });
}

function respond(request, isNavigation) {
  return matchIn(CONTENT, request, isNavigation)
    .then(function (contentMatch) {
      if (contentMatch) return refreshSavedContent(request, contentMatch);

      return matchIn(SHELL, request, isNavigation);
    })
    .then(function (cached) {
      if (cached) return cached;

      return fetch(request).catch(function () {
        if (isNavigation) {
          return caches.match(offlinePageUrl()).then(function (offlinePage) {
            if (offlinePage) return offlinePage;

            return sinConexion();
          });
        }

        return sinConexion();
      });
    });
}

function refreshSavedContent(request, savedResponse) {
  var savedKey = savedResponse.url || request.url;

  var fromNetwork = fetch(request)
    .then(function (fresh) {
      if (!fresh.ok) return savedResponse;

      var copy = fresh.clone();

      return caches
        .open(CONTENT)
        .then(function (cache) {
          return cache.put(savedKey, copy);
        })
        .then(function () {
          return fresh;
        });
    })
    .catch(function () {
      return savedResponse;
    });

  var savedAfterTimeout = new Promise(function (resolve) {
    setTimeout(function () {
      resolve(savedResponse);
    }, SLOW_NETWORK_TIMEOUT_MS);
  });

  return Promise.race([fromNetwork, savedAfterTimeout]);
}

function sinConexion() {
  return new Response("Sin conexión — vuelve cuando tengas internet.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/* ---------- Mensajes desde la página ---------- */
self.addEventListener("message", function (event) {
  var data = event.data || {};
  var source = event.source;

  if (data.type === "SAVE_COURSE") {
    event.waitUntil(saveCourse(data.slug, data.urls, source, data.requestId));
    return;
  }

  if (data.type === "REMOVE_COURSE") {
    event.waitUntil(removeCourse(data.urls));
    return;
  }
});

function saveCourse(slug, urls, client, requestId) {
  return caches
    .open(CONTENT)
    .then(function (cache) {
      var done = 0;
      var failed = 0;
      var total = urls.length;

      return urls
        .reduce(function (chain, url) {
          return chain.then(function () {
            return saveWithTimeout(cache, url)
              .then(function (isSaved) {
                if (!isSaved) failed++;
              })
              .catch(function () {
                failed++;
              })
              .then(function () {
                done++;
                if (client) {
                  client.postMessage({ type: "SAVE_PROGRESS", requestId: requestId, slug: slug, done: done, total: total });
                }
              });
          });
        }, Promise.resolve())
        .then(function () {
          return { failed: failed, total: total };
        });
    })
    .then(function (outcome) {
      if (client) {
        client.postMessage({
          type: "SAVE_DONE",
          requestId: requestId,
          slug: slug,
          failed: outcome.failed,
          total: outcome.total,
        });
      }
    });
}

function saveWithTimeout(cache, url) {
  var controller = new AbortController();
  var timer = setTimeout(function () {
    controller.abort();
  }, SAVE_FETCH_TIMEOUT_MS);

  return fetch(url, { signal: controller.signal })
    .then(function (response) {
      if (!response.ok) return false;

      return cache.put(url, response).then(function () {
        return true;
      });
    })
    .finally(function () {
      clearTimeout(timer);
    });
}

function removeCourse(urls) {
  return caches.open(CONTENT).then(function (cache) {
    return Promise.all(
      urls.map(function (url) {
        return cache.delete(url);
      })
    );
  });
}
