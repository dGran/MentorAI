/* ============================================================
   Rutas de aprendizaje (itinerarios)
   ------------------------------------------------------------
   Una ruta ordena CURSOS y ARTÍCULOS hacia un objetivo. Es la
   capa por encima de los cursos: agrupa contenido existente y
   marca un camino recomendado. No duplica nada: cada paso
   referencia un slug por su tipo.

     - type "course"  -> ref = slug de un curso (tutorials/courses.js)
     - type "article" -> ref = slug de un tutorial del manifest

   Mismo patrón file:// que el manifest y los cursos: un .js que
   asigna a un global, incluido con <script> antes de los módulos
   de assets/js/modules/.

   Al añadir contenido nuevo, revisar estas rutas para ver si el
   nuevo tutorial/curso encaja en alguna y ampliarla.
   ============================================================ */

window.MENTORAI_PATHS = [
  {
    slug: "php-a-fondo",
    title: "PHP a fondo",
    summary:
      "Cómo funciona PHP por debajo: extensiones, el modelo de ejecución, la memoria y el rendimiento. De entender el motor a exprimirlo en producción.",
    icon: "code",
    steps: [
      { type: "article", ref: "extensiones-php" },
      { type: "article", ref: "php-fpm" },
      { type: "article", ref: "memoria-php" },
      { type: "article", ref: "workers-php" },
      { type: "article", ref: "opcache" },
      { type: "article", ref: "preload" },
    ],
  },
  {
    slug: "diseno-oo",
    title: "Diseño orientado a objetos",
    summary:
      "Del ejercicio al patrón: buenas prácticas de diseño OO, el vocabulario de los patrones GoF, inyección de dependencias y la arquitectura que sostiene un dominio complejo (hexagonal, DDD, CQRS). Cierra viendo todo eso aplicado dentro de un framework real.",
    icon: "code",
    steps: [
      { type: "course", ref: "oop" },
      { type: "course", ref: "php-moderno" },
      { type: "course", ref: "solid" },
      { type: "course", ref: "clean-code" },
      { type: "article", ref: "object-calisthenics" },
      { type: "course", ref: "patrones-diseno" },
      { type: "course", ref: "di-contenedores" },
      { type: "course", ref: "diseno-y-arquitectura" },
      { type: "course", ref: "framework-por-dentro" },
    ],
  },
  {
    slug: "el-grado-que-no-hiciste",
    title: "El grado que no hiciste",
    summary:
      "La carrera completa, en orden: de los fundamentos de informática y la terminal al diseño orientado a objetos, los patrones, la arquitectura, el testing y la práctica de construir, desplegar y operar un servicio real. El temario troncal, de principio a fin.",
    icon: "signal",
    steps: [
      { type: "course", ref: "fundamentos" },
      { type: "course", ref: "la-maquina" },
      { type: "course", ref: "terminal-linux" },
      { type: "article", ref: "regex" },
      { type: "course", ref: "oop" },
      { type: "course", ref: "solid" },
      { type: "course", ref: "clean-code" },
      { type: "course", ref: "patrones-diseno" },
      { type: "course", ref: "di-contenedores" },
      { type: "course", ref: "diseno-y-arquitectura" },
      { type: "course", ref: "framework-por-dentro" },
      { type: "course", ref: "testing" },
      { type: "course", ref: "phpunit" },
      { type: "course", ref: "gherkin-bdd" },
      { type: "course", ref: "git" },
      { type: "course", ref: "apis-rest" },
      { type: "course", ref: "seguridad-backend" },
      { type: "course", ref: "acceso-a-datos" },
      { type: "course", ref: "sql-aplicado" },
      { type: "course", ref: "concurrencia-en-bd" },
      { type: "course", ref: "docker" },
      { type: "course", ref: "ci-cd" },
      { type: "course", ref: "infraestructura" },
      { type: "course", ref: "k8s-para-devs" },
      { type: "course", ref: "observabilidad" },
      { type: "course", ref: "cache-y-rendimiento" },
      { type: "course", ref: "sistemas-distribuidos" },
      { type: "course", ref: "protocolos-y-tiempo-real" },
      { type: "course", ref: "oficio-de-ingenieria" },
      { type: "course", ref: "programar-con-ia" },
      { type: "course", ref: "ia-por-dentro" },
    ],
  },
  {
    slug: "construir-un-servicio",
    title: "Construir un servicio",
    summary:
      "El ciclo completo de construir y operar un servicio real: versionarlo con Git, gestionar sus dependencias, diseñar su API, hablar con la base de datos y escribir el SQL que de verdad se escribe, saber cuándo te ahorra trabajo una plataforma como Supabase, containerizarlo, configurarlo por entornos, automatizar su camino a producción y saber qué está pasando ahí dentro cuando ya está en marcha.",
    icon: "bolt",
    steps: [
      { type: "course", ref: "git" },
      { type: "article", ref: "composer" },
      { type: "course", ref: "apis-rest" },
      { type: "course", ref: "seguridad-backend" },
      { type: "course", ref: "acceso-a-datos" },
      { type: "course", ref: "sql-aplicado" },
      { type: "course", ref: "concurrencia-en-bd" },
      { type: "course", ref: "supabase" },
      { type: "course", ref: "cache-y-rendimiento" },
      { type: "article", ref: "redis-a-fondo" },
      { type: "article", ref: "rabbitmq" },
      { type: "course", ref: "docker" },
      { type: "article", ref: "config-y-entornos" },
      { type: "course", ref: "ci-cd" },
      { type: "course", ref: "infraestructura" },
      { type: "course", ref: "k8s-para-devs" },
      { type: "course", ref: "observabilidad" },
    ],
  },
  {
    slug: "backend-cimientos",
    title: "Backend desde los cimientos",
    summary:
      "El arranque corto para un backend autodidacta: la jerga que vas a oír, los fundamentos de informática, cómo trabajar con IA y cómo testear con criterio. El camino completo es «El grado que no hiciste».",
    icon: "signal",
    steps: [
      { type: "article", ref: "jerga" },
      { type: "course", ref: "fundamentos" },
      { type: "course", ref: "programar-con-ia" },
      { type: "course", ref: "testing" },
    ],
  },
  {
    slug: "ingenieria-con-ia",
    title: "Ingeniería con IA",
    summary:
      "Todo lo de programar con IA, de lo básico al método: primero el mapa completo (harness, modelos y coste, rules, skills, subagentes, MCP, prompts, SDD, flujo agéntico, multiagente, evals, riesgos, IA local, RAG y fine-tuning); después la mecánica de un LLM por dentro; Claude Code a fondo, de configurarlo a automatizarlo; cómo meter un LLM en tu producto desde PHP, y por último un método de entrega con agentes que escala más allá de una sesión.",
    icon: "signal",
    steps: [
      { type: "course", ref: "programar-con-ia" },
      { type: "course", ref: "ia-por-dentro" },
      { type: "course", ref: "claude-code" },
      { type: "course", ref: "construir-con-ia" },
      { type: "course", ref: "metodo-con-agentes" },
    ],
  },
  {
    slug: "mas-alla-de-php",
    title: "Más allá de PHP",
    summary:
      "Amplía tu stack aprendiendo lenguajes que abren puertas distintas: Go para servicios de alta concurrencia, y después Laravel Go para aplicaciones web completas con él; Rust para sistemas con control total de memoria, y después Laravel Rust para aplicaciones web completas con él; y Python, la lengua franca de datos e IA, hasta una API con FastAPI. Los cursos de lenguaje parten de cero, y todos llegan a producción.",
    icon: "code",
    steps: [
      { type: "course", ref: "go" },
      { type: "course", ref: "laravel-go" },
      { type: "course", ref: "rust" },
      { type: "course", ref: "laravel-rust" },
      { type: "course", ref: "python" },
    ],
  },
  {
    slug: "frontend-sin-build",
    title: "Frontend sin build",
    summary:
      "JavaScript de frontend sin bundler ni dependencias: primero Stimulus para que el HTML que pinta tu backend se comporte, después probar esos controladores en Node con node:test y dobles hechos a mano, y por último Playwright para lo que solo se ve en un navegador real.",
    icon: "code",
    steps: [
      { type: "course", ref: "stimulus" },
      { type: "course", ref: "tests-js-frontend" },
      { type: "article", ref: "tests-e2e-playwright" },
    ],
  },
  {
    slug: "apps-de-escritorio-y-movil",
    title: "Apps de escritorio y móvil con tecnología web",
    summary:
      "Lleva tu web a las tiendas y al escritorio sin reescribirla: primero los tests de JavaScript que sostienen la lógica sin depender del dispositivo, después Capacitor para Android e iOS, y por último Tauri 2 para escritorio y móvil, que pide Rust y por eso la ruta lo incluye. La última lección compara las dos con lo medido en los cursos.",
    icon: "code",
    steps: [
      { type: "course", ref: "tests-js-frontend" },
      { type: "course", ref: "capacitor" },
      { type: "course", ref: "rust" },
      { type: "course", ref: "tauri" },
    ],
  },
];
