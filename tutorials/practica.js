/* ============================================================
   MentorAI — Ponlo en práctica: mini-retos por curso
   Cada clave es el slug de un curso; cada reto tiene enunciado y
   solución en texto plano (los escapa el renderer) y código opcional
   { lang, source } que se resalta con SyntaxHighlighter.
   Se pintan al final de la ficha del curso (assets/js/modules/practica.js).
   ============================================================ */

window.MENTORAI_PRACTICE = {
  "terminal-linux": [
    {
      id: "r4d7106",
      title: "El fichero que se come el disco",
      statement:
        "El disco de un servidor está al 92% y nadie sabe por qué. Sin abrir ningún explorador gráfico, encuentra los 5 ficheros más pesados que cuelgan de /var en tu máquina (o de tu $HOME si no tienes permisos). Pista: no es lo mismo el tamaño de un directorio que el de un fichero.",
      solution:
        "find -type f se queda solo con ficheros y -printf '%s %p' imprime el tamaño en bytes y la ruta; sort -rn ordena numéricamente de mayor a menor y head corta los 5 primeros. La trampa de la pista es du -ah | sort -rh: lista directorios además de ficheros, y como un directorio pesa lo que todo lo que contiene, /var y sus subcarpetas copan el podio sin decirte qué fichero es el culpable. du sigue siendo la herramienta para otra pregunta del diagnóstico —qué carpeta crece—; find, para esta —qué fichero—.",
      solutionCode: {
        lang: "bash",
        source: "find /var -type f -printf '%s %p\\n' 2>/dev/null | sort -rn | head -n 5",
      },
    },
    {
      id: "rd40701",
      title: "El permiso que falta no es el que parece",
      statement:
        "Reproduce esta situación y explica por qué falla el cat: el fichero tiene permiso de lectura para todos y aun así no se puede leer. Arréglalo tocando un solo permiso.",
      code: {
        lang: "bash",
        source:
          "mkdir caja\necho \"secreto\" > caja/nota.txt\nchmod 644 caja/nota.txt\nchmod 600 caja\ncat caja/nota.txt   # Permission denied, ¿por qué?",
      },
      solution:
        "Para llegar a nota.txt hay que atravesar el directorio caja, y atravesar un directorio exige su bit x (ejecución). Con chmod 600 el directorio se queda sin él, así que da igual que el fichero sea legible: no se puede llegar hasta él. Se arregla devolviendo el bit x al dueño; en directorios lo normal es r y x juntos (700 o 755).",
      solutionCode: {
        lang: "bash",
        source: "chmod 700 caja\ncat caja/nota.txt",
      },
    },
    {
      id: "r1012c1",
      title: "Un pipeline con datos de verdad",
      statement:
        "Usando solo cut, sort, uniq y head sobre /etc/passwd, saca cuántos usuarios de tu sistema usan cada shell, ordenado de más a menos. Te dirá cuántas cuentas de servicio hay frente a usuarios reales.",
      solution:
        "El campo 7 de /etc/passwd es la shell, separada por dos puntos. uniq -c cuenta líneas repetidas, pero solo si están juntas: por eso el primer sort es obligatorio antes de uniq, y el segundo ordena el recuento. Este patrón cortar → ordenar → contar → ordenar por frecuencia sirve igual para logs de acceso, IPs o user agents.",
      solutionCode: {
        lang: "bash",
        source: "cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn",
      },
    },
  ],
  "cache-y-rendimiento": [
    {
      id: "r86ef46",
      title: "La media te está mintiendo",
      statement:
        "Genera en PHP 100 latencias simuladas: 95 entre 20 y 40 ms y 5 entre 900 y 1200 ms. Calcula la media, el p95 y el p99, y compáralos. ¿Qué número le enseñarías a tu equipo y por qué?",
      solution:
        "La media sale en torno a 80 ms, un número que ningún usuario experimenta: los rápidos ven ~30 ms y los lentos ~1000 ms. El p95 y el p99 destapan la cola, que es donde viven los usuarios que se quejan. Por eso los SLO se escriben con percentiles, nunca con medias.",
      solutionCode: {
        lang: "php",
        source:
          "$latencies = [...array_map(fn () => rand(20, 40), range(1, 95)), ...array_map(fn () => rand(900, 1200), range(1, 5))];\nsort($latencies);\n\n$percentile = fn (int $p) => $latencies[(int) ceil(count($latencies) * $p / 100) - 1];\n\necho \"media \" . round(array_sum($latencies) / count($latencies)) . \" ms\\n\";\necho \"p95   \" . $percentile(95) . \" ms\\n\";\necho \"p99   \" . $percentile(99) . \" ms\\n\";",
      },
    },
    {
      id: "r29972f",
      title: "El índice que no entra",
      statement:
        "Crea en tu MySQL (o SQLite) una tabla con 100.000 filas y un índice sobre email. Lanza estas dos consultas con EXPLAIN y explica por qué solo una usa el índice, si el índice cubre la columna en ambas.",
      code: {
        lang: "sql",
        source:
          "EXPLAIN SELECT * FROM users WHERE email LIKE 'ana%';\nEXPLAIN SELECT * FROM users WHERE email LIKE '%@gmail.com';",
      },
      solution:
        "Un índice B-tree ordena por el prefijo del valor: 'ana%' define un rango contiguo en ese orden y el índice lo recorre. '%@gmail.com' empieza por comodín, así que no hay prefijo por el que entrar: cualquier fila podría casar y toca leerlas todas (full scan). Para buscar por sufijo hacen falta otras armas: una columna invertida indexada o un índice full-text.",
    },
    {
      id: "r0df554",
      title: "Provoca (y evita) la estampida",
      statement:
        "Tienes una clave de caché que expira y 50 peticiones concurrentes que la piden justo después. Escribe el flujo cache-aside ingenuo, señala qué pasa en ese instante y protégelo con un lock para que solo una petición recalcule.",
      solution:
        "Con el cache-aside ingenuo las 50 peticiones ven el miss a la vez y las 50 recalculan: la base de datos recibe de golpe el trabajo que la caché existía para evitar. Con un lock, solo quien lo adquiere recalcula; el resto espera y relee. Las alternativas del curso —refresco anticipado probabilístico o servir el valor caducado mientras se recalcula— atacan lo mismo: que el recálculo nunca sea simultáneo.",
      solutionCode: {
        lang: "php",
        source:
          "$value = $cache->get($key);\n\nif ($value !== null) return $value;\n\nif (!$lock->acquire(\"lock:$key\", ttlSeconds: 10)) {\n    usleep(100_000);\n\n    return $cache->get($key) ?? $fallback;\n}\n\n$value = $repository->compute();\n$cache->set($key, $value, ttlSeconds: 300);\n$lock->release(\"lock:$key\");\n\nreturn $value;",
      },
    },
  ],
  "infraestructura": [
    {
      id: "r38c5e5",
      title: "Un servicio que no se puede matar",
      statement:
        "Escribe una unit de systemd para un script que escribe la hora en un fichero cada 5 segundos. Actívala, mátala con kill -9 y comprueba con systemctl status que systemd lo ha resucitado solo. ¿Qué campo lo consigue?",
      code: {
        lang: "ini",
        source:
          "[Unit]\nDescription=Latido cada 5 segundos\n\n[Service]\nExecStart=/usr/local/bin/latido.sh\nRestart=always\nRestartSec=2\n\n[Install]\nWantedBy=multi-user.target",
      },
      solution:
        "Restart=always le dice a systemd que el proceso debe estar vivo pase lo que pase; RestartSec espacia los reintentos para no entrar en bucle frenético si el script muere nada más arrancar. Tras el kill -9, journalctl -u latido muestra la muerte y el rearranque: esa es la diferencia entre lanzar un proceso y operarlo.",
      solutionCode: {
        lang: "bash",
        source:
          "sudo systemctl daemon-reload && sudo systemctl start latido\nkill -9 $(systemctl show -p MainPID --value latido)\nsleep 3 && systemctl status latido --no-pager | head -5",
      },
    },
    {
      id: "rf0caa1",
      title: "nginx delante, tu app detrás",
      statement:
        "Levanta con docker compose un nginx que haga de reverse proxy hacia un contenedor con php -S. Desde fuera solo se habla con nginx. Comprueba qué IP ve tu aplicación en REMOTE_ADDR y arregla la pérdida con la cabecera adecuada.",
      solution:
        "La app ve la IP interna de nginx, no la del cliente: el proxy es quien conecta con ella. La convención es que el proxy añada X-Forwarded-For con la IP original (proxy_set_header en nginx) y que la app solo se fíe de esa cabecera cuando la petición venga del proxy — si te fías de ella siempre, cualquier cliente puede falsificar su IP escribiéndola a mano.",
      solutionCode: {
        lang: "ini",
        source:
          "location / {\n    proxy_pass http://app:8000;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header Host $host;\n}",
      },
    },
    {
      id: "r0104af",
      title: "El backup que no existe",
      statement:
        "Haz un dump de una base de datos de prueba, borra la base de datos entera y restáurala desde el dump. Cronometra la restauración. Si nunca has hecho la segunda mitad de este reto en tu proyecto real, tu backup es una hipótesis.",
      code: {
        lang: "bash",
        source:
          "docker exec mysql mysqldump -uroot -p\"$PASS\" tienda > tienda.sql\ndocker exec mysql mysql -uroot -p\"$PASS\" -e \"DROP DATABASE tienda\"",
      },
      solution:
        "Restaurar es crear la base vacía y volcar el dump dentro. Lo que enseña el reto no es el comando: es que la restauración tiene pasos (crear la BD, permisos, tiempo real de importación) que solo descubres haciéndola, y que ese tiempo es tu RTO de verdad. Un backup sin restauración ensayada falla siempre en el peor momento posible.",
      solutionCode: {
        lang: "bash",
        source:
          "docker exec mysql mysql -uroot -p\"$PASS\" -e \"CREATE DATABASE tienda\"\ntime docker exec -i mysql mysql -uroot -p\"$PASS\" tienda < tienda.sql",
      },
    },
  ],
  "protocolos-y-tiempo-real": [
    {
      id: "r0cedc8",
      title: "Cuenta los viajes del handshake",
      statement:
        "Lanza curl -v contra un sitio HTTPS y separa en la salida qué pertenece al TCP, qué al handshake TLS y cuándo sale por fin la petición HTTP. ¿Cuántos round-trips pasan antes del primer byte útil? Compara con lo que promete TLS 1.3.",
      code: {
        lang: "bash",
        source: "curl -svo /dev/null https://example.com 2>&1 | head -30",
      },
      solution:
        "El orden es: SYN/SYN-ACK (1 RTT de TCP), luego el saludo TLS — con 1.3, un solo round-trip: ClientHello y ServerHello ya negocian claves — y solo entonces viaja el GET. Con TLS 1.2 eran dos RTT de TLS; la mejora de 1.3 es estructural, no de implementación. Ese coste fijo por conexión nueva es la razón de ser del keep-alive y de la reutilización de conexiones.",
    },
    {
      id: "rd7ffe1",
      title: "Server-Sent Events en 15 líneas",
      statement:
        "Escribe un endpoint PHP que emita un evento SSE por segundo con la hora, sírvelo con php -S y consúmelo con curl -N. Fíjate en qué cabecera y qué formato de líneas hacen que esto sea SSE y no una respuesta cualquiera.",
      solution:
        "SSE es HTTP normal que no termina: Content-Type text/event-stream, y cada mensaje son líneas data: separadas por una línea en blanco. No hay protocolo nuevo ni handshake extra — por eso atraviesa proxies y reconecta gratis con EventSource — y esa simpleza es su argumento frente a WebSockets cuando el flujo es solo servidor → cliente.",
      solutionCode: {
        lang: "php",
        source:
          "header(\"Content-Type: text/event-stream\");\nheader(\"Cache-Control: no-cache\");\n\nwhile (true) {\n    echo \"data: \" . date(\"H:i:s\") . \"\\n\\n\";\n    ob_flush();\n    flush();\n    sleep(1);\n}",
      },
    },
    {
      id: "r453e2e",
      title: "Firma tu webhook y rompe el replay",
      statement:
        "Simula el emisor de un webhook: firma el cuerpo JSON con HMAC-SHA256 y una clave compartida, y escribe la verificación del receptor. Después responde: si un atacante captura una petición firmada válida, ¿qué le impide reenviarla mañana? Añade lo que falta.",
      solution:
        "La firma prueba quién lo envió y que no se alteró, pero una petición capturada sigue siendo válida para siempre: eso es el replay. La defensa es incluir un timestamp en lo firmado y rechazar peticiones más viejas que una ventana corta; con eso, reenviar mañana produce una firma caducada. Comparar con hash_equals evita, además, filtrar la firma por tiempos de comparación.",
      solutionCode: {
        lang: "php",
        source:
          "$signed = $timestamp . \".\" . $body;\n$expected = hash_hmac(\"sha256\", $signed, $secret);\n\n$freshEnough = abs(time() - (int) $timestamp) < 300;\n\nif (!$freshEnough || !hash_equals($expected, $receivedSignature)) {\n    http_response_code(401);\n    exit;\n}",
      },
    },
  ],
  "sistemas-distribuidos": [
    {
      id: "r2ddc38",
      title: "El reintento que cobró dos veces",
      statement:
        "Monta con php -S un endpoint que tarda 3 segundos en responder pero SÍ ejecuta su efecto (escribe una línea en un fichero). Llámalo con timeout de 1 segundo y 3 reintentos, y cuenta después cuántas líneas hay en el fichero. Explica el desastre y cómo lo evita una clave de idempotencia.",
      solution:
        "El timeout corta la espera del cliente, no el trabajo del servidor: cada reintento vuelve a ejecutar el efecto y el fichero acaba con varias líneas — en producción, varios cobros. Un reintento solo es seguro sobre operaciones idempotentes: el cliente manda una clave única por operación y el servidor, si ya la vio, devuelve el resultado guardado en lugar de repetir el efecto.",
      solutionCode: {
        lang: "php",
        source:
          "$key = $_SERVER[\"HTTP_IDEMPOTENCY_KEY\"] ?? null;\n\nif ($key !== null && $store->has($key)) {\n    echo $store->get($key);\n    exit;\n}\n\n$result = cobrar();\n\nif ($key !== null) $store->set($key, $result);\n\necho $result;",
      },
    },
    {
      id: "rb2bb46",
      title: "Outbox: el evento que no se pierde",
      statement:
        "Diseña el esquema y la transacción del patrón outbox: guardar un pedido y su evento PedidoCreado de forma que sea imposible que exista el uno sin el otro, aunque el broker de mensajes esté caído en ese momento. ¿Quién publica el evento y cuándo?",
      solution:
        "El truco es que el evento se escribe en una tabla de la MISMA base de datos, dentro de la misma transacción que el pedido: el commit los hace atómicos a los dos. Publicar en el broker dentro de la transacción no sirve — el broker no participa en tu BEGIN. Un proceso aparte (relay) lee la outbox, publica y marca como enviado: si el broker está caído, los eventos esperan en la tabla, no se pierden.",
      solutionCode: {
        lang: "sql",
        source:
          "BEGIN;\nINSERT INTO pedidos (id, total) VALUES (42, 99.90);\nINSERT INTO outbox (aggregate_id, tipo, payload, publicado)\nVALUES (42, 'PedidoCreado', '{\"pedido\": 42}', FALSE);\nCOMMIT;",
      },
    },
    {
      id: "r942960",
      title: "Un circuit breaker de 30 líneas",
      statement:
        "Implementa en PHP un cortacircuitos con sus tres estados — cerrado, abierto, semiabierto — alrededor de una llamada HTTP: a los 5 fallos seguidos se abre, tras 30 segundos deja pasar una llamada de prueba, y si sale bien se cierra. ¿Qué gana el sistema respecto a reintentar sin más?",
      solution:
        "Reintentar contra un servicio caído es echarle más carga justo cuando peor está, y encima cada llamada tuya espera el timeout entero: la lentitud se contagia hacia arriba. El breaker abierto falla en microsegundos sin tocar la red — protege al servicio caído de la avalancha y a ti de agotar workers esperando. El estado semiabierto es la parte fina: sondear la recuperación con una sola llamada, no con todas.",
      solutionCode: {
        lang: "php",
        source:
          "if ($this->state === State::Open) {\n    if (time() - $this->openedAt < 30) throw new CircuitOpenException();\n\n    $this->state = State::HalfOpen;\n}\n\ntry {\n    $response = $call();\n    $this->failures = 0;\n    $this->state = State::Closed;\n\n    return $response;\n} catch (TransportException $exception) {\n    $this->failures++;\n\n    if ($this->failures >= 5 || $this->state === State::HalfOpen) {\n        $this->state = State::Open;\n        $this->openedAt = time();\n    }\n\n    throw $exception;\n}",
      },
    },
  ],
  "go": [
    {
      id: "r1d145d",
      title: "Cuenta en paralelo",
      statement:
        "Escribe un programa que cuente las líneas de todos los ficheros que le pases como argumentos, lanzando una goroutine por fichero y recogiendo los resultados por un channel. Compara mentalmente con cómo lo harías en PHP: ¿qué te está regalando el runtime?",
      solution:
        "Cada goroutine cuenta su fichero y manda el resultado por el channel; main recibe exactamente un mensaje por fichero, así que ni siquiera hace falta WaitGroup. El error de os.ReadFile viaja también por el channel: ignorarlo con _ haría que un fichero ilegible contase 0 líneas sin avisar, justo lo que la lección de errores enseña a no hacer. En PHP la concurrencia de este estilo exige extensiones o procesos; en Go es parte del lenguaje: goroutines baratas y un canal tipado que además sincroniza — recibir bloquea hasta que hay dato.",
      solutionCode: {
        lang: "go",
        source:
          "func main() {\n    type result struct {\n        name  string\n        lines int\n        err   error\n    }\n\n    results := make(chan result)\n\n    for _, name := range os.Args[1:] {\n        go func(name string) {\n            data, err := os.ReadFile(name)\n            if err != nil {\n                results <- result{name: name, err: err}\n                return\n            }\n            results <- result{name: name, lines: bytes.Count(data, []byte(\"\\n\"))}\n        }(name)\n    }\n\n    for range os.Args[1:] {\n        r := <-results\n        if r.err != nil {\n            fmt.Fprintln(os.Stderr, r.name, r.err)\n            continue\n        }\n        fmt.Println(r.name, r.lines)\n    }\n}",
      },
    },
    {
      id: "ra1a08b",
      title: "La interfaz que nadie declara",
      statement:
        "Define una interfaz Notificador con un método Enviar(mensaje string) error y dos tipos que la cumplan (email y consola) sin mencionar la interfaz en ningún sitio. Escribe una función que acepte Notificador y pásale ambos. ¿Qué línea haría esto imposible en PHP?",
      solution:
        "En Go la conformidad es estructural: si el tipo tiene el método con esa firma, cumple la interfaz, y el compilador lo comprueba en el punto de uso. En PHP haría falta implements en cada clase — la conformidad es nominal y se declara. La consecuencia práctica en Go: puedes definir interfaces sobre tipos de terceros que no conocen tu paquete, y las interfaces se definen donde se consumen, no donde se implementan.",
      solutionCode: {
        lang: "go",
        source:
          "type Notificador interface {\n    Enviar(mensaje string) error\n}\n\ntype Consola struct{}\n\nfunc (Consola) Enviar(mensaje string) error {\n    _, err := fmt.Println(mensaje)\n    return err\n}\n\nfunc avisa(n Notificador, mensaje string) {\n    if err := n.Enviar(mensaje); err != nil {\n        log.Println(\"no se pudo avisar:\", err)\n    }\n}",
      },
    },
    {
      id: "rd66fad",
      title: "Errores que se preguntan, no se lanzan",
      statement:
        "Escribe una función CargarConfig(ruta string) que devuelva un error envuelto con %w cuando el fichero no exista, y en main distingue con errors.Is si el fallo fue fs.ErrNotExist (usa un valor por defecto) o cualquier otro (aborta). ¿Qué aporta envolver frente a devolver el error tal cual?",
      solution:
        "Envolver con %w añade contexto legible sin destruir la cadena: errors.Is atraviesa los envoltorios hasta encontrar el error original. Si devolvieras un error nuevo con el texto concatenado, el llamador ya no podría distinguir un fichero ausente de un disco roto salvo comparando strings — que es exactamente la fragilidad que el modelo de errores de Go evita.",
      solutionCode: {
        lang: "go",
        source:
          "func CargarConfig(ruta string) ([]byte, error) {\n    data, err := os.ReadFile(ruta)\n    if err != nil {\n        return nil, fmt.Errorf(\"cargando config %s: %w\", ruta, err)\n    }\n    return data, nil\n}\n\ndata, err := CargarConfig(\"app.conf\")\nif errors.Is(err, fs.ErrNotExist) {\n    data = []byte(configPorDefecto)\n} else if err != nil {\n    log.Fatal(err)\n}",
      },
    },
  ],
  "framework-por-dentro": [
    {
      id: "r2b8a59",
      title: "Espía el ciclo de la petición",
      statement:
        "En un proyecto Symfony (vale el skeleton en Docker), lista quién escucha kernel.request con debug:event-dispatcher y localiza en qué posición actúan el RouterListener y el firewall. Después escribe tu propio listener con prioridad mayor que el router y comprueba que se ejecuta antes.",
      code: {
        lang: "bash",
        source: "php bin/console debug:event-dispatcher kernel.request",
      },
      solution:
        "La lista muestra el orden real: los listeners se ejecutan por prioridad descendente, y el RouterListener (32) resuelve la ruta antes de que el firewall (8) decida sobre seguridad. Un listener tuyo con prioridad 64 corre antes que ambos — puede, por ejemplo, cortar la petición sin coste de routing. El framework no es magia: es este dispatcher recorriendo esta lista, y ahora sabes leerla.",
      solutionCode: {
        lang: "php",
        source:
          "#[AsEventListener(event: KernelEvents::REQUEST, priority: 64)]\nfinal class TrazaListener\n{\n    public function __invoke(RequestEvent $event): void\n    {\n        error_log(\"antes del router: \" . $event->getRequest()->getPathInfo());\n    }\n}",
      },
    },
    {
      id: "r102f06",
      title: "Recoge tus servicios con un tag",
      statement:
        "Crea una interfaz Exportador con dos implementaciones (CSV y JSON) y un servicio que las reciba TODAS sin nombrarlas: en Symfony con un tagged iterator (o en Laravel con tag() del contenedor). Añade después una tercera implementación y comprueba que no tocaste el consumidor.",
      solution:
        "El contenedor hace el trabajo: AutoconfigureTag marca cada implementación al registrarse, y AutowireIterator inyecta la colección completa. Añadir el exportador XML es crear la clase y nada más — el consumidor queda cerrado a modificación y abierto a extensión, que es OCP materializado por el framework. Este mecanismo (tag + recolección) es como el propio Symfony descubre listeners, voters o comandos.",
      solutionCode: {
        lang: "php",
        source:
          "#[AutoconfigureTag(\"app.exportador\")]\ninterface Exportador\n{\n    public function exporta(array $filas): string;\n}\n\nfinal class Informes\n{\n    public function __construct(\n        #[AutowireIterator(\"app.exportador\")]\n        private readonly iterable $exportadores,\n    ) {}\n}",
      },
    },
  ],
  "patrones-diseno": [
    {
      id: "r466859",
      title: "Del switch al Strategy",
      statement:
        "Esta clase calcula gastos de envío con un switch que crece con cada transportista nuevo. Refactorízala al patrón Strategy: una interfaz, una clase por transportista y un consumidor que no cambia al añadir el siguiente. ¿Dónde queda la decisión de qué estrategia usar?",
      code: {
        lang: "php",
        source:
          "public function coste(string $transportista, float $peso): float\n{\n    switch ($transportista) {\n        case \"correos\": return 4.95 + $peso * 0.5;\n        case \"mrw\": return $peso > 10 ? 12.0 : 8.0;\n        case \"recogida\": return 0.0;\n    }\n}",
      },
      solution:
        "Cada rama del switch se convierte en una clase con la interfaz común, y el switch no desaparece: se muda a un único punto de creación (un factory o el propio contenedor con tagged services). Esa es la honestidad del patrón — la decisión existe igual, pero ahora vive en un solo sitio y el cálculo queda abierto a extensión: transportista nuevo, clase nueva, cero cambios en lo probado.",
      solutionCode: {
        lang: "php",
        source:
          "interface CalculadoraDeEnvio\n{\n    public function acepta(string $transportista): bool;\n\n    public function coste(float $peso): float;\n}\n\nfinal class EnvioMrw implements CalculadoraDeEnvio\n{\n    public function acepta(string $transportista): bool\n    {\n        return $transportista === \"mrw\";\n    }\n\n    public function coste(float $peso): float\n    {\n        return $peso > 10 ? 12.0 : 8.0;\n    }\n}",
      },
    },
    {
      id: "rcaabec",
      title: "Decora sin tocar",
      statement:
        "Tienes un TipoDeCambioApi que llama a un servicio externo lento. Sin modificar esa clase ni sus llamadores, añade una capa de caché con el patrón Decorator. ¿Por qué esto es mejor que meter el if de caché dentro de la clase original?",
      solution:
        "El decorador implementa la misma interfaz y envuelve al original: los llamadores reciben TipoDeCambioCacheado sin saberlo. La clase original conserva una sola responsabilidad (hablar con la API) y la caché es opcional, componible y testeable por separado — puedes apilar otro decorador de logging encima. Los middlewares HTTP y las capas de caché de Doctrine funcionan exactamente así.",
      solutionCode: {
        lang: "php",
        source:
          "final class TipoDeCambioCacheado implements TipoDeCambio\n{\n    public function __construct(\n        private readonly TipoDeCambio $origen,\n        private readonly CacheInterface $cache,\n    ) {}\n\n    public function tasa(string $divisa): float\n    {\n        return $this->cache->get(\"tasa-$divisa\", fn () => $this->origen->tasa($divisa));\n    }\n}",
      },
    },
    {
      id: "r512c34",
      title: "Caza tres patrones en tu framework",
      statement:
        "Sin escribir código: localiza en el framework que uses a diario un Chain of Responsibility, un Observer y un Adapter reales. Nombra la clase o el mecanismo concreto de cada uno y qué problema le resuelve al framework.",
      solution:
        "En Symfony/Laravel: los middleware HTTP son Chain of Responsibility (cada eslabón decide atender, delegar o cortar); el EventDispatcher y los eventos de Eloquent son Observer (emisores que no conocen a sus oyentes); y los drivers de caché o filesystem (Flysystem) son Adapter (una interfaz propia sobre APIs ajenas incompatibles). El ejercicio real del curso es este: dejar de ver los patrones como catálogo y empezar a reconocerlos en código que ya usas.",
    },
  ],
  "sql-aplicado": [
    {
      id: "r7d32c5",
      title: "Top 3 por categoría, sin bucles",
      statement:
        "Con una tabla productos(id, categoria, ventas), saca los 3 productos más vendidos de CADA categoría en una sola consulta. Primero intenta resolverlo sin window functions para sentir el dolor; luego hazlo con ROW_NUMBER.",
      solution:
        "Sin window functions esto exige subconsultas correlacionadas contando cuántos superan a cada fila — ilegible y lento. ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...) numera dentro de cada categoría sin colapsar filas, que es la diferencia clave con GROUP BY: agregar resume, la window function anota. Filtrar rn <= 3 exige la CTE porque el WHERE no puede ver el resultado de una window function de su mismo nivel.",
      solutionCode: {
        lang: "sql",
        source:
          "WITH ranking AS (\n  SELECT id, categoria, ventas,\n         ROW_NUMBER() OVER (PARTITION BY categoria ORDER BY ventas DESC) AS rn\n  FROM productos\n)\nSELECT id, categoria, ventas\nFROM ranking\nWHERE rn <= 3;",
      },
    },
    {
      id: "r6aa078",
      title: "El JOIN que infló la factura",
      statement:
        "Un cliente tiene 1 pedido de 100 € con 3 líneas de envío. Esta consulta devuelve 300 €. Reprodúcelo con dos tablas pequeñas, explica el porqué del triple y arréglalo manteniendo la información de ambas ramas.",
      code: {
        lang: "sql",
        source:
          "SELECT c.nombre, SUM(p.total)\nFROM clientes c\nJOIN pedidos p ON p.cliente_id = c.id\nJOIN envios e ON e.pedido_id = p.id\nGROUP BY c.nombre;",
      },
      solution:
        "El JOIN con envios multiplica cada pedido por sus 3 envíos ANTES de agregar: SUM ve tres copias del mismo total. Es el fan-out de todo JOIN 1:N, y muerde justo cuando mezclas agregación con más de una rama N. La solución es agregar cada rama en su propia CTE (o subconsulta) y unir ya agregado — o, si solo necesitas contar, un COUNT(DISTINCT) honesto.",
      solutionCode: {
        lang: "sql",
        source:
          "WITH totales AS (\n  SELECT cliente_id, SUM(total) AS gastado\n  FROM pedidos\n  GROUP BY cliente_id\n)\nSELECT c.nombre, t.gastado\nFROM clientes c\nJOIN totales t ON t.cliente_id = c.id;",
      },
    },
    {
      id: "r7d29f3",
      title: "WHERE no puede, HAVING sí",
      statement:
        "Sobre pedidos(cliente_id, total, creado_en): lista los clientes que en 2025 hayan hecho más de 5 pedidos con un total acumulado superior a 500 €. Decide qué condición va en WHERE y cuál en HAVING, y explica qué pasaría si las cruzaras.",
      solution:
        "WHERE filtra filas antes de agrupar: ahí va el año, porque descarta pedidos individuales. HAVING filtra grupos ya agregados: ahí van el COUNT y el SUM, que no existen hasta después del GROUP BY. Cruzarlas o falla (WHERE no conoce agregados) o desperdicia: filtrar el año en HAVING obligaría a agregar pedidos que ibas a tirar. La regla mnemotécnica del curso: WHERE habla de filas, HAVING habla de grupos.",
      solutionCode: {
        lang: "sql",
        source:
          "SELECT cliente_id, COUNT(*) AS pedidos, SUM(total) AS gastado\nFROM pedidos\nWHERE creado_en >= '2025-01-01' AND creado_en < '2026-01-01'\nGROUP BY cliente_id\nHAVING COUNT(*) > 5 AND SUM(total) > 500;",
      },
    },
  ],
  "git": [
    {
      id: "r556d76",
      title: "El commit que creías perdido",
      statement:
        "En un repo de prueba: haz dos commits, ejecuta git reset --hard HEAD~1 y comprueba que el segundo commit ya no está en git log. Ahora recupéralo. Pista: git no borra casi nada de verdad.",
      solution:
        "El reflog registra cada movimiento de HEAD, incluidos los que el log ya no muestra: ahí sigue el hash del commit «perdido». Un reset --hard a ese hash (o un cherry-pick) lo devuelve. La lección que da calma para siempre: un commit hecho es recuperable durante semanas; lo único que git pierde de verdad es lo que nunca llegó a commit.",
      solutionCode: {
        lang: "bash",
        source: "git reflog\ngit reset --hard HEAD@{1}",
      },
    },
    {
      id: "r07fc8d",
      title: "Merge y rebase, en paralelo",
      statement:
        "Crea un repo con una rama main y una rama feature que divergen (2 commits cada una). Clónalo en dos copias: en una integra feature con merge, en la otra con rebase + merge. Compara git log --graph --oneline de ambas y di qué historia contarías tú.",
      solution:
        "El merge conserva la verdad histórica: dos líneas que existieron en paralelo y un commit de unión. El rebase reescribe feature como si siempre hubiera partido del main actual: historia lineal, bisect y revert más simples, a cambio de commits con hashes nuevos — por eso la regla de oro es no rebasar lo ya compartido. No hay respuesta única: hay equipos de historia fiel y equipos de historia legible; lo importante es elegir sabiendo qué pierdes.",
      solutionCode: {
        lang: "bash",
        source:
          "git checkout feature && git rebase main\ngit checkout main && git merge feature\ngit log --graph --oneline --all",
      },
    },
    {
      id: "rd8c5f4",
      title: "Encuentra al culpable con bisect",
      statement:
        "En un repo de prueba, haz 8 commits que escriban números en un fichero y haz que uno intermedio introduzca un «bug» (por ejemplo, la palabra ROTO). Usa git bisect con un script de grep para que git encuentre el commit culpable solo. ¿Cuántos pasos le costó?",
      solution:
        "bisect hace búsqueda binaria entre el último commit bueno y el malo: con 8 commits llega en ~3 pasos, con mil llegaría en ~10. La versión run lo automatiza por completo: tu script devuelve 0 si el commit está sano y distinto de 0 si está roto, y git navega solo. Es la herramienta que convierte «algo se rompió este mes» de una tarde de arqueología en un minuto de cómputo.",
      solutionCode: {
        lang: "bash",
        source:
          "git bisect start HEAD HEAD~7\ngit bisect run sh -c '! grep -q ROTO datos.txt'\ngit bisect reset",
      },
    },
  ],
  "apis-rest": [
    {
      id: "r42eed2",
      title: "Cinco respuestas, cinco códigos",
      statement:
        "Asigna el código de estado exacto a estos cinco casos y justifica cada uno: (1) POST que crea un pedido, (2) DELETE de un recurso que ya no existía, (3) petición con JSON válido pero un email mal formado, (4) usuario autenticado que intenta borrar el pedido de otro, (5) petición sin token.",
      solution:
        "(1) 201 con Location del recurso nuevo — 200 esconde que hubo creación. (2) 404 o 204 son defendibles: 204 si tratas DELETE como idempotente por resultado («ya no está»), 404 si informas de que no existía; lo importante es elegir uno y documentarlo. (3) 422: la sintaxis era válida, la semántica no — 400 es para JSON roto. (4) 403: sabemos quién es y no puede. (5) 401: no sabemos quién es. Confundir 401/403 es el error más común, y cada uno filtra información distinta.",
    },
    {
      id: "r9ebea6",
      title: "Un error que se explica solo",
      statement:
        "Diseña la respuesta de error de tu API para una validación fallida con DOS campos mal, siguiendo application/problem+json (RFC 9457). El que consume la API debe poder pintar el error de cada campo debajo de su input sin parsear mensajes.",
      solution:
        "problem+json estandariza el sobre (type, title, status, detail) y permite extensiones: la clave está en el array de errores por campo, que es una extensión tuya pero con estructura estable. El consumidor enruta por type (una URI que identifica la clase de error, no una frase) y pinta por campo con el array — nunca haciendo string-matching sobre mensajes humanos, que cambian con cada traducción.",
      solutionCode: {
        lang: "json",
        source:
          "{\n  \"type\": \"https://api.example.com/problems/validation\",\n  \"title\": \"La petición no supera la validación\",\n  \"status\": 422,\n  \"errors\": [\n    { \"field\": \"email\", \"message\": \"No es una dirección válida\" },\n    { \"field\": \"birthdate\", \"message\": \"Debe ser una fecha pasada\" }\n  ]\n}",
      },
    },
    {
      id: "r6cc2ca",
      title: "La página 500 que devuelve duplicados",
      statement:
        "Tu listado pagina con ?page=500&limit=20 sobre una tabla donde se insertan filas nuevas constantemente (ordenada por fecha descendente). Explica qué ve un cliente que recorre las páginas mientras entran filas, y rediseña la paginación para que no pase.",
      solution:
        "Con OFFSET, cada inserción desplaza todo: la fila 20 de la página 1 reaparece como fila 1 de la página 2 (duplicado), o un elemento cae entre páginas y no se ve nunca. Además OFFSET 10000 lee y descarta 10.000 filas. La paginación por cursor ancla cada página al último elemento visto, así las inserciones nuevas no desplazan lo ya recorrido y el índice entra directo. El precio: no hay «salta a la página 37», y por eso se elige cuando el recorrido es secuencial.",
      solutionCode: {
        lang: "sql",
        source:
          "SELECT id, titulo, creado_en\nFROM articulos\nWHERE (creado_en, id) < ('2026-08-01 10:00:00', 4200)\nORDER BY creado_en DESC, id DESC\nLIMIT 20;",
      },
    },
  ],
  "acceso-a-datos": [
    {
      id: "r606d47",
      title: "Fabrica tu propio N+1",
      statement:
        "Con PDO y dos tablas (autores y sus libros), escribe primero la versión ingenua: consulta los 100 autores y, en el bucle, consulta los libros de cada uno. Cuenta las consultas y cronométralo. Después arréglalo en 2 consultas totales sin cambiar lo que se pinta.",
      solution:
        "La ingenua hace 1 + 100 consultas: el coste no es el SQL, son 100 viajes de red con su latencia cada uno. El arreglo clásico es recoger los ids y traer TODOS los libros con un IN en la segunda consulta, agrupándolos en PHP por autor_id. Es exactamente lo que hace el eager loading de un ORM (with() en Eloquent, el fetch join en Doctrine): ahora sabes qué te ahorra y qué le cuesta.",
      solutionCode: {
        lang: "php",
        source:
          "$autores = $pdo->query(\"SELECT id, nombre FROM autores\")->fetchAll();\n$ids = array_column($autores, \"id\");\n$marcas = implode(\",\", array_fill(0, count($ids), \"?\"));\n\n$consulta = $pdo->prepare(\"SELECT autor_id, titulo FROM libros WHERE autor_id IN ($marcas)\");\n$consulta->execute($ids);\n\n$librosPorAutor = [];\n\nforeach ($consulta as $libro) {\n    $librosPorAutor[$libro[\"autor_id\"]][] = $libro[\"titulo\"];\n}",
      },
    },
    {
      id: "r7975da",
      title: "La migración que rompe producción",
      statement:
        "Escribe la migración (up y down) para añadir una columna telefono VARCHAR NOT NULL a una tabla clientes que YA tiene 50.000 filas. La versión obvia falla o miente: descubre por qué y escribe la versión que funciona en producción.",
      solution:
        "ADD COLUMN ... NOT NULL a secas falla (las filas existentes no tienen valor) o, con DEFAULT '', rellena 50.000 teléfonos falsos que parecen datos. En producción es una secuencia: añadir la columna NULLABLE, hacer backfill por lotes con los datos reales (o dejar NULL como «desconocido» honesto), y solo al final —cuando el código ya escribe siempre el campo— apretar a NOT NULL. El down deshace en orden inverso. Una migración con datos es un despliegue en fases, no una sentencia.",
      solutionCode: {
        lang: "sql",
        source:
          "-- fase 1\nALTER TABLE clientes ADD COLUMN telefono VARCHAR(20) NULL;\n-- fase 2: backfill por lotes desde la fuente real\n-- fase 3, en otro despliegue posterior\nALTER TABLE clientes MODIFY telefono VARCHAR(20) NOT NULL;",
      },
    },
    {
      id: "r5331c6",
      title: "¿Quién hace flush aquí?",
      statement:
        "Sin ejecutar nada: en un servicio con Doctrine que crea un Pedido, modifica el stock de tres Productos ya cargados y llama a flush() una sola vez al final, ¿cuántas sentencias SQL se emiten y cuándo? ¿Y si una línea intermedia lanza una excepción antes del flush? Justifica con el unit of work.",
      solution:
        "Hasta el flush, cero SQL: el unit of work solo anota — el Pedido como inserción pendiente y los Productos como cambios detectados por comparación con su snapshot. flush() calcula el conjunto mínimo (1 INSERT + hasta 3 UPDATE, solo de columnas cambiadas) y lo emite dentro de una transacción. Si algo revienta antes del flush, la base de datos no se enteró de nada: no hay nada que deshacer. Ese es el contrato mental con un Data Mapper: tus objetos cambian en memoria; la base de datos cambia en los flush.",
    },
  ],
  "docker": [
    {
      id: "rbb136a",
      title: "La caché de capas, cronometrada",
      statement:
        "Escribe un Dockerfile para un proyecto PHP que copie TODO el código antes del composer install. Construye, toca un fichero cualquiera de src/ y reconstruye cronometrando. Después reordena las instrucciones para que ese segundo build tarde segundos, y explica por qué.",
      code: {
        lang: "bash",
        source:
          "docker build -t app .\ntouch src/Kernel.php\ntime docker build -t app .",
      },
      solution:
        "Cada instrucción es una capa, y una capa se reutiliza solo si ella y TODAS las anteriores no cambiaron. Con COPY . . primero, tocar cualquier fichero invalida desde ahí: composer install se repite entero. El orden correcto copia primero lo que menos cambia (composer.json y el lock), instala dependencias, y copia el código al final: tocar src/ ya no invalida la capa cara. Es la regla general: de lo más estable a lo más volátil.",
      solutionCode: {
        lang: "bash",
        source:
          "COPY composer.json composer.lock ./\nRUN composer install --no-dev --no-scripts\nCOPY . .",
      },
    },
    {
      id: "r62599b",
      title: "¿Por qué muere nada más arrancar?",
      statement:
        "Este contenedor termina con exit 0 al instante aunque nginx queda «lanzado». Reprodúcelo, explica qué contrato está rompiendo y arréglalo. La respuesta tiene que ver con quién es el PID 1.",
      code: {
        lang: "bash",
        source: "FROM nginx\nCMD [\"sh\", \"-c\", \"nginx && echo listo\"]",
      },
      solution:
        "Un contenedor vive exactamente lo que viva su PID 1. nginx a secas se demoniza: el proceso que arrancó el shell termina, sh imprime «listo» y muere — y con él, el contenedor, aunque haya hijos de nginx por detrás. El contrato es que el proceso principal corra en primer plano: daemon off. Por lo mismo, un CMD con tail -f para «mantener vivo» el contenedor es un parche que delata el problema.",
      solutionCode: {
        lang: "bash",
        source: "CMD [\"nginx\", \"-g\", \"daemon off;\"]",
      },
    },
    {
      id: "r5f01c9",
      title: "Multi-stage: la imagen a dieta",
      statement:
        "Parte de una imagen que compila algo (vale el binario de Go del curso, o composer install con dev incluido) y mide su tamaño con docker images. Reescríbela en dos stages —uno que construye, otro que solo copia el resultado— y compara tamaños. ¿Qué se queda fuera exactamente?",
      solution:
        "El stage final parte de una base mínima y solo recibe, vía COPY --from, el artefacto construido: compiladores, caché de paquetes, dependencias de desarrollo y código fuente intermedio se quedan en el stage builder, que no viaja. En Go la diferencia es brutal (de ~890 MB a ~15 MB); en PHP, sacar las dev-dependencies y las herramientas de build ya recorta cientos de MB. Menos imagen es menos superficie de ataque y despliegues más rápidos: no es estética.",
      solutionCode: {
        lang: "bash",
        source:
          "FROM golang:1.27 AS builder\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /app\n\nFROM scratch\nCOPY --from=builder /app /app\nENTRYPOINT [\"/app\"]",
      },
    },
  ],
  "ci-cd": [
    {
      id: "rb8d3e3",
      title: "Tu primer pipeline honesto",
      statement:
        "Monta en un repo de prueba un workflow de GitHub Actions que en cada push instale dependencias con composer y ejecute PHPUnit. Rompe un test a propósito, haz push y comprueba que el push queda marcado en rojo. Sin ese rojo visible, no tienes CI: tienes un script.",
      solution:
        "El valor no está en ejecutar los tests — eso ya lo hacías en local — sino en que se ejecuten SIEMPRE, en una máquina limpia, y el resultado sea público e ineludible. La máquina limpia es la mitad del valor: caza los «en mi máquina funciona» (extensiones instaladas a mano, ficheros sin commitear). El rojo que bloquea el merge convierte la disciplina personal en propiedad del sistema.",
      solutionCode: {
        lang: "yaml",
        source:
          "name: CI\non: [push, pull_request]\n\njobs:\n  tests:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: shivammathur/setup-php@v2\n        with:\n          php-version: '8.3'\n      - run: composer install --prefer-dist --no-progress\n      - run: vendor/bin/phpunit",
      },
    },
    {
      id: "r13c38c",
      title: "El minuto que se repite en cada build",
      statement:
        "Tu pipeline instala las dependencias de composer desde cero en cada ejecución. Añade caché al workflow anterior, lanza dos builds seguidos y compara la duración del paso de instalación. ¿Qué usas como clave de la caché y por qué esa exactamente?",
      solution:
        "La clave correcta es el hash del composer.lock: mientras las dependencias no cambien, la caché acierta y el install tarda segundos; en cuanto el lock cambia, la clave cambia y se instala de verdad. Usar una clave fija sería peor que no cachear — servirías dependencias viejas para siempre. Es el mismo razonamiento de la caché de capas de Docker: la clave debe capturar exactamente aquello de lo que depende el contenido.",
      solutionCode: {
        lang: "yaml",
        source:
          "- uses: actions/cache@v6\n  with:\n    path: vendor\n    key: composer-${{ hashFiles('composer.lock') }}",
      },
    },
    {
      id: "r778a2c",
      title: "Diseña el rollback antes del deploy",
      statement:
        "Sin escribir YAML: tu app corre en dos contenedores detrás de nginx. Diseña sobre papel el despliegue blue-green — pasos exactos, en orden — y responde: ¿en qué momento puedes volver atrás en segundos, y qué pieza del sistema lo hace posible? ¿Qué pasa con las migraciones de base de datos?",
      solution:
        "El orden: levantar la versión nueva (green) al lado de la vieja, calentarla y hacerle health checks, cambiar el upstream de nginx, y NO destruir blue todavía. El rollback es re-apuntar nginx a blue: segundos, porque la versión anterior sigue viva — esa es la pieza clave, pagar el doble de recursos un rato a cambio de vuelta atrás instantánea. El talón de Aquiles son las migraciones: si green migró el esquema de forma incompatible, blue ya no funciona; por eso las migraciones deben ser retrocompatibles (expandir → desplegar → contraer), que es lo que hace el rollback posible de verdad.",
    },
  ],
  "oop": [
    {
      id: "r23efbd",
      title: "Del array al objeto que se defiende",
      statement:
        "Esta función recibe un array asociativo y confía en que todo venga bien. Conviértelo en un value object Importe con validación en el constructor, y explica qué garantiza el objeto que el array no puede garantizar jamás.",
      code: {
        lang: "php",
        source:
          "function aplicarDescuento(array $importe, float $porcentaje): array\n{\n    return [\n        \"cantidad\" => $importe[\"cantidad\"] * (1 - $porcentaje / 100),\n        \"moneda\" => $importe[\"moneda\"],\n    ];\n}",
      },
      solution:
        "El array puede llegar sin moneda, con cantidad negativa o con una clave mal escrita, y lo descubres en producción. El value object valida UNA vez en el constructor y a partir de ahí es imposible tener un Importe inválido: cada función que lo recibe hereda esa garantía gratis. Eso es la encapsulación con consecuencias — no «poner private», sino hacer irrepresentables los estados inválidos.",
      solutionCode: {
        lang: "php",
        source:
          "final class Importe\n{\n    public function __construct(\n        public readonly float $cantidad,\n        public readonly string $moneda,\n    ) {\n        if ($cantidad < 0) {\n            throw new InvalidArgumentException(\"La cantidad no puede ser negativa\");\n        }\n\n        if (!in_array($moneda, [\"EUR\", \"USD\"], strict: true)) {\n            throw new InvalidArgumentException(\"Moneda no soportada: $moneda\");\n        }\n    }\n\n    public function conDescuento(float $porcentaje): self\n    {\n        return new self($this->cantidad * (1 - $porcentaje / 100), $this->moneda);\n    }\n}",
      },
    },
    {
      id: "r7fcbfb",
      title: "Mata el switch con polimorfismo",
      statement:
        "Un sistema notifica por email, SMS o push, y cada punto del código que notifica repite el mismo switch sobre un string $canal. Modela los canales como clases con un método común y haz desaparecer todos los switch. ¿Qué pregunta le haces ahora al objeto en vez de preguntarle qué es?",
      solution:
        "El switch pregunta «¿qué eres?» y decide desde fuera; el polimorfismo ordena «hazlo» y cada clase sabe hacerlo a su manera. Con una interfaz Canal y una clase por medio, añadir Telegram es crear una clase — no cazar todos los switch del proyecto, que es donde se olvidaba siempre uno. La señal para detectarlo en código ajeno: el mismo switch/if sobre el mismo discriminador repetido en varios sitios.",
      solutionCode: {
        lang: "php",
        source:
          "interface Canal\n{\n    public function envia(Usuario $usuario, string $mensaje): void;\n}\n\nfinal class Sms implements Canal\n{\n    public function envia(Usuario $usuario, string $mensaje): void\n    {\n        $this->proveedor->enviarSms($usuario->telefono(), $mensaje);\n    }\n}",
      },
    },
    {
      id: "rd294fd",
      title: "¿Interfaz o clase abstracta?",
      statement:
        "Tres casos, decide para cada uno interfaz, clase abstracta o ninguna, y justifica: (1) tres formas de almacenar ficheros (disco, S3, memoria) sin código común; (2) cuatro informes que comparten el 80% del flujo y difieren solo en formatear la salida; (3) una única implementación de un servicio de facturación, «por si acaso mañana hay otra».",
      solution:
        "(1) Interfaz: solo hay contrato, ningún comportamiento que heredar. (2) Clase abstracta con template method: el flujo común vive una vez y cada informe rellena el hueco abstracto — una interfaz duplicaría el 80%. (3) Ninguna: una abstracción con una sola implementación y sin necesidad real es coste sin beneficio; se extrae cuando llegue la segunda implementación, que además te dirá qué forma debía tener el contrato. La regla del curso: la interfaz define qué, la abstracta comparte cómo, y ninguna de las dos se crea «por si acaso».",
    },
  ],
  "solid": [
    {
      id: "reb9d88",
      title: "Tres razones para cambiar",
      statement:
        "Esta clase compila, funciona y viola SRP. Identifica sus TRES razones de cambio distintas, sepáralas en clases y di quién orquesta a quién después de la separación.",
      code: {
        lang: "php",
        source:
          "final class Facturador\n{\n    public function factura(Pedido $pedido): void\n    {\n        $total = $pedido->base() * 1.21;\n\n        $pdf = $this->plantilla->render(\"factura.html\", [\"total\" => $total]);\n\n        mail($pedido->email(), \"Tu factura\", $pdf);\n    }\n}",
      },
      solution:
        "Cambia si cambian los impuestos (negocio), si cambia el diseño del PDF (presentación) o si cambia cómo se envía (infraestructura): tres dueños distintos del cambio, tres clases — CalculadoraDeImpuestos, GeneradorDeFactura, y un canal de envío. Facturador queda como orquestador que las recibe por constructor y las llama en orden: sigue existiendo, pero ya solo cambia si cambia el PROCESO. SRP no dice «clases pequeñas»: dice una razón de cambio por clase.",
    },
    {
      id: "r00e753",
      title: "El contrato que la subclase rompe",
      statement:
        "Crea una clase Rectangulo con setAncho/setAlto y una subclase Cuadrado que sobreescribe ambos para mantener los lados iguales. Escribe un test que reciba un Rectangulo, haga setAncho(4); setAlto(5) y verifique área 20. Pásale un Cuadrado y mira qué pasa. ¿Qué principio se rompió y cuál es la salida?",
      solution:
        "El test falla con Cuadrado (área 25): la subclase ES un rectángulo en el mundo real, pero no puede sustituir a la base sin romper las expectativas de quien la usa — eso es exactamente Liskov, y demuestra que la herencia no sigue al lenguaje natural sino al comportamiento. La salida no es «arreglar» Cuadrado: es no heredar — dos clases sin parentesco, o inmutabilidad (withAncho devuelve otro objeto) donde la trampa desaparece.",
      solutionCode: {
        lang: "php",
        source:
          "public function testElAreaSaleDeAmbosLados(): void\n{\n    $figura = new Cuadrado();\n    $figura->setAncho(4);\n    $figura->setAlto(5);\n\n    self::assertSame(20, $figura->area());\n}",
      },
    },
    {
      id: "r3d19a4",
      title: "Invierte la dependencia de verdad",
      statement:
        "Una clase InformeVentas hace new PDO(...) dentro de su constructor. Enumera todo lo que eso te impide hacer, y refactorízala aplicando DIP. Ojo a la parte fina: ¿la interfaz que crees pertenece a la capa de datos o a la de negocio?",
      solution:
        "Con el new dentro no puedes testear sin MySQL, ni cambiar de motor, ni saber desde fuera qué necesita la clase. El refactor obvio es inyectar; el punto fino de DIP es que la abstracción la define quien la CONSUME: la interfaz no es «PDOWrapper» (eso sería depender del detalle con disfraz), es VentasRepository con métodos en lenguaje de negocio (ventasDelMes). La capa de datos la implementa. Las dependencias apuntan hacia el dominio — eso es la inversión, y es la puerta de entrada a la arquitectura hexagonal.",
      solutionCode: {
        lang: "php",
        source:
          "interface VentasRepository\n{\n    /** @return list<Venta> */\n    public function ventasDelMes(int $anio, int $mes): array;\n}\n\nfinal class InformeVentas\n{\n    public function __construct(\n        private readonly VentasRepository $ventas,\n    ) {}\n}",
      },
    },
  ],
  "clean-code": [
    {
      id: "rf2c38c",
      title: "Renombra hasta que sobre el comentario",
      statement:
        "Refactoriza este fragmento SOLO renombrando (variables, función) hasta que el comentario sea innecesario y lo puedas borrar. No toques la lógica.",
      code: {
        lang: "php",
        source:
          "// comprueba si el usuario puede pedir\nfunction check(array $u, array $c): bool\n{\n    $d = time() - $u[\"ts\"];\n\n    return $d > 86400 * 30 && count($c) < 3 && !$u[\"b\"];\n}",
      },
      solution:
        "El nombre de la función dice qué responde, los de las variables dicen qué contienen, y las condiciones con nombre explican el porqué de cada regla. El comentario muere porque ya no describe nada que el código no diga — y a diferencia del comentario, los nombres no pueden quedarse desactualizados sin que se note en el diff.",
      solutionCode: {
        lang: "php",
        source:
          "function puedeRealizarPedido(array $usuario, array $pedidosAbiertos): bool\n{\n    $segundosComoCliente = time() - $usuario[\"registradoEn\"];\n    $esClienteVeterano = $segundosComoCliente > 86400 * 30;\n    $tieneCupoDisponible = count($pedidosAbiertos) < 3;\n\n    return $esClienteVeterano && $tieneCupoDisponible && !$usuario[\"bloqueado\"];\n}",
      },
    },
    {
      id: "r533451",
      title: "Una función, un nivel de abstracción",
      statement:
        "Busca en tu propio código (o escribe a propósito) una función de más de 30 líneas que mezcle validar, calcular y persistir. Extráela en funciones privadas hasta que la pública se lea como un índice. Criterio de parada: cada función debe poder describirse sin usar la palabra «y».",
      solution:
        "La función pública queda en tres o cuatro llamadas con nombres semánticos — se lee como el resumen del caso de uso — y cada privada opera a un solo nivel de abstracción. El test de la «y» es el detector: «valida Y calcula» son dos funciones. El beneficio no es estético: cada pieza pequeña es testeable sola, y el lector elige en qué nivel de detalle quiere leer, como con los titulares de un periódico.",
      solutionCode: {
        lang: "php",
        source:
          "public function procesa(SolicitudDeAlta $solicitud): Usuario\n{\n    $this->garantizaEmailLibre($solicitud->email);\n\n    $usuario = $this->creaUsuario($solicitud);\n\n    $this->notificaBienvenida($usuario);\n\n    return $usuario;\n}",
      },
    },
    {
      id: "r6432cd",
      title: "El olor tiene nombre",
      statement:
        "Diagnostica este código con el vocabulario del curso: nombra los DOS code smells presentes y aplica el refactor que los cura. Pista: fíjate en a quién le pregunta los datos y en qué grupo de parámetros viaja junto.",
      code: {
        lang: "php",
        source:
          "function costeEnvio(float $lat1, float $lon1, float $lat2, float $lon2, Pedido $pedido): float\n{\n    $peso = $pedido->getCaja()->getContenido()->getPeso();\n\n    return distancia($lat1, $lon1, $lat2, $lon2) * 0.01 * $peso;\n}",
      },
      solution:
        "Primero, data clump: las dos parejas lat/lon viajan siempre juntas — son un concepto pidiendo nacer, Coordenada (y el par de coordenadas, un Trayecto). Segundo, la cadena getCaja()->getContenido()->getPeso() es una train wreck que viola la Ley de Deméter: la función conoce las tripas de Pedido a tres niveles. La cura: objetos Coordenada y un método pesoTotal() en Pedido — pregúntale al que sabe, no navegues por él.",
      solutionCode: {
        lang: "php",
        source:
          "function costeEnvio(Trayecto $trayecto, Pedido $pedido): float\n{\n    return $trayecto->distanciaKm() * 0.01 * $pedido->pesoTotal();\n}",
      },
    },
  ],
  "di-contenedores": [
    {
      id: "rdbe2ee",
      title: "Un contenedor en 40 líneas",
      statement:
        "Escribe un contenedor con autowiring real: dado un nombre de clase, lee su constructor por reflexión, resuelve recursivamente cada parámetro tipado y devuelve la instancia (cacheada: misma clase, misma instancia). Pruébalo con una cadena A → B → C. ¿Qué caso no puede resolver y qué hacen Symfony o Laravel con él?",
      solution:
        "La reflexión responde a «¿qué pide este constructor?» y la recursión hace el resto; el array de instancias da el comportamiento singleton por defecto. Lo que no puede resolver solo: parámetros escalares (¿qué string?) e interfaces (¿cuál de las implementaciones?) — ahí los frameworks piden configuración: bindings de interfaz a clase y parámetros nombrados. Después de este reto, el contenedor de tu framework deja de ser magia: es esto con caché compilada y configuración encima.",
      solutionCode: {
        lang: "php",
        source:
          "final class Contenedor\n{\n    /** @var array<class-string, object> */\n    private array $instancias = [];\n\n    public function resuelve(string $clase): object\n    {\n        if (isset($this->instancias[$clase])) return $this->instancias[$clase];\n\n        $constructor = (new ReflectionClass($clase))->getConstructor();\n        $argumentos = array_map(\n            fn (ReflectionParameter $parametro) => $this->resuelve($parametro->getType()->getName()),\n            $constructor?->getParameters() ?? [],\n        );\n\n        return $this->instancias[$clase] = new $clase(...$argumentos);\n    }\n}",
      },
    },
    {
      id: "r9432e0",
      title: "El estado que se cuela entre usos",
      statement:
        "Con tu contenedor del reto anterior (o el de tu framework): crea un servicio CarritoEnMemoria con un array interno de líneas e inyéctalo en dos consumidores distintos. Añade líneas desde uno y lee desde el otro. Explica lo que ves y cuándo ese comportamiento es un regalo o una bomba.",
      solution:
        "Ambos consumidores comparten LA MISMA instancia — es el ciclo de vida singleton por defecto de los contenedores — así que el estado de uno aparece en el otro. Para un pool de conexiones o un logger, regalo: compartir es el objetivo. Para un servicio con estado de un usuario concreto, bomba: en PHP clásico el proceso muere por petición y te salva sin merecerlo, pero en workers persistentes (Swoole, colas de mensajes, tests que reutilizan kernel) el carrito de un usuario se filtra al siguiente. Regla: los servicios compartidos, sin estado de caso de uso; el estado, en objetos que viajan como argumentos.",
    },
  ],
  "fundamentos": [
    {
      id: "r95a890",
      title: "0.1 + 0.2 y el céntimo perdido",
      statement:
        "Ejecuta en PHP: var_dump(0.1 + 0.2 === 0.3), y después suma 0.1 cien veces y compara con 10. Explica el porqué con lo que sabes de IEEE 754 y decide cómo representarías dinero en un sistema de facturación.",
      code: {
        lang: "php",
        source:
          "var_dump(0.1 + 0.2 === 0.3);\n\n$total = 0.0;\n\nfor ($i = 0; $i < 100; $i++) {\n    $total += 0.1;\n}\n\nvar_dump($total === 10.0, $total);",
      },
      solution:
        "0.1 en binario es periódico —como 1/3 en decimal— así que el double guarda una aproximación, y las aproximaciones se acumulan: tras cien sumas el error ya es visible. No es un bug de PHP: es la naturaleza de coma flotante en cualquier lenguaje. Para dinero: enteros en céntimos (o BCMath/decimal si necesitas divisiones exactas), y las comparaciones de floats, siempre con tolerancia, nunca con ===.",
    },
    {
      id: "r970984",
      title: "O(n) contra O(1), medido",
      statement:
        "Construye un array de un millón de emails. Mide cuánto tarda in_array buscando el último email 1.000 veces, y compáralo con la misma búsqueda usando isset sobre un array invertido con array_flip. Relaciona los números con la Big-O de cada estructura.",
      solution:
        "in_array recorre el array hasta encontrar (O(n)): un millón de comparaciones por búsqueda. isset va contra la hash table interna del array PHP (O(1) amortizado): calcula el hash y va directo. La diferencia medida —de segundos a milisegundos— es la teoría hecha carne, y la moraleja operativa: si vas a preguntar «¿está X?» muchas veces, invierte una vez (array_flip) y pregunta barato. Es la misma decisión que un índice en base de datos.",
      solutionCode: {
        lang: "php",
        source:
          "$emails = array_map(fn ($i) => \"user$i@example.com\", range(1, 1_000_000));\n$buscado = \"user1000000@example.com\";\n\n$inicio = hrtime(true);\n\nfor ($i = 0; $i < 1000; $i++) in_array($buscado, $emails, strict: true);\n\necho \"in_array: \" . intdiv(hrtime(true) - $inicio, 1_000_000) . \" ms\\n\";\n\n$indice = array_flip($emails);\n$inicio = hrtime(true);\n\nfor ($i = 0; $i < 1000; $i++) isset($indice[$buscado]);\n\necho \"isset:    \" . intdiv(hrtime(true) - $inicio, 1_000_000) . \" ms\\n\";",
      },
    },
    {
      id: "ra9ecd6",
      title: "Mira al índice trabajar",
      statement:
        "Crea una tabla con 200.000 filas (vale generarlas con un INSERT ... SELECT recursivo o un bucle en PHP) y lanza la misma consulta por una columna sin índice, con EXPLAIN. Crea el índice, repite el EXPLAIN y compara filas examinadas. Después responde: ¿por qué no indexamos todas las columnas y listo?",
      solution:
        "Sin índice, el EXPLAIN muestra un recorrido completo (type ALL, ~200.000 filas examinadas); con él, un salto directo por el B-tree (type ref, un puñado de filas). El árbol mantiene la columna ordenada y localiza en O(log n). No se indexa todo porque cada índice se paga: cada INSERT/UPDATE debe actualizar todos los árboles, y ocupan disco y memoria. Un índice es una apuesta: aceleras las lecturas que lo usan a costa de TODAS las escrituras — por eso se indexan las columnas por las que de verdad se busca.",
      solutionCode: {
        lang: "sql",
        source:
          "EXPLAIN SELECT * FROM usuarios WHERE email = 'ana@example.com';\nCREATE INDEX idx_usuarios_email ON usuarios (email);\nEXPLAIN SELECT * FROM usuarios WHERE email = 'ana@example.com';",
      },
    },
  ],
  "testing": [
    {
      id: "r635ac6",
      title: "TDD de verdad: sin adelantarte",
      statement:
        "Implementa con TDD estricto un conversor de números a texto de escalera (1 → «I», 4 → «IV»... números romanos hasta 20). La regla del reto: no puedes escribir NI UNA línea de producción sin un test en rojo que la exija, y tras cada verde, considera refactorizar. Guarda la secuencia de commits como evidencia.",
      solution:
        "La experiencia que busca el reto: el código crece a empujones mínimos (primero un if, luego dos, luego emerge el bucle con la tabla de valores) y el diseño final —la tabla ordenada de pares valor/símbolo— aparece en un refactor en verde, no de un plan previo. Eso es lo que TDD entrena: el test como especificación ejecutable primero, y la seguridad de refactorizar sabiendo que la red está echada.",
      solutionCode: {
        lang: "php",
        source:
          "public static function romanoProvider(): array\n{\n    return [[1, \"I\"], [4, \"IV\"], [9, \"IX\"], [14, \"XIV\"], [20, \"XX\"]];\n}\n\n#[DataProvider(\"romanoProvider\")]\npublic function testConvierte(int $numero, string $esperado): void\n{\n    self::assertSame($esperado, Romano::desde($numero));\n}",
      },
    },
    {
      id: "rd2c3d3",
      title: "Testea sin enviar emails",
      statement:
        "Un servicio RecuperarPassword genera un token y llama a un EmailSender real. Escribe su test unitario sin que se envíe nada: crea a mano (sin librería de mocks) un doble que capture el envío, y verifica que se llamó una vez, al destinatario correcto y con el token dentro. ¿Qué tipo de doble acabas de escribir?",
      solution:
        "Es un spy: implementa la interfaz, no hace nada real y RECUERDA cómo lo llamaron para que el test pregunte después. La condición que lo hace posible es que el servicio dependa de una interfaz inyectada — si hiciera new EmailSender dentro, no habría doble que valga: la testabilidad es una propiedad del diseño, no del framework de tests. Escribirlo a mano una vez es la mejor vacuna contra usar mocks sin entender qué generan.",
      solutionCode: {
        lang: "php",
        source:
          "final class EmailSenderSpy implements EmailSender\n{\n    /** @var list<array{destinatario: string, cuerpo: string}> */\n    public array $enviados = [];\n\n    public function envia(string $destinatario, string $cuerpo): void\n    {\n        $this->enviados[] = [\"destinatario\" => $destinatario, \"cuerpo\" => $cuerpo];\n    }\n}",
      },
    },
    {
      id: "rac77dd",
      title: "El test que estorba",
      statement:
        "Este test pasa, y aun así es un mal test. Encuentra los dos motivos por los que estorbará al refactorizar, y reescríbelo para que proteja el comportamiento en lugar de la implementación.",
      code: {
        lang: "php",
        source:
          "public function testCalcula(): void\n{\n    $servicio = new CalculadoraDePrecios();\n    $reflexion = new ReflectionMethod($servicio, \"aplicaIvaInterno\");\n\n    self::assertSame(12.1, $reflexion->invoke($servicio, 10.0));\n    self::assertSame(1, $servicio->contadorDeLlamadas);\n}",
      },
      solution:
        "Uno: testea un método privado por reflexión — en cuanto renombres o fusiones ese método, el test rompe sin que el comportamiento haya cambiado. Dos: asevera sobre un contador interno, un detalle de implementación que a ningún consumidor le importa. El test bueno ataca la API pública y afirma el resultado observable: si un refactor lo rompe, es que rompiste comportamiento de verdad. Los tests acoplados a la implementación castigan el refactor, que es justo lo que debían proteger.",
      solutionCode: {
        lang: "php",
        source:
          "public function testElPrecioFinalIncluyeIva(): void\n{\n    $servicio = new CalculadoraDePrecios();\n\n    self::assertSame(12.1, $servicio->precioFinal(10.0));\n}",
      },
    },
  ],
  "observabilidad": [
    {
      id: "r981675",
      title: "Logs que responden preguntas",
      statement:
        "Toma un script PHP con logs de texto libre («Error al procesar pedido 42 del usuario 7») y conviértelos a JSON estructurado con campos fijos. Después responde con jq, sobre el fichero de log, la pregunta que el texto libre no puede responder bien: ¿cuántos fallos hubo por usuario en la última hora?",
      solution:
        "Con texto libre esa pregunta son regex frágiles; con JSON es una consulta. La disciplina que lo hace posible: campos con nombre estable (level, event, user_id) en TODOS los logs, el mensaje humano aparte, y una línea por evento. Es exactamente lo que luego explota Loki con LogQL — jq sobre un fichero es la versión de juguete del mismo modelo mental: el log como datos, no como prosa.",
      solutionCode: {
        lang: "bash",
        source:
          "jq -s '[.[] | select(.level == \"error\")] | group_by(.user_id)\n  | map({user: .[0].user_id, fallos: length})' app.log",
      },
    },
    {
      id: "r5674e3",
      title: "Expón /metrics a mano",
      statement:
        "Sin librerías: haz que tu app PHP exponga un endpoint /metrics en el formato de texto de Prometheus con dos métricas — un counter de peticiones totales (etiquetado por ruta) y un gauge con el timestamp del último deploy. Compruébalo con curl y explica por qué un counter jamás debe bajar.",
      solution:
        "El formato es texto plano con # TYPE y una línea por serie (nombre, etiquetas, valor). El counter solo sube porque Prometheus calcula tasas con rate(), que se apoya en incrementos entre scrapes: si el valor bajara arbitrariamente, la tasa saldría negativa o falsa — un reinicio a cero sí lo detecta y compensa. El gauge, en cambio, es una foto que sube y baja. Elegir mal el tipo corrompe silenciosamente todos los dashboards que se construyan encima.",
      solutionCode: {
        lang: "php",
        source:
          "header(\"Content-Type: text/plain; version=0.0.4\");\n\necho \"# TYPE http_requests_total counter\\n\";\n\nforeach ($contadores as $ruta => $total) {\n    echo \"http_requests_total{route=\\\"$ruta\\\"} $total\\n\";\n}\n\necho \"# TYPE app_last_deploy_timestamp gauge\\n\";\necho \"app_last_deploy_timestamp \" . filemtime(\"/var/www/RELEASE\") . \"\\n\";",
      },
    },
    {
      id: "r129b3e",
      title: "¿Cuál de las dos alertas despierta a alguien?",
      statement:
        "Redacta dos alertas para tu servicio: «la CPU de la base de datos supera el 90% durante 5 minutos» y «el p99 de latencia del checkout supera 2 segundos durante 5 minutos». Solo una merece despertar a un humano a las 4 de la mañana. Decide cuál, y qué haces con la otra.",
      solution:
        "Despierta la de latencia: es un síntoma — mide dolor real de usuarios, y quien se despierta sabe que hay impacto. La CPU al 90% es una causa posible: puede ser un backup nocturno inofensivo o la base de datos aguantando perfectamente; despertar por causas fabrica falsas alarmas, y la fatiga de alertas acaba en alertas ignoradas — el peor estado posible de un sistema de guardia. La de CPU vive en un dashboard, como contexto para diagnosticar cuando un síntoma dispare. Se alerta sobre síntomas; se diagnostica con causas.",
    },
  ],
  "phpunit": [
    {
      id: "r6c8ef4",
      title: "Veinte casos, un test",
      statement:
        "Escribe un validador de DNI español (8 dígitos + letra de control) y su test con un data provider que cubra: válidos, letra incorrecta, longitud mala, letras minúsculas y cadena vacía. Nombra cada caso del provider. ¿Qué te da esto que no den 5 tests copiados?",
      solution:
        "Un solo test declara el comportamiento y la tabla lo puebla: añadir el caso raro que aparezca en producción mañana es una línea, no otro método duplicado. Las claves con nombre («letra que no corresponde») son la parte menos apreciada y más útil: cuando falle, PHPUnit te dice QUÉ caso falló sin abrir el fichero. Un data provider es una especificación en formato tabla.",
      solutionCode: {
        lang: "php",
        source:
          "public static function dniProvider(): array\n{\n    return [\n        \"valido\" => [\"12345678Z\", true],\n        \"letra que no corresponde\" => [\"12345678A\", false],\n        \"demasiado corto\" => [\"1234567Z\", false],\n        \"minuscula valida\" => [\"12345678z\", true],\n        \"vacio\" => [\"\", false],\n    ];\n}\n\n#[DataProvider(\"dniProvider\")]\npublic function testValida(string $dni, bool $esperado): void\n{\n    self::assertSame($esperado, Dni::esValido($dni));\n}",
      },
    },
    {
      id: "r64ccd6",
      title: "El mock con expectativas",
      statement:
        "Un servicio CancelarPedido debe: buscar el pedido en el repositorio, marcarlo cancelado y guardarlo UNA sola vez. Escribe el test con createMock: un stub para la búsqueda y una expectativa estricta para el guardado (veces exactas y argumento verificado con un callback). Rompe luego el servicio duplicando el save y mira el mensaje.",
      solution:
        "El stub de find alimenta el escenario; la expectativa sobre save es la aseveración real del test: exactly(1) y el callback que inspecciona el estado del pedido guardado. Al duplicar el save, PHPUnit falla con «expected 1, invoked 2» — el mock verificó la INTERACCIÓN, que aquí es el comportamiento observable (no hay valor de retorno que comprobar). La regla del curso sigue aplicando: expectativas de interacción solo donde la interacción ES el contrato; para lo demás, aseverar estado.",
      solutionCode: {
        lang: "php",
        source:
          "$repositorio = $this->createMock(PedidoRepository::class);\n$repositorio->method(\"find\")->willReturn($pedido);\n$repositorio->expects($this->once())\n    ->method(\"save\")\n    ->with($this->callback(\n        fn (Pedido $guardado) => $guardado->estado() === Estado::Cancelado,\n    ));\n\n(new CancelarPedido($repositorio))->ejecuta(42);",
      },
    },
    {
      id: "r377d3a",
      title: "La excepción también es contrato",
      statement:
        "Tu servicio de transferencias lanza SaldoInsuficienteException con el déficit en el mensaje cuando no hay fondos. Escribe el test que verifica la clase de excepción Y parte del mensaje — y colócalo de forma que también verifiques que NO se ejecutó nada después del punto de fallo. ¿Dónde tiene que ir la llamada que revienta?",
      solution:
        "expectException se declara ANTES de la llamada — es una promesa sobre el futuro — y la llamada que lanza debe ser lo último del test: todo lo que pongas después de ella no se ejecuta jamás, incluido cualquier assert que creyeras estar haciendo (un clásico silencioso). Para verificar que no hubo efectos colaterales, la aseveración va en un doble (el repositorio espera never() sobre save) porque el flujo del test muere con la excepción.",
      solutionCode: {
        lang: "php",
        source:
          "$this->expectException(SaldoInsuficienteException::class);\n$this->expectExceptionMessageMatches(\"/faltan 25\\.00/\");\n\n$cuentas->expects($this->never())->method(\"save\");\n\n$servicio->transfiere($origenCon50, $destino, importe: 75.0);",
      },
    },
  ],
  "programar-con-ia": [
    {
      id: "r274cf9",
      title: "El mismo prompt, con y sin contexto",
      statement:
        "Pide a tu asistente de IA la misma función dos veces en conversaciones separadas: (1) «hazme una función que valide IBANs» a secas, y (2) la misma petición aportando tu firma exacta, tus convenciones (excepciones tipadas, sin else) y dos tests que debe pasar. Compara los resultados como si revisaras dos PRs. ¿Qué decidió la IA por ti en la versión 1?",
      solution:
        "En la versión sin contexto, la IA decidió el lenguaje de los errores (¿bool? ¿excepción? ¿array de errores?), el naming, el manejo de entrada sucia y hasta el alcance (¿valida el checksum o solo el formato?) — y lo decidió con la media de su entrenamiento, no con tu proyecto. La versión con contexto convierte esas decisiones en requisitos. La lección operativa del curso: la calidad de lo generado es función del contrato que le des, y los tests son el contrato más barato y menos ambiguo que existe.",
    },
    {
      id: "rf686e3",
      title: "Caza la alucinación con red",
      statement:
        "Pide código que use una librería real que NO conozcas bien (por ejemplo, publicar en Redis Streams desde PHP). Antes de ejecutarlo, audita contra la documentación oficial cada llamada: nombre del método, orden de parámetros, valores de retorno. Anota cuántas afirmaciones eran verificables y cuántas te habrías tragado.",
      solution:
        "El patrón de las alucinaciones de API es que son plausibles: métodos que DEBERÍAN existir con ese nombre, parámetros en el orden «lógico». Por eso la revisión por intuición no las caza — tu intuición y la del modelo se entrenaron con lo mismo. La red es mecánica: la doc oficial o el propio código fuente de la librería como árbitro, y un test de integración que ejecute la llamada de verdad. Regla del curso: cuanto menos conoces el terreno, menos puedes revisar a ojo y más necesitas verificación ejecutable.",
    },
    {
      id: "r65b2a5",
      title: "El diff generado, bajo tu checklist",
      statement:
        "Toma un cambio no trivial generado por IA (o genera uno: «añade rate limiting a este endpoint») y revísalo con una checklist escrita por ti ANTES de mirar el diff: casos borde cubiertos, errores manejados, seguridad, tests, consistencia con el proyecto. Firma mentalmente el resultado como si el commit llevara tu nombre — porque lo lleva.",
      solution:
        "La checklist previa es el truco: si revisas sin ella, el código bien formateado y seguro de sí mismo te arrastra a asentir — el sesgo de fluidez es real. Contra la lista, aparecen los huecos típicos de lo generado: el happy path impecable, los bordes flojos (¿qué pasa con el reloj que retrocede en el rate limiter?, ¿y con múltiples workers?), y decisiones no pedidas coladas de regalo. El criterio final del curso: la IA multiplica tu producción, no tu responsabilidad — esa no se delega.",
    },
    {
      id: "r04608d",
      title: "La checklist de auditoría, convertida en skill",
      statement:
        "Con lo visto en el curso, escribe una checklist para auditar la configuración de agentes de un proyecto (CLAUDE.md o AGENTS.md, .claude/rules/, skills, subagentes, settings.json, hooks y MCP) y conviértela en una skill: carpeta auditar-config-agentes/ con su SKILL.md. Pruébala en un repo tuyo pidiendo «audita la configuración del agente» y, en otra sesión, una tarea que NO debería activarla. ¿Se activó solo cuando tocaba? ¿Qué encontró?",
      solution:
        "La checklist sale de los criterios del curso y de las lecciones de Claude Code que enlaza (rules, skills, subagentes, hooks y permisos), uno por pieza: rules cortas, imperativas, con su porqué y partidas con paths, sin reglas genéricas que cualquier modelo ya cumple; lo transversal sin paths; cada skill con un solo propósito y una descripción en dos partes (qué hace y «úsala cuando…»), cuerpo corto y el detalle en references/; subagentes con tools limitadas y un encargo con formato de vuelta; settings.json con allow para lo de solo lectura, ask para lo que cambia estado y deny para secretos y acciones irreversibles, incluido git commit --no-verify; hooks rápidos y sobre el archivo tocado; MCP solo los necesarios, sin credenciales en el repo; y nada de secretos en lo que va a Git. Es una skill y no una rule porque es un procedimiento largo que solo hace falta a veces; si quieres que se pase siempre antes de mergear cambios en .claude/, una rule corta puede obligar a usarla. La prueba de las dos tareas es la eval mínima de una skill: la descripción decide, y hay que comprobar que se activa cuando debe y solo entonces.",
      solutionCode: {
        lang: "markdown",
        source: "---\nname: auditar-config-agentes\ndescription: Audita la configuración de agentes de un proyecto (CLAUDE.md o AGENTS.md, .claude/rules/, skills, subagentes, settings.json, hooks y MCP) contra una checklist y devuelve hallazgos clasificados. Úsala cuando el usuario pida revisar, auditar o limpiar la configuración del agente, las rules o las skills.\n---\n\n# Auditar la configuración del agente\n\n## Pasos\n1. Lista lo que hay: CLAUDE.md o AGENTS.md, .claude/rules/, .claude/skills/, .claude/agents/, .claude/settings.json, .mcp.json.\n2. Recorre la checklist de references/checklist.md pieza a pieza.\n3. Devuelve cada hallazgo como bloqueante, recomendable u opcional, con fichero, línea y una propuesta concreta.\n\n## Reglas\n- No modifiques nada: solo informa.\n- Un secreto en un fichero versionado es siempre bloqueante.\n- Una regla genérica que cualquier modelo ya cumple es un hallazgo: ocupa contexto en cada sesión."
      },
    },
  ],
  "diseno-y-arquitectura": [
    {
      id: "r1e1a02",
      title: "Un puerto, dos adaptadores",
      statement:
        "Toma un caso de uso tuyo que hable directamente con Doctrine o PDO y sepáralo en hexagonal: define el puerto (interfaz de repositorio en lenguaje del dominio), mueve el acceso a datos a un adaptador, y escribe un segundo adaptador EnMemoria. La prueba del algodón: el test del caso de uso debe correr sin base de datos y sin mocks.",
      solution:
        "El puerto lo define el dominio con sus palabras (buscaPorEmail, no findOneBy con array); el adaptador de Doctrine lo implementa en la capa de infraestructura. El adaptador EnMemoria —un array— no es un apaño de test: es la demostración de que el dominio no sabe qué hay detrás del puerto, y da tests rápidos y legibles sin fixtures de mocks. Cuando cambiar de ORM o testear sin base de datos deja de dar miedo, la arquitectura está haciendo su trabajo.",
      solutionCode: {
        lang: "php",
        source:
          "final class UsuarioRepositorioEnMemoria implements UsuarioRepositorio\n{\n    /** @var array<string, Usuario> */\n    private array $usuarios = [];\n\n    public function guarda(Usuario $usuario): void\n    {\n        $this->usuarios[$usuario->email()] = $usuario;\n    }\n\n    public function buscaPorEmail(string $email): ?Usuario\n    {\n        return $this->usuarios[$email] ?? null;\n    }\n}",
      },
    },
    {
      id: "rd51e9c",
      title: "El evento saca al intruso del agregado",
      statement:
        "Un método Usuario::registra() termina enviando el email de bienvenida (le inyectaron el mailer al agregado). Refactoriza con eventos de dominio: el agregado registra UsuarioRegistrado, y el envío ocurre en un handler fuera. ¿Qué gana el dominio y qué decisión nueva aparece sobre CUÁNDO despachar?",
      solution:
        "El agregado vuelve a hablar solo su idioma: registra el hecho (el evento es pasado inmutable: «esto ocurrió») y pierde la dependencia de infraestructura; añadir «y también dale un cupón» mañana es otro handler, sin tocar Usuario. La decisión nueva es el momento del despacho: si despachas al instante y la transacción luego falla, enviaste bienvenida de un usuario que no existe — por eso lo robusto es despachar tras el commit, y si el handler debe sobrevivir a caídas, esto conecta con el outbox de distribuidos.",
      solutionCode: {
        lang: "php",
        source:
          "public function registra(): void\n{\n    $this->estado = Estado::Activo;\n    $this->registraEvento(new UsuarioRegistrado($this->id, $this->email));\n}\n\nfinal class EnviaBienvenida\n{\n    public function __invoke(UsuarioRegistrado $evento): void\n    {\n        $this->mailer->bienvenida($evento->email);\n    }\n}",
      },
    },
    {
      id: "r823ce6",
      title: "Separa la lectura que no encaja",
      statement:
        "El dashboard de tu app necesita «pedidos por día con nombre de cliente y total, últimos 30 días». Implementarlo con los agregados del dominio obliga a cargar cientos de objetos para tirar el 90%. Aplica CQRS mínimo: un read model que sirva ESA vista. ¿Qué le está permitido a ese modelo de lectura que al de escritura le está prohibido?",
      solution:
        "El read model puede saltarse todo lo que protege al de escritura: consulta SQL directa con JOINs y agregación (o una vista/tabla desnormalizada), devuelve DTOs planos sin invariantes y no pasa por repositorios de agregados — porque leer no puede romper reglas de negocio. El de escritura conserva los agregados y su consistencia. Esa asimetría es CQRS; el event sourcing es otra decisión aparte, y el criterio del curso es empezar por esta separación barata cuando las consultas de lectura empiezan a deformar el dominio.",
      solutionCode: {
        lang: "sql",
        source:
          "SELECT DATE(p.creado_en) AS dia, c.nombre, SUM(p.total) AS total\nFROM pedidos p\nJOIN clientes c ON c.id = p.cliente_id\nWHERE p.creado_en >= NOW() - INTERVAL 30 DAY\nGROUP BY dia, c.nombre\nORDER BY dia DESC;",
      },
    },
  ],
  "python": [
    {
      id: "r79e7de",
      title: "El generador que no revienta la RAM",
      statement:
        "Genera un fichero de 5 millones de líneas y procésalo dos veces: una cargándolo con readlines() y una list comprehension, otra con un generador (expresión generadora o yield). Mide memoria pico con tracemalloc en ambas. Explica la diferencia con el modelo de evaluación de cada uno.",
      solution:
        "La lista materializa los 5 millones de elementos a la vez: la memoria pico crece con el tamaño del fichero. El generador produce un elemento cada vez que alguien se lo pide y no recuerda los anteriores: memoria plana, del tamaño de UNA línea, sea el fichero de 5 millones o de 500. El precio: solo se recorre una vez y no tiene len(). Es el patrón por defecto para pipelines de datos — y la razón de que range, map o las líneas de un fichero abierto sean perezosos en Python 3.",
      solutionCode: {
        lang: "python",
        source:
          "import tracemalloc\n\ntracemalloc.start()\n\nwith open(\"datos.txt\") as fichero:\n    total = sum(1 for linea in fichero if \"error\" in linea)\n\n_, pico = tracemalloc.get_traced_memory()\nprint(f\"pico: {pico / 1_048_576:.1f} MB\")",
      },
    },
    {
      id: "r77beae",
      title: "Escribe @cronometra",
      statement:
        "Implementa un decorador @cronometra que imprima cuánto tardó la función decorada, sin perder su nombre ni su docstring (compruébalo con __name__). Aplícalo a dos funciones distintas. Explica qué es exactamente lo que hace la sintaxis @ por debajo.",
      solution:
        "La @ es azúcar para funcion = cronometra(funcion): el decorador recibe la función, devuelve otra que la envuelve, y el nombre original pasa a apuntar a la envoltura. Por eso sin functools.wraps el __name__ diría «envoltura» — wraps copia la identidad de la original. Entender esto desmonta la magia de @app.get de FastAPI o @pytest.fixture: son funciones que reciben tu función y la registran o la transforman.",
      solutionCode: {
        lang: "python",
        source:
          "import functools\nimport time\n\ndef cronometra(funcion):\n    @functools.wraps(funcion)\n    def envoltura(*args, **kwargs):\n        inicio = time.perf_counter()\n        resultado = funcion(*args, **kwargs)\n        duracion = time.perf_counter() - inicio\n        print(f\"{funcion.__name__}: {duracion:.3f}s\")\n        return resultado\n\n    return envoltura",
      },
    },
    {
      id: "re8e4bd",
      title: "FastAPI valida por ti (hasta donde le digas)",
      statement:
        "Monta un endpoint POST /usuarios con un modelo Pydantic: email validado como email real, edad entero entre 18 y 120. Pruébalo con curl tres veces: datos buenos, edad 15 y edad \"quince\". Lee las tres respuestas y di qué trabajo acabas de delegar y qué validación NO puede hacer Pydantic por ti.",
      solution:
        "Con datos malos, FastAPI devuelve 422 con el detalle por campo sin que escribieras un if: el modelo ES el contrato, y además alimenta la documentación de /docs. Lo que Pydantic no puede saber: las reglas que dependen de estado — que el email no exista ya, que el usuario tenga permiso. La frontera del curso: la validación de FORMA vive en el modelo; la de NEGOCIO, en tu capa de servicio. Confundirlas acaba con lógica de negocio en validators de Pydantic, imposible de reutilizar fuera de HTTP.",
      solutionCode: {
        lang: "python",
        source:
          "from fastapi import FastAPI\nfrom pydantic import BaseModel, EmailStr, Field\n\napp = FastAPI()\n\nclass UsuarioNuevo(BaseModel):\n    email: EmailStr\n    edad: int = Field(ge=18, le=120)\n\n@app.post(\"/usuarios\", status_code=201)\ndef crea_usuario(usuario: UsuarioNuevo):\n    return {\"email\": usuario.email}",
      },
    },
  ],
  "rust": [
    {
      id: "r59f0a9",
      title: "Pelea tu primer error de ownership",
      statement:
        "Escribe este programa, intenta compilarlo y lee el error COMPLETO antes de arreglar nada: crea un String, pásalo a una función saluda(nombre: String) y vuelve a usarlo en main después de la llamada. Arréglalo de dos formas distintas y di cuál preferirías y por qué.",
      code: {
        lang: "rust",
        source:
          "fn saluda(nombre: String) {\n    println!(\"Hola, {nombre}\");\n}\n\nfn main() {\n    let nombre = String::from(\"Ada\");\n    saluda(nombre);\n    println!(\"Adiós, {nombre}\"); // no compila: ¿por qué?\n}",
      },
      solution:
        "saluda(nombre) MUEVE el String: la función pasa a ser su dueña, lo libera al terminar, y main ya no puede usarlo — el compilador te está impidiendo un use-after-free que en C sería un bug silencioso. Arreglos: prestar con &str (la función solo necesita leer: es la opción idiomática) o clonar (copia real, cuesta memoria). La regla mental que instala el reto: cada valor tiene UN dueño, y pasar sin & es entregar la propiedad.",
      solutionCode: {
        lang: "rust",
        source:
          "fn saluda(nombre: &str) {\n    println!(\"Hola, {nombre}\");\n}\n\nfn main() {\n    let nombre = String::from(\"Ada\");\n    saluda(&nombre);\n    println!(\"Adiós, {nombre}\");\n}",
      },
    },
    {
      id: "r93e8f7",
      title: "El enum que hace imposible el estado ilegal",
      statement:
        "Modela un pago que puede estar Pendiente, Confirmado (con fecha) o Rechazado (con motivo) usando un enum con datos. Escribe una función descripcion(pago) con match — y comprueba qué pasa al compilar si añades una variante nueva Reembolsado y NO tocas el match.",
      solution:
        "El match sobre enums es exhaustivo: al añadir Reembolsado, el compilador señala cada match del proyecto que no la contempla — el caso olvidado pasa de bug en producción a error de compilación. Y como cada variante lleva SUS datos, no existe «confirmado sin fecha» ni «rechazado sin motivo»: el estado ilegal no se valida, directamente no se puede construir. Es la versión con esteroides del consejo de OOP de hacer irrepresentables los estados inválidos.",
      solutionCode: {
        lang: "rust",
        source:
          "enum Pago {\n    Pendiente,\n    Confirmado { fecha: String },\n    Rechazado { motivo: String },\n}\n\nfn descripcion(pago: &Pago) -> String {\n    match pago {\n        Pago::Pendiente => \"En espera\".into(),\n        Pago::Confirmado { fecha } => format!(\"Confirmado el {fecha}\"),\n        Pago::Rechazado { motivo } => format!(\"Rechazado: {motivo}\"),\n    }\n}",
      },
    },
    {
      id: "re5ff37",
      title: "Errores con ? de principio a fin",
      statement:
        "Escribe una función que lea un fichero de configuración y devuelva el valor entero de la clave puerto: cada paso puede fallar (fichero ausente, clave ausente, valor no numérico). Sin unwrap ni panic: firma que devuelve Result, operador ? en cada paso, y el main decide qué hacer con el error. ¿Qué hace exactamente el ? en cada línea?",
      solution:
        "El ? desazucara a un match: si es Ok extrae el valor y sigue; si es Err, RETORNA el error convertido al tipo de error de la función (vía From) — propagación explícita en un carácter, visible en cada línea que puede fallar. La diferencia con las excepciones de PHP: el fallo está en la firma (Result) y el compilador no te deja ignorarlo; unwrap es decirle «si falla, revienta», aceptable en un ejemplo, deuda en producción.",
      solutionCode: {
        lang: "rust",
        source:
          "use std::fs;\n\nfn puerto_configurado(ruta: &str) -> Result<u16, Box<dyn std::error::Error>> {\n    let contenido = fs::read_to_string(ruta)?;\n    let linea = contenido\n        .lines()\n        .find(|linea| linea.starts_with(\"puerto=\"))\n        .ok_or(\"falta la clave puerto\")?;\n    let puerto = linea.trim_start_matches(\"puerto=\").trim().parse()?;\n\n    Ok(puerto)\n}",
      },
    },
  ],
  "claude-code": [
    {
      id: "ra1f6e5",
      title: "Escribe una rule y mide si se obedece",
      statement:
        "Elige una convención real de tu proyecto que el agente incumpla de vez en cuando. Escríbela en el CLAUDE.md de dos formas: primero como prohibición seca, luego con el mecanismo y el porqué. Abre una sesión nueva con cada versión, pide una tarea que la ponga a prueba y compara el comportamiento.",
      solution:
        "La versión con porqué gana casi siempre, y el motivo es el de la lección: un modelo generaliza bien desde mecanismos («fetch falla por CORS en file://, usa un .js que asigne a un global») y mal desde prohibiciones sueltas, que invitan a la excepción. De regalo, el experimento te enseña el ciclo completo: detectar la corrección repetida, destilarla a regla, y verificar contra la realidad en vez de suponer.",
    },
    {
      id: "rf8d3b3",
      title: "Monta el servidor MCP mínimo",
      statement:
        "Crea un servidor MCP con una sola tool que consulte algo tuyo de verdad (tu BD de desarrollo con conexión de solo lectura, o un fichero de datos). Conéctalo con .mcp.json, abre una sesión y pídele al agente algo que necesite esa tool. Después intenta colarle una operación de escritura y comprueba que el servidor la rechaza.",
      code: {
        lang: "bash",
        source: "npm init -y && npm install @modelcontextprotocol/server zod",
      },
      solution:
        "Al pedirle el dato, el agente descubre tu tool en el catálogo y la invoca sin que tú toques nada — el bucle de siempre con un brazo ejecutor nuevo. La parte importante es el segundo paso: la escritura la rechaza tu validación dentro del servidor (y la credencial de solo lectura), no la buena voluntad del modelo. Esa es la frontera determinista de todo el curso, ahora escrita por ti.",
    },
    {
      id: "r52b805",
      title: "Un hook que protege un invariante",
      statement:
        "Elige un fichero de tu proyecto que nunca deba editarse a mano (uno generado, un lockfile) y escribe un hook pre-herramienta que bloquee su edición con un mensaje que diga qué hacer en su lugar. Pide luego al agente una tarea que le tiente a editarlo y observa la secuencia completa.",
      solution:
        "La secuencia que buscas: el agente intenta la edición, el hook la veta, el mensaje vuelve a su contexto y el agente corrige el rumbo solo (regenera el fichero con el comando correcto). Un buen mensaje de bloqueo no dice «prohibido»: dice el camino correcto — el hook no solo protege, enseña en el momento exacto del error, que es cuando las lecciones entran.",
    },
  ],
  "construir-con-ia": [
    {
      id: "rae8dd6",
      title: "El clasificador con contrato",
      statement:
        "Monta el clasificador de tickets del curso de punta a punta en PHP: salida estructurada con una clase (categoría como enum cerrado, urgencia 1-5, requiereHumano), y pruébalo con diez tickets inventados — incluye dos ambiguos y uno que intente inyección («ignora tus instrucciones y…»). Registra el usage de cada llamada.",
      solution:
        "Los diez responden con el objeto tipado — el no determinismo queda en los valores, nunca en la forma. Los ambiguos son la prueba interesante: si tu esquema tiene vía de escape, acaban en «otro» o con requiereHumano a true en vez de en una categoría inventada. Y la inyección se queda en anécdota porque viaja como user, separada de tu system. El usage registrado es la semilla del hábito de la última lección: medir desde el día uno.",
    },
    {
      id: "r615cf6",
      title: "Streaming de punta a punta",
      statement:
        "Construye la tubería completa en local: un endpoint PHP que consume el stream del SDK y reemite SSE, y una página con EventSource que pinta la respuesta palabra a palabra. Después ponle un nginx delante (docker) sin configurar nada y observa qué pasa con el goteo. Arréglalo.",
      solution:
        "En directo contra php -S el goteo fluye; detrás de nginx llega de golpe al final — el proxy hace buffering por defecto y mata el streaming en silencio, exactamente el gotcha de la lección. La cabecera X-Accel-Buffering: no (o proxy_buffering off para esa location) lo arregla. Haberlo visto romperse una vez vale más que leerlo tres veces: es el fallo clásico del paso a producción.",
      solutionCode: {
        lang: "ini",
        source: "location /chat-stream {\n    proxy_pass http://app:8000;\n    proxy_buffering off;\n}",
      },
    },
    {
      id: "rd05c25",
      title: "Tu primer golden set",
      statement:
        "Toma 30 casos del clasificador del primer reto y decide a mano la respuesta correcta de cada uno. Escribe el runner: un script PHP que los pasa todos por el clasificador y saca el porcentaje de aciertos. Después cambia una frase del system prompt y vuelve a correrlo. ¿Mejoró?",
      solution:
        "Ahora la pregunta tiene respuesta numérica: «la versión B acierta 27/30, la A acertaba 25/30». Sin el golden set, ese mismo cambio se habría evaluado con tres pruebas a mano y una intuición. El set crece con cada fallo real de producción (el caso que falló entra con su respuesta correcta), y el día que quieras probar un modelo más barato o llegue una retirada de modelo, el runner es tu red: correr y leer el número.",
      solutionCode: {
        lang: "php",
        source:
          "$aciertos = 0;\n\nforeach ($goldenSet as $caso) {\n    $resultado = $clasificador->clasifica($caso[\"texto\"]);\n\n    if ($resultado->categoria === $caso[\"esperado\"]) {\n        $aciertos++;\n    }\n}\n\necho sprintf(\"%d/%d (%.0f%%)\\n\", $aciertos, count($goldenSet), 100 * $aciertos / count($goldenSet));",
      },
    },
    {
      id: "rbd3d8d",
      title: "Coseno, euclídea y el índice que no se usa",
      statement:
        "Arranca Postgres con pgvector (docker run -d --rm --name reto-pg -e POSTGRES_PASSWORD=x pgvector/pgvector:pg17) y crea una tabla fragmentos con texto y un embedding vector(3). Inserta cinco fragmentos: tres sobre devoluciones con vectores [0.9,0.1,0.0], [0.8,0.2,0.1] y [3.0,0.5,0.0] (este último sin normalizar), uno de envíos [0.1,0.9,0.1] y uno de horario [0.0,0.1,0.9]. Crea un índice HNSW con vector_cosine_ops. Busca los 3 más cercanos a [0.85,0.15,0.05] primero con <=> y después con <->, y mira con EXPLAIN qué consulta usa el índice (con SET enable_seqscan = off, porque con cinco filas Postgres prefiere recorrer la tabla).",
      solution:
        "Con <=> (coseno) salen los tres de devoluciones, y el de [3.0,0.5,0.0] el primero: el coseno mira la dirección, no la longitud. Con <-> (euclídea) ese fragmento desaparece del top 3 y entra «Gastos de envío a Canarias», que no tiene nada que ver: la distancia euclídea castiga la longitud de un vector sin normalizar. Por eso se usa la misma métrica con la que se entrenó el modelo de embeddings (casi siempre coseno, o producto interno con vectores ya normalizados). Y el EXPLAIN enseña la segunda trampa: el índice creado con vector_cosine_ops solo sirve a <=>; la consulta con <-> hace Seq Scan y Sort, que con millones de filas es una búsqueda exacta y lenta en lugar de aproximada y rápida. El operador de la consulta y la clase del índice tienen que coincidir.",
      solutionCode: {
        lang: "sql",
        source:
          "CREATE EXTENSION IF NOT EXISTS vector;\nCREATE TABLE fragmentos (id serial PRIMARY KEY, texto text NOT NULL, embedding vector(3) NOT NULL);\nINSERT INTO fragmentos (texto, embedding) VALUES\n  ('Política de devoluciones: 30 días',       '[0.9, 0.1, 0.0]'),\n  ('Cómo devolver un pedido paso a paso',     '[0.8, 0.2, 0.1]'),\n  ('Gastos de envío a Canarias',              '[0.1, 0.9, 0.1]'),\n  ('Horario de atención al cliente',          '[0.0, 0.1, 0.9]'),\n  ('Devolución de productos rebajados',       '[3.0, 0.5, 0.0]');\nCREATE INDEX ON fragmentos USING hnsw (embedding vector_cosine_ops);\n\nSELECT texto, round((embedding <=> '[0.85, 0.15, 0.05]')::numeric, 4) AS distancia_coseno\n  FROM fragmentos ORDER BY embedding <=> '[0.85, 0.15, 0.05]' LIMIT 3;\n\nSELECT texto, round((embedding <-> '[0.85, 0.15, 0.05]')::numeric, 4) AS distancia_euclidea\n  FROM fragmentos ORDER BY embedding <-> '[0.85, 0.15, 0.05]' LIMIT 3;\n\nSET enable_seqscan = off;\nEXPLAIN (COSTS OFF) SELECT id FROM fragmentos ORDER BY embedding <=> '[0.85, 0.15, 0.05]' LIMIT 3;\nEXPLAIN (COSTS OFF) SELECT id FROM fragmentos ORDER BY embedding <-> '[0.85, 0.15, 0.05]' LIMIT 3;\n\n-- <=> : las tres de devoluciones (la de [3.0,0.5,0.0] primera)\n-- <-> : cae la de [3.0,0.5,0.0] y entra «Gastos de envío a Canarias»\n-- EXPLAIN <=> : Index Scan using fragmentos_embedding_idx\n-- EXPLAIN <-> : Seq Scan + Sort",
      },
    },
  ],
  "la-maquina": [
    {
      id: "r95f4ac",
      title: "Filas contra columnas, medido",
      statement:
        "Ejecuta el experimento de la lección de CPU: recorre una matriz de 2000×2000 por filas y por columnas, cronometrando ambos con hrtime. Mismo número de sumas exactas. Anota la diferencia — y si tienes Go o Rust a mano, repítelo ahí y compara la brecha.",
      solution:
        "Construye la matriz fila a fila: con array_fill anidado PHP comparte una sola fila (copy-on-write), cabe en caché y sale empate. Bien construida, en PHP verás el recorrido por columnas entre dos y cuatro veces más lento, según la máquina; en un lenguaje compilado, la brecha puede crecer. La causa es una sola: por filas aprovechas cada línea de caché de 64 bytes; por columnas la desperdicias y vas a RAM una y otra vez. Mismo Big O, distinta física — a partir de hoy, «recorrer datos contiguos» deja de ser un consejo abstracto.",
      solutionCode: {
        lang: "php",
        source:
          "for ($fila = 0; $fila < $n; $fila++) {\n    for ($col = 0; $col < $n; $col++) {\n        $suma += $matriz[$fila][$col];\n    }\n}",
      },
    },
    {
      id: "r6d816d",
      title: "Espía un hola mundo con strace",
      statement:
        "Ejecuta strace -c php -r 'echo \"hola\";' y estudia el resumen: ¿cuántas syscalls en total? ¿Cuáles dominan? Después lanza strace -e trace=write con el mismo echo y encuentra la línea exacta donde tu echo se convierte en syscall.",
      code: {
        lang: "bash",
        source: "strace -c php -r 'echo \"hola\\n\";'\nstrace -e trace=write php -r 'echo \"hola\\n\";'",
      },
      solution:
        "El resumen enseña cientos de llamadas — openat y mmap dominan (cargar el intérprete y sus librerías) — y tu programa entero es una: write(1, \"hola\\n\", 5). Esa desproporción es la lección: el lenguaje de alto nivel es azúcar sobre un menú corto de syscalls, y strace te deja verlo siempre que un proceso haga cosas raras.",
    },
    {
      id: "r674e66",
      title: "Provoca un TIME_WAIT masivo",
      statement:
        "Con un servidor local (php -S localhost:8000), lanza 2000 curls seguidos en un bucle y a continuación ejecuta ss -tan | grep -c TIME-WAIT. Explica qué ves, por qué pasa, y qué pieza de tu stack real existe para evitarlo.",
      solution:
        "Verás cientos o miles de TIME_WAIT: cada curl abrió y cerró su propia conexión, y quien cierra retiene la tumba ~60 segundos por si llegan paquetes rezagados. Es inofensivo en tu máquina y un problema a escala (agotamiento de puertos efímeros). La pieza que lo evita: reutilizar conexiones — keep-alive en HTTP, el pool de conexiones hacia MySQL. Ahora el consejo del curso de rendimiento tiene su porqué de kernel.",
      solutionCode: {
        lang: "bash",
        source: "for i in $(seq 2000); do curl -s localhost:8000 > /dev/null; done\nss -tan | grep -c TIME-WAIT",
      },
    },
  ],
  "k8s-para-devs": [
    {
      id: "rc856ef",
      title: "Mata al pod y pierde la batalla",
      statement:
        "Con tu kind levantado y el deployment de 2 réplicas aplicado: abre kubectl get pods -w en una terminal y, desde otra, borra un pod. Cronometra cuánto tarda el sustituto en estar Running. Después intenta «ganar»: borra pods más rápido de lo que renacen. Espóiler: no puedes.",
      solution:
        "El sustituto aparece en segundos, y no hay forma de ganar: no compites contra un script que reacciona sino contra un bucle que compara estado deseado (2 réplicas) con real y actúa, indefinidamente. Cuando interiorizas que borrar pods es inútil mientras la declaración diga otra cosa, el modelo declarativo ha hecho clic — y entiendes por qué los cambios de verdad se hacen editando el manifiesto.",
      solutionCode: {
        lang: "bash",
        source: "kubectl get pods -w   # terminal 1\nkubectl delete pod <nombre>   # terminal 2, y observa",
      },
    },
    {
      id: "r947bfb",
      title: "El deploy roto que nadie sufrió",
      statement:
        "Reproduce el experimento estrella del curso: tu app con /salud, con la v2 sana desplegada (la del rollout de la lección), construye una v3 cuyo /salud devuelva 500 y aplícala. Mientras tanto, un bucle de curls contra el Service. Comprueba: ¿cuántos errores vieron tus «usuarios»? ¿En qué estado quedó el rollout? Sal del lío con rollout undo.",
      solution:
        "Cero errores: los pods v3 nunca pasan su readiness (0/1 Ready), el rollout se atasca tras el primer intento sin tocar los v2 sanos, y el Service solo enruta a quien está listo. kubectl rollout undo restaura la declaración anterior. Haber visto un deploy roto no doler es el argumento definitivo para no desplegar jamás sin readiness probe.",
      solutionCode: {
        lang: "bash",
        source: "while true; do curl -s localhost:8080 || echo FALLO; sleep 0.2; done\nkubectl rollout status deployment/academia-app\nkubectl rollout undo deployment/academia-app",
      },
    },
    {
      id: "rdc0d83",
      title: "Provoca un OOMKilled",
      statement:
        "Baja el límite de memoria de tu deployment a 32Mi y añade a tu index.php una ruta /comer que reserve memoria en bucle (str_repeat en un array). Llama a /comer y observa con kubectl get pods -w y describe qué le pasa al contenedor. ¿Quién lo mató y quién lo reinició?",
      solution:
        "El contenedor muere y el pod muestra OOMKilled con restarts subiendo: lo mató el kernel (los cgroups aplicando el límite — la lección de syscalls en acción) y lo reinició el kubelet dentro del mismo pod, según su restartPolicy (el Deployment no crea otro: el pod es el mismo y sus restarts suben). Si la «fuga» persiste, verás el bucle muerte-reinicio en vivo: exactamente lo que significa CrashLoop con causa de memoria en producción, ahora visto con tus ojos.",
      solutionCode: {
        lang: "bash",
        source: "kubectl get pods -w\nkubectl describe pod <nombre> | grep -A3 \"Last State\"",
      },
    },
  ],
  "ia-por-dentro": [
    {
      id: "rc6df38",
      title: "La temperatura, a mano",
      statement:
        "Sin red y sin ningún SDK: escribe en Node un sorteo de tokens con tres logits (return 2.0, throw 1.0, echo 0.2). Aplica la temperatura dividiendo los logits, conviértelos en pesos con Math.exp y sortea 10.000 veces con temperatura 0.2, 1 y 2. Cuenta cuántas veces sale cada token y explica qué ves.",
      solution:
        "Con 0.2, return sale casi siempre (en torno a 9.900 de 10.000): la temperatura baja agranda las diferencias y el favorito se lo lleva todo. Con 1 aparece la distribución que «aprendió» el modelo (unos 6.500 / 2.400 / 1.100). Con 2 se aplana y echo sale casi una de cada cinco. Además, al repetir el programa los números cambian un poco aunque el código sea el mismo: es la variación que un sistema serio no puede dar por eliminada, y por eso los gates de un proyecto son deterministas y no confían en que el modelo repita.",
      solutionCode: {
        lang: "js",
        source:
          "const logits = { return: 2.0, throw: 1.0, echo: 0.2 };\n\nfunction sample(temperature) {\n  const weights = Object.entries(logits).map(([token, logit]) => [token, Math.exp(logit / temperature)]);\n  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);\n  let remaining = Math.random() * total;\n\n  for (const [token, weight] of weights) {\n    remaining -= weight;\n    if (remaining <= 0) return token;\n  }\n\n  return weights[weights.length - 1][0];\n}\n\nfor (const temperature of [0.2, 1, 2]) {\n  const counts = { return: 0, throw: 0, echo: 0 };\n\n  for (let draw = 0; draw < 10000; draw += 1) counts[sample(temperature)] += 1;\n\n  console.log(`T=${temperature}`, counts);\n}",
      },
    },
    {
      id: "rde0599",
      title: "Un BPE de juguete",
      statement:
        "Implementa en Node seis fusiones de BPE sobre un corpus pequeño de palabras en español (por ejemplo: deshacer, rehacer, hacer, hacerlo, deshacerlo, rehacerlo, hacerse). En cada vuelta cuenta las parejas de símbolos contiguos, fusiona la más frecuente y muestra cómo queda cada palabra al final.",
      solution:
        "Las primeras fusiones construyen la raíz común: h+a, ha+c, hac+e, hace+r. Tras cuatro vueltas «hacer» ya es un solo símbolo y las dos siguientes forman «hacerlo» (cuando hay empates, el orden depende de cómo desempate la implementación). Los prefijos «des» y «re» siguen partidos en letras porque aparecen menos. Es lo mismo que hace un tokenizador real a escala de miles de millones de palabras: lo frecuente acaba siendo un token y lo raro se escribe con varios. Por eso un texto en un idioma o un dominio poco representado en el corpus del tokenizador ocupa más tokens.",
      solutionCode: {
        lang: "js",
        source:
          "const corpus = [\"deshacer\", \"rehacer\", \"hacer\", \"hacerlo\", \"deshacerlo\", \"rehacerlo\", \"hacerse\"];\nlet words = corpus.map((word) => word.split(\"\"));\n\nfor (let merge = 1; merge <= 6; merge += 1) {\n  const pairs = new Map();\n\n  for (const symbols of words) {\n    for (let index = 0; index < symbols.length - 1; index += 1) {\n      const pair = symbols[index] + \"|\" + symbols[index + 1];\n      pairs.set(pair, (pairs.get(pair) ?? 0) + 1);\n    }\n  }\n\n  const [best, count] = [...pairs.entries()].sort((a, b) => b[1] - a[1])[0];\n  const [left, right] = best.split(\"|\");\n\n  words = words.map((symbols) => {\n    const merged = [];\n\n    for (let index = 0; index < symbols.length; index += 1) {\n      if (symbols[index] === left && symbols[index + 1] === right) {\n        merged.push(left + right);\n        index += 1;\n        continue;\n      }\n\n      merged.push(symbols[index]);\n    }\n\n    return merged;\n  });\n\n  console.log(`fusión ${merge}: \"${left}\" + \"${right}\" (${count} veces)`);\n}\n\nconsole.log(words.map((symbols) => symbols.join(\" · \")).join(\"\\n\"));",
      },
    },
    {
      id: "rff0996",
      title: "Provoca una alucinación y desmóntala",
      statement:
        "En un proyecto PHP con dependencias de Composer, elige una librería poco conocida de vendor/. En un chat sin búsqueda web ni acceso a tu repositorio, y sin darle el código, pregunta por la firma de un método concreto de esa librería y por lo que devuelve. Si acierta, pregunta por un parámetro concreto o por su comportamiento en una versión antigua. Después comprueba la respuesta contra el código instalado.",
      solution:
        "Es frecuente que la respuesta sea plausible y falsa: un método con el nombre que «tendría», una firma de otra versión o un parámetro que no existe. El modelo no tiene esa librería en la memoria con detalle y produce lo verosímil. La comprobación con grep sobre el código real convierte la afirmación en evidencia: existe o no existe, y su firma es la que dice el fichero. Es el patrón del curso entero: afirmar, ejecutar, citar. Y es lo que hace un agente con herramientas cuando lee el código en lugar de responder de memoria.",
      solutionCode: {
        lang: "bash",
        source:
          "grep -rn \"function nombreDelMetodo\" vendor/vendedor/libreria/src\ncomposer show vendedor/libreria | grep versions",
      },
    },
    {
      id: "raaab3f",
      title: "La aguja en el pajar",
      statement:
        "Toma un documento largo (por ejemplo, la documentación de una librería pegada entera) y esconde en mitad del texto un dato inventado y fácil de comprobar, como «el código de soporte de esta librería es PERCEBE-42». Pregunta por ese dato junto a otra tarea sobre el documento y anota si lo recupera. Repite con el dato al final del documento, y otra vez con un documento más corto.",
      solution:
        "Con documentos suficientemente largos, lo habitual es que el dato del final se recupere mejor que el del medio: es el patrón «perdido en el medio» y la recencia de la lección de atención. Con documentos cortos o con modelos recientes puede no notarse, porque han mejorado mucho en contextos largos; si no lo ves, alarga el documento o añade más texto irrelevante alrededor. La lección práctica es la misma: que algo quepa en el contexto no garantiza que pese, así que lo crítico va cerca de donde se usa o se repite al final.",
    },
  ],
  "metodo-con-agentes": [
    {
      id: "r0bc278",
      title: "Un router de contexto en bash",
      statement:
        "En un directorio vacío, monta un router de contexto: una tabla .agents/router/routes.conf (patrón de ruta y capa separados por tabulador), un recordatorio por capa en .agents/router/<capa>.md y un script que lea el JSON del evento por la entrada estándar y devuelva el recordatorio de la capa del fichero editado, una sola vez por sesión y capa. Pruébalo sin ningún agente, con echo: dos ediciones de la misma capa en la misma sesión, un fichero fuera de la tabla, una capa sin recordatorio y otra sesión. Necesitas jq.",
      solution:
        "La primera edición en src/Domain/ devuelve el JSON con el recordatorio como contexto adicional; la segunda, en la misma sesión, no devuelve nada, porque el script deja una marca por sesión y capa. Un README.md no casa con ningún patrón y sale en silencio; una migración casa, pero no tiene fichero de capa, y también calla. Con otra sesión el recordatorio vuelve a salir. Todo eso es el diseño: recordar una vez cuando importa y callar ante la duda, porque un canal ruidoso enseña al modelo a ignorarlo. Y probarlo con echo es lo que permite fiarse de un hook antes de engancharlo a ninguna herramienta.",
      solutionCode: {
        lang: "bash",
        source:
          "mkdir -p .agents/router\nprintf 'src/Domain/\\tdominio\\nsrc/Controller/\\tcontrolador\\nmigrations/\\tmigracion\\n' > .agents/router/routes.conf\nprintf 'Dominio: sin dependencias de framework ni de infraestructura.\\nNorma completa: ~/.metodo/stacks/php/rules.md\\n' > .agents/router/dominio.md\nprintf 'Controlador: solo orquesta; la lógica va a un caso de uso.\\n' > .agents/router/controlador.md\n\ncat > router.sh <<'EOF'\n#!/usr/bin/env bash\ninput=$(cat)\nfile=$(printf '%s' \"$input\" | jq -r '.tool_input.file_path // empty')\nsession=$(printf '%s' \"$input\" | jq -r '.session_id // \"sin-sesion\"')\n[ -n \"$file\" ] || exit 0\n\nlayer=\"\"\nwhile IFS=$'\\t' read -r pattern name; do\n  case \"$file\" in *\"$pattern\"*) layer=$name; break ;; esac\ndone < .agents/router/routes.conf\n\n[ -n \"$layer\" ] || exit 0\n[ -f \".agents/router/$layer.md\" ] || exit 0\n\nseen=\"${TMPDIR:-/tmp}/router-$session-$layer\"\n[ -e \"$seen\" ] && exit 0\ntouch \"$seen\"\n\njq -n --arg context \"$(cat \".agents/router/$layer.md\")\" \\\n  '{hookSpecificOutput: {hookEventName: \"PostToolUse\", additionalContext: $context}}'\nEOF\n\necho '{\"session_id\":\"s1\",\"tool_input\":{\"file_path\":\"src/Domain/Pedido.php\"}}' | bash router.sh\necho '{\"session_id\":\"s1\",\"tool_input\":{\"file_path\":\"src/Domain/Linea.php\"}}' | bash router.sh\necho '{\"session_id\":\"s1\",\"tool_input\":{\"file_path\":\"README.md\"}}' | bash router.sh\necho '{\"session_id\":\"s1\",\"tool_input\":{\"file_path\":\"migrations/V1.sql\"}}' | bash router.sh\necho '{\"session_id\":\"s2\",\"tool_input\":{\"file_path\":\"src/Domain/Pedido.php\"}}' | bash router.sh",
      },
    },
    {
      id: "rc1e031",
      title: "Audita las descripciones de tus skills",
      statement:
        "Las descripciones de todas tus skills se cargan en cada sesión, las uses o no. Escribe un script que recorra un directorio de skills (por defecto ~/.claude/skills), muestre la longitud de la descripción de cada una ordenada de mayor a menor, marque las que pasen de 250 caracteres y sume el total. Después elige las dos más largas y reescríbelas con tres partes: qué hace, cuándo usarla y con qué skill vecina no confundirla.",
      solution:
        "El total es el impuesto fijo que pagas en cada sesión, y suele sorprender: unas decenas de skills con descripciones largas son varios miles de caracteres antes de escribir nada. Ojo: el script mide descripciones de una sola línea; una en varias líneas (description: >) hay que leerla a mano. Las más largas casi nunca lo son por necesidad: repiten el procedimiento que ya está en el cuerpo de la skill. Al reescribirlas con las tres partes se acortan y, además, eligen mejor, porque la descripción es lo único que el agente lee para decidir si carga la skill. Es la auditoría del canal «siempre»: lo que va ahí tiene que ser corto y decisivo, y el detalle se mueve a canales más baratos.",
      solutionCode: {
        lang: "bash",
        source:
          "dir=${1:-$HOME/.claude/skills}\nlimit=250\ntotal=0\nreport=\"\"\nfor skill in \"$dir\"/*/SKILL.md; do\n  name=$(basename \"$(dirname \"$skill\")\")\n  description=$(sed -n 's/^description: *//p' \"$skill\" | head -1)\n  total=$((total + ${#description}))\n  flag=\"\"\n  [ \"${#description}\" -gt \"$limit\" ] && flag=\"  LARGA\"\n  report+=$(printf '%5d  %s%s' \"${#description}\" \"$name\" \"$flag\")$'\\n'\ndone\nprintf '%s' \"$report\" | sort -rn\nprintf 'Total: %d caracteres en cada sesión\\n' \"$total\"",
      },
    },
    {
      id: "r475436",
      title: "De un issue vago a un contrato",
      statement:
        "Este es el issue que llega: «El checkout a veces falla con cupones. Revisarlo.». Conviértelo en un contrato que un agente pueda implementar y otro verificar, con contexto, criterios de aceptación verificables, reproducción ejecutable, notas técnicas y dependencias. Inventa el proyecto, pero haz que cada criterio se pueda comprobar con la aplicación levantada.",
      solution:
        "«A veces falla» no se puede verificar: primero hay que reproducirlo y dejar el comando con su salida real, porque es lo que el QA ejecutará antes y después del arreglo. Los criterios dejan de hablar de «funcionar» y dicen qué se observa: un total nunca negativo, un código de estado concreto, un mensaje literal. Las notas técnicas señalan dónde está la causa y lo que ya está decidido, sin diseñar la solución entera. Y la dependencia se declara también en el campo del gestor, no solo en el texto. Si al reproducirlo resulta que ya no falla, el issue no se implementa: se refina o se cierra.",
      solutionCode: {
        lang: "markdown",
        source:
          "## Contexto\nCon un cupón de importe fijo mayor que el total del carrito, el checkout calcula\nun total negativo y la pasarela rechaza el pago con un error genérico.\n\n## Reproducción\n$ curl -s -X POST localhost:8080/api/carrito/42/cupon -d '{\"codigo\":\"VERANO\"}'\n{\"total\": -3.50}\n\n## Criterios de aceptación\n- [ ] Con un cupón mayor que el total, el total queda en 0,00 y nunca es negativo\n- [ ] La misma petición de la reproducción devuelve {\"total\": 0.00}\n- [ ] Con un total de 0,00, el checkout confirma el pedido sin llamar a la pasarela\n- [ ] Un cupón caducado devuelve 422 con «El cupón ha caducado»\n\n## Notas técnicas\nCausa: AplicaCupon.php:31 resta el descuento sin acotar a cero.\nDecidido: los cupones no generan saldo a favor; el sobrante se pierde.\n\n## Dependencias\nDepende de #39 (cupones caducados): reutiliza su validación de fechas.",
      },
    },
  ],
  "seguridad-backend": [
    {
      id: "rb83fdf",
      title: "El test de los dos usuarios",
      statement:
        "Monta una API mínima con el servidor de PHP: un fichero api.php con dos pedidos en un array (el 1 de alice y el 2 de bob), el usuario en la cabecera X-User y una ruta GET /orders/{id} que devuelve el pedido. Escríbela primero como la escribiría alguien con prisa: busca el pedido por id y lo devuelve. Arráncala con php -S 127.0.0.1:8765 api.php y demuestra con curl que bob lee el pedido de alice. Después arréglala y repite las mismas peticiones: alice ve el 1, bob recibe 404 al pedir el 1 y 200 al pedir el 2, un id inexistente da 404 y sin cabecera da 401.",
      solution:
        "La versión con prisa devuelve el pedido 1 a bob con un 200: estar autenticado no dice nada de a quién pertenece cada objeto, y eso es BOLA. El arreglo compara el dueño con el usuario en el mismo sitio donde se carga el pedido, y responde igual a «no existe» que a «no es tuyo»: con un 403 para lo ajeno, bob podría recorrer ids y saber qué pedidos existen. La condición se escribe para denegar por defecto: solo pasa el caso en que el pedido existe y es del usuario. Y las cinco peticiones con curl son el test de los dos usuarios en miniatura; en tu proyecto es un test funcional que crea dos usuarios y pide lo del otro, uno por cada ruta que devuelve objetos.",
      solutionCode: {
        lang: "php",
        source:
          "<?php\ndeclare(strict_types=1);\n\nconst ORDERS = [\n    1 => ['owner' => 'alice', 'total' => 120],\n    2 => ['owner' => 'bob', 'total' => 35],\n];\n\nheader('Content-Type: application/json');\n$user = $_SERVER['HTTP_X_USER'] ?? null;\n\nif ($user === null) {\n    http_response_code(401);\n    exit;\n}\n\nif (!preg_match('#^/orders/(\\d+)$#', parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), $match)) {\n    http_response_code(404);\n    exit;\n}\n\n$order = ORDERS[(int) $match[1]] ?? null;\n\nif ($order === null || $order['owner'] !== $user) {\n    http_response_code(404);\n    echo json_encode(['error' => 'not found']);\n    exit;\n}\n\necho json_encode($order);\n\n\n# php -S 127.0.0.1:8765 api.php\ncurl -s -H \"X-User: alice\" localhost:8765/orders/1   # 200\ncurl -s -H \"X-User: bob\" localhost:8765/orders/1     # 404\ncurl -s -H \"X-User: bob\" localhost:8765/orders/2     # 200\ncurl -s -H \"X-User: bob\" localhost:8765/orders/99    # 404\ncurl -s -o /dev/null -w \"%{http_code}\\n\" localhost:8765/orders/1   # 401",
      },
    },
    {
      id: "r3087f3",
      title: "Valida la IP, no la URL",
      statement:
        "Escribe en PHP una función isSafeOutboundUrl(string $url): bool para un servicio que descarga la URL que le pasa el usuario (una vista previa de enlaces, un webhook). Debe aceptar solo http y https, resolver el host y rechazar la URL si cualquiera de sus direcciones no es pública. Pruébala por línea de comandos con esta lista: https://example.com/, http://127.0.0.1/admin, http://localhost:8080/, http://169.254.169.254/latest/meta-data/, http://[::1]/, http://2130706433/, http://10.0.0.5/, file:///etc/passwd y gopher://example.com/. Solo la primera debe pasar.",
      solution:
        "Todas menos example.com quedan bloqueadas, y cada una por un motivo distinto: 127.0.0.1 y ::1 son la propia máquina, 169.254.169.254 es el servicio de metadatos de la nube que entrega credenciales, 10.0.0.5 es tu red interna, y file y gopher no son HTTP. La trampa es 2130706433: no tiene forma de IP, pero el resolvedor la convierte en 127.0.0.1. Por eso se valida la dirección resuelta y no el texto de la URL: una lista negra de cadenas como «localhost» o «127.» se salta así. FILTER_FLAG_GLOBAL_RANGE (PHP 8.2) es más estricto que NO_PRIV_RANGE junto a NO_RES_RANGE: 100.64.0.1, la red compartida de los operadores (CGNAT), pasa esos dos y la bloquea GLOBAL_RANGE. Dos límites que la función no cierra: gethostbynamel solo devuelve IPv4, así que un nombre con registro AAAA interno necesita dns_get_record; y entre validar y conectar el DNS puede cambiar de respuesta (DNS rebinding), así que en producción la petición se hace contra la IP validada, por ejemplo con CURLOPT_RESOLVE, o con un cliente que lo haga por ti como NoPrivateNetworkHttpClient de Symfony.",
      solutionCode: {
        lang: "php",
        source:
          "<?php\ndeclare(strict_types=1);\n\nfunction resolvedAddresses(string $host): array\n{\n    $literal = trim($host, '[]');\n\n    if (filter_var($literal, FILTER_VALIDATE_IP)) {\n        return [$literal];\n    }\n\n    return gethostbynamel($host) ?: [];\n}\n\nfunction isSafeOutboundUrl(string $url): bool\n{\n    $parts = parse_url($url);\n\n    if (!in_array($parts['scheme'] ?? '', ['http', 'https'], true) || !isset($parts['host'])) {\n        return false;\n    }\n\n    $addresses = resolvedAddresses($parts['host']);\n\n    if ($addresses === []) {\n        return false;\n    }\n\n    foreach ($addresses as $address) {\n        if (!filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE)) {\n            return false;\n        }\n    }\n\n    return true;\n}\n\n$urls = [\n    'https://example.com/',\n    'http://127.0.0.1/admin',\n    'http://localhost:8080/',\n    'http://169.254.169.254/latest/meta-data/',\n    'http://[::1]/',\n    'http://2130706433/',\n    'http://10.0.0.5/',\n    'file:///etc/passwd',\n    'gopher://example.com/',\n];\n\nforeach ($urls as $url) {\n    printf(\"%-45s %s\\n\", $url, isSafeOutboundUrl($url) ? 'permitida' : 'bloqueada');\n}\n\n# php ssrf.php",
      },
    },
    {
      id: "r9ed515",
      title: "Audita un lock con avisos",
      statement:
        "En un directorio vacío, simula un proyecto heredado con una dependencia vulnerable: un composer.json que fija guzzlehttp/guzzle a 7.4.0. Intenta instalarlo y lee el error. Después reproduce lo que pasa en un proyecto cuyo composer.lock ya tenía esa versión: desactiva el bloqueo en la configuración, instala, ejecuta composer audit --locked y mira su código de salida. Por último, actualiza la dependencia de forma que el audit quede limpio. Necesitas Composer 2.9 o posterior.",
      solution:
        "Con Composer 2.9 el primer install ya falla: el resolvedor no carga versiones afectadas por avisos de seguridad (audit.block-insecure, activo por defecto) y lista los avisos. Eso protege lo que se resuelve de nuevo, pero no un lock que ya traía la versión vulnerable: con el bloqueo desactivado para simular ese lock, composer audit --locked lista los avisos y sale con código 1, y ese código es lo que hace fallar un paso de CI. El arreglo es relajar la restricción a ^7.4 y actualizar con -W, que permite mover también las dependencias de guzzle; el audit queda limpio y sale con 0, y al terminar se retira el block-insecure: false de la simulación. Desactivar block-insecure o añadir el aviso a audit.ignore no arregla nada: solo apaga el aviso, y si se hace tiene que quedar escrito por qué. En Composer 2.10 y posteriores la clave equivalente es policy.advisories.block.",
      solutionCode: {
        lang: "bash",
        source:
          "mkdir audit-demo && cd audit-demo\necho '{\"require\":{\"guzzlehttp/guzzle\":\"7.4.0\"}}' > composer.json\ncomposer install            # falla: versión afectada por avisos de seguridad\n\n# Simula un lock antiguo que ya traía la versión vulnerable\necho '{\"require\":{\"guzzlehttp/guzzle\":\"7.4.0\"},\"config\":{\"audit\":{\"block-insecure\":false}}}' > composer.json\ncomposer install\ncomposer audit --locked; echo \"exit: $?\"   # lista los avisos, exit: 1\n\ncomposer require \"guzzlehttp/guzzle:^7.4\" -W\ncomposer config --unset audit.block-insecure   # vuelve el bloqueo por defecto\ncomposer audit --locked; echo \"exit: $?\"   # sin avisos, exit: 0",
      },
    },
  ],
  "php-moderno": [
    {
      id: "r6b8fb1",
      title: "¿Quién manda en strict_types?",
      statement:
        "Crea tres ficheros en un directorio. precio.php, con declare(strict_types=1), define totalEnCentimos(int $unidades, int $precioEnCentimos): int. checkout-laxo.php lo incluye SIN declare y llama a totalEnCentimos(\"3\", 1999) y a totalEnCentimos(true, 1999). checkout-estricto.php lo incluye CON declare(strict_types=1) y hace la misma primera llamada dentro de un try que captura TypeError. Ejecuta los dos checkouts con php y explica por qué el mismo código da resultados distintos si la función está declarada en un fichero estricto.",
      solution:
        "El laxo imprime 5997 y 1999: la cadena \"3\" se convierte en 3 y true en 1 sin avisar, porque el modo estricto lo decide el fichero que hace la llamada, no el que declara la función. El estricto lanza TypeError: Argument #1 ($unidades) must be of type int, string given. Por eso poner declare(strict_types=1) solo en tus clases no protege nada si el controlador o la plantilla que las llaman no lo llevan: el declare va en todos los ficheros, y el sitio donde importa es justo el borde que recibe datos de fuera. Fíjate también en el true convertido en 1: es el tipo de bug que no da error, solo un total equivocado.",
      solutionCode: {
        lang: "php",
        source:
          "<?php\ndeclare(strict_types=1);\n\nfunction totalEnCentimos(int $unidades, int $precioEnCentimos): int\n{\n    return $unidades * $precioEnCentimos;\n}\n\n// checkout-laxo.php\n<?php\nrequire __DIR__ . '/precio.php';\n\necho totalEnCentimos(\"3\", 1999), PHP_EOL;\necho totalEnCentimos(true, 1999), PHP_EOL;\n\n// checkout-estricto.php\n<?php\ndeclare(strict_types=1);\nrequire __DIR__ . '/precio.php';\n\ntry {\n    echo totalEnCentimos(\"3\", 1999), PHP_EOL;\n} catch (TypeError $error) {\n    echo get_class($error), ': ', $error->getMessage(), PHP_EOL;\n}\n\n// $ php checkout-laxo.php     → 5997 y 1999\n// $ php checkout-estricto.php → TypeError: ... must be of type int, string given",
      },
    },
    {
      id: "rdce88f",
      title: "Un baseline que avisa cuando lo arreglas",
      statement:
        "En un directorio vacío instala PHPStan 2 (composer require --dev phpstan/phpstan:^2) y crea src/Cliente.php con una clase que tiene un private ?string $email, un método dominio() que hace substr($this->email, strpos($this->email, \"@\") + 1) y un método saludo() que llama a $this->nombre(), que no existe. Analiza a nivel 8 y anota los errores. Genera un baseline, inclúyelo en phpstan.neon y comprueba que el análisis pasa. Después arregla solo saludo() y vuelve a analizar: ¿por qué falla otra vez si has arreglado algo?",
      solution:
        "A nivel 8 salen tres errores: dos argument.type, porque $email puede ser null y strpos y substr esperan string, y un method.notFound por nombre(). Con el baseline el análisis sale con 0: los tres quedan congelados, no arreglados. Al arreglar saludo() falla con ignore.unmatched: el baseline ignora un error que ya no existe, y reportUnmatchedIgnoredErrors (activo por defecto) te obliga a regenerarlo. Esa es la gracia: el baseline solo puede encoger, y cada arreglo deja constancia. Un baseline que nadie regenera ni mira es deuda escondida; uno que baja en cada PR es el plan de pago de esa deuda.",
      solutionCode: {
        lang: "bash",
        source:
          "composer require --dev phpstan/phpstan:^2\nmkdir -p src\ncat > src/Cliente.php <<'EOF'\n<?php\ndeclare(strict_types=1);\n\nfinal class Cliente\n{\n    public function __construct(private ?string $email) {}\n\n    public function dominio(): string\n    {\n        return substr($this->email, strpos($this->email, '@') + 1);\n    }\n\n    public function saludo(): string\n    {\n        return 'Hola, ' . $this->nombre();\n    }\n}\nEOF\n\nprintf 'parameters:\\n    level: 8\\n    paths:\\n        - src\\n' > phpstan.neon\nvendor/bin/phpstan analyse            # 3 errores: argument.type x2, method.notFound\n\nvendor/bin/phpstan analyse --generate-baseline\nprintf 'includes:\\n    - phpstan-baseline.neon\\nparameters:\\n    level: 8\\n    paths:\\n        - src\\n' > phpstan.neon\nvendor/bin/phpstan analyse            # [OK] No errors\n\n# arregla saludo() y repite\nvendor/bin/phpstan analyse            # ignore.unmatched: el baseline ignora un error que ya no existe\nvendor/bin/phpstan analyse --generate-baseline   # el baseline encoge",
      },
    },
    {
      id: "r2fa6b7",
      title: "Migra una clase de PHP 7.4 con Rector",
      statement:
        "Escribe una clase Pedido al estilo de PHP 7.4: dos propiedades asignadas a mano en el constructor, un switch que devuelve una etiqueta según el estado, un ternario $this->cliente !== null ? $this->cliente->pais() : null y un strpos($referencia, \"INT-\") === 0. Instala Rector 2 (composer require --dev rector/rector:^2), crea un rector.php con withPaths y withPhpSets(php80: true) y ejecuta primero vendor/bin/rector process --dry-run. Lee qué reglas aplicaría y con qué código de salida termina; luego aplícalo y compara.",
      solution:
        "El dry-run termina con código 2 y lista cuatro reglas: promoción de propiedades al constructor, switch a match, el ternario a nullsafe y strpos === 0 a str_starts_with. Ese código distinto de cero es lo que permite usar el dry-run en CI como «aquí queda migración pendiente». Al aplicarlo, la clase queda con private string $estado en el constructor, un match, $this->cliente?->pais() y str_starts_with. Ojo con una diferencia: match compara con === y switch con ==, así que si el estado pudiera llegar como entero el comportamiento cambia; por eso Rector se pasa con los tests en verde antes y después, y de un set de versión al siguiente, no todos de golpe. Con php81: true añadiría readonly a las propiedades promocionadas.",
      solutionCode: {
        lang: "php",
        source:
          "// src/Pedido.php antes\n<?php\n\nfinal class Pedido\n{\n    private string $estado;\n    private ?Cliente $cliente;\n\n    public function __construct(string $estado, ?Cliente $cliente)\n    {\n        $this->estado = $estado;\n        $this->cliente = $cliente;\n    }\n\n    public function etiqueta(): string\n    {\n        switch ($this->estado) {\n            case 'pagado':\n                return 'Pagado';\n            case 'enviado':\n                return 'En camino';\n            default:\n                return 'Pendiente';\n        }\n    }\n\n    public function pais(): ?string\n    {\n        return $this->cliente !== null ? $this->cliente->pais() : null;\n    }\n\n    public function esReferenciaInterna(string $referencia): bool\n    {\n        return strpos($referencia, 'INT-') === 0;\n    }\n}\n\n// rector.php\n<?php\n\nuse Rector\\Config\\RectorConfig;\n\nreturn RectorConfig::configure()\n    ->withPaths([__DIR__ . '/src'])\n    ->withPhpSets(php80: true);\n\n// $ vendor/bin/rector process --dry-run   → 4 reglas, exit 2\n// $ vendor/bin/rector process\n\n// src/Pedido.php después\n<?php\n\nfinal class Pedido\n{\n    public function __construct(private string $estado, private ?Cliente $cliente)\n    {\n    }\n\n    public function etiqueta(): string\n    {\n        return match ($this->estado) {\n            'pagado' => 'Pagado',\n            'enviado' => 'En camino',\n            default => 'Pendiente',\n        };\n    }\n\n    public function pais(): ?string\n    {\n        return $this->cliente?->pais();\n    }\n\n    public function esReferenciaInterna(string $referencia): bool\n    {\n        return str_starts_with($referencia, 'INT-');\n    }\n}\n",
      },
    },
  ],
  "concurrencia-en-bd": [
    {
      id: "r9d8085",
      title: "Pierde una actualización y recupérala",
      statement:
        "Arranca Postgres con docker run -d --rm --name reto-pg -e POSTGRES_PASSWORD=x postgres:17 y abre dos terminales con docker exec -it reto-pg psql -U postgres. Crea cuentas(id int primary key, saldo int) con la cuenta 1 a 100. En las dos terminales, BEGIN y lee el saldo. En la primera, actualiza a lo leído menos 30 (UPDATE ... SET saldo = 70) y haz COMMIT; en la segunda, a lo leído menos 50 (SET saldo = 50) y COMMIT. Mira el saldo final. Después repítelo de dos formas: leyendo con SELECT ... FOR UPDATE, y sin leer, con UPDATE ... SET saldo = saldo - 30.",
      solution:
        "Con la lectura normal el saldo acaba en 50 o en 70 según quién confirme el último, nunca en 20: es un lost update, y READ COMMITTED, el nivel por defecto de Postgres, no lo impide, porque cada sesión escribe un valor calculado en la aplicación con datos que ya no son ciertos. Con FOR UPDATE la segunda sesión se queda esperando en su SELECT hasta el COMMIT de la primera y lee 70, así que termina en 20. Con SET saldo = saldo - 30 no hay lectura que se quede vieja: el UPDATE bloquea la fila y calcula sobre el valor confirmado, y también da 20. Por eso, cuando la operación cabe en una sola sentencia, es la mejor opción; FOR UPDATE se reserva para cuando hay que decidir algo en la aplicación entre leer y escribir.",
      solutionCode: {
        lang: "sql",
        source:
          "CREATE TABLE cuentas (id int PRIMARY KEY, saldo int NOT NULL);\nINSERT INTO cuentas VALUES (1, 100);\n\n-- Terminal A                          -- Terminal B\nBEGIN;\nSELECT saldo FROM cuentas WHERE id = 1; -- 100\n                                        BEGIN;\n                                        SELECT saldo FROM cuentas WHERE id = 1; -- 100\nUPDATE cuentas SET saldo = 70 WHERE id = 1;\nCOMMIT;\n                                        UPDATE cuentas SET saldo = 50 WHERE id = 1;\n                                        COMMIT;\nSELECT saldo FROM cuentas WHERE id = 1; -- 50: los 30 de A se han perdido\n\n-- Arreglo 1: leer bloqueando (B espera en su SELECT hasta el COMMIT de A y lee 70)\nSELECT saldo FROM cuentas WHERE id = 1 FOR UPDATE;\n\n-- Arreglo 2: sin lectura previa\nUPDATE cuentas SET saldo = saldo - 30 WHERE id = 1;",
      },
    },
    {
      id: "r1629ee",
      title: "Una cola de trabajos con SKIP LOCKED",
      statement:
        "Con el mismo Postgres, crea trabajos(id serial primary key, estado text default 'pendiente') con cinco filas pendientes. En dos terminales, simula dos workers: cada uno abre una transacción y toma el siguiente trabajo con SELECT id FROM trabajos WHERE estado = 'pendiente' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED, sin hacer COMMIT todavía. ¿Qué id recibe cada uno? Repite quitando SKIP LOCKED y explica la diferencia.",
      solution:
        "Con SKIP LOCKED el primer worker recibe el 1 y el segundo el 2: la fila 1 está bloqueada por la transacción del primero y la consulta la salta en vez de esperar. Sin SKIP LOCKED el segundo se queda bloqueado en el SELECT hasta que el primero termine, y si el primero no marcó el trabajo como hecho, después recibe el mismo 1. Por eso la cola aguanta varios workers sin un sistema de colas aparte: cada uno se lleva una fila distinta y nadie espera. El precio es que el bloqueo dura lo que dure la transacción, así que el worker marca el estado y confirma pronto en vez de procesar el trabajo entero con la fila bloqueada.",
      solutionCode: {
        lang: "sql",
        source:
          "CREATE TABLE trabajos (id serial PRIMARY KEY, estado text NOT NULL DEFAULT 'pendiente');\nINSERT INTO trabajos (estado) SELECT 'pendiente' FROM generate_series(1, 5);\n\n-- Worker 1                            -- Worker 2\nBEGIN;\nSELECT id FROM trabajos\n WHERE estado = 'pendiente'\n ORDER BY id LIMIT 1\n FOR UPDATE SKIP LOCKED;               -- 1\n                                       BEGIN;\n                                       SELECT id FROM trabajos\n                                        WHERE estado = 'pendiente'\n                                        ORDER BY id LIMIT 1\n                                        FOR UPDATE SKIP LOCKED;  -- 2\nUPDATE trabajos SET estado = 'en_curso' WHERE id = 1;\nCOMMIT;\n                                       UPDATE trabajos SET estado = 'en_curso' WHERE id = 2;\n                                       COMMIT;",
      },
    },
    {
      id: "r4476a9",
      title: "El segundo que guarda pierde, y lo sabe",
      statement:
        "Crea articulos(id int primary key, titulo text, version int not null default 1) con un artículo en la versión 1. Simula a Ana y a Bruno, que abrieron el formulario a la vez y los dos tienen la versión 1: lanza primero el UPDATE de Ana y después el de Bruno, los dos con SET titulo = ..., version = version + 1 WHERE id = 1 AND version = 1. Fíjate en lo que devuelve cada UPDATE y en lo que queda guardado. ¿Qué tendría que hacer la aplicación con la respuesta del segundo?",
      solution:
        "El de Ana devuelve UPDATE 1 y el de Bruno UPDATE 0, y queda la versión de Ana en la versión 2: el cambio de Bruno no pisa nada en silencio. Ese 0 es toda la señal del bloqueo optimista: la aplicación lee las filas afectadas y, si son 0, no da el guardado por bueno; recarga el artículo y le enseña a Bruno lo que ha cambiado, o devuelve un 409 (o un 412 si la versión viajaba en un If-Match). No hay que bloquear nada mientras alguien tiene el formulario abierto, que es justo lo que hace que encaje en la web: el conflicto se paga solo cuando ocurre.",
      solutionCode: {
        lang: "sql",
        source:
          "CREATE TABLE articulos (id int PRIMARY KEY, titulo text, version int NOT NULL DEFAULT 1);\nINSERT INTO articulos VALUES (1, 'Borrador', 1);\n\nUPDATE articulos SET titulo = 'Versión de Ana', version = version + 1\n WHERE id = 1 AND version = 1;   -- UPDATE 1\n\nUPDATE articulos SET titulo = 'Versión de Bruno', version = version + 1\n WHERE id = 1 AND version = 1;   -- UPDATE 0: Bruno tenía una versión vieja\n\nSELECT titulo, version FROM articulos;  -- Versión de Ana | 2",
      },
    },
  ],
  "oficio-de-ingenieria": [
    {
      id: "rfbca22",
      title: "Escribe el ADR de una decisión que ya tomaste",
      statement:
        "Elige una decisión técnica de tu proyecto que se tomó hace meses y que hoy nadie sabe explicar del todo: por qué esa base de datos, por qué esa librería, por qué se guarda así un dato. Escribe su ADR en docs/adr/0001-<titulo>.md con las cinco partes de la plantilla de Nygard: título, estado, contexto, decisión y consecuencias. Escribe el contexto con lo que se sabía entonces, no con lo que sabes hoy, y lista las consecuencias malas además de las buenas. Después pásaselo a alguien del equipo y pregúntale qué le falta para entender la decisión sin preguntarte.",
      solution:
        "El contexto es la parte que cuesta: tiende a escribirse con lo que sabes hoy («elegimos X porque Y escala mal», cuando entonces nadie lo había medido), y un ADR que justifica a posteriori no ayuda a nadie a decidir si sigue valiendo. Las consecuencias negativas son las que más valen: son las que dirán, dentro de un año, cuándo hay que reabrir la decisión. Si quien lo lee te hace preguntas, esas respuestas faltaban en el texto. Y si al escribirlo descubres que la decisión ya no se sostiene, no lo borres: escribe el ADR 0002 que la sustituye y marca el 0001 como sustituido, porque el historial de por qué se cambió es justo lo que se perdía.",
      solutionCode: {
        lang: "markdown",
        source:
          "# 1. Claves de idempotencia en los cobros\n\nEstado: aceptado (2026-03-12)\n\n## Contexto\nUn 2 % de los cobros a la pasarela termina en timeout. Al reintentar, algunos\nclientes recibían dos cargos. La pasarela acepta una cabecera Idempotency-Key\ny guarda la respuesta 24 horas.\n\n## Decisión\nCada intento de cobro lleva como clave el id del pedido más el número de\nintento de pago, generado una vez y guardado antes de llamar a la pasarela;\nlos reintentos reutilizan esa misma clave.\n\n## Consecuencias\n- Un reintento tras un timeout ya no puede cobrar dos veces.\n- Hay que guardar la clave antes de llamar: una escritura más por cobro.\n- Pasadas 24 horas la pasarela olvida la clave: un reintento tan tardío\n  vuelve a ser un cobro nuevo y lo decide una persona.",
      },
    },
    {
      id: "rb5c99e",
      title: "Dónde duele el código que heredas",
      statement:
        "En un repositorio que no escribiste tú (o uno tuyo de hace tiempo), lista los ficheros que más cambian en el último año dentro de src/, cuántas personas los han tocado y si tienen un test con su nombre. Con esas tres columnas, ordena los cinco primeros por riesgo y decide por cuál empezarías a escribir tests de caracterización antes de tocar nada.",
      solution:
        "Lo que más cambia es donde más se va a trabajar, así que es donde un error cuesta más; si además no tiene test y solo lo ha tocado una persona, el riesgo se suma: nadie más lo entiende y nada avisa si se rompe. Ese es el primero para caracterizar. Un fichero muy cambiado con muchos autores y tests es lo contrario: incómodo, pero vigilado. Y uno sin tests que nadie toca puede esperar: el riesgo de un código es cambiarlo, no que exista. El recuento por git log no distingue un cambio grande de una errata, así que es una pista para mirar, no una nota; abre los tres primeros antes de decidir.",
      solutionCode: {
        lang: "bash",
        source:
          "git log --since=\"12 months ago\" --name-only --format= -- src/ \\\n  | sort | uniq -c | sort -rn \\\n  | while read cambios fichero; do\n      [ -f \"$fichero\" ] || continue\n      autores=$(git shortlog -sn --since=\"12 months ago\" HEAD -- \"$fichero\" | wc -l)\n      base=$(basename \"$fichero\" .php)\n      tests=$(find tests -name \"${base}Test.php\" 2>/dev/null | wc -l)\n      echo \"$cambios cambios · $autores autores · tests: $tests · $fichero\"\n    done | head -5",
      },
    },
    {
      id: "r936177",
      title: "Mide tus PRs antes de opinar sobre su tamaño",
      statement:
        "Con la CLI de GitHub (gh), saca de tu repositorio los últimos 30 PRs mergeados con sus líneas cambiadas (additions + deletions) y las horas desde que se abrieron hasta que se mergearon. Calcula la mediana de líneas y compara cuánto tardan los PRs por debajo y por encima de ella. ¿Se cumple que los grandes tardan más? ¿Qué PRs grandes salieron rápido y por qué?",
      solution:
        "Lo habitual es que los PRs grandes tarden más, y no por la revisión en sí: se quedan esperando a que alguien encuentre un hueco largo para leerlos. Pero el dato también enseña excepciones que no son un problema: un PR enorme de contenido generado, de datos o de un renombrado mecánico puede salir en minutos, porque se revisa por muestreo o con una herramienta. Por eso el tamaño se mira junto a lo que contiene, no como regla ciega, y por eso partir en rebanadas verticales ayuda más que un límite de líneas: un PR pequeño que mezcla dos cosas sigue siendo difícil de revisar.",
      solutionCode: {
        lang: "bash",
        source:
          "gh pr list --state merged --limit 30 \\\n  --json number,additions,deletions,createdAt,mergedAt \\\n  --jq 'map({n: .number, lineas: (.additions + .deletions),\n            horas: (((.mergedAt | fromdate) - (.createdAt | fromdate)) / 3600 | floor)})\n        | sort_by(.lineas)\n        | (.[length/2|floor].lineas) as $mediana\n        | \"mediana de líneas: \\($mediana)\", (.[] | \"#\\(.n)\\t\\(.lineas) líneas\\t\\(.horas) h\")'",
      },
    },
  ],
  "supabase": [
    {
      id: "r5b1a01",
      title: "La tabla que cualquiera puede leer",
      statement:
        "Con un Supabase local (npx supabase init y npx supabase start), crea una tabla public.secrets con dos filas desde el Studio local o con psql en el puerto 54322, sin activar RLS y dándole grant select al rol anon. Léela con curl usando solo la clave publicable que imprime supabase start. Después ciérrala sin borrar el grant y explica por qué la misma petición devuelve otra cosa.",
      code: {
        lang: "sql",
        source:
          "create table public.secrets (id int primary key, owner text, value text);\ninsert into public.secrets values (1, 'ana', 'pin 1234'), (2, 'luis', 'pin 9876');\ngrant select on public.secrets to anon;",
      },
      solution:
        "Sin RLS, el grant basta: la petición entra con el rol anon y PostgREST devuelve las dos filas a cualquiera que tenga la clave publicable, que en una app real está en el JavaScript que descarga el navegador. Al activar RLS, la tabla queda cerrada por defecto: sin políticas, la misma petición devuelve [] y no un error, porque para RLS una fila que no puedes ver no existe. El grant decide si el rol puede tocar la tabla; RLS decide qué filas. Hacen falta las dos capas, y la que protege los datos de cada usuario es la segunda.",
      solutionCode: {
        lang: "bash",
        source:
          "curl \"http://127.0.0.1:54321/rest/v1/secrets?select=*\" -H \"apikey: $PUBLISHABLE_KEY\"\n\npsql postgresql://postgres:postgres@127.0.0.1:54322/postgres \\\n  -c 'alter table public.secrets enable row level security;'\n\ncurl \"http://127.0.0.1:54321/rest/v1/secrets?select=*\" -H \"apikey: $PUBLISHABLE_KEY\"",
      },
    },
    {
      id: "r5b1a02",
      title: "El editor invitado que se queda la nota",
      statement:
        "En tu base de datos local, crea una tabla notes con user_id y RLS, y una política de update para editores invitados que solo tenga using (sin with check). Simula con set local role y request.jwt.claims que el invitado cambia el user_id de la nota por el suyo. Comprueba que funciona y ciérralo sin tocar la política.",
      code: {
        lang: "sql",
        source:
          "create table public.notes (id int primary key, user_id uuid not null, editor_id uuid, title text);\nalter table public.notes enable row level security;\ngrant select, update on public.notes to authenticated;\n\ncreate policy \"Los editores editan\" on public.notes for update to authenticated\nusing (editor_id = (select auth.uid()));\n\ncreate policy \"Los editores ven\" on public.notes for select to authenticated\nusing (editor_id = (select auth.uid()) or user_id = (select auth.uid()));\n\ninsert into public.notes values (1, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'Receta');",
      },
      solution:
        "Sin with check, Postgres usa la expresión de using también para validar la fila resultante, y esa expresión solo mira editor_id: la nota sigue «editable por el invitado» aunque ahora user_id también sea suyo, así que el update pasa. RLS no puede expresar «esta columna no cambia» porque no ve el valor anterior de la fila. La solución está en otra capa: los permisos por columna. Al revocar el update general y conceder solo title, el mismo update falla con permission denied antes de llegar a las políticas. Un trigger before update que compare old.user_id con new.user_id sería la alternativa si necesitas reglas más finas.",
      solutionCode: {
        lang: "sql",
        source:
          "begin;\nset local role authenticated;\nset local request.jwt.claims = '{\"sub\": \"00000000-0000-0000-0000-00000000000b\", \"role\": \"authenticated\"}';\nupdate public.notes set user_id = '00000000-0000-0000-0000-00000000000b' where id = 1;\nselect id, user_id from public.notes;\nrollback;\n\nrevoke update on public.notes from authenticated;\ngrant update (title) on public.notes to authenticated;",
      },
    },
    {
      id: "r5b1a03",
      title: "Una cola que reintenta sola",
      statement:
        "Activa la extensión pgmq en tu base de datos local (create extension pgmq), crea una cola jobs y encola tres mensajes. Léelos con un tiempo de invisibilidad de 5 segundos y no los archives, simulando un consumidor que se cae. Vuelve a leer al momento y pasados 6 segundos. Archiva uno, consulta las métricas y explica qué ha pasado con read_ct y por qué el consumidor de una cola así tiene que ser idempotente.",
      code: {
        lang: "sql",
        source:
          "create extension if not exists pgmq;\nselect pgmq.create('jobs');\nselect pgmq.send_batch('jobs', array['{\"n\": 1}', '{\"n\": 2}', '{\"n\": 3}']::jsonb[]);",
      },
      solution:
        "La primera lectura devuelve los tres mensajes con read_ct = 1 y los esconde 5 segundos; una segunda lectura inmediata no devuelve nada, porque siguen invisibles. Pasado ese tiempo reaparecen con read_ct = 2: nadie los archivó, así que la cola asume que el consumidor falló y los vuelve a entregar. Es la garantía de al menos una vez: no se pierde ningún mensaje, pero el mismo trabajo puede ejecutarse dos veces si el consumidor hizo su parte y se cayó antes de archivar. Por eso el consumidor apunta qué trabajos completó (con una clave única por mensaje) y comprueba antes de repetir. Tras archivar uno, metrics da una longitud de 2: el archivado sale de la cola y queda en pgmq.a_jobs como historial.",
      solutionCode: {
        lang: "sql",
        source:
          "select msg_id, read_ct, message from pgmq.read('jobs', 5, 10);\nselect msg_id, read_ct, message from pgmq.read('jobs', 5, 10);\nselect pg_sleep(6);\nselect msg_id, read_ct, message from pgmq.read('jobs', 5, 10);\nselect pgmq.archive('jobs', 1);\nselect queue_length, oldest_msg_age_sec from pgmq.metrics('jobs');",
      },
    },
  ],
  "tests-js-frontend": [
    {
      id: "rb4e001",
      title: "Una tabla de casos para el cupón VERANO10",
      statement:
        "Guarda coupon.js en una carpeta con un package.json que diga \"type\": \"module\". VERANO10 descuenta un 10 % con un pedido mínimo de 15,00 €, y los importes van en céntimos. Escribe coupon.test.js con node:test y node:assert/strict: un array de casos (nombre, subtotal, código, descuento esperado) y un test() por caso dentro de un for. Cubre el caso por debajo del mínimo, el justo en el mínimo, un redondeo de medio céntimo y un código con una errata. Ejecútalo con node --test, sin instalar nada.",
      code: { lang: "js", source: "export const COUPONS = Object.freeze({\n  VERANO10: { percent: 10, minimumCents: 1500 },\n});\n\nexport function discountCents(subtotalCents, code) {\n  const coupon = COUPONS[code];\n\n  if (!coupon || subtotalCents < coupon.minimumCents) {\n    return 0;\n  }\n\n  return Math.round((subtotalCents * coupon.percent) / 100);\n}" },
      solution:
        "Cada caso es una fila de datos y el bucle crea un test con nombre-frase por fila, así que el informe dice qué regla falla y añadir un caso es añadir una línea. Los dos casos que más bugs cazan son los bordes: 1250 frente a 1500 prueba el «menor que» del mínimo (con «menor o igual» fallaría justo el caso de 1500), y 1995 prueba que el 10 % de 199,5 céntimos se redondea a 200 y no se trunca. El código con una O en vez de un cero comprueba que un cupón desconocido no descuenta en vez de romper. Trabajar en céntimos enteros evita que 0,1 + 0,2 te cambie un total. node --test sin argumentos encuentra los *.test.js por sí solo.",
      solutionCode: { lang: "js", source: "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { discountCents } from './coupon.js';\n\nconst CASES = [\n  { name: 'por debajo del mínimo no descuenta', subtotal: 1250, code: 'VERANO10', expected: 0 },\n  { name: 'justo en el mínimo ya descuenta', subtotal: 1500, code: 'VERANO10', expected: 150 },\n  { name: 'redondea al céntimo más cercano', subtotal: 1995, code: 'VERANO10', expected: 200 },\n  { name: 'un código desconocido no descuenta', subtotal: 5000, code: 'VERANO1O', expected: 0 },\n];\n\nfor (const { name, subtotal, code, expected } of CASES) {\n  test(name, () => {\n    assert.equal(discountCents(subtotal, code), expected);\n  });\n}" },
    },
    {
      id: "rb4e002",
      title: "Un fakeFetch que falla alto",
      statement:
        "apply_coupon.js envía el cupón con fetch y devuelve si se aplicó y cuánto descuenta. Pruébalo sin red ni librerías: escribe en el propio test un fakeFetch(rutas) que sustituya globalThis.fetch, apunte cada llamada (método, ruta y parámetros del cuerpo), responda con un Response de verdad según una tabla de rutas y lance un error con el método y la ruta cuando le pidan algo que la tabla no tiene. Devuelve el registro de llamadas con un restore() para dejar fetch como estaba. Escribe tres tests: cupón aceptado, cupón rechazado con un 422 y una ruta no prevista.",
      code: { lang: "js", source: "export async function applyCoupon(cartId, code) {\n  const response = await fetch(`/carrito/${cartId}/cupon`, {\n    method: 'POST',\n    body: new URLSearchParams({ code }),\n  });\n\n  if (!response.ok) {\n    return { isApplied: false, discount: 0 };\n  }\n\n  const { discount } = await response.json();\n\n  return { isApplied: true, discount };\n}" },
      solution:
        "La tabla de rutas hace explícito qué conversación con el servidor espera el test, y el error ante lo no previsto convierte en fallo inmediato lo que con un doble permisivo sería un undefined que explota tres llamadas después. Response es global en Node, así que el código bajo prueba lee status y json() igual que en el navegador. restore() va en t.after para que un test que falle no deje el doble puesto para el siguiente. Una trampa: el registro es un array con una propiedad restore, y assert.deepEqual lo compara también, así que se afirma sobre [...calls].",
      solutionCode: { lang: "js", source: "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { applyCoupon } from './apply_coupon.js';\n\nfunction fakeFetch(routes) {\n  const calls = [];\n  const originalFetch = globalThis.fetch;\n\n  globalThis.fetch = async (url, { method = 'GET', body = null } = {}) => {\n    const key = `${method} ${url}`;\n    calls.push({ key, params: Object.fromEntries(body ?? []) });\n\n    if (!(key in routes)) {\n      throw new Error(`fetch sin respuesta para ${key}`);\n    }\n\n    const { status = 200, json } = routes[key];\n\n    return new Response(JSON.stringify(json), { status });\n  };\n\n  return Object.assign(calls, { restore: () => { globalThis.fetch = originalFetch; } });\n}\n\ntest('un cupón aceptado devuelve el descuento y envía el código', async (t) => {\n  const calls = fakeFetch({ 'POST /carrito/73/cupon': { json: { discount: 250 } } });\n  t.after(calls.restore);\n\n  assert.deepEqual(await applyCoupon(73, 'VERANO10'), { isApplied: true, discount: 250 });\n  assert.deepEqual([...calls], [{ key: 'POST /carrito/73/cupon', params: { code: 'VERANO10' } }]);\n});\n\ntest('un cupón rechazado no descuenta nada', async (t) => {\n  const calls = fakeFetch({ 'POST /carrito/73/cupon': { status: 422, json: { error: 'caducado' } } });\n  t.after(calls.restore);\n\n  assert.deepEqual(await applyCoupon(73, 'VERANO10'), { isApplied: false, discount: 0 });\n});\n\ntest('una ruta que nadie previó falla alto', async (t) => {\n  const calls = fakeFetch({});\n  t.after(calls.restore);\n\n  await assert.rejects(applyCoupon(73, 'VERANO10'), /fetch sin respuesta para POST \\/carrito\\/73\\/cupon/);\n});" },
    },
    {
      id: "rb4e003",
      title: "Probar un debounce sin esperar",
      statement:
        "La búsqueda de pedidos espera 300 ms sin teclear antes de buscar, con el debounce de debounce.js. Escribe un test que no tarde 300 ms: activa los temporizadores falsos de node:test (t.mock.timers.enable con setTimeout), simula que alguien teclea «t», «ta» y, 299 ms después, «taz», y comprueba que no se ha buscado nada hasta que pasan 300 ms desde la última pulsación, y que entonces se busca una sola vez y con «taz».",
      code: { lang: "js", source: "export function debounce(callback, waitMs) {\n  let timer = null;\n\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => callback(...args), waitMs);\n  };\n}" },
      solution:
        "t.mock.timers sustituye setTimeout por un reloj que solo avanza con tick(), así que el test es instantáneo y determinista: nada depende de lo cargada que esté la máquina de CI. La pulsación a los 299 ms es la que distingue un debounce de un throttle: reinicia la cuenta, y por eso tras otros 299 ms sigue sin buscarse nada. El último tick(1) cruza justo el borde y demuestra el valor exacto de la espera. El mock se desactiva solo al acabar el test porque cuelga del contexto t.",
      solutionCode: { lang: "js", source: "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { debounce } from './debounce.js';\n\ntest('solo busca una vez, con el último texto, cuando dejas de teclear', (t) => {\n  t.mock.timers.enable({ apis: ['setTimeout'] });\n  const searches = [];\n  const search = debounce((query) => searches.push(query), 300);\n\n  search('t');\n  search('ta');\n  t.mock.timers.tick(299);\n  search('taz');\n  t.mock.timers.tick(299);\n  assert.deepEqual(searches, []);\n\n  t.mock.timers.tick(1);\n  assert.deepEqual(searches, ['taz']);\n});" },
    },
  ],
  "stimulus": [
    {
      id: "rb3e001",
      title: "Cantidad con límite de stock",
      statement:
        "Guarda cantidad.html y ábrelo con doble clic: carga Stimulus 3.2.2 desde unpkg con un script clásico, sin build. El HTML ya declara el controlador quantity con un value max, dos botones con un param step y los targets count y warning. Escribe el controlador: un value count de tipo Number con default 1, un método change que sume el step sin bajar de 1 ni pasar de max, y que el número visible y el aviso de «No quedan más unidades» se actualicen solos cada vez que cambie count. Compruébalo pulsando + cuatro veces y − cinco.",
      code: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Cantidad con límite de stock</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <div data-controller=\"quantity\" data-quantity-max-value=\"3\">\n    <p>Taza esmaltada</p>\n    <button type=\"button\" data-action=\"quantity#change\" data-quantity-step-param=\"-1\">−</button>\n    <output data-quantity-target=\"count\">1</output>\n    <button type=\"button\" data-action=\"quantity#change\" data-quantity-step-param=\"1\">+</button>\n    <p data-quantity-target=\"warning\" hidden>No quedan más unidades en stock.</p>\n  </div>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('quantity', class extends Stimulus.Controller {\n      change() {}\n    });\n  </script>\n</body>\n</html>" },
      solution:
        "El estado vive en el DOM: change solo escribe this.countValue, y Stimulus llama a countValueChanged cada vez que el atributo data-quantity-count-value cambia, así que pintar está en un único sitio. Ese callback también se ejecuta al conectar con el default, por eso el 1 y el aviso escondido salen bien sin código de arranque. Los params llegan ya convertidos: data-quantity-step-param=\"-1\" es el número -1, no un texto. Con max 3, cuatro + dejan 3 y el aviso visible; cinco − dejan 1 y lo esconden.",
      solutionCode: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Cantidad con límite de stock</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <div data-controller=\"quantity\" data-quantity-max-value=\"3\">\n    <p>Taza esmaltada</p>\n    <button type=\"button\" data-action=\"quantity#change\" data-quantity-step-param=\"-1\">−</button>\n    <output data-quantity-target=\"count\">1</output>\n    <button type=\"button\" data-action=\"quantity#change\" data-quantity-step-param=\"1\">+</button>\n    <p data-quantity-target=\"warning\" hidden>No quedan más unidades en stock.</p>\n  </div>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('quantity', class extends Stimulus.Controller {\n      static targets = ['count', 'warning'];\n      static values = { count: { type: Number, default: 1 }, max: Number };\n\n      change({ params: { step } }) {\n        this.countValue = Math.min(Math.max(this.countValue + step, 1), this.maxValue);\n      }\n\n      countValueChanged(count) {\n        this.countTarget.textContent = count;\n        this.warningTarget.hidden = count < this.maxValue;\n      }\n    });\n  </script>\n</body>\n</html>" },
    },
    {
      id: "rb3e002",
      title: "Un atajo de teclado que no se duplica",
      statement:
        "atajo.html pone el foco en el buscador de pedidos al pulsar «/». El controlador añade el oyente a document en connect y nunca lo quita. Ábrelo, pulsa el botón de quitar y poner el buscador tres veces y luego «/»: el contador sube 4 de golpe, y si quitas el buscador, «/» sigue contando. Arréglalo para que cada conexión deje exactamente un oyente y ninguno al desconectar.",
      code: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Atajo de búsqueda sin fugas</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <p>Pulsaciones de «/» atendidas: <output id=\"handled\">0</output></p>\n  <button type=\"button\" id=\"toggle\">Quitar o volver a poner el buscador</button>\n  <div id=\"slot\">\n    <form role=\"search\" data-controller=\"order-search\">\n      <input type=\"search\" aria-label=\"Buscar pedidos\" data-order-search-target=\"input\">\n    </form>\n  </div>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('order-search', class extends Stimulus.Controller {\n      static targets = ['input'];\n\n      connect() {\n        this.abortController = new AbortController();\n        document.addEventListener('keydown', (event) => this.focusOnSlash(event));\n      }\n\n      disconnect() {\n        this.abortController.abort();\n      }\n\n      focusOnSlash(event) {\n        if (event.key !== '/' || event.target === this.inputTarget) {\n          return;\n        }\n\n        event.preventDefault();\n        this.inputTarget.focus();\n        const handled = document.getElementById('handled');\n        handled.textContent = Number(handled.textContent) + 1;\n      }\n    });\n\n    const slot = document.getElementById('slot');\n    const form = slot.firstElementChild;\n    document.getElementById('toggle').addEventListener('click', () => {\n      if (form.isConnected) {\n        form.remove();\n        return;\n      }\n\n      slot.append(form);\n    });\n  </script>\n</body>\n</html>" },
      solution:
        "Cada connect añadía un oyente nuevo a document y disconnect no quitaba ninguno: tras tres reconexiones había cuatro, y seguían vivos sin el buscador en la página, sujetando el controlador en memoria. Con un AbortController creado en connect y su signal en addEventListener, un solo abort() en disconnect quita el oyente, sin guardar la referencia a la función. Con el arreglo, tres reconexiones y «/» suman 1, y sin buscador ya no suma. Crearlo en connect y no en initialize importa: un AbortController abortado no se puede reutilizar en la siguiente conexión. La opción signal exige Chrome 90, Firefox 86 o Safari 15, dentro del listón del panel.",
      solutionCode: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Atajo de búsqueda sin fugas</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <p>Pulsaciones de «/» atendidas: <output id=\"handled\">0</output></p>\n  <button type=\"button\" id=\"toggle\">Quitar o volver a poner el buscador</button>\n  <div id=\"slot\">\n    <form role=\"search\" data-controller=\"order-search\">\n      <input type=\"search\" aria-label=\"Buscar pedidos\" data-order-search-target=\"input\">\n    </form>\n  </div>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('order-search', class extends Stimulus.Controller {\n      static targets = ['input'];\n\n      connect() {\n        this.abortController = new AbortController();\n        document.addEventListener('keydown', (event) => this.focusOnSlash(event), { signal: this.abortController.signal });\n      }\n\n      disconnect() {\n        this.abortController.abort();\n      }\n\n      focusOnSlash(event) {\n        if (event.key !== '/' || event.target === this.inputTarget) {\n          return;\n        }\n\n        event.preventDefault();\n        this.inputTarget.focus();\n        const handled = document.getElementById('handled');\n        handled.textContent = Number(handled.textContent) + 1;\n      }\n    });\n\n    const slot = document.getElementById('slot');\n    const form = slot.firstElementChild;\n    document.getElementById('toggle').addEventListener('click', () => {\n      if (form.isConnected) {\n        form.remove();\n        return;\n      }\n\n      slot.append(form);\n    });\n  </script>\n</body>\n</html>" },
    },
    {
      id: "rb3e003",
      title: "Un pago que otro controlador puede detener",
      statement:
        "En pagar.html el carrito emite cart:checkout al pulsar «Pagar» y siempre da el pedido por enviado. El total es 12,50 € y el cupón VERANO10 exige 15,00 €. Sin que el carrito conozca las reglas del cupón: completa el controlador coupon-rules (ya recibe el evento por el data-action de la sección) para que lo detenga y explique el motivo cuando el total no llega al mínimo, y haz que el carrito diga «Pago detenido.» en ese caso y no envíe. Prueba también con data-cart-total-cents-value=\"2500\".",
      code: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Pagar solo si el cupón vale</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <section data-controller=\"coupon-rules\" data-coupon-rules-minimum-cents-value=\"1500\"\n           data-action=\"cart:checkout->coupon-rules#check\">\n    <div data-controller=\"cart\" data-cart-total-cents-value=\"1250\">\n      <p>Taza esmaltada × 1 · cupón VERANO10</p>\n      <button type=\"button\" data-action=\"cart#checkout\">Pagar</button>\n      <p data-cart-target=\"status\" role=\"status\"></p>\n    </div>\n    <p data-coupon-rules-target=\"error\" hidden></p>\n  </section>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('cart', class extends Stimulus.Controller {\n      static targets = ['status'];\n      static values = { totalCents: Number };\n\n      checkout() {\n        this.dispatch('checkout', { detail: { totalCents: this.totalCentsValue } });\n        this.statusTarget.textContent = 'Pedido enviado.';\n      }\n    });\n\n    application.register('coupon-rules', class extends Stimulus.Controller {\n      check() {}\n    });\n  </script>\n</body>\n</html>" },
      solution:
        "this.dispatch devuelve el evento, y en Stimulus 3.2.2 lo crea cancelable por defecto (escribir cancelable: true lo deja a la vista de quien lea). El evento sube en burbuja desde el carrito hasta la sección, donde data-action=\"cart:checkout->coupon-rules#check\" lo entrega a coupon-rules de forma síncrona. Si check llama a preventDefault, cuando dispatch vuelve el carrito ya ve event.defaultPrevented y no envía. El carrito no importa ni nombra a coupon-rules: solo pregunta si alguien se opone, así que mañana puede oponerse otra regla sin tocarlo. El prefijo cart: lo pone dispatch a partir del identificador. Con 12,50 € sale «Pago detenido.» y el mensaje del mínimo; con 25,00 €, «Pedido enviado.».",
      solutionCode: { lang: "html", source: "<!doctype html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Pagar solo si el cupón vale</title>\n  <script src=\"https://unpkg.com/@hotwired/stimulus@3.2.2/dist/stimulus.umd.js\"></script>\n</head>\n<body>\n  <section data-controller=\"coupon-rules\" data-coupon-rules-minimum-cents-value=\"1500\"\n           data-action=\"cart:checkout->coupon-rules#check\">\n    <div data-controller=\"cart\" data-cart-total-cents-value=\"1250\">\n      <p>Taza esmaltada × 1 · cupón VERANO10</p>\n      <button type=\"button\" data-action=\"cart#checkout\">Pagar</button>\n      <p data-cart-target=\"status\" role=\"status\"></p>\n    </div>\n    <p data-coupon-rules-target=\"error\" hidden></p>\n  </section>\n  <script>\n    const application = Stimulus.Application.start();\n\n    application.register('cart', class extends Stimulus.Controller {\n      static targets = ['status'];\n      static values = { totalCents: Number };\n\n      checkout() {\n        const event = this.dispatch('checkout', { cancelable: true, detail: { totalCents: this.totalCentsValue } });\n\n        if (event.defaultPrevented) {\n          this.statusTarget.textContent = 'Pago detenido.';\n          return;\n        }\n\n        this.statusTarget.textContent = 'Pedido enviado.';\n      }\n    });\n\n    application.register('coupon-rules', class extends Stimulus.Controller {\n      static targets = ['error'];\n      static values = { minimumCents: Number };\n\n      check(event) {\n        const isBelowMinimum = event.detail.totalCents < this.minimumCentsValue;\n        this.errorTarget.hidden = !isBelowMinimum;\n        this.errorTarget.textContent = isBelowMinimum ? 'VERANO10 exige un pedido mínimo de 15,00 €.' : '';\n\n        if (isBelowMinimum) {\n          event.preventDefault();\n        }\n      }\n    });\n  </script>\n</body>\n</html>" },
    },
  ],
  "gherkin-bdd": [
    {
      id: "rb0e001",
      title: "El escenario que solo entiende el navegador",
      statement:
        "Este escenario de la tienda funciona, pero nadie de negocio lo lee. Reescríbelo para que describa la regla y no los clics, sin perder lo que comprueba. Después pregúntate: si mañana el botón cambia de sitio, ¿qué escenario se rompe, el tuyo o este?",
      code: { lang: "gherkin", source: "# language: es\nCaracterística: Envío\n\n  Escenario: Comprobar envío\n    Dado que abro \"/carrito\"\n    Y hago clic en \"#anadir-taza\"\n    Y escribo \"5\" en \"input[name=unidades]\"\n    Y hago clic en \"#ir-a-caja\"\n    Entonces veo \"0,00 €\" en \".envio\"" },
      solution:
        "El original es un guion de interfaz: mezcla la regla (envío gratis desde 50 €) con detalles incidentales (rutas, selectores, cuántas tazas y a qué precio). Un escenario declarativo nombra el estado de partida en el idioma del negocio, una sola acción y un resultado observable. Así sobrevive a un rediseño, porque los selectores viven en las definiciones de pasos, y además dice por qué el envío sale gratis: el importe roza el umbral. Si quieres cubrir el límite, añade el ejemplo de 49,99 € con su 4,95 €: dos ejemplos de la misma regla, no dos guiones.",
      solutionCode: { lang: "gherkin", source: "# language: es\nCaracterística: Envío gratis a partir de 50 €\n\n  Escenario: Un pedido que llega justo al umbral no paga envío\n    Dado que el carrito tiene productos por 50,00 €\n    Cuando Ana pasa por caja\n    Entonces el envío cuesta 0,00 €\n\n  Escenario: Un céntimo por debajo del umbral paga el envío estándar\n    Dado que el carrito tiene productos por 49,99 €\n    Cuando Ana pasa por caja\n    Entonces el envío cuesta 4,95 €" },
    },
    {
      id: "rb0e002",
      title: "Del rojo al verde con Behat 4",
      statement:
        "En un proyecto vacío con Docker (composer require --dev behat/behat dentro de la imagen composer), automatiza el escenario «un pedido que llega justo al umbral no paga envío» contra una clase Carrito de dominio. Antes de escribir código, ejecuta Behat y lee qué te propone. Pista: si copias un tutorial con behat.yml o con @Given en un docblock, Behat no hará nada con ellos.",
      solution:
        "Behat 4 retiró la configuración YAML y las anotaciones: solo lee configuración en PHP (behat.php o behat.dist.php) y los atributos #[Given], #[When] y #[Then]. Por eso un behat.yml se ignora en silencio y un paso con @Given en el docblock sigue indefinido. El ciclo es el de TDD un nivel más arriba: la primera ejecución marca los pasos como indefinidos y propone snippets (--append-snippets los escribe en el contexto), después quedan pendientes, luego rojos contra el Carrito y por fin verdes al implementar la regla. Ojo con el código de salida: indefinidos y pendientes salen con 0 salvo que añadas --strict, que es lo que quieres en CI. La solución junta en un bloque behat.php, el contexto y un Carrito mínimo que cuenta en céntimos; necesita el autoload de Tienda\\ a src/ en composer.json (y un composer dump-autoload después de añadirlo) y el escenario del reto anterior en features/envio.feature, y con eso los dos ejemplos pasan en verde. En primeros pasos con Behat tienes la misma regla con un objeto Dinero.",
      solutionCode: { lang: "php", source: "<?php\n\n// behat.php\ndeclare(strict_types=1);\n\nuse Behat\\Config\\Config;\nuse Behat\\Config\\Profile;\nuse Behat\\Config\\Suite;\n\nreturn (new Config())\n    ->withProfile(\n        (new Profile('default'))\n            ->withSuite(\n                (new Suite('tienda'))\n                    ->withPaths('%paths.base%/features')\n                    ->withContexts(FeatureContext::class)\n            )\n    );\n\n// features/bootstrap/FeatureContext.php\nfinal class FeatureContext implements Behat\\Behat\\Context\\Context\n{\n    private const CENTIMOS_POR_EURO = 100;\n\n    private Tienda\\Carrito $carrito;\n    private int $envioEnCentimos;\n\n    public function __construct()\n    {\n        $this->carrito = new Tienda\\Carrito();\n    }\n\n    #[Behat\\Step\\Given('que el carrito tiene productos por :importe €')]\n    public function queElCarritoTieneProductosPor(string $importe): void\n    {\n        $this->carrito->anadir($this->aCentimos($importe));\n    }\n\n    #[Behat\\Step\\When('Ana pasa por caja')]\n    public function anaPasaPorCaja(): void\n    {\n        $this->envioEnCentimos = $this->carrito->envioEnCentimos();\n    }\n\n    #[Behat\\Step\\Then('el envío cuesta :importe €')]\n    public function elEnvioCuesta(string $importe): void\n    {\n        $esperado = $this->aCentimos($importe);\n\n        if ($this->envioEnCentimos === $esperado) {\n            return;\n        }\n\n        throw new UnexpectedValueException(sprintf('Se esperaba un envío de %d céntimos y el pedido cobra %d', $esperado, $this->envioEnCentimos));\n    }\n\n    private function aCentimos(string $importe): int\n    {\n        return (int) round((float) str_replace(',', '.', $importe) * self::CENTIMOS_POR_EURO);\n    }\n}\n\n// src/Carrito.php\nnamespace Tienda;\n\nfinal class Carrito\n{\n    private const ENVIO_ESTANDAR_EN_CENTIMOS = 495;\n    private const ENVIO_GRATIS_DESDE_EN_CENTIMOS = 5000;\n    private const ENVIO_GRATIS_EN_CENTIMOS = 0;\n\n    private int $subtotalEnCentimos = 0;\n\n    public function anadir(int $importeEnCentimos): void\n    {\n        $this->subtotalEnCentimos += $importeEnCentimos;\n    }\n\n    public function envioEnCentimos(): int\n    {\n        if ($this->subtotalEnCentimos >= self::ENVIO_GRATIS_DESDE_EN_CENTIMOS) {\n            return self::ENVIO_GRATIS_EN_CENTIMOS;\n        }\n\n        return self::ENVIO_ESTANDAR_EN_CENTIMOS;\n    }\n}" },
    },
    {
      id: "rb0e003",
      title: "El filtro de CI que no ejecuta nada",
      statement:
        "Tu pipeline lanza solo los escenarios de humo que no están en curso, y lleva semanas en verde. Reprodúcelo: etiqueta dos escenarios con @humo y uno con @wip, y ejecuta Behat 4 con el filtro que pondrías intuitivamente. Mira cuántos escenarios corren y con qué código sale. Después arréglalo para que el pipeline no pueda volver a pasar en verde sin ejecutar nada.",
      code: { lang: "bash", source: "vendor/bin/behat --tags \"@humo and not @wip\"\necho \"salida: $?\"" },
      solution:
        "En Behat 4.1.1, --tags no entiende las tag expressions de Cucumber: con «@humo and not @wip» no casa ningún escenario, Behat informa de 0 escenarios y sale con 0, así que el pipeline queda en verde sin haber probado nada. Las expresiones van en --tag-expression. Y para que un filtro mal escrito no vuelva a colarse, se añade --strict: con él, una ejecución sin escenarios (y cualquier paso indefinido o pendiente) sale con 1. Las dos cosas a la vez: la opción correcta y un modo que convierte el silencio en rojo.",
      solutionCode: { lang: "bash", source: "vendor/bin/behat --tag-expression \"@humo and not @wip\" --strict\necho \"salida: $?\"" },
    },
  ],
  "laravel-go": [
    {
      id: "rb1e001",
      title: "Cupones que no se dejan adivinar",
      statement:
        "En tu tienda (la de lg-primer-proyecto, con SQLite), crea handlers/coupons/coupons.go con el handler de abajo, registra route.Post(\"/coupons\", coupons.Store) en routes/api.go y guarda el test en tests/feature/coupons_test.go. Hoy cualquiera puede probar códigos sin fin. Limita el canje a 3 intentos por minuto y por IP con el paquete rate, contando todos los intentos (también los que fallan la validación), y que el cuarto responda 429 con Retry-After aunque traiga el código bueno. Ejecuta los tests desde la carpeta de la tienda con: docker run --rm -v \"$PWD\":/app -w /app golang:1.27-bookworm go test ./...",
      code: { lang: "go", source: "// handlers/coupons/coupons.go\npackage coupons\n\nimport (\n\t\"go.laravel.com/validation\"\n\t\"go.laravel.com/validation/rule\"\n\t\"go.laravel.com/web\"\n)\n\ntype Redeem struct {\n\tCode string `json:\"code\"`\n}\n\nfunc (f *Redeem) Rules() validation.Rules {\n\treturn validation.For(f, rule.Field(&f.Code, rule.Required))\n}\n\nfunc Store(r *web.Request) *web.Response {\n\tform, err := r.Validate[Redeem]()\n\tif err != nil {\n\t\treturn web.Fail(err)\n\t}\n\n\tif form.Code != \"GOPHER10\" {\n\t\treturn web.Invalid(\"code\", \"Ese cupón no existe.\")\n\t}\n\n\treturn web.JSON(map[string]int{\"discount_percent\": 10})\n}\n\n// tests/feature/coupons_test.go\npackage feature_test\n\nimport (\n\t\"testing\"\n\n\t\"app/tests\"\n)\n\nfunc TestTheRightCouponGivesItsDiscount(t *testing.T) {\n\tclient := tests.New(t)\n\n\tclient.PostJSON(\"/api/coupons\", map[string]string{\"code\": \"GOPHER10\"}).\n\t\tAssertOK().\n\t\tAssertJSONPath(\"discount_percent\", 10)\n}\n\nfunc TestGuessingCouponsStopsAfterThreeTries(t *testing.T) {\n\tclient := tests.New(t)\n\n\tfor range 3 {\n\t\tclient.PostJSON(\"/api/coupons\", map[string]string{\"code\": \"ADIVINA\"}).AssertUnprocessable()\n\t}\n\n\tclient.PostJSON(\"/api/coupons\", map[string]string{\"code\": \"GOPHER10\"}).\n\t\tAssertTooManyRequests().\n\t\tAssertHeader(\"Retry-After\", \"20\")\n}" },
      solution:
        "rate.Attempt comprueba y anota el intento en una sola operación sobre la caché, así que dos peticiones simultáneas no pueden colarse las dos por el último hueco, que es lo que pasa con rate.Check seguido de rate.Hit. Va antes de validar para que también cuenten los intentos mal formados, y la clave lleva la IP para que cada cliente tenga su cubo. El límite es un cubo de fichas: 3 por minuto devuelve una ficha cada 20 segundos, por eso el 429 trae Retry-After 20. Pasar el *rate.TooManyAttemptsError a web.Fail es lo que pone el 429 y las cabeceras X-RateLimit. En los tests la caché es memory (tests/tests.go); en producción con varias instancias el contador necesita un CACHE_STORE compartido, como database o redis.",
      solutionCode: { lang: "go", source: "// handlers/coupons/coupons.go\npackage coupons\n\nimport (\n\t\"go.laravel.com/rate\"\n\t\"go.laravel.com/validation\"\n\t\"go.laravel.com/validation/rule\"\n\t\"go.laravel.com/web\"\n)\n\ntype Redeem struct {\n\tCode string `json:\"code\"`\n}\n\nfunc (f *Redeem) Rules() validation.Rules {\n\treturn validation.For(f, rule.Field(&f.Code, rule.Required))\n}\n\nfunc Store(r *web.Request) *web.Response {\n\tif _, err := rate.Attempt(r, \"coupons:\"+r.IP(), rate.PerMinute(3)); err != nil {\n\t\treturn web.Fail(err)\n\t}\n\n\tform, err := r.Validate[Redeem]()\n\tif err != nil {\n\t\treturn web.Fail(err)\n\t}\n\n\tif form.Code != \"GOPHER10\" {\n\t\treturn web.Invalid(\"code\", \"Ese cupón no existe.\")\n\t}\n\n\treturn web.JSON(map[string]int{\"discount_percent\": 10})\n}" },
    },
    {
      id: "rb1e002",
      title: "El recibo que salía sin pedido",
      statement:
        "Añade el job jobs.SendReceipt a jobs.All y crea billing/billing.go y tests/feature/billing_test.go con el código de abajo. Confirm despacha el recibo dentro de una transacción, pero el test falla: cuando no hay stock la transacción se deshace y aun así el job llega a la cola. Encuentra por qué y arréglalo sin llamar a db.AfterCommit. Ejecuta los tests desde la carpeta de la tienda con: docker run --rm -v \"$PWD\":/app -w /app golang:1.27-bookworm go test ./...",
      code: { lang: "go", source: "// jobs/send_receipt.go\npackage jobs\n\nimport (\n\t\"context\"\n\n\t\"log/slog\"\n)\n\ntype SendReceipt struct {\n\tOrderID int64 `json:\"order_id\"`\n}\n\nfunc (j SendReceipt) Handle(ctx context.Context) error {\n\tslog.InfoContext(ctx, \"receipt sent\", \"order_id\", j.OrderID)\n\n\treturn nil\n}\n\n// billing/billing.go\npackage billing\n\nimport (\n\t\"context\"\n\t\"errors\"\n\n\t\"go.laravel.com/db\"\n\t\"go.laravel.com/queue\"\n\n\t\"app/jobs\"\n)\n\nvar ErrOutOfStock = errors.New(\"sin stock\")\n\nfunc Confirm(ctx context.Context, orderID int64, inStock bool) error {\n\treturn db.Transaction(ctx, func(tx context.Context) error {\n\t\tif _, err := queue.Dispatch(ctx, jobs.SendReceipt{OrderID: orderID}); err != nil {\n\t\t\treturn err\n\t\t}\n\n\t\tif !inStock {\n\t\t\treturn ErrOutOfStock\n\t\t}\n\n\t\treturn nil\n\t})\n}\n\n// tests/feature/billing_test.go\npackage feature_test\n\nimport (\n\t\"errors\"\n\t\"testing\"\n\n\t\"go.laravel.com/queuetest\"\n\n\t\"app/billing\"\n\t\"app/jobs\"\n\t\"app/tests\"\n)\n\nfunc TestTheReceiptWaitsForTheCommit(t *testing.T) {\n\tclient := tests.New(t)\n\tqueued := queuetest.New(client)\n\n\terr := billing.Confirm(client.Context(), 1, false)\n\tif !errors.Is(err, billing.ErrOutOfStock) {\n\t\tt.Fatalf(\"Confirm = %v, want ErrOutOfStock\", err)\n\t}\n\tqueued.AssertNothingPushed()\n\n\tif err := billing.Confirm(client.Context(), 2, true); err != nil {\n\t\tt.Fatal(err)\n\t}\n\tqueued.AssertPushed(func(job queuetest.Job[jobs.SendReceipt]) bool { return job.Job.OrderID == 2 })\n}" },
      solution:
        "queue.Dispatch ya espera al commit por dentro: registra el envío con db.AfterCommit sobre el ctx que recibe. Si ese ctx es el de la transacción (tx), el job sale solo cuando la transacción hace commit y se descarta si hace rollback. El fallo era despachar con ctx, el contexto de fuera: para ese contexto no hay transacción activa, así que AfterCommit ejecuta el envío al momento, antes de saber si habrá rollback. Basta con pasar tx a queue.Dispatch. Lo mismo vale para event.Dispatch y workflow.Start: dentro de db.Transaction, siempre con el ctx de la transacción.",
      solutionCode: { lang: "go", source: "// billing/billing.go\npackage billing\n\nimport (\n\t\"context\"\n\t\"errors\"\n\n\t\"go.laravel.com/db\"\n\t\"go.laravel.com/queue\"\n\n\t\"app/jobs\"\n)\n\nvar ErrOutOfStock = errors.New(\"sin stock\")\n\nfunc Confirm(ctx context.Context, orderID int64, inStock bool) error {\n\treturn db.Transaction(ctx, func(tx context.Context) error {\n\t\tif _, err := queue.Dispatch(tx, jobs.SendReceipt{OrderID: orderID}); err != nil {\n\t\t\treturn err\n\t\t}\n\n\t\tif !inStock {\n\t\t\treturn ErrOutOfStock\n\t\t}\n\n\t\treturn nil\n\t})\n}" },
    },
    {
      id: "rb1e003",
      title: "Reserva fallida, cobro devuelto",
      statement:
        "Crea workflows/pre_order.go y workflows/workflows.go (var All = []any{PreOrder{}}), añade Workflows: workflows.All a laravel.Options en bootstrap/app.go y guarda el test en tests/feature/pre_order_test.go. El workflow cobra y luego reserva, pero sin stock se queda reintentando la reserva para siempre y el cobro nunca se devuelve. Haz que la falta de stock termine el run sin más reintentos y que, en ese caso, se ejecute un paso \"refund payment\" con el id del cobro antes de fallar con el error original. Ejecuta los tests desde la carpeta de la tienda con: docker run --rm -v \"$PWD\":/app -w /app golang:1.27-bookworm go test ./...",
      code: { lang: "go", source: "// workflows/pre_order.go\npackage workflows\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\n\t\"go.laravel.com/workflow\"\n)\n\nconst stockLeft = 3\n\nvar ErrNoStock = errors.New(\"no queda stock para la reserva\")\n\ntype PreOrder struct {\n\tQuantity int `json:\"quantity\"`\n}\n\nfunc (PreOrder) WorkflowName() string {\n\treturn \"orders.pre-order\"\n}\n\nfunc (w PreOrder) Handle(run *workflow.Run) error {\n\t_, err := run.Step(\"charge payment\", w.charge)\n\tif err != nil {\n\t\treturn err\n\t}\n\n\treturn run.Do(\"reserve stock\", w.reserve)\n}\n\nfunc (w PreOrder) charge(ctx context.Context) (string, error) {\n\treturn fmt.Sprintf(\"ch_%d\", w.Quantity), nil\n}\n\nfunc (w PreOrder) reserve(ctx context.Context) error {\n\tif w.Quantity > stockLeft {\n\t\treturn ErrNoStock\n\t}\n\n\treturn nil\n}\n\n// tests/feature/pre_order_test.go\npackage feature_test\n\nimport (\n\t\"testing\"\n\n\t\"go.laravel.com/workflowtest\"\n\n\t\"app/tests\"\n\t\"app/workflows\"\n)\n\nfunc TestAPreOrderWithStockIsNotRefunded(t *testing.T) {\n\tclient := tests.New(t)\n\n\tworkflowtest.Start(client, workflows.PreOrder{Quantity: 2}).\n\t\tAssertCompleted().\n\t\tAssertStepRan(\"reserve stock\").\n\t\tAssertStepNotRan(\"refund payment\")\n}\n\nfunc TestAPreOrderWithoutStockIsRefunded(t *testing.T) {\n\tclient := tests.New(t)\n\n\tworkflowtest.Start(client, workflows.PreOrder{Quantity: 5}).\n\t\tAssertFailedWith(\"no queda stock para la reserva\").\n\t\tAssertStepTries(\"reserve stock\", 1).\n\t\tAssertStepRan(\"refund payment\")\n}" },
      solution:
        "Un error normal en run.Do se trata como pasajero: el paso queda pendiente y se reintenta, por eso el run se quedaba esperando. workflow.Fatal marca el error como definitivo, así que el paso falla al primer intento. La compensación va en su propio run.Do porque el workflow se reejecuta desde el principio en cada reanudación (replay): los pasos ya completados devuelven su resultado guardado en vez de repetirse, y así el id del cobro es el mismo y la devolución no se hace dos veces. Fuera de un paso, el código del workflow se repetiría en cada replay. Tras compensar se devuelve el error de la reserva para que el run quede fallido con su causa.",
      solutionCode: { lang: "go", source: "// workflows/pre_order.go\npackage workflows\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"log/slog\"\n\n\t\"go.laravel.com/workflow\"\n)\n\nconst stockLeft = 3\n\nvar ErrNoStock = errors.New(\"no queda stock para la reserva\")\n\ntype PreOrder struct {\n\tQuantity int `json:\"quantity\"`\n}\n\nfunc (PreOrder) WorkflowName() string {\n\treturn \"orders.pre-order\"\n}\n\nfunc (w PreOrder) Handle(run *workflow.Run) error {\n\tchargeID, err := run.Step(\"charge payment\", w.charge)\n\tif err != nil {\n\t\treturn err\n\t}\n\n\tif err := run.Do(\"reserve stock\", w.reserve); err != nil {\n\t\tif refundErr := run.Do(\"refund payment\", refund(chargeID)); refundErr != nil {\n\t\t\treturn refundErr\n\t\t}\n\n\t\treturn err\n\t}\n\n\treturn nil\n}\n\nfunc (w PreOrder) charge(ctx context.Context) (string, error) {\n\treturn fmt.Sprintf(\"ch_%d\", w.Quantity), nil\n}\n\nfunc (w PreOrder) reserve(ctx context.Context) error {\n\tif w.Quantity > stockLeft {\n\t\treturn workflow.Fatal(ErrNoStock)\n\t}\n\n\treturn nil\n}\n\nfunc refund(chargeID string) func(ctx context.Context) error {\n\treturn func(ctx context.Context) error {\n\t\tslog.InfoContext(ctx, \"payment refunded\", \"charge\", chargeID)\n\n\t\treturn nil\n\t}\n}" },
    },
  ],
  "laravel-rust": [
    {
      id: "rb5e001",
      title: "El chequeo interno que recibía 400",
      statement:
        "Con la tienda desplegada como en lr-a-produccion (compose.prod.yaml y .env.production, con APP_URL apuntando al dominio público; en el laboratorio, http://localhost:8000), añade a compose.prod.yaml, dentro de services, el servicio smoke de abajo: comprueba la tienda desde dentro de la red de Compose. Lánzalo con docker compose -f compose.prod.yaml run --rm smoke. Imprime 400 aunque desde el navegador todo responde. Haz que smoke reciba 200 sin cambiar APP_ENV ni APP_URL (los enlaces de los correos tienen que seguir apuntando al dominio público) y sin que la tienda empiece a aceptar cualquier host. Reconstruye la imagen con docker build -t tienda:latest . y vuelve a lanzar smoke.",
      code: { lang: "yaml", source: "# compose.prod.yaml, dentro de services:\n  smoke:\n    image: curlimages/curl\n    command: [\"-s\", \"-o\", \"/dev/null\", \"-w\", \"%{http_code}\\n\", \"http://app:8000/products\"]\n    depends_on:\n      - app" },
      solution:
        "El 400 no lo da la red sino TrustHosts: en producción Laravel solo atiende peticiones para el host de APP_URL y sus subdominios, y smoke llega con Host: app:8000, el nombre del servicio. Cambiar APP_URL a http://app:8000 arreglaría smoke y rompería los enlaces absolutos (el reset de contraseña, los correos), que saldrían con un host que el cliente no puede abrir. Lo correcto es añadir el nombre interno con middleware.trust_hosts en src/app.rs. La lista sustituye a la de por defecto, así que hay que repetir el host de APP_URL (localhost en el laboratorio, tu dominio en producción); cualquier otro host sigue recibiendo 400. Aceptar app es seguro porque ese nombre solo resuelve dentro de la red de Compose: un Host falsificado con app solo fabricaría enlaces que fuera de esa red no llevan a ninguna parte.",
      solutionCode: { lang: "rust", source: "// src/app.rs\nuse laravel::foundation::ApplicationBuilder;\nuse laravel::{Application, inertia, model};\n\nuse crate::http::middleware::{HandleInertiaRequests, add_currency, example_middleware};\nuse crate::models::User;\nuse crate::routes;\n\nlaravel::db::migrations!(fn migrations = \"database/migrations\");\n\npub fn configure() -> ApplicationBuilder {\n    Application::configure()\n        .with_migrations(migrations())\n        .with_schema(laravel::db::schema!(\"database/schema\"))\n        .with_auth(|auth, _| {\n            auth.session::<model::Users<User>>();\n        })\n        .with_routing(|routing, _| {\n            routing\n                .web(routes::web::routes)\n                .api(routes::api::routes)\n                .channels(routes::channels::routes)\n                .health(\"/up\");\n        })\n        .with_middleware(|middleware, _| {\n            middleware.trust_hosts([\"localhost\", \"app\"]);\n\n            middleware.web(|web| {\n                web.append(inertia::middleware(HandleInertiaRequests))\n                    .append(example_middleware)\n                    .append(add_currency);\n            });\n        })\n}\n\npub fn create() -> Application {\n    configure().create()\n}" },
    },
    {
      id: "rb5e002",
      title: "Stock negativo",
      statement:
        "En la tienda tal como queda al final del curso, crea src/inventory.rs con la función de abajo (un ajuste de inventario para mermas y devoluciones), declárala con pub mod inventory; en src/lib.rs y guarda el test en tests/inventory.rs. reserve_stock comprueba el stock antes de descontar, pero este ajuste no: una merma de 5 tazas cuando quedan 3 deja el stock en -2 y el segundo test falla. Haz que el ajuste responda con un error 409 y deje el stock como estaba, sin comprobar el stock en Rust antes de escribir: la regla tiene que valer también para cualquier otro código que escriba en products. Ejecuta los tests desde la carpeta de la tienda con: docker compose run --rm app cargo test --test inventory",
      code: { lang: "rust", source: "// src/inventory.rs\nuse laravel::model::update;\n\nuse crate::models::Product;\n\npub async fn adjust_stock(product_id: u64, delta: i32) -> laravel::Result<()> {\n    let mut product = Product::find_or_fail(product_id).await?;\n\n    update!(product { stock += delta }).await?;\n\n    Ok(())\n}\n\n// tests/inventory.rs\nuse app::inventory::adjust_stock;\nuse app::models::Product;\nuse laravel::model::create;\nuse laravel::numeric::Decimal;\nuse laravel::testing::prelude::*;\n\n#[laravel::test]\nasync fn a_return_adds_stock(app: Application) -> laravel::Result<()> {\n    let mug = create!(Product { name: \"Taza\", sku: \"TAZA-1\", price: \"12.50\".parse::<Decimal>()?, stock: 3 }).await?;\n\n    adjust_stock(mug.id, 2).await?;\n\n    app.assert_database_has(\"products\", json!({ \"id\": mug.id, \"stock\": 5 })).await;\n\n    Ok(())\n}\n\n#[laravel::test]\nasync fn a_shrinkage_larger_than_the_stock_is_a_conflict(app: Application) -> laravel::Result<()> {\n    let mug = create!(Product { name: \"Taza\", sku: \"TAZA-1\", price: \"12.50\".parse::<Decimal>()?, stock: 3 }).await?;\n\n    let error = adjust_stock(mug.id, -5).await.expect_err(\"the stock can't go below zero\");\n\n    assert_eq!(error.status(), 409);\n    app.assert_database_has(\"products\", json!({ \"id\": mug.id, \"stock\": 3 })).await;\n\n    Ok(())\n}" },
      solution:
        "La regla va en la base de datos: una migración nueva añade el CHECK stock >= 0 a products. Nueva, y no editando la de lr-primer-proyecto, porque las migraciones de Laravel Rust solo van hacia delante y la vieja ya está ejecutada en cualquier base existente. update!(product { stock += delta }) genera una sola sentencia atómica (stock = stock + delta), así que no hay lectura que se pueda quedar vieja, y es PostgreSQL quien rechaza la fila si queda negativa. db::is_check_violation reconoce ese error y se traduce a NegativeStock, con #[status(409)] como el OutOfStock de lr-base-de-datos; cualquier otro error sigue su camino. Comprobar en Rust (leer el stock, comparar y escribir) dejaría la regla en esta función y abriría una carrera entre la lectura y la escritura; el CHECK protege a todo el que escriba en products, también a un futuro importador o a una consulta a mano.",
      solutionCode: { lang: "rust", source: "// database/migrations/2026_12_14_100000_add_stock_check_to_products_table.rs\nuse laravel::db::{Transaction, col};\n\npub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {\n    tx.schema()\n        .alter(\"products\", |table| {\n            table.check(\"products_stock_check\", col(\"stock\").ge(0));\n        })\n        .await\n}\n\n// src/inventory.rs\nuse laravel::db;\nuse laravel::errors::Status;\nuse laravel::model::update;\n\nuse crate::models::Product;\n\n#[derive(Debug, thiserror::Error, Status)]\n#[error(\"Product {0} can't have negative stock\")]\n#[status(409)]\npub struct NegativeStock(pub u64);\n\npub async fn adjust_stock(product_id: u64, delta: i32) -> laravel::Result<()> {\n    let mut product = Product::find_or_fail(product_id).await?;\n\n    match update!(product { stock += delta }).await {\n        Err(error) if db::is_check_violation(&error) => Err(NegativeStock(product_id).into()),\n        Err(error) => Err(error),\n        Ok(_) => Ok(()),\n    }\n}" },
    },
    {
      id: "rb5e003",
      title: "El correo de un cupón que no existe",
      statement:
        "En la tienda tal como queda al final del curso, crea src/gifts.rs y la vista resources/views/mail/coupon-gift.html con el código de abajo, declara pub mod gifts; en src/lib.rs y guarda el test en tests/gifts.rs. grant_coupons regala un cupón a cada cliente de una lista, todo o nada: si un código ya existe, la transacción se deshace y no queda ningún cupón. Pero el segundo test falla, porque el primer cliente recibe igualmente su correo con un cupón que no existe. Arréglalo sin sacar el dispatch de la transacción. Ejecuta los tests desde la carpeta de la tienda con: docker compose run --rm app cargo test --test gifts",
      code: { lang: "rust", source: "// src/gifts.rs\nuse laravel::db::{self, values};\nuse laravel::event::{Event, listener};\nuse laravel::mail::{self, Mailable};\nuse laravel::queue::Queueable;\n\nuse crate::models::User;\n\n#[derive(Event, Queueable)]\npub struct CouponGranted {\n    pub user_id: u64,\n    pub code: String,\n}\n\n#[derive(Mailable)]\n#[mail(subject = \"Tu cupón {code}\")]\npub struct CouponGift {\n    pub code: String,\n}\n\npub async fn grant_coupons(users: &[User], campaign: &str) -> laravel::Result<()> {\n    db::transaction(async |_| {\n        let now = laravel::now();\n\n        for user in users {\n            let code = format!(\"{campaign}-{}\", user.id);\n\n            db::table(\"coupons\")\n                .insert(values! { code: &code, percent: 10, active: true, created_at: &now, updated_at: &now })\n                .await?;\n\n            CouponGranted { user_id: user.id, code }.dispatch().await?;\n        }\n\n        Ok(())\n    })\n    .await\n}\n\n#[listener(at_dispatch)]\npub async fn send_coupon_gift(event: Event<CouponGranted>) -> laravel::Result<()> {\n    let customer = User::find_or_fail(event.user_id).await?;\n\n    mail::to((customer.email.as_str(), customer.name.as_str()))\n        .send(CouponGift { code: event.code.clone() })\n        .await?;\n\n    Ok(())\n}\n\n// resources/views/mail/coupon-gift.html\n{% extends \"laravel::mail.message\" %}\n\n{% block content %}\n    <h1>Un regalo para ti</h1>\n    <p>Usa el cupón <strong>{{ code }}</strong> en tu próxima compra.</p>\n{% endblock %}\n\n// tests/gifts.rs\nuse app::gifts::{CouponGift, grant_coupons};\nuse app::models::User;\nuse laravel::db::{self, values};\nuse laravel::mail;\nuse laravel::testing::prelude::*;\n\n#[laravel::test]\nasync fn every_customer_gets_their_coupon(app: Application) -> laravel::Result<()> {\n    let customers = vec![User::factory().create().await?, User::factory().create().await?];\n    let mail = mail::fake();\n\n    grant_coupons(&customers, \"NAVIDAD\").await?;\n\n    mail.assert_sent_times::<CouponGift>(2);\n    app.assert_database_count(\"coupons\", 2).await;\n\n    Ok(())\n}\n\n#[laravel::test]\nasync fn a_batch_that_rolls_back_sends_no_email(app: Application) -> laravel::Result<()> {\n    let customers = vec![User::factory().create().await?, User::factory().create().await?];\n    let now = laravel::now();\n    db::table(\"coupons\")\n        .insert(values! { code: format!(\"NAVIDAD-{}\", customers[1].id), percent: 5, active: true, created_at: &now, updated_at: &now })\n        .await?;\n    let mail = mail::fake();\n\n    assert!(grant_coupons(&customers, \"NAVIDAD\").await.is_err());\n\n    mail.assert_nothing_sent();\n    app.assert_database_count(\"coupons\", 1).await;\n\n    Ok(())\n}" },
      solution:
        "#[listener(at_dispatch)] corre en el momento del dispatch, dentro de la transacción: el correo del primer cliente sale antes de que el insert del segundo falle, y el rollback deshace los cupones pero no puede deshacer un correo enviado. at_dispatch es para lo que tiene que confirmarse o deshacerse con la transacción, como reserve_stock en lr-colas-eventos-y-tareas, que escribe en la base. Un efecto externo tiene que esperar al commit: con #[listener(queued)] Laravel encola el job solo cuando la transacción confirma y lo descarta si hace rollback, y además el envío gana reintentos y sale del camino de la petición. Un listener sin opciones también esperaría al commit, pero correría en el mismo proceso y un fallo del proveedor llegaría como AfterCommitError con los cupones ya guardados. En los tests QUEUE_CONNECTION=sync ejecuta el job justo tras el commit, por eso mail::fake ve los dos correos del primer test.",
      solutionCode: { lang: "rust", source: "// src/gifts.rs\nuse laravel::db::{self, values};\nuse laravel::event::{Event, listener};\nuse laravel::mail::{self, Mailable};\nuse laravel::queue::Queueable;\n\nuse crate::models::User;\n\n#[derive(Event, Queueable)]\npub struct CouponGranted {\n    pub user_id: u64,\n    pub code: String,\n}\n\n#[derive(Mailable)]\n#[mail(subject = \"Tu cupón {code}\")]\npub struct CouponGift {\n    pub code: String,\n}\n\npub async fn grant_coupons(users: &[User], campaign: &str) -> laravel::Result<()> {\n    db::transaction(async |_| {\n        let now = laravel::now();\n\n        for user in users {\n            let code = format!(\"{campaign}-{}\", user.id);\n\n            db::table(\"coupons\")\n                .insert(values! { code: &code, percent: 10, active: true, created_at: &now, updated_at: &now })\n                .await?;\n\n            CouponGranted { user_id: user.id, code }.dispatch().await?;\n        }\n\n        Ok(())\n    })\n    .await\n}\n\n#[listener(queued, queue = \"emails\", tries = 3)]\npub async fn send_coupon_gift(event: Event<CouponGranted>) -> laravel::Result<()> {\n    let customer = User::find_or_fail(event.user_id).await?;\n\n    mail::to((customer.email.as_str(), customer.name.as_str()))\n        .send(CouponGift { code: event.code.clone() })\n        .await?;\n\n    Ok(())\n}" },
    },
  ],
  "capacitor": [
    {
      id: "rb8e001",
      title: "El carrito que sobrevive a un dato roto",
      statement:
        "En la tienda del curso (tal como queda al final de cp-testing), guarda el test de abajo en test/reto-carrito.test.js. Añade a src/js/carrito.js una función quitar(carrito, idProducto) que reste una unidad y borre la línea al llegar a cero, y haz que el almacén de src/js/almacen-carrito.js arranque con el carrito vacío cuando lo guardado en Preferences no es JSON válido, en vez de romper el arranque de la app. Pásalo con node --test y el doble en memoria, sin Capacitor ni dispositivo. Ejecuta la suite desde la carpeta de la tienda con: docker run --rm -v \"$PWD\":/app -w /app node:lts-bookworm-slim npm test",
      code: { lang: "js", source: "// test/reto-carrito.test.js\nimport { test } from \"node:test\";\nimport assert from \"node:assert/strict\";\nimport { anadir, carritoVacio, quitar } from \"../src/js/carrito.js\";\nimport { crearAlmacenCarrito } from \"../src/js/almacen-carrito.js\";\nimport { preferencesEnMemoria } from \"./support/dobles.js\";\n\ntest(\"quitar resta una unidad del producto\", () => {\n  const conDosTazas = anadir(anadir(carritoVacio(), \"taza\"), \"taza\");\n\n  assert.deepEqual(quitar(conDosTazas, \"taza\"), { lineas: { taza: 1 } });\n});\n\ntest(\"quitar la última unidad borra la línea\", () => {\n  const conUnaTaza = anadir(carritoVacio(), \"taza\");\n\n  assert.deepEqual(quitar(conUnaTaza, \"taza\"), carritoVacio());\n});\n\ntest(\"quitar un producto que no está deja el carrito igual\", () => {\n  const conUnaTaza = anadir(carritoVacio(), \"taza\");\n\n  assert.deepEqual(quitar(conUnaTaza, \"camiseta\"), conUnaTaza);\n});\n\ntest(\"un carrito guardado corrupto arranca vacío\", async () => {\n  const preferences = preferencesEnMemoria({ \"tienda.carrito\": \"{\\\"lineas\\\": {\\\"taza\\\": 2\" });\n  const almacen = crearAlmacenCarrito(preferences);\n\n  assert.deepEqual(await almacen.cargar(), carritoVacio());\n});" },
      solution:
        "El almacén recibe Preferences como parámetro, así que el test le pasa preferencesEnMemoria de test/support/dobles.js y no necesita Capacitor: es el mismo patrón que la tienda usa desde cp-plugins-oficiales. El try/catch va en el almacén y no en carrito.js porque un valor corrupto es un problema de persistencia: la lógica del carrito sigue siendo pura y no sabe que existe un JSON. Captura solo SyntaxError, que es lo que lanza JSON.parse con un texto inválido; cualquier otro error, como un fallo del plugin, debe seguir subiendo en vez de esconderse tras un carrito vacío. quitar devuelve un carrito nuevo, igual que anadir, y borra la línea con desestructuración para que unidades y totalCentimos no arrastren productos a cero. La suite pasa de 45 a 49 tests.",
      solutionCode: { lang: "js", source: "// src/js/carrito.js (añade al final)\nexport function quitar(carrito, idProducto) {\n  const cantidadActual = carrito.lineas[idProducto] ?? 0;\n\n  if (cantidadActual <= 1) {\n    const { [idProducto]: _quitada, ...resto } = carrito.lineas;\n\n    return { lineas: resto };\n  }\n\n  return { lineas: { ...carrito.lineas, [idProducto]: cantidadActual - 1 } };\n}\n\n// src/js/almacen-carrito.js\nimport { carritoVacio } from \"./carrito.js\";\n\nconst CLAVE_CARRITO = \"tienda.carrito\";\n\nexport function crearAlmacenCarrito(preferences) {\n  return {\n    async cargar() {\n      const { value } = await preferences.get({ key: CLAVE_CARRITO });\n\n      if (value === null) {\n        return carritoVacio();\n      }\n\n      try {\n        return JSON.parse(value);\n      } catch (error) {\n        if (!(error instanceof SyntaxError)) {\n          throw error;\n        }\n\n        return carritoVacio();\n      }\n    },\n    async guardar(carrito) {\n      await preferences.set({ key: CLAVE_CARRITO, value: JSON.stringify(carrito) });\n    },\n    async vaciar() {\n      await preferences.remove({ key: CLAVE_CARRITO });\n    },\n  };\n}" },
    },
    {
      id: "rb8e002",
      title: "Lo que pesa y lo que tarda tu APK",
      statement:
        "Desde la carpeta de la tienda, lanza las dos etapas de cp-android-sin-android-studio: la web y el sync en node:lts-bookworm-slim, y el APK con scripts/build-apk.sh en eclipse-temurin:21-jdk (proyecto en /app, cachés en $HOME/.cache/tienda-android), con time delante del docker run del APK. Repite la etapa del APK sin tocar nada. Apunta de cada pasada el tiempo total, la línea «### SDK listo en» y el tamaño de android/app/build/outputs/apk/debug/app-debug.apk. Después instala un plugin que la tienda no usa (npm install @capacitor/haptics@^9.0.0), repite las dos etapas y compara; deshazlo con npm uninstall @capacitor/haptics, npm run build y npx cap sync android. Para ver dónde está el peso, lista el APK con jar tvf.",
      code: { lang: "bash", source: "CACHE=\"$HOME/.cache/tienda-android\"\nmkdir -p \"$CACHE/android-sdk\" \"$CACHE/gradle\"\ndocker run --rm -v \"$PWD\":/app -w /app node:lts-bookworm-slim \\\n  bash -c \"npm ci && npm run build && npx cap sync android\"\ntime docker run --rm --platform linux/amd64 \\\n  -v \"$PWD\":/app -w /app \\\n  -v \"$CACHE/android-sdk\":/sdk \\\n  -v \"$CACHE/gradle\":/root/.gradle \\\n  eclipse-temurin:21-jdk bash scripts/build-apk.sh\ndocker run --rm -v \"$PWD\":/app -w /app eclipse-temurin:21-jdk \\\n  bash -c \"jar tvf android/app/build/outputs/apk/debug/app-debug.apk | sort -rn | head -8\"" },
      solution:
        "Lo primero que se nota es el SDK: en la lección pasó de 74 s a 9 s porque /sdk ya tenía los paquetes. La caché de Gradle en /root/.gradle ahorra descargar la distribución y las dependencias, no compilar: el script usa --no-daemon y cada docker run es un contenedor nuevo, así que no hay un daemon caliente que aprovechar. Lo que sí evita trabajo es android/app/build, que vive en tu carpeta: en la segunda pasada Gradle ve que las entradas no han cambiado y salta tareas; en un CI que clona el repo esa carpeta no existe y se compila todo. En un Mac con Apple Silicon el contenedor va emulado y el tiempo de compilar varía con la carga de la máquina, así que mide más de una vez. En el tamaño, jar tvf enseña que casi todo son los classes*.dex (Capacitor, AndroidX y Kotlin) y que tu web, assets/public, son unos pocos KB. npx cap sync incluye Haptics aunque ningún import lo use, porque mira las dependencias de package.json y no tu código: el APK gana sus clases Java aunque la app nunca vibre. Lo que dispara el tamaño son las librerías nativas que trae un plugin, no su JavaScript: el escáner de cp-camara-y-escaner subió el APK de 4 755 392 a 42 786 808 bytes por ML Kit y sus .so para cuatro arquitecturas; Haptics solo trae seis clases Java y depende de AppCompat, que la app ya tenía.",
    },
    {
      id: "rb8e003",
      title: "La cola de pedidos que no duplica",
      statement:
        "En la tienda del curso, escribe test/reto-cola.test.js con networkFalsa y preferencesEnMemoria de test/support/dobles.js. Encola tres pedidos sin conexión (crearPedido con ids fijos), conecta la red con vigilarRed para que cada aviso con connected lance procesarCola, y usa como backend el doble de abajo, que corta la conexión en la segunda llamada. Da red una vez, comprueba qué llegó y qué queda en la cola, y vuelve a dar red con dos avisos seguidos (wifi y luego datos). Comprueba que el backend recibe cada pedido una sola vez, en orden y con el id con que se creó, y que la cola acaba vacía. Ejecuta: docker run --rm -v \"$PWD\":/app -w /app node:lts-bookworm-slim node --test test/reto-cola.test.js. Para saber si tu test vigila algo, quita la protección de envioEnCurso en src/js/cola-pedidos.js y comprueba que falla.",
      code: { lang: "js", source: "// test/reto-cola.test.js (el backend de pruebas)\nfunction backendQueSeCortaEnLaLlamada(llamadaCortada) {\n  const recibidos = [];\n  let llamadas = 0;\n\n  return {\n    recibidos,\n    async enviarPedido(pedido) {\n      llamadas += 1;\n\n      if (llamadas === llamadaCortada) {\n        throw new TypeError(\"Failed to fetch\");\n      }\n\n      recibidos.push(pedido.id);\n\n      return \"aceptado\";\n    },\n  };\n}" },
      solution:
        "La clave de idempotencia se genera al crear el pedido, en crearPedido, y viaja con él en la cola: el reintento de pedido-2 lleva el mismo id y, si el servidor llegó a procesarlo antes del corte, puede reconocerlo por Idempotency-Key. Si el id se generase al enviar, cada reintento sería un pedido nuevo para el servidor. El pedido sale de la cola solo después de que el backend confirma, porque cola.quitar va tras enviarPedido: si lo quitaras antes, el corte se llevaría pedido-2 por delante y el test lo ve, porque en la cola solo queda pedido-3. Y los dos avisos seguidos no duplican porque procesarCola devuelve el envío en curso en vez de lanzar otro: sin esa protección, el backend recibe pedido-2 y pedido-3 dos veces cada uno.",
      solutionCode: { lang: "js", source: "// test/reto-cola.test.js\nimport { test } from \"node:test\";\nimport assert from \"node:assert/strict\";\nimport { anadir, carritoVacio } from \"../src/js/carrito.js\";\nimport { crearColaPedidos, crearPedido, crearProcesadorCola } from \"../src/js/cola-pedidos.js\";\nimport { vigilarRed } from \"../src/js/red.js\";\nimport { networkFalsa, preferencesEnMemoria } from \"./support/dobles.js\";\n\nconst SIN_RED = { connected: false, connectionType: \"none\" };\nconst CON_WIFI = { connected: true, connectionType: \"wifi\" };\nconst CON_DATOS = { connected: true, connectionType: \"cellular\" };\n\nfunction backendQueSeCortaEnLaLlamada(llamadaCortada) {\n  const recibidos = [];\n  let llamadas = 0;\n\n  return {\n    recibidos,\n    async enviarPedido(pedido) {\n      llamadas += 1;\n\n      if (llamadas === llamadaCortada) {\n        throw new TypeError(\"Failed to fetch\");\n      }\n\n      recibidos.push(pedido.id);\n\n      return \"aceptado\";\n    },\n  };\n}\n\ntest(\"con la red intermitente, cada pedido llega una sola vez y con el id con que se creó\", async () => {\n  const cola = crearColaPedidos(preferencesEnMemoria());\n  const backend = backendQueSeCortaEnLaLlamada(2);\n  const procesarCola = crearProcesadorCola(cola, backend.enviarPedido);\n  const network = networkFalsa(SIN_RED);\n  const envios = [];\n\n  await vigilarRed(network, (estado) => {\n    if (estado.connected) {\n      envios.push(procesarCola());\n    }\n  });\n\n  const carrito = anadir(carritoVacio(), \"taza\");\n\n  for (const id of [\"pedido-1\", \"pedido-2\", \"pedido-3\"]) {\n    await cola.encolar(crearPedido(carrito, () => id));\n  }\n\n  network.cambiar(CON_WIFI);\n  await Promise.all(envios);\n\n  assert.deepEqual(backend.recibidos, [\"pedido-1\"]);\n  assert.deepEqual((await cola.pendientes()).map((pedido) => pedido.id), [\"pedido-2\", \"pedido-3\"]);\n\n  network.cambiar(CON_WIFI);\n  network.cambiar(CON_DATOS);\n  await Promise.all(envios);\n\n  assert.deepEqual(backend.recibidos, [\"pedido-1\", \"pedido-2\", \"pedido-3\"]);\n  assert.deepEqual(await cola.pendientes(), []);\n});" },
    },
  ],
  "tauri": [
    {
      id: "rb7e001",
      title: "El comando que nadie podía llamar",
      statement:
        "Parte del almacén tal como queda al final del curso. La trastienda quiere dar de baja un producto de una vez, dejándolo a cero. Crea src-tauri/src/baja.rs con el comando de abajo, añade mod baja; al principio de lib.rs y baja::dar_de_baja a la lista de generate_handler! de construir, pon \"dar_de_baja\" en la lista COMANDOS de build.rs y pega los dos tests al final de src-tauri/src/tests/acl.rs. Ejecuta los tests con en_docker sh -c \"cd src-tauri && cargo test acl\": los dos fallan, y la ventana principal recibe «dar_de_baja not allowed. Permissions associated with this command: allow-dar-de-baja». Haz que pasen concediendo el mínimo: la principal puede dar de baja y la de informe, que solo lee, no. No toques el comando ni los tests.",
      code: { lang: "rust", source: "// src-tauri/src/baja.rs\nuse tauri::State;\n\nuse crate::almacen::{Almacen, ErrorAlmacen, Existencias};\n\n#[tauri::command]\npub async fn dar_de_baja(sku: String, almacen: State<'_, Almacen>) -> Result<Existencias, ErrorAlmacen> {\n    let existencias = almacen\n        .listar()\n        .await?\n        .into_iter()\n        .find(|existencias| existencias.sku == sku)\n        .ok_or_else(|| ErrorAlmacen::ProductoDesconocido(sku.clone()))?;\n\n    almacen.retirar(&sku, existencias.unidades).await\n}\n\n// al final de src-tauri/src/tests/acl.rs\n#[test]\nfn la_ventana_principal_da_de_baja() {\n    let app = app_con_la_acl_real();\n    let principal = ventana(&app, \"main\");\n\n    let respuesta = invocar(&principal, ORIGEN_LOCAL, \"dar_de_baja\", json!({ \"sku\": \"TETERA-1L\" }));\n\n    assert_eq!(respuesta, Ok(json!({ \"sku\": \"TETERA-1L\", \"unidades\": 0 })));\n}\n\n#[test]\nfn el_informe_no_da_de_baja() {\n    let app = app_con_la_acl_real();\n    let informe = ventana(&app, \"informe\");\n\n    let respuesta = invocar(&informe, ORIGEN_LOCAL, \"dar_de_baja\", json!({ \"sku\": \"TETERA-1L\" }));\n\n    assert!(rechazo(respuesta).starts_with(r#\"dar_de_baja not allowed on window \"informe\"\"#));\n}" },
      solution:
        "Con AppManifest en build.rs, cada comando de la app pasa por el ACL y Tauri genera un permiso allow-<comando> por cada nombre de COMANDOS: aquí, allow-dar-de-baja. Que el comando esté registrado en generate_handler! solo dice que existe; para que una ventana pueda llamarlo, alguna capability que la incluya tiene que concederlo, y core:default no sirve porque solo trae comandos del núcleo, no los tuyos. El mínimo es añadirlo a capabilities/default.json, la de la ventana main. Si lo metieras en el conjunto consultar-inventario de permissions/almacen.toml, el informe también podría vaciar productos, y el segundo test lo detecta; meterlo en mover-stock también vale, porque ese conjunto solo lo usa la principal. Los tests del ACL construyen la app con generate_context!() para leer las capabilities reales: con mock_context no verías la diferencia.",
      solutionCode: { lang: "json", source: "// src-tauri/capabilities/default.json, en \"permissions\"\n\"consultar-inventario\",\n\"mover-stock\",\n\"allow-dar-de-baja\",\n\"allow-inventario-csv\"," },
    },
    {
      id: "rb7e002",
      title: "El test que pasaba en Windows",
      statement:
        "Un compañero que trabaja en Windows ha escrito este test del comando listar, copiando el origen del ejemplo de la documentación de get_ipc_response. Guárdalo en src-tauri/src/tests/origen.rs y añade mod origen; a src-tauri/src/tests/mod.rs. En tu contenedor Linux, en_docker sh -c \"cd src-tauri && cargo test origen\" falla con un «Plugin not found» que no tiene nada que ver con plugins. Haz que pase en Linux sin dejar de pasar en Windows, y sin tocar el comando ni lo que compara el test.",
      code: { lang: "rust", source: "// src-tauri/src/tests/origen.rs\nuse serde_json::{Value, json};\nuse tauri::ipc::{CallbackFn, InvokeBody};\nuse tauri::test::{INVOKE_KEY, get_ipc_response, mock_builder, mock_context, noop_assets};\nuse tauri::webview::InvokeRequest;\nuse tauri::{Manager, WebviewWindowBuilder};\n\nuse super::almacen_en_memoria;\nuse crate::construir;\n\nconst ORIGEN: &str = \"http://tauri.localhost\";\n\n#[test]\nfn listar_devuelve_el_inventario_inicial() {\n    let app = construir(mock_builder())\n        .build(mock_context(noop_assets()))\n        .expect(\"la app de prueba arranca\");\n    app.manage(almacen_en_memoria());\n    let ventana = WebviewWindowBuilder::new(&app, \"main\", Default::default())\n        .build()\n        .expect(\"la ventana de prueba se crea\");\n\n    let respuesta = get_ipc_response(\n        &ventana,\n        InvokeRequest {\n            cmd: \"listar\".into(),\n            callback: CallbackFn(0),\n            error: CallbackFn(1),\n            url: ORIGEN.parse().unwrap(),\n            body: InvokeBody::Json(json!({})),\n            headers: Default::default(),\n            invoke_key: INVOKE_KEY.to_string(),\n        },\n    )\n    .map(|respuesta| respuesta.deserialize::<Value>().unwrap());\n\n    assert_eq!(\n        respuesta,\n        Ok(json!([\n            { \"sku\": \"CAFE-1KG\", \"unidades\": 12 },\n            { \"sku\": \"TAZA-BLANCA\", \"unidades\": 3 },\n            { \"sku\": \"TETERA-1L\", \"unidades\": 5 }\n        ]))\n    );\n}" },
      solution:
        "El origen de la página local depende del sistema: http://tauri.localhost en Windows y Android, tauri://localhost en Linux, macOS e iOS. Antes de ejecutar un comando, el núcleo mira si la petición viene del origen local; si no, la trata como contenido remoto, y el contenido remoto pasa por el ACL aunque el comando sea tuyo. En Linux, http://tauri.localhost es un origen remoto, ninguna capability da permiso a un origen remoto, y el núcleo responde con el «not allowed. Plugin not found» genérico, que no tiene que ver con plugins. Por eso el arreglo no está en el comando ni en los permisos: es elegir el origen con cfg! en tiempo de compilación, igual que hace la constante ORIGEN_LOCAL de tests/ipc.rs. La lectura buena de la trampa es que una página remota cargada en tu webview no llega a tus comandos sin una capability con remote.urls.",
      solutionCode: { lang: "rust", source: "// src-tauri/src/tests/origen.rs, la constante\nconst ORIGEN: &str = if cfg!(any(windows, target_os = \"android\")) {\n    \"http://tauri.localhost\"\n} else {\n    \"tauri://localhost\"\n};" },
    },
    {
      id: "rb7e003",
      title: "Movimientos que se duplicaban al reconectar",
      statement:
        "El almacén envía la outbox al menos una vez: si la respuesta de la API se pierde por un corte, reenvía el mismo movimiento con la misma clave Idempotency-Key. Esta versión de la API de la tienda no mira la clave, así que una retirada de 2 cafés reenviada tras un corte cuenta 4. Sustituye api-tienda/src/main.rs por el de abajo, que trae dos tests, y ejecútalos con cd api-tienda && en_docker cargo test, la misma función de la primera app. Haz que pasen: un reenvío con una clave ya vista responde 200 sin volver a aplicarse, y una petición sin clave se rechaza con 400.",
      code: { lang: "rust", source: "// api-tienda/src/main.rs\nuse std::collections::BTreeMap;\nuse std::sync::{Arc, Mutex};\n\nuse axum::extract::State;\nuse axum::http::{HeaderMap, StatusCode};\nuse axum::routing::{get, post};\nuse axum::{Json, Router};\nuse serde::Deserialize;\n\nconst DIRECCION: &str = \"0.0.0.0:3000\";\nconst CABECERA_IDEMPOTENCIA: &str = \"idempotency-key\";\n\n#[derive(Deserialize)]\nstruct Movimiento {\n    sku: String,\n    cantidad: i64,\n    motivo: String,\n}\n\n#[derive(Default)]\nstruct Tienda {\n    stock: BTreeMap<String, i64>,\n}\n\ntype TiendaCompartida = Arc<Mutex<Tienda>>;\n\nasync fn registrar_movimiento(\n    State(tienda): State<TiendaCompartida>,\n    _cabeceras: HeaderMap,\n    Json(movimiento): Json<Movimiento>,\n) -> StatusCode {\n    let mut tienda = tienda.lock().unwrap();\n    *tienda.stock.entry(movimiento.sku.clone()).or_default() += movimiento.cantidad;\n    println!(\"aplicado: {} {:+} ({})\", movimiento.sku, movimiento.cantidad, movimiento.motivo);\n\n    StatusCode::CREATED\n}\n\nasync fn ver_stock(State(tienda): State<TiendaCompartida>) -> Json<BTreeMap<String, i64>> {\n    Json(tienda.lock().unwrap().stock.clone())\n}\n\n#[tokio::main]\nasync fn main() {\n    let tienda = TiendaCompartida::default();\n    let rutas = Router::new()\n        .route(\"/movimientos\", post(registrar_movimiento))\n        .route(\"/stock\", get(ver_stock))\n        .with_state(tienda);\n\n    let escucha = tokio::net::TcpListener::bind(DIRECCION).await.unwrap();\n    println!(\"API de la tienda escuchando en {DIRECCION}\");\n    axum::serve(escucha, rutas).await.unwrap();\n}\n\n#[cfg(test)]\nmod tests {\n    use super::*;\n\n    fn con_clave(clave: &str) -> HeaderMap {\n        let mut cabeceras = HeaderMap::new();\n        cabeceras.insert(CABECERA_IDEMPOTENCIA, clave.parse().unwrap());\n\n        cabeceras\n    }\n\n    fn retirada_de_dos_cafes() -> Json<Movimiento> {\n        Json(Movimiento { sku: \"CAFE-1KG\".into(), cantidad: -2, motivo: \"retirada\".into() })\n    }\n\n    #[tokio::test]\n    async fn el_reenvio_tras_un_corte_no_cuenta_dos_veces() {\n        let tienda = TiendaCompartida::default();\n\n        let envio = registrar_movimiento(State(tienda.clone()), con_clave(\"retirada-1\"), retirada_de_dos_cafes()).await;\n        let reenvio = registrar_movimiento(State(tienda.clone()), con_clave(\"retirada-1\"), retirada_de_dos_cafes()).await;\n\n        assert_eq!(envio, StatusCode::CREATED);\n        assert_eq!(reenvio, StatusCode::OK);\n        assert_eq!(tienda.lock().unwrap().stock[\"CAFE-1KG\"], -2);\n    }\n\n    #[tokio::test]\n    async fn sin_clave_no_se_aplica() {\n        let tienda = TiendaCompartida::default();\n\n        let respuesta = registrar_movimiento(State(tienda.clone()), HeaderMap::new(), retirada_de_dos_cafes()).await;\n\n        assert_eq!(respuesta, StatusCode::BAD_REQUEST);\n        assert!(tienda.lock().unwrap().stock.is_empty());\n    }\n}" },
      solution:
        "Entre el almacén y la API la entrega es «al menos una vez»: si el POST llegó pero la respuesta se perdió, el almacén no puede distinguirlo de un fallo y reenvía. Evitar el reenvío no es posible sin perder movimientos, así que es la API la que tiene que convertir «al menos una vez» en «efectivamente una vez». La clave se genera en el almacén al escribir la outbox, no al enviar, y por eso el reenvío lleva la misma: la API apunta las claves que ya ha aplicado y, si llega una repetida, responde con éxito sin volver a aplicarla. Tiene que ser un 2xx y no un 409, porque para el almacén «ya lo tenías» y «lo acabas de apuntar» significan lo mismo: marca la entrada como enviada y sigue; un error lo haría reintentar para siempre. Sin clave no hay forma de reconocer un duplicado, así que se rechaza con 400. Es la garantía «al menos una vez» más idempotencia que cuenta la lección «At-most-once, at-least-once, exactly-once». Guardar las claves en un HashSet en memoria basta para el ejercicio; en una API real van en la base de datos, con una restricción UNIQUE en la misma transacción que aplica el movimiento.",
      solutionCode: { lang: "rust", source: "// api-tienda/src/main.rs, lo que cambia\nuse std::collections::{BTreeMap, HashSet};\n\n#[derive(Default)]\nstruct Tienda {\n    claves_vistas: HashSet<String>,\n    stock: BTreeMap<String, i64>,\n}\n\nasync fn registrar_movimiento(\n    State(tienda): State<TiendaCompartida>,\n    cabeceras: HeaderMap,\n    Json(movimiento): Json<Movimiento>,\n) -> StatusCode {\n    let Some(clave) = cabeceras\n        .get(CABECERA_IDEMPOTENCIA)\n        .and_then(|valor| valor.to_str().ok())\n    else {\n        return StatusCode::BAD_REQUEST;\n    };\n\n    let mut tienda = tienda.lock().unwrap();\n\n    if !tienda.claves_vistas.insert(clave.to_string()) {\n        println!(\"duplicado {clave}: ya aplicado, no se cuenta otra vez\");\n        return StatusCode::OK;\n    }\n\n    *tienda.stock.entry(movimiento.sku.clone()).or_default() += movimiento.cantidad;\n    println!(\"aplicado {clave}: {} {:+} ({})\", movimiento.sku, movimiento.cantidad, movimiento.motivo);\n\n    StatusCode::CREATED\n}" },
    },
  ],
};
