/* ============================================================
   Cursos (colecciones temáticas)
   ------------------------------------------------------------
   Un curso agrupa y ordena lecciones en módulos. El catálogo
   (manifest.js) sigue siendo la fuente de verdad de cada pieza;
   aquí solo vive la estructura y la secuencia. Cada lección
   referencia un slug del manifest:

     - Si el slug existe y está publicado -> enlace + progreso.
     - Si existe como "soon" -> "Próximamente".
     - Si aún no existe -> "Planificado" (se usa el title de aquí).

   Un curso puede tener "modules" (cada uno con su lista de
   "lessons") o "lessons" directo (módulo único implícito). Las
   piezas del manifest que no aparecen en ningún curso son
   "artículos" sueltos.

   "media" (opcional) declara los formatos que acompañan a cada
   lección publicada del curso: una lista con "audio", "video" y
   "slides". Sin el campo, el curso no declara ninguno. validar.js
   avisa de la lección que no tiene su entrada en tutorials/audios.js,
   videos.js o presentaciones.js, y cursos.html lo indica en la ficha.

   Mismo patrón que el manifest: un .js que asigna a un global,
   incluido con <script> antes de los módulos de assets/js/modules/
   (funciona en file://).
   ============================================================ */

window.MENTORAI_COURSES = [
  {
    slug: "cache-y-rendimiento",
    title: "Caché y rendimiento",
    summary:
      "El ciclo completo de hacer que algo vaya rápido: medir con percentiles en vez de medias, perfilar para saber dónde se va el tiempo, arreglar la base de datos —que es casi siempre— y cachear con criterio, incluida la parte difícil de verdad, que es invalidar. Cierra sabiendo cuándo parar.",
    level: "Avanzado",
    icon: "bolt",
    modules: [
      {
        title: "Medir antes de tocar",
        summary: "Optimizar sin medir es adivinar: percentiles, perfilado y presupuesto de latencia.",
        lessons: ["cr-medir-primero", "cr-perfilado", "cr-presupuesto"],
      },
      {
        title: "Casi siempre es la base de datos",
        summary: "Encontrar la consulta culpable y arreglarla sin romper lo demás.",
        lessons: [
          "cr-consultas-lentas",
          "cr-indices-en-practica",
          "cr-paginacion",
          "cr-conexiones-y-pool",
        ],
      },
      {
        title: "Cachear con criterio",
        summary: "Las capas, los patrones, la invalidación y la estampida.",
        lessons: [
          "cr-capas-de-cache",
          "cr-patrones-de-cache",
          "cr-invalidacion",
          "cr-estampida",
          "cr-http-cache",
        ],
      },
      {
        title: "El resto del stack",
        summary: "Lo que mueves, lo que puedes sacar de la petición y cuándo parar.",
        lessons: ["cr-payload-y-serializacion", "cr-fuera-del-camino-critico", "cr-cuando-parar"],
      },
    ],
  },
  {
    slug: "infraestructura",
    title: "Infraestructura",
    summary:
      "Operar lo que hay debajo de tu código: un servidor que arranca solo y se defiende, nginx y TLS delante, DNS y balanceo repartiendo el tráfico, despliegues que no tiran nada, y las cosas de las que nadie se acuerda hasta que hacen falta — copias que restauran, capacidad medida y una guardia con runbook.",
    level: "Avanzado",
    icon: "shield",
    modules: [
      {
        title: "La máquina",
        summary: "Qué hay debajo y cómo se deja lista para producción.",
        lessons: ["inf-servidor-por-dentro", "inf-systemd", "inf-hardening"],
      },
      {
        title: "Servir tráfico",
        summary: "De la petición del navegador a tu proceso: proxy, cifrado, nombres y reparto.",
        lessons: ["inf-nginx", "inf-tls", "inf-dns", "inf-balanceo"],
      },
      {
        title: "Empaquetar y desplegar",
        summary: "Dónde corre tu código y cómo se sustituye sin que se note.",
        lessons: [
          "inf-vm-contenedor-funcion",
          "inf-orquestacion",
          "inf-despliegues-sin-caida",
          "inf-configuracion-y-secretos",
        ],
      },
      {
        title: "Que siga funcionando",
        summary: "Reproducible, recuperable, dimensionado y atendido.",
        lessons: ["inf-iac", "inf-backups", "inf-capacidad", "inf-guardias-y-postmortem"],
      },
    ],
  },
  {
    slug: "k8s-para-devs",
    title: "Kubernetes para desarrolladores",
    summary:
      "Del concepto (que ya cuenta el curso de Infraestructura) al manejo real, en un clúster local con kind: el modelo de objetos y el bucle de reconciliación, kubectl y los manifiestos del día a día, config, secrets y health probes, y desplegar tu aplicación PHP de principio a fin con rollout y rollback.",
    level: "Intermedio",
    icon: "shield",
    lessons: [
      "k8s-objetos",
      "k8s-kubectl-y-manifiestos",
      "k8s-config-y-salud",
      "k8s-desplegar-tu-app",
    ],
  },
  {
    slug: "protocolos-y-tiempo-real",
    title: "Protocolos y tiempo real",
    summary:
      "Cómo hablan de verdad dos máquinas: qué resuelve cada versión de HTTP, qué cuesta el handshake de TLS, cuándo un formato binario compensa, y todo el repertorio de tiempo real — polling, SSE, WebSockets y webhooks— con la tabla de decisión para no elegir por moda.",
    level: "Avanzado",
    icon: "signal",
    modules: [
      {
        title: "HTTP de verdad",
        summary: "Las versiones, el cifrado y las cabeceras que cambian el comportamiento.",
        lessons: ["pr-http1-a-http3", "pr-tls-handshake", "pr-cabeceras-que-importan"],
      },
      {
        title: "Formatos y contratos",
        summary: "Qué mueves por el cable y cómo cambiarlo sin romper a nadie.",
        lessons: ["pr-serializacion", "pr-grpc", "pr-compatibilidad"],
      },
      {
        title: "Tiempo real",
        summary: "Las cuatro formas de empujar datos al cliente y qué cuesta cada una.",
        lessons: [
          "pr-polling",
          "pr-sse",
          "pr-websockets",
          "pr-elegir-transporte",
          "pr-escalar-tiempo-real",
        ],
      },
      {
        title: "Integrar con otros",
        summary: "Recibir eventos de terceros, firmarlos y devolver respuestas largas.",
        lessons: [
          "pr-webhooks",
          "pr-firmas-y-replay",
          "pr-streaming-http",
          "pr-cuando-no-tiempo-real",
        ],
      },
    ],
  },
  {
    slug: "sistemas-distribuidos",
    title: "Sistemas distribuidos",
    summary:
      "Lo que pasa cuando tu código deja de correr en una sola máquina: fallos parciales, relojes que mienten, datos repartidos y transacciones que ya no caben en un BEGIN. Da por leído el módulo de distribuidos de Fundamentos y va a la parte dura, con ejemplos en PHP. Cierra con la pregunta que casi nadie hace: cuándo NO distribuir.",
    level: "Avanzado",
    icon: "signal",
    modules: [
      {
        title: "Por qué esto es difícil",
        summary: "El modelo mental: qué deja de ser cierto en cuanto sales de un proceso.",
        lessons: ["sd-falacias", "sd-fallos-parciales", "sd-relojes-y-orden"],
      },
      {
        title: "Cómo se hablan los servicios",
        summary: "Síncrono o asíncrono, qué garantiza cada entrega y cómo no perder eventos.",
        lessons: [
          "sd-sincrono-vs-asincrono",
          "sd-garantias-de-entrega",
          "sd-outbox",
          "sd-colas-y-topicos",
          "sd-messenger-en-php",
        ],
      },
      {
        title: "Datos repartidos",
        summary: "Replicación, particionado y las transacciones que cruzan servicios.",
        lessons: [
          "sd-replicacion",
          "sd-particionado",
          "sd-transacciones-distribuidas",
          "sd-sagas",
        ],
      },
      {
        title: "Sobrevivir al fallo",
        summary: "El repertorio de resiliencia: timeouts, reintentos, cortacircuitos y colas de muertos.",
        lessons: [
          "sd-timeouts-y-reintentos",
          "sd-circuit-breaker",
          "sd-dlq-y-reproceso",
          "sd-backpressure",
        ],
      },
      {
        title: "Coordinación y operación",
        summary: "Ponerse de acuerdo entre nodos, y saber qué pasa cuando ya está en marcha.",
        lessons: [
          "sd-consenso",
          "sd-locks-distribuidos",
          "sd-trazas-distribuidas",
          "sd-cuando-no-distribuir",
        ],
      },
    ],
  },
  {
    slug: "go",
    title: "Go desde cero",
    summary:
      "Aprende Go de principio a fin: el entorno dockerizado, los fundamentos del lenguaje, el modelo de interfaces y composición, la concurrencia con goroutines y channels, y cómo construir un servicio HTTP real. Con ejemplos prácticos y contraste constante con PHP.",
    level: "Principiante",
    icon: "code",
    modules: [
      {
        title: "El lenguaje y tu primer programa",
        summary: "Por qué Go, cómo montar el entorno y escribir el primer programa que funciona.",
        lessons: ["go-que-es", "go-entorno-docker", "go-editores", "go-primer-programa"],
      },
      {
        title: "Fundamentos del lenguaje",
        summary: "Las piezas básicas: paquetes, tipos, funciones, structs, punteros y colecciones.",
        lessons: ["go-paquetes-y-modulos", "go-tipos-y-variables", "go-funciones-y-control", "go-structs-y-metodos", "go-punteros", "go-slices-y-maps"],
      },
      {
        title: "El modelo de Go",
        summary: "Las ideas que hacen Go diferente: interfaces implícitas, composición, errores como valores y generics.",
        lessons: ["go-interfaces", "go-composicion", "go-errores", "go-generics"],
      },
      {
        title: "Concurrencia: la joya",
        summary: "Goroutines, channels y el modelo de concurrencia que distingue a Go.",
        lessons: ["goroutines", "go-channels", "go-sync-y-context"],
      },
      {
        title: "Backend con Go",
        summary: "HTTP, JSON, base de datos, testing y producción: todo lo que necesitas para un servicio real.",
        lessons: ["go-http", "go-json-y-bd", "go-testing", "go-a-produccion"],
      },
    ],
  },
  {
    slug: "terminal-linux",
    title: "Terminal y Linux para desarrolladores",
    summary:
      "De cero al día a día en Linux: el sistema de ficheros y el árbol FHS, navegación y gestión de ficheros, permisos, usuarios y grupos, búsquedas con find y grep, pipes y redirección, scripting bash, paquetes y cron, y diagnóstico de procesos, SSH y red.",
    level: "Principiante",
    icon: "bolt",
    lessons: [
      "linux-filesystem",
      "linux-navegacion",
      "linux-permisos",
      "linux-usuarios",
      "linux-busquedas",
      "linux-texto-y-pipes",
      "linux-scripting",
      "linux-sistema",
      "linux-procesos-y-red",
    ],
  },
  {
    slug: "framework-por-dentro",
    title: "Cómo funciona un framework por dentro",
    summary:
      "El recorrido mecánico de una petición HTTP en Symfony y Laravel — de nginx al controlador y vuelta — y los mecanismos formales para extender el framework sin tocar su núcleo: tagged services, compiler passes, service providers, middleware y event subscribers.",
    level: "Avanzado",
    icon: "code",
    lessons: [
      "framework-ciclo-http",
      "framework-extension-points",
    ],
  },
  {
    slug: "patrones-diseno",
    title: "Patrones de diseño GoF",
    summary:
      "El vocabulario compartido del diseño orientado a objetos: los 11 patrones más frecuentes en código de producción, agrupados por familia, con PHP y con los ojos puestos en Symfony y Laravel.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "patrones-introduccion",
      "patrones-creacionales",
      "patrones-estructurales",
      "patrones-comportamiento-1",
      "patrones-comportamiento-2",
      "patrones-en-el-framework",
    ],
  },
  {
    slug: "sql-aplicado",
    title: "SQL aplicado avanzado",
    summary:
      "El SQL que se escribe a diario en un proyecto real: JOINs con criterio, agregación con GROUP BY y HAVING, subconsultas y CTEs para consultas legibles, y window functions para ranking, acumulados y top-N por grupo.",
    level: "Intermedio",
    icon: "database",
    lessons: [
      "sql-joins",
      "sql-agregacion",
      "sql-subqueries-ctes",
      "sql-window-functions",
      "busqueda-full-text",
      "postgres-jsonb",
    ],
  },
  {
    slug: "git",
    title: "Git: control de versiones",
    summary:
      "Git de principio a fin, también como referencia: los comandos del día a día con su explicación y ejemplo, cómo trabajar con ramas (merge vs rebase, conflictos, pull requests) y cómo salir de cualquier lío deshaciendo y rescatando.",
    level: "Principiante",
    icon: "code",
    lessons: [
      "git-comandos-esenciales",
      "git-ramas-y-flujo",
      "git-deshacer",
      "git-bisect",
      "git-rebase-interactivo",
      "git-worktrees",
    ],
  },
  {
    slug: "apis-rest",
    title: "Diseño de APIs REST",
    summary:
      "Diseñar una API que se entienda sola: qué es REST de verdad (recursos, representaciones, sin estado), elegir verbo y código de estado con criterio, nombrar URLs y paginar, devolver errores consistentes con problem+json, y cuándo REST, RPC o GraphQL.",
    level: "Intermedio",
    icon: "signal",
    lessons: [
      "rest-que-es",
      "rest-metodos-y-estados",
      "rest-diseno-de-urls",
      "rest-errores-y-validacion",
      "rest-vs-rpc-vs-graphql",
    ],
  },
  {
    slug: "acceso-a-datos",
    title: "Acceso a datos y ORM",
    summary:
      "El puente entre tu código y la base de datos: ORM, query builder o SQL plano según el caso, las dos filosofías de mapeo (Active Record vs Data Mapper), el problema N+1 y cómo evitarlo, migraciones de esquema y cómo el ORM gestiona transacciones con el unit of work.",
    level: "Intermedio",
    icon: "database",
    lessons: [
      "orm-vs-sql",
      "active-record-vs-data-mapper",
      "problema-n-mas-1",
      "migraciones-de-esquema",
      "orm-transacciones-unit-of-work",
    ],
  },
  {
    slug: "docker",
    title: "Docker para desarrollo",
    summary:
      "Containerizar tu servicio de principio a fin: imagen vs contenedor y por qué no es una VM, el Dockerfile y la caché de capas, Docker Compose para levantar el entorno entero, imágenes pequeñas y seguras con multi-stage, y el montaje real de PHP con nginx y php-fpm.",
    level: "Principiante",
    icon: "code",
    lessons: [
      "docker-imagen-vs-contenedor",
      "dockerfile-y-capas",
      "docker-compose",
      "docker-buenas-practicas",
      "php-en-docker",
    ],
  },
  {
    slug: "ci-cd",
    title: "CI/CD: integración y despliegue continuos",
    summary:
      "Del push a producción sin rituales: qué resuelven la integración y la entrega continuas, la anatomía de un pipeline (jobs, runners, artefactos, caché), el pipeline real de un proyecto PHP con PHPUnit y PHPStan, y desplegar sin miedo con blue-green, canary y rollback.",
    level: "Intermedio",
    icon: "bolt",
    lessons: [
      "ci-cd-que-es",
      "pipeline-anatomia",
      "ci-para-php",
      "despliegue-continuo",
      "feature-flags",
    ],
  },
  {
    slug: "oop",
    title: "Programación orientada a objetos",
    summary:
      "Los fundamentos de la OOP en PHP, de cero: clases y objetos, encapsulación, herencia, polimorfismo, interfaces y clases abstractas, hasta saber elegir el tipo de clase adecuado. La base que SOLID y el diseño asumen por sabida.",
    level: "Principiante",
    icon: "code",
    lessons: [
      "oop-clases-y-objetos",
      "herencia",
      "polimorfismo",
      "interfaces",
      "clases-abstractas",
      "tipos-de-clases-php",
    ],
  },
  {
    slug: "solid",
    title: "Principios SOLID",
    summary:
      "Los cinco principios de diseño orientado a objetos de Robert C. Martin, cada uno con su analogía, el código que lo viola y el refactor que lo cumple. De la responsabilidad única a la inversión de dependencias, y cómo encajan los cinco.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "solid-introduccion",
      "srp-responsabilidad-unica",
      "ocp-abierto-cerrado",
      "lsp-sustitucion-liskov",
      "isp-segregacion-interfaces",
      "dip-inversion-dependencias",
      "solid-en-conjunto",
    ],
  },
  {
    slug: "clean-code",
    title: "Clean Code: escribir para quien lee",
    summary:
      "Escribir código que la próxima persona entienda sin esfuerzo: buenos nombres, funciones pequeñas, comentarios que aportan, manejo de errores con criterio y cómo detectar code smells y refactorizar con seguridad. Adaptado a PHP.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "clean-code-intro",
      "nombres",
      "funciones-limpias",
      "comentarios",
      "manejo-errores",
      "code-smells-refactoring",
    ],
  },
  {
    slug: "di-contenedores",
    title: "Inyección de dependencias y contenedores",
    summary:
      "De los fundamentos de la inyección de dependencias al contenedor por dentro: por qué una clase no fabrica sus colaboradores, y cómo un contenedor resuelve el grafo con autowiring, ciclo de vida, compilación y la memoria que eso implica.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "inyeccion-dependencias",
      "contenedor-di",
    ],
  },
  {
    slug: "fundamentos",
    title: "Fundamentos de CS para backend",
    summary:
      "El temario de informática que un backend autodidacta se salta: de los bits a los sistemas distribuidos y la seguridad. Orden bottom-up, cada módulo se apoya en el anterior.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Representación de datos",
        summary: "La materia prima: todo son bits. Lo demás se apoya en esto.",
        lessons: ["bits-y-bytes", "texto-unicode", "numeros-flotantes", "fechas-y-zonas-horarias"],
      },
      {
        title: "Datos y algoritmos",
        summary: "Cómo organizas y mides las operaciones sobre esos datos.",
        lessons: ["big-o", "estructuras-datos", "hashing"],
      },
      {
        title: "Bases de datos",
        summary: "Persistir y consultar con criterio. Usa árboles y hashing.",
        lessons: ["indices-btree", "transacciones-acid", "modelado-relacional"],
      },
      {
        title: "El sistema por debajo",
        summary: "Cómo se ejecuta tu código: procesos, hilos y memoria.",
        lessons: ["procesos-hilos", "concurrencia", "async-event-loop", "memoria"],
      },
      {
        title: "Cómo viaja un dato (redes)",
        summary: "Comunicación entre máquinas. Necesita bytes y conexiones.",
        lessons: ["url-a-fondo", "http-a-fondo", "tcp-ip"],
      },
      {
        title: "Sistemas distribuidos y caché",
        summary: "Coordinar varias máquinas: redes + concurrencia + consistencia, y la caché compartida que las alivia.",
        lessons: ["idempotencia", "cap-consistencia", "redis-cache"],
      },
      {
        title: "Seguridad de fundamentos",
        summary: "Cierra el círculo: usa hashing, TLS e inyección.",
        lessons: ["hashing-vs-cifrado", "autenticacion", "owasp"],
      },
    ],
  },
  {
    slug: "la-maquina",
    title: "La máquina por dentro",
    summary:
      "La asignatura que le da suelo a todo lo demás: cómo ejecuta una CPU y por qué la caché domina el rendimiento, qué pasa entre tu fichero fuente y algo que corre (compilar, interpretar, bytecode), el kernel y las syscalls que cruza cada echo, el scheduler repartiendo núcleos, y los sockets y el I/O como la API que tu backend usa sin mirarla.",
    level: "Intermedio",
    icon: "bolt",
    lessons: [
      "maq-cpu",
      "maq-de-codigo-a-programa",
      "maq-kernel-y-syscalls",
      "maq-scheduler",
      "maq-sockets-e-io",
    ],
  },
  {
    slug: "testing",
    title: "TDD y fundamentos de testing",
    summary:
      "Escribir código con red de seguridad: cómo organizar los tests en niveles, el ciclo de TDD, los dobles para aislar dependencias y cómo evitar los tests que estorban.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "tipos-de-test",
      "tdd-ciclo",
      "test-doubles",
      "tests-que-no-estorban",
      "tests-e2e-playwright",
      "tests-de-contrato",
      "tests-de-mutacion",
      "tests-de-caracterizacion",
    ],
  },
  {
    slug: "observabilidad",
    title: "Observabilidad y monitoring",
    summary:
      "Logs, métricas y trazas — los tres pilares — con el stack de facto: Sentry para errores, Prometheus y PromQL para métricas, Loki y LogQL para logs, Grafana para dashboards y Alertmanager para alertas que se atienden.",
    level: "Intermedio",
    icon: "signal",
    modules: [
      {
        title: "Fundamentos",
        summary: "Los tres pilares y cómo estructurar los logs para que sean consultables.",
        lessons: ["observabilidad-pilares", "logs-estructurados"],
      },
      {
        title: "Errores con Sentry",
        summary: "Capturar, agrupar y priorizar excepciones en producción.",
        lessons: ["sentry-error-tracking", "sentry-a-fondo"],
      },
      {
        title: "Métricas con Prometheus",
        summary: "Instrumentar, scrappear y consultar métricas con PromQL.",
        lessons: ["metricas-prometheus", "promql"],
      },
      {
        title: "Logs y dashboards con Grafana",
        summary: "Visualizar métricas y consultar logs con Loki desde el mismo panel.",
        lessons: ["grafana-dashboards", "loki-logql"],
      },
      {
        title: "Trazas con OpenTelemetry",
        summary: "Instrumentar un servicio PHP con el estándar abierto, exportar por OTLP y sacar de las trazas los SLI que alimentan las alertas.",
        lessons: [
          "opentelemetry-en-php",
        ],
      },
      {
        title: "Alerting",
        summary: "Alertas que se atienden: síntomas, SLO, error budget y fatiga cero.",
        lessons: ["alerting"],
      },
    ],
  },
  {
    slug: "phpunit",
    title: "PHPUnit en profundidad",
    summary:
      "Del primer test a la suite completa: anatomía de un test, casos paramétricos con data providers, ciclo de vida de fixtures, stubs y mocks para aislar dependencias, testear excepciones y medir cobertura, y tests de integración con base de datos real.",
    level: "Intermedio",
    icon: "code",
    lessons: [
      "phpunit-primeros-pasos",
      "phpunit-data-providers",
      "phpunit-fixtures",
      "phpunit-mocks",
      "phpunit-excepciones-cobertura",
      "phpunit-integracion-bbdd",
    ],
  },
  {
    slug: "programar-con-ia",
    title: "Programar con IA",
    summary:
      "El mapa completo de programar con IA, del harness a producción: cómo funciona y cuánto cuesta un modelo, las piezas con las que se configura un agente (rules, skills, subagentes, MCP, hooks, plugins), cómo se trabaja con él (prompts, SDD, flujo agéntico, multiagente, evals, riesgos) y lo que hay más allá (IA local, RAG y fine-tuning). Cada tema enlaza a la lección que lo desarrolla a fondo.",
    level: "Principiante",
    icon: "signal",
    modules: [
      {
        title: "Fundamentos",
        summary: "Qué es un harness, un LLM y un agente, cuánto cuesta cada modelo y por qué el contexto, la temperatura y las alucinaciones condicionan todo lo demás.",
        lessons: ["conceptos-ia", "pci-modelos-y-coste", "como-piensa-un-llm"],
      },
      {
        title: "Configurar el agente",
        summary: "Rules, skills, subagentes, MCP y hooks; dónde vive cada fichero de Claude Code, sus comandos, y cómo compartir y escalar con plugins, mods y worktrees.",
        lessons: ["pci-piezas-del-agente", "pci-entorno-claude-code", "pci-plugins-mods-worktrees"],
      },
      {
        title: "Trabajar con agentes",
        summary: "Pedir bien y diseñar el contexto, SDD y el flujo agéntico del ticket al deploy, multiagente y evals, y los riesgos que no se delegan.",
        lessons: ["prompting-para-codigo", "flujo-con-agentes", "pci-multiagente-y-evals", "criterio-y-riesgos"],
      },
      {
        title: "Más allá: IA local, RAG y fine-tuning",
        summary: "Modelos en tu propia máquina y las tres formas de que un modelo responda con lo tuyo: RAG, búsqueda agéntica y fine-tuning.",
        lessons: ["pci-ia-local", "pci-rag-y-fine-tuning"],
      },
    ],
  },
  {
    slug: "ia-por-dentro",
    title: "La IA por dentro",
    summary:
      "La mecánica de un modelo de lenguaje, del texto al razonamiento: tokens y embeddings, atención y contexto, entrenamiento y sesgos, muestreo y alucinación. Cada mecanismo explica una buena práctica de ingeniería con agentes.",
    level: "Intermedio",
    icon: "signal",
    lessons: [
      "llm-de-texto-a-tokens",
      "llm-atencion-y-contexto",
      "llm-entrenamiento",
      "llm-muestreo",
      "llm-alucinacion-y-razonamiento",
    ],
  },
  {
    slug: "claude-code",
    title: "Claude Code: ingeniería con agentes",
    summary:
      "Dominar la herramienta agéntica de principio a fin: cómo funciona el agente por dentro (el bucle de tools, el contexto finito, planificar y verificar, subagentes), cómo se configura el entorno (rules, skills, memoria entre sesiones, MCP) y cómo se automatiza (hooks, headless, CI y el flujo de equipo). Cada concepto es transferible a cualquier agente; los ejemplos, de Claude Code.",
    level: "Avanzado",
    icon: "bolt",
    modules: [
      {
        title: "El agente por dentro",
        summary: "Qué hace de verdad la herramienta cuando le pides algo: el bucle, el contexto, el plan y la verificación.",
        lessons: [
          "cc-agente-por-dentro",
          "cc-contexto-finito",
          "cc-plan-y-verificacion",
          "cc-subagentes",
        ],
      },
      {
        title: "Configurar tu entorno",
        summary: "Rules que se obedecen, skills que empaquetan flujos, memoria entre sesiones y MCP para conectar tus herramientas.",
        lessons: [
          "cc-rules",
          "cc-skills",
          "cc-memoria-y-continuidad",
          "cc-mcp",
        ],
      },
      {
        title: "Automatizar",
        summary: "Del uso interactivo a la máquina: hooks y permisos, modo headless, agentes en CI y el flujo de equipo.",
        lessons: [
          "cc-hooks-y-permisos",
          "cc-headless-y-ci",
          "cc-flujo-de-equipo",
        ],
      },
    ],
  },
  {
    slug: "construir-con-ia",
    title: "Construir con IA",
    summary:
      "Meter un LLM dentro de tu producto con criterio: llamar a la API desde el backend, obtener JSON fiable con structured output y tool use, hacer streaming de la respuesta y controlar coste, caché y calidad con evaluaciones mínimas. Con PHP como lenguaje de ejemplo.",
    level: "Avanzado",
    icon: "signal",
    lessons: [
      "ia-llamar-a-un-llm",
      "ia-structured-output",
      "ia-streaming",
      "ia-coste-y-evaluacion",
      "ia-embeddings-y-rag",
      "ia-seguridad",
      "ia-agente-en-producto",
    ],
  },
  {
    slug: "metodo-con-agentes",
    title: "Método con agentes: del prompt al flujo de entrega",
    summary:
      "Montar y operar un método de trabajo con agentes que escale más allá de una sesión: capas compartidas y por proyecto, cómo llega cada norma al contexto, instalación, rules por stack, skills con contrato, hooks que inyectan contexto y roles de subagente; el flujo issue → implementación → revisión → QA → deploy con evidencias, y el trabajo desatendido en tandas, bucles y épicas. Con ejemplos sintéticos, transferibles a cualquier agente.",
    level: "Avanzado",
    icon: "bolt",
    modules: [
      {
        title: "Del agente al método",
        summary: "Qué falla al escalar sin método, cómo se reparte lo que sabe el agente y por qué canal le llega cada cosa.",
        lessons: ["ag-por-que-un-metodo", "ag-como-lee-el-agente"],
      },
      {
        title: "Las piezas de un método",
        summary: "Instalarlo sin pisar nada, rules y paquetes por stack, skills con contrato, hooks que recuerdan y subagentes con rol.",
        lessons: [
          "ag-instalar-un-metodo",
          "ag-rules-y-paquetes",
          "ag-skills-y-contratos",
          "ag-hooks-que-inyectan",
          "ag-roles-de-subagente",
        ],
      },
      {
        title: "El flujo de entrega",
        summary: "Del issue como contrato a producción: implementar, revisar sin autocertificar, QA con evidencias y el estado como dato.",
        lessons: [
          "ag-del-requisito-al-issue",
          "ag-implementar-y-revisar",
          "ag-qa-con-evidencias",
          "ag-cerrar-el-ciclo",
        ],
      },
      {
        title: "Escalar y mejorar",
        summary: "Trabajo desatendido bajo contrato y un método que aprende de cada tropiezo.",
        lessons: ["ag-tandas-y-loops", "ag-el-metodo-que-aprende"],
      },
    ],
  },
  {
    slug: "diseno-y-arquitectura",
    title: "Diseño y arquitectura",
    summary:
      "De la teoría a la práctica del diseño táctico y estratégico: arquitectura hexagonal, Domain-Driven Design y CQRS con event sourcing. Cada módulo se apoya en el anterior.",
    level: "Avanzado",
    icon: "code",
    modules: [
      {
        title: "Arquitectura hexagonal",
        summary: "Proteger el dominio del mundo exterior con puertos y adaptadores.",
        lessons: ["hexagonal", "hexagonal-en-php"],
      },
      {
        title: "Domain-Driven Design",
        summary: "Modelar dominios complejos: lo estratégico, lo táctico y los eventos.",
        lessons: [
          "ddd-que-es",
          "ddd-estrategico",
          "ddd-tactico",
          "eventos-de-dominio",
        ],
      },
      {
        title: "CQRS y Event Sourcing",
        summary: "Separar lecturas de escrituras y guardar la historia como verdad.",
        lessons: ["cqrs", "cqrs-event-sourcing"],
      },
    ],
  },
  {
    slug: "python",
    title: "Python desde cero",
    summary:
      "Aprende Python de principio a fin: el entorno dockerizado, los fundamentos del lenguaje, los patrones idiomáticos de Python (comprehensions, decoradores, generadores), y cómo construir una API real con FastAPI y SQLAlchemy.",
    level: "Principiante",
    icon: "code",
    modules: [
      {
        title: "Introducción y entorno",
        summary: "Qué es Python, para qué proyectos encaja y cómo montar un entorno dockerizado desde cero.",
        lessons: [
          "python-que-es",
          "python-entorno-docker",
          "python-editores",
          "python-primer-programa",
        ],
      },
      {
        title: "Fundamentos del lenguaje",
        summary: "Tipos dinámicos, control de flujo, funciones, clases y módulos.",
        lessons: [
          "python-tipos-y-variables",
          "python-control-de-flujo",
          "python-funciones",
          "python-clases-y-oop",
          "python-modulos-y-paquetes",
        ],
      },
      {
        title: "Patrones idiomáticos",
        summary: "Comprehensions, generadores, decoradores, context managers y tipado estático con mypy.",
        lessons: [
          "python-comprehensions-y-generadores",
          "python-decoradores",
          "python-context-managers",
          "python-tipado-con-mypy",
        ],
      },
      {
        title: "Backend con FastAPI",
        summary: "Una API real con FastAPI: rutas, Pydantic, middleware, SQLAlchemy async y testing con pytest.",
        lessons: [
          "python-fastapi-intro",
          "python-pydantic",
          "python-sqlalchemy-async",
          "python-testing-pytest",
        ],
      },
      {
        title: "Async y producción",
        summary: "Async/await en profundidad, Docker, configuración por entornos y logging estructurado.",
        lessons: [
          "python-async-await",
          "python-docker",
          "python-configuracion",
          "python-a-produccion",
        ],
      },
    ],
  },
  {
    slug: "rust",
    title: "Rust desde cero",
    summary:
      "Aprende Rust de principio a fin: el entorno dockerizado, los fundamentos del lenguaje, el sistema de ownership que lo hace único, la concurrencia sin data races y cómo construir un servicio web con Axum. Con ejemplos prácticos y contraste constante con PHP y Go.",
    level: "Principiante",
    icon: "code",
    modules: [
      {
        title: "Introducción y entorno",
        summary: "Qué es Rust, por qué existe y cómo montar un entorno de trabajo dockerizado desde cero.",
        lessons: [
          "rust-que-es",
          "rust-entorno-docker",
          "rust-editores",
          "rust-primer-programa",
        ],
      },
      {
        title: "Fundamentos del lenguaje",
        summary: "Los bloques básicos: tipos, control de flujo, funciones, structs, enums y pattern matching.",
        lessons: [
          "rust-tipos-y-variables",
          "rust-control-de-flujo",
          "rust-funciones",
          "rust-structs-y-enums",
          "rust-pattern-matching",
        ],
      },
      {
        title: "El sistema de tipos avanzado",
        summary: "Traits, el ownership que diferencia a Rust, borrowing, lifetimes y smart pointers.",
        lessons: [
          "rust-traits",
          "rust-ownership",
          "rust-borrowing",
          "rust-lifetimes",
          "rust-smart-pointers",
        ],
      },
      {
        title: "Concurrencia y asincronía",
        summary: "Threads sin data races, canales, async/await con Tokio y manejo de errores con ?.",
        lessons: [
          "rust-concurrencia",
          "rust-async-tokio",
          "rust-errores",
        ],
      },
      {
        title: "Ecosistema y producción",
        summary: "Cargo y crates, un servidor HTTP con Axum, serialización con Serde, testing y despliegue.",
        lessons: [
          "rust-cargo-y-crates",
          "rust-axum",
          "rust-serde-y-bd",
          "rust-testing-y-produccion",
        ],
      },
    ],
  },
  {
    slug: "seguridad-backend",
    title: "Seguridad aplicada al backend",
    summary:
      "Los fallos que se cometen al escribir un endpoint, no los de la teoría: autorización objeto a objeto, validación y asignación masiva, SSRF, subidas de ficheros, fuerza bruta, CSRF con cookies modernas, secretos y dependencias, y logs que no filtran lo que protegen. Cada lección termina con el test o el comando que demuestra que el agujero está cerrado.",
    level: "Intermedio",
    icon: "shield",
    modules: [
      {
        title: "Quién puede tocar qué",
        summary: "Autorizar cada acceso a cada objeto y aceptar solo los campos que el usuario puede cambiar.",
        lessons: [
          "sec-autorizacion",
          "sec-validacion-y-asignacion-masiva",
        ],
      },
      {
        title: "Lo que entra por la puerta",
        summary: "Peticiones que tu servidor hace en nombre de otro y ficheros que alguien te sube.",
        lessons: [
          "sec-ssrf",
          "sec-subida-de-ficheros",
        ],
      },
      {
        title: "Ataques a la cuenta",
        summary: "Adivinar contraseñas a escala y hacer que el navegador de la víctima actúe por ella.",
        lessons: [
          "sec-fuerza-bruta-y-limites",
          "sec-csrf-moderno",
        ],
      },
      {
        title: "Lo que rodea al código",
        summary: "Los secretos, las dependencias y los logs: lo que se filtra sin que el código tenga un bug.",
        lessons: [
          "sec-secretos-y-cadena-de-suministro",
          "sec-logging-seguro",
        ],
      },
    ],
  },
  {
    slug: "php-moderno",
    title: "PHP moderno y calidad estática",
    summary:
      "El PHP que se escribe hoy y las herramientas que lo leen por ti: tipado estricto y tipos compuestos, enums e inmutabilidad, attributes, la sintaxis que sustituye a los rodeos de antes, y después PHPStan, generics en PHPDoc, estilo automático y Rector para migrar de versión. Parte de donde acaba «Tipos de clases en PHP» y termina con el código revisado por máquinas antes de llegar a la review.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "El lenguaje moderno",
        summary: "Lo que PHP 8 te da para que el error salte al escribir y no en producción.",
        lessons: [
          "pm-tipado-estricto",
          "pm-enums-e-inmutabilidad",
          "pm-attributes",
          "pm-sintaxis-moderna",
        ],
      },
      {
        title: "Que la máquina lea tu código",
        summary: "Análisis estático, generics en PHPDoc, estilo automático y migraciones con Rector.",
        lessons: [
          "pm-phpstan",
          "pm-generics-phpdoc",
          "pm-estilo-automatico",
          "pm-rector",
        ],
      },
    ],
  },
  {
    slug: "concurrencia-en-bd",
    title: "Concurrencia y consistencia en la base de datos",
    summary:
      "Lo que pasa cuando dos peticiones tocan la misma fila, reproducido en dos terminales con MySQL y Postgres: anomalías de aislamiento, bloqueo pesimista y colas con SKIP LOCKED, bloqueo optimista con versión, deadlocks leídos en el log, cambios de esquema sin parar la tabla y planes de ejecución reales en los dos motores.",
    level: "Avanzado",
    icon: "database",
    modules: [
      {
        title: "Dos transacciones a la vez",
        summary: "Las anomalías que deja pasar cada nivel y las dos formas de evitarlas: bloquear antes o comprobar al guardar.",
        lessons: [
          "bd-anomalias-en-dos-terminales",
          "bd-bloqueo-pesimista",
          "bd-bloqueo-optimista",
          "bd-deadlocks",
        ],
      },
      {
        title: "La base de datos en producción",
        summary: "Cambiar el esquema sin bloquear la tabla y leer lo que hace de verdad una consulta en cada motor.",
        lessons: [
          "bd-migraciones-sin-caida",
          "bd-explain-comparado",
        ],
      },
    ],
  },
  {
    slug: "oficio-de-ingenieria",
    title: "Oficio de ingeniería",
    summary:
      "Lo que rodea al código y decide si un equipo avanza: revisar y dejarse revisar, dejar las decisiones por escrito, contar un trade-off a quien decide, partir y estimar sin mentirse, negociar la deuda técnica y aterrizar en un código que no escribiste. Con plantillas que se copian y casos de un proyecto de ejemplo.",
    level: "Intermedio",
    icon: "default",
    modules: [
      {
        title: "Trabajar con otros",
        summary: "La review, las decisiones por escrito y cómo contar un trade-off a quien tiene que decidir.",
        lessons: [
          "of-code-review",
          "of-adr-y-rfc",
          "of-comunicar-trade-offs",
        ],
      },
      {
        title: "Planificar y heredar",
        summary: "Partir y estimar, la deuda técnica como decisión con intereses y los primeros días en un código heredado.",
        lessons: [
          "of-partir-y-estimar",
          "of-deuda-tecnica",
          "of-aterrizar-en-legacy",
        ],
      },
    ],
  },
  {
    slug: "supabase",
    title: "Supabase a fondo",
    summary:
      "Supabase de principio a fin: qué es (Postgres con todo lo de alrededor) y cómo se trabaja en local con migraciones; la Data API, Row Level Security, funciones y triggers; Auth en el cliente y en el servidor, Storage, Edge Functions, Cron, Queues y Realtime; búsqueda vectorial, extensiones y wrappers, y por último cómo publicar una app completa y operarla en producción.",
    level: "Principiante",
    icon: "database",
    modules: [
      {
        title: "Qué es Supabase",
        summary: "Las piezas y la idea que lo explica todo, el primer proyecto con sus claves y el trabajo en local con migraciones.",
        lessons: [
          "sb-que-es-supabase",
          "sb-primer-proyecto",
          "sb-cli-y-migraciones",
        ],
      },
      {
        title: "La base de datos es el backend",
        summary: "Consultar Postgres por HTTP, proteger cada fila con RLS y llevar lógica a funciones, triggers y webhooks.",
        lessons: [
          "sb-data-api",
          "sb-rls",
          "sb-funciones-y-triggers",
        ],
      },
      {
        title: "Usuarios y ficheros",
        summary: "Auth por dentro, la sesión cuando hay servidor y ficheros con permisos de base de datos.",
        lessons: [
          "sb-auth",
          "sb-auth-en-servidor",
          "sb-storage",
        ],
      },
      {
        title: "Lógica en el servidor y tiempo",
        summary: "Código de servidor con Edge Functions, tareas programadas, colas de trabajo y tiempo real.",
        lessons: [
          "sb-edge-functions",
          "sb-cron",
          "sb-queues",
          "sb-realtime",
        ],
      },
      {
        title: "Más allá del CRUD",
        summary: "Búsqueda semántica con pgvector y el resto del ecosistema: extensiones, GraphQL, Vault y wrappers.",
        lessons: [
          "sb-vectores-e-ia",
          "sb-extensiones-y-wrappers",
        ],
      },
      {
        title: "A producción",
        summary: "Publicar la app completa y operarla: conexiones, rendimiento, backups, coste y salida.",
        lessons: [
          "sb-app-completa",
          "sb-produccion",
        ],
      },
    ],
  },
  {
    slug: "tests-js-frontend",
    title: "Testear JavaScript de frontend sin build: node:test y dobles a mano",
    summary:
      "Cómo se prueba el JavaScript de un backoffice sin bundler ni dependencias: node:test y node:assert, lógica pura fuera del controlador, un DOM mínimo hecho a mano, controladores Stimulus montados sin el framework, dobles escritos con un array, asincronía y relojes falsos, tests de arquitectura que vigilan capas y sintaxis, cobertura con trinquete por fichero, lo que este enfoque no ve y el salto a TypeScript.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "El enfoque",
        summary: "Por qué testear sin build ni dependencias, el runner nativo de Node, la lógica pura y el DOM mínimo sobre el que se monta todo.",
        lessons: [
          "tj-por-que-sin-build",
          "tj-node-test",
          "tj-logica-pura",
          "tj-dom-minimo",
        ],
      },
      {
        title: "Probar controladores",
        summary: "Montar controladores Stimulus en Node, dobles a mano, promesas y relojes falsos, y una suite que sigue rápida con mil ficheros.",
        lessons: [
          "tj-montar-controladores",
          "tj-dobles-a-mano",
          "tj-asincronia-y-tiempo",
          "tj-organizar-la-suite",
        ],
      },
      {
        title: "La suite como guardián",
        summary: "Tests que vigilan la arquitectura, cobertura que no puede bajar, lo que estos tests no ven y el mismo enfoque en TypeScript.",
        lessons: [
          "tj-tests-de-arquitectura",
          "tj-cobertura-y-trinquetes",
          "tj-lo-que-no-cubre",
          "tj-typescript",
        ],
      },
    ],
  },
  {
    slug: "stimulus",
    title: "Stimulus a fondo: HTML que se comporta, sin framework de servidor",
    summary:
      "Stimulus puro, con cualquier backend que pinte HTML: la idea de Hotwire, cargarlo sin bundler por UMD, módulos ES o import maps, la anatomía y el ciclo de vida de un controlador, eventos entre controladores, registro perezoso, pintar con template sin abrir la puerta al XSS, controladores delgados, organizar cientos de ellos en capas, el listón del navegador y una tabla de pedidos completa de principio a fin.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Fundamentos",
        summary: "Qué es Stimulus, cómo se carga sin build y qué piezas tiene un controlador desde que conecta hasta que se desconecta.",
        lessons: [
          "st-que-es-stimulus",
          "st-sin-bundler",
          "st-anatomia",
          "st-ciclo-de-vida",
        ],
      },
      {
        title: "Componer",
        summary: "Controladores que se hablan con eventos, que se registran solo cuando hacen falta, que pintan con template y que delegan la lógica.",
        lessons: [
          "st-eventos-y-comunicacion",
          "st-registro-perezoso",
          "st-renderizar-con-template",
          "st-controladores-delgados",
        ],
      },
      {
        title: "A escala",
        summary: "Capas y nombres que aguantan cientos de controladores, compatibilidad y rendimiento sin build, y un componente completo que lo junta todo.",
        lessons: [
          "st-organizar-a-escala",
          "st-compatibilidad-y-rendimiento",
          "st-componente-completo",
        ],
      },
    ],
  },
  {
    slug: "gherkin-bdd",
    title: "BDD y Gherkin: especificaciones que se ejecutan",
    summary:
      "BDD de principio a fin con Gherkin: qué problema resuelve, cómo se descubren los ejemplos con Example Mapping, la sintaxis y los datos de un .feature, escribir escenarios que se leen y los antipatrones que los estropean, automatizarlos con Behat 4 contra la capa adecuada, llevar el mismo .feature a Cucumber-JS y pytest-bdd, correr la suite en CI como documentación viva y usar Gherkin como criterio de aceptación en el equipo.",
    level: "Principiante",
    icon: "code",
    media: ["audio"],
    modules: [
      {
        title: "Por qué BDD",
        summary: "Qué problema resuelve, de dónde viene y cómo se descubren los ejemplos antes de escribir una línea.",
        lessons: [
          "gk-que-es-bdd",
          "gk-descubrimiento",
        ],
      },
      {
        title: "El lenguaje Gherkin",
        summary: "La anatomía de un .feature, los datos dentro de los escenarios y cómo escribirlos para que se lean y se mantengan.",
        lessons: [
          "gk-sintaxis",
          "gk-datos-en-escenarios",
          "gk-escribir-bien",
          "gk-antipatrones",
        ],
      },
      {
        title: "Automatizar con Behat",
        summary: "De la frase al código: Behat 4, definiciones de pasos, la capa contra la que se prueba y el mismo .feature en otros ejecutores.",
        lessons: [
          "gk-behat-primeros-pasos",
          "gk-step-definitions",
          "gk-capas-y-estado",
          "gk-otros-ejecutores",
        ],
      },
      {
        title: "En el equipo",
        summary: "La suite en CI como documentación viva, y Gherkin como criterio de aceptación: adopción, IA y cuándo no merece la pena.",
        lessons: [
          "gk-ci-y-documentacion-viva",
          "gk-en-el-equipo",
        ],
      },
    ],
  },
  {
    slug: "laravel-go",
    title: "Laravel Go: el framework full-stack para Go (beta)",
    summary:
      "Laravel Go v0.3.0 de punta a punta mientras está en beta: qué es y qué promete, crear un proyecto y entender su ciclo de vida, rutas, validación genérica, sesión y CSRF, Inertia y vistas, query builder y modelos, autenticación sin pantallas y autorización, colas, eventos, workflows, tiempo real y notificaciones, las utilidades del día a día, tests con base de datos y llevarlo a producción en una imagen scratch de unos 36 MB. Con lo que aún no funciona como dice la documentación.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Qué es Laravel Go",
        summary: "De dónde sale, qué trae y qué no, el primer proyecto y el recorrido de una petición.",
        lessons: [
          "lg-que-es-laravel-go",
          "lg-primer-proyecto",
          "lg-ciclo-de-vida",
        ],
      },
      {
        title: "HTTP",
        summary: "Rutas, handlers y middleware, validación con genéricos, sesión, cookies y CSRF, y el frontend con Inertia.",
        lessons: [
          "lg-rutas-handlers-middleware",
          "lg-peticiones-y-validacion",
          "lg-sesion-cookies-csrf",
          "lg-frontend",
        ],
      },
      {
        title: "Datos",
        summary: "Conexiones, query builder, migraciones y modelos con relaciones y factories.",
        lessons: [
          "lg-base-de-datos",
          "lg-modelos",
        ],
      },
      {
        title: "Seguridad",
        summary: "Construir el login que no viene de serie y decidir quién puede hacer qué.",
        lessons: [
          "lg-autenticacion",
          "lg-autorizacion",
        ],
      },
      {
        title: "Trabajo en segundo plano",
        summary: "Colas, eventos y tareas programadas, workflows con compensación, tiempo real, notificaciones y utilidades.",
        lessons: [
          "lg-colas-eventos-y-tareas",
          "lg-workflows-y-concurrencia",
          "lg-tiempo-real-y-notificaciones",
          "lg-utilidades",
        ],
      },
      {
        title: "Calidad y producción",
        summary: "Tests con la base de datos de verdad y el camino a producción: binario, assets, workers y actualizaciones entre versiones 0.x.",
        lessons: [
          "lg-testing",
          "lg-a-produccion",
        ],
      },
    ],
  },
  {
    slug: "laravel-rust",
    title: "Laravel Rust: el framework full-stack para Rust (beta)",
    summary:
      "Laravel Rust 0.3.0 de punta a punta mientras está en beta: qué es (y qué no) frente a Laravel PHP y Laravel Go, el primer proyecto en Docker y su ciclo de vida sobre Axum, rutas y middleware, validación con tipos, sesión y CSRF, Inertia, base de datos con sus drivers propios y modelos, el login que no viene de serie, policies y feature flags, colas, eventos, workflows con compensación, tiempo real con Reverb, tests contra PostgreSQL de verdad y la imagen de producción. Con lo que la beta aún no trae, dicho claramente.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Qué es Laravel Rust",
        summary: "Qué promete, el primer proyecto y cómo viaja una petición hasta la respuesta.",
        lessons: [
          "lr-que-es-laravel-rust",
          "lr-primer-proyecto",
          "lr-ciclo-de-vida",
        ],
      },
      {
        title: "HTTP",
        summary: "Rutas, validación con tipos, sesión y CSRF, e Inertia para la interfaz.",
        lessons: [
          "lr-rutas-handlers-middleware",
          "lr-validacion",
          "lr-sesion-cookies-csrf",
          "lr-frontend-inertia",
        ],
      },
      {
        title: "Datos",
        summary: "Migraciones, transacciones, modelos y relaciones con los drivers propios de la 0.3.",
        lessons: [
          "lr-base-de-datos",
          "lr-modelos",
        ],
      },
      {
        title: "Seguridad",
        summary: "El login que hay que escribir, policies y feature flags.",
        lessons: [
          "lr-autenticacion",
          "lr-autorizacion-y-flags",
        ],
      },
      {
        title: "Trabajo en segundo plano",
        summary: "Colas, eventos, correo, tareas programadas, workflows y tiempo real.",
        lessons: [
          "lr-colas-eventos-y-tareas",
          "lr-workflows-y-concurrencia",
          "lr-tiempo-real-y-notificaciones",
        ],
      },
      {
        title: "Calidad, producción y decisión",
        summary: "Tests con la base de datos de verdad, la imagen de producción y cuándo elegir PHP, Go o Rust.",
        lessons: [
          "lr-testing",
          "lr-a-produccion",
          "lr-php-go-o-rust",
        ],
      },
    ],
  },
  {
    slug: "capacitor",
    title: "Capacitor 9: tu webapp como app de Android e iOS",
    summary:
      "Capacitor 9.2 de punta a punta con la app de la tienda: qué es y cuándo elegirlo frente a una PWA, Tauri, React Native o Flutter, cómo carga tu web y habla con lo nativo, el APK compilado en Docker sin Android Studio, iOS con Xcode y Swift Package Manager, plugins oficiales, cámara y escáner, la tienda sin conexión, un plugin propio en Kotlin y Swift, push, deep links, seguridad del puente, tests, firma y publicación, y cómo mantenerla al día. Con lo que aquí no se puede ejecutar (iOS, dispositivo, tiendas) dicho claramente.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Qué es Capacitor",
        summary: "Qué problema resuelve, el primer proyecto y cómo funciona por dentro.",
        lessons: [
          "cp-que-es-capacitor",
          "cp-primer-proyecto",
          "cp-por-dentro",
        ],
      },
      {
        title: "El ciclo de trabajo",
        summary: "Compilar, recargar en caliente y lo que pide cada plataforma.",
        lessons: [
          "cp-ciclo-de-desarrollo",
          "cp-android-sin-android-studio",
          "cp-ios-xcode-y-spm",
        ],
      },
      {
        title: "Las APIs nativas en la tienda",
        summary: "Plugins oficiales, cámara, modo sin conexión y un plugin propio.",
        lessons: [
          "cp-plugins-oficiales",
          "cp-camara-y-escaner",
          "cp-sin-conexion",
          "cp-plugin-propio",
        ],
      },
      {
        title: "Notificaciones, enlaces y seguridad",
        summary: "Lo que conecta la app con el mundo y lo que la protege.",
        lessons: [
          "cp-notificaciones-push",
          "cp-deep-links",
          "cp-seguridad",
        ],
      },
      {
        title: "Calidad, publicación y mantenimiento",
        summary: "Tests, firma, tiendas y cómo seguir al día con cada versión.",
        lessons: [
          "cp-testing",
          "cp-publicar",
          "cp-mantener-la-app",
        ],
      },
    ],
  },
  {
    slug: "tauri",
    title: "Tauri 2: apps de escritorio y móvil con Rust y tu web",
    summary:
      "Tauri 2.13 de punta a punta con una app real: el almacén de la tienda, que funciona sin conexión y sincroniza. Comandos Rust llamados desde una interfaz web sin framework, estado, eventos y SQLite local, el modelo de seguridad de capabilities y permisos, plugins oficiales, ventanas y bandeja, empaquetado y actualizaciones firmadas, el salto a Android y un plugin móvil propio en Kotlin y Swift. Con la comparativa honesta frente a Electron y Capacitor, y lo que aquí no se puede ejecutar (iOS, firmas reales, tiendas) dicho claramente.",
    level: "Intermedio",
    icon: "code",
    modules: [
      {
        title: "Qué es Tauri y la primera app",
        summary: "Qué es, cómo se monta y el primer puente entre JavaScript y Rust.",
        lessons: [
          "ta-que-es-tauri",
          "ta-primera-app",
          "ta-comandos",
        ],
      },
      {
        title: "El backend en Rust",
        summary: "Estado, eventos, SQLite local y tests de los comandos.",
        lessons: [
          "ta-estado",
          "ta-eventos-y-canales",
          "ta-sqlite-local",
          "ta-tests",
        ],
      },
      {
        title: "Seguridad y sistema",
        summary: "El modelo de capabilities, los plugins oficiales y lo propio del escritorio.",
        lessons: [
          "ta-capabilities",
          "ta-plugins",
          "ta-ventanas-y-escritorio",
        ],
      },
      {
        title: "Sin conexión y distribución",
        summary: "La outbox que sincroniza, los paquetes por sistema y las actualizaciones firmadas.",
        lessons: [
          "ta-sincronizar",
          "ta-empaquetar-y-firmar",
          "ta-actualizador",
        ],
      },
      {
        title: "Al móvil, y elegir herramienta",
        summary: "Android, un plugin nativo propio y la comparativa con Electron y Capacitor.",
        lessons: [
          "ta-android",
          "ta-plugin-movil",
          "ta-elegir",
        ],
      },
    ],
  },
];
