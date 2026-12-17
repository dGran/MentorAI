window.MENTORAI_SLIDES = window.MENTORAI_SLIDES || {};
window.MENTORAI_SLIDES["gk-behat-primeros-pasos"] = [
  {
    "kind": "cover",
    "section": null,
    "title": "Primeros pasos con Behat 4",
    "subtitle": "BDD y Gherkin: especificaciones que se ejecutan · Automatizar con Behat"
  },
  {
    "section": "inicio",
    "title": "De ejemplos escritos a una comprobación que se ejecuta",
    "kind": "points",
    "points": [
      "La regla del envío gratis ya está escrita como dos ejemplos frontera: 50,00 € no paga envío y 49,99 € paga 4,95 €.",
      "En esta lección ese texto revisable se convierte en una comprobación que se ejecuta.",
      "Instalas Behat, lo conectas con una clase `Carrito` de dominio y recorres los estados de un escenario: indefinido, pendiente, rojo y verde.",
      "Todo se ejecutó en Docker con `composer:2.7.2` (PHP 8.3) y las salidas son reales. `exit=N` es el código de salida, añadido con `echo \"exit=$?\"`."
    ]
  },
  {
    "section": "inicio",
    "title": "Dato que caduca: Behat 4 no es Behat 3",
    "kind": "points",
    "points": [
      "Escrito contra Behat 4.1.1 (20 de noviembre de 2026) con behat/gherkin 4.19.0.",
      "Ya no hay anotaciones en docblock (`@Given`): solo atributos de PHP (`#[Given]`).",
      "Ya no hay `behat.yml`: la configuración es un fichero `behat.php`.",
      "Si un ejemplo usa cualquiera de las dos cosas, es de Behat 3."
    ]
  },
  {
    "section": "instalar",
    "title": "Instalar Behat con Composer",
    "kind": "points",
    "points": [
      "Behat es una dependencia de desarrollo, como PHPUnit: va en `require-dev` y no viaja a producción.",
      "Composer instala también behat/gherkin, el analizador de los `.feature`, y algunos componentes de Symfony.",
      "El ejecutable queda en `vendor/bin/behat`. Tu código de dominio vive en `src/` con su autoload PSR-4."
    ]
  },
  {
    "section": "instalar",
    "title": "Instalar Behat con Composer",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · instalar",
        "lang": "bash",
        "lines": [
          "composer require --dev behat/behat"
        ]
      },
      {
        "label": "salida (extracto)",
        "lang": "text",
        "lines": [
          "  - Installing behat/gherkin (v4.19.0): Extracting archive",
          "  - Installing behat/behat (v4.1.1): Extracting archive",
          "Generating autoload files",
          "No security vulnerability advisories found.",
          "Using version ^4.1 for behat/behat"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "instalar",
    "title": "El composer.json completo del laboratorio",
    "kind": "code",
    "blocks": [
      {
        "label": "json · composer.json",
        "lang": "json",
        "lines": [
          "{",
          "    \"autoload\": {",
          "        \"psr-4\": {",
          "            \"Tienda\\\\\": \"src/\"",
          "        }",
          "    },",
          "    \"require-dev\": {",
          "        \"behat/behat\": \"^4.1\"",
          "    }",
          "}"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "init",
    "title": "El esqueleto: behat --init",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · crear el esqueleto",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat --init"
        ]
      },
      {
        "label": "salida",
        "lang": "text",
        "lines": [
          "+d features - place your *.feature files here",
          "+d features/bootstrap - place your context classes here",
          "+f features/bootstrap/FeatureContext.php - place your definitions, transformations and hooks here"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "init",
    "title": "Tres piezas, cada una con su papel",
    "kind": "points",
    "points": [
      "`features/` guarda los `.feature`.",
      "`features/bootstrap/` guarda los contextos: las clases PHP con el código de cada paso.",
      "Behat registra esa carpeta en su propio autoload: sus clases no necesitan espacio de nombres ni entrada en `composer.json`.",
      "`FeatureContext.php` es el contexto inicial, vacío."
    ]
  },
  {
    "section": "init",
    "title": "El contexto tal como lo genera --init",
    "kind": "code",
    "blocks": [
      {
        "label": "php · features/bootstrap/FeatureContext.php (tal como lo genera --init)",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "use Behat\\Behat\\Context\\Context;",
          "use Behat\\Gherkin\\Node\\PyStringNode;",
          "use Behat\\Gherkin\\Node\\TableNode;",
          "",
          "/**",
          " * Defines application features from the specific context.",
          " */",
          "class FeatureContext implements Context",
          "{",
          "    /**",
          "     * Initializes context.",
          "     *",
          "     * Every scenario gets its own context instance.",
          "     * You can also pass arbitrary arguments to the",
          "     * context constructor through behat.php.",
          "     */",
          "    public function __construct()",
          "    {",
          "    }",
          "}"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "init",
    "title": "Una instancia del contexto por escenario",
    "kind": "points",
    "points": [
      "Lo dice el docblock: cada escenario recibe su propia instancia del contexto.",
      "Es la garantía que hace independientes a los escenarios: lo que guardes en una propiedad no llega al escenario siguiente."
    ]
  },
  {
    "section": "behat-php",
    "title": "La configuración: behat.php",
    "kind": "points",
    "points": [
      "`--init` no crea fichero de configuración: sin él, Behat usa una suite por defecto que lee `features/` con `FeatureContext`.",
      "En cuanto tengas más de un contexto o más de una suite lo necesitarás, así que mejor tenerlo desde el principio.",
      "Es un fichero PHP que devuelve un objeto `Behat\\Config\\Config`: autocompletado y errores de tipos en el editor."
    ]
  },
  {
    "section": "behat-php",
    "title": "La configuración: behat.php",
    "kind": "code",
    "blocks": [
      {
        "label": "php · behat.php",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "use Behat\\Config\\Config;",
          "use Behat\\Config\\Profile;",
          "use Behat\\Config\\Suite;",
          "",
          "return (new Config())",
          "    ->withProfile(",
          "        (new Profile('default'))",
          "            ->withSuite(",
          "                (new Suite('tienda'))",
          "                    ->withPaths('%paths.base%/features')",
          "                    ->withContexts(FeatureContext::class)",
          "            )",
          "    );"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "behat-php",
    "title": "Las piezas de behat.php",
    "kind": "table",
    "head": [
      "Pieza",
      "Qué es"
    ],
    "rows": [
      [
        "`Config`",
        "La raíz. Agrupa perfiles con `withProfile()`."
      ],
      [
        "`Profile('default')`",
        "Un conjunto de opciones que eliges con `--profile`. El perfil `default` es el que se usa si no dices nada."
      ],
      [
        "`Suite('tienda')`",
        "Qué `.feature` se ejecutan (`withPaths()`) y con qué contextos (`withContexts()`). Su nombre aparece en la salida."
      ],
      [
        "`%paths.base%`",
        "La carpeta donde está `behat.php`."
      ]
    ]
  },
  {
    "section": "feature",
    "title": "La primera característica, sin cambios",
    "kind": "code",
    "blocks": [
      {
        "label": "gherkin · features/envio.feature",
        "lang": "gherkin",
        "lines": [
          "# language: es",
          "Característica: Envío gratis desde 50 €",
          "  Para que merezca la pena completar el pedido",
          "  como cliente de la tienda",
          "  quiero no pagar el envío cuando mi compra llega a 50 €",
          "",
          "  Escenario: Un pedido de justo 50 € no paga envío",
          "    Dado que el carrito tiene productos por 50,00 €",
          "    Cuando Ana pasa por caja",
          "    Entonces el envío cuesta 0,00 €",
          "",
          "  Escenario: Un pedido de 49,99 € paga el envío estándar",
          "    Dado que el carrito tiene productos por 49,99 €",
          "    Cuando Ana pasa por caja",
          "    Entonces el envío cuesta 4,95 €"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "indefinidos",
    "title": "Pasos indefinidos y snippets",
    "kind": "points",
    "points": [
      "Ejecuta Behat antes de escribir una línea de PHP.",
      "`--snippets-for` le dice en qué contexto quieres los fragmentos de código; sin esa opción, Behat te lo pregunta por pantalla."
    ]
  },
  {
    "section": "indefinidos",
    "title": "Primera ejecución",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · primera ejecución",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat --snippets-for=FeatureContext"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "indefinidos",
    "title": "Primera ejecución: la salida",
    "kind": "code",
    "blocks": [
      {
        "label": "salida",
        "lang": "text",
        "lines": [
          "Característica: Envío gratis desde 50 €",
          "  Para que merezca la pena completar el pedido",
          "  como cliente de la tienda",
          "  quiero no pagar el envío cuando mi compra llega a 50 €",
          "",
          "  Escenario: Un pedido de justo 50 € no paga envío  # features/envio.feature:7",
          "    Dado que el carrito tiene productos por 50,00 €",
          "    Cuando Ana pasa por caja",
          "    Entonces el envío cuesta 0,00 €",
          "",
          "  Escenario: Un pedido de 49,99 € paga el envío estándar # features/envio.feature:12",
          "    Dado que el carrito tiene productos por 49,99 €",
          "    Cuando Ana pasa por caja",
          "    Entonces el envío cuesta 4,95 €",
          "",
          "2 scenarios (2 undefined)",
          "6 steps (6 undefined)",
          "0m0.01s (10.12Mb)",
          "",
          "--- FeatureContext has missing steps. Define them with these snippets:",
          "",
          "    #[Given('que el carrito tiene productos por :arg1 €')]",
          "    public function queElCarritoTieneProductosPor($arg1): void",
          "    {"
        ]
      }
    ],
    "part": {
      "index": 1,
      "total": 2
    }
  },
  {
    "section": "indefinidos",
    "title": "Primera ejecución: la salida",
    "kind": "code",
    "blocks": [
      {
        "label": "salida",
        "lang": "text",
        "lines": [
          "        throw new PendingException();",
          "    }",
          "",
          "    #[When('Ana pasa por caja')]",
          "    public function anaPasaPorCaja(): void",
          "    {",
          "        throw new PendingException();",
          "    }",
          "",
          "    #[Then('el envío cuesta :arg1 €')]",
          "    public function elEnvíoCuesta($arg1): void",
          "    {",
          "        throw new PendingException();",
          "    }",
          "",
          "--- Don't forget these 4 use statements:",
          "",
          "    use Behat\\Behat\\Tester\\Exception\\PendingException;",
          "    use Behat\\Step\\Given;",
          "    use Behat\\Step\\When;",
          "    use Behat\\Step\\Then;",
          "exit=0"
        ]
      }
    ],
    "part": {
      "index": 2,
      "total": 2
    }
  },
  {
    "section": "indefinidos",
    "title": "Lo que ha hecho Behat",
    "kind": "points",
    "points": [
      "Ha leído los dos escenarios y no ha encontrado código para ninguna frase.",
      "Propone un snippet por cada frase distinta: tres, no seis, porque los dos escenarios comparten frases.",
      "Ha generalizado: `50,00` y `4,95` se convierten en `:arg1`, porque detecta los números y los textos entre comillas.",
      "La última línea dice `exit=0`: con pasos indefinidos, Behat termina con éxito."
    ]
  },
  {
    "section": "indefinidos",
    "title": "Que Behat escriba los snippets: --append-snippets",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · añadir los snippets al contexto",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat --snippets-for=FeatureContext --append-snippets -f progress"
        ]
      },
      {
        "label": "salida (formato progress)",
        "lang": "text",
        "lines": [
          "UUUUUU",
          "",
          "2 scenarios (2 undefined)",
          "6 steps (6 undefined)",
          "0m0.02s (10.11Mb)",
          "",
          "u features/bootstrap/FeatureContext.php - `que el carrito tiene productos por 50,00 €` definition added",
          "u features/bootstrap/FeatureContext.php - `Ana pasa por caja` definition added",
          "u features/bootstrap/FeatureContext.php - `el envío cuesta 0,00 €` definition added",
          "exit=0"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "indefinidos",
    "title": "De indefinido a pendiente",
    "kind": "points",
    "points": [
      "Ahora cada paso tiene definición, pero las definiciones lanzan `PendingException`.",
      "Solo se ejecuta el primer paso de cada escenario: en cuanto uno no pasa, Behat salta los siguientes (los 4 «skipped»).",
      "No tiene sentido comprobar el resultado de una acción que no se ha hecho."
    ]
  },
  {
    "section": "indefinidos",
    "title": "El escenario, pendiente",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat",
        "lang": "text",
        "lines": [
          "Característica: Envío gratis desde 50 €",
          "  Para que merezca la pena completar el pedido",
          "  como cliente de la tienda",
          "  quiero no pagar el envío cuando mi compra llega a 50 €",
          "",
          "  Escenario: Un pedido de justo 50 € no paga envío  # features/envio.feature:7",
          "    Dado que el carrito tiene productos por 50,00 € # FeatureContext::queElCarritoTieneProductosPor()",
          "      TODO: write pending definition",
          "    Cuando Ana pasa por caja                        # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 0,00 €                 # FeatureContext::elEnvíoCuesta()",
          "",
          "  Escenario: Un pedido de 49,99 € paga el envío estándar # features/envio.feature:12",
          "    Dado que el carrito tiene productos por 49,99 €      # FeatureContext::queElCarritoTieneProductosPor()",
          "      TODO: write pending definition",
          "    Cuando Ana pasa por caja                             # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 4,95 €                      # FeatureContext::elEnvíoCuesta()",
          "",
          "2 scenarios (2 pending)",
          "6 steps (2 pending, 4 skipped)",
          "0m0.02s (10.24Mb)",
          "exit=0"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "patrones",
    "title": "Patrones: turnip frente a expresiones regulares",
    "kind": "points",
    "points": [
      "El texto de `#[Given('...')]` es un patrón con el que Behat casa las frases. Hay dos sintaxis.",
      "Turnip, la que genera por defecto: texto literal con marcadores `:nombre`.",
      "Un marcador captura una palabra de letras, números, puntos y comas (`3`, `49,99`, `café`) o un texto entre comillas, sin las comillas."
    ]
  },
  {
    "section": "patrones",
    "title": "Turnip: un marcador y dos atajos",
    "kind": "table",
    "head": [
      "Sintaxis",
      "Significa",
      "Patrón",
      "Casa con"
    ],
    "rows": [
      [
        "`:nombre`",
        "Un argumento",
        "`el envío cuesta :importe €`",
        "el envío cuesta 4,95 €"
      ],
      [
        "`(texto)`",
        "Texto opcional",
        "`:unidades unidad(es)`",
        "1 unidad, 3 unidades"
      ],
      [
        "`a/b`",
        "Palabras alternativas",
        "`al carrito/pedido`",
        "al carrito, al pedido"
      ]
    ]
  },
  {
    "section": "patrones",
    "title": "La otra sintaxis: expresiones regulares",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · snippets con expresiones regulares",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat --snippets-for=FeatureContext --snippets-type=regex"
        ]
      },
      {
        "label": "salida (primer snippet)",
        "lang": "text",
        "lines": [
          "    #[Given('/^que el carrito tiene productos por (\\d+),(\\d+) €$/')]",
          "    public function queElCarritoTieneProductosPor($arg1, $arg2): void",
          "    {",
          "        throw new PendingException();",
          "    }"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "patrones",
    "title": "Turnip por defecto, regex cuando no basta",
    "kind": "points",
    "points": [
      "El snippet de regex ha partido el importe en dos argumentos (euros y céntimos), que no es lo que quieres.",
      "Con expresiones regulares tienes control total, y también todo el trabajo: anclar con `^` y `$`, escapar, decidir los grupos.",
      "Pasa a regex solo cuando el argumento no encaje en turnip: una fecha `15/08/2026` tiene barras y turnip no la reconoce."
    ]
  },
  {
    "section": "rojo-verde",
    "title": "Del rojo al verde con la primera regla",
    "kind": "points",
    "points": [
      "La tienda ya cobra envío: `Carrito` guarda el subtotal y, al pasar por caja, devuelve un resumen con el envío estándar de 4,95 €.",
      "Los importes son céntimos dentro de un objeto `Dinero`, para no arrastrar errores de coma flotante."
    ]
  },
  {
    "section": "rojo-verde",
    "title": "El dominio: Dinero",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Dinero.php",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "namespace Tienda;",
          "",
          "final readonly class Dinero",
          "{",
          "    private function __construct(public int $centimos)",
          "    {",
          "    }",
          "",
          "    public static function deCentimos(int $centimos): self",
          "    {",
          "        return new self($centimos);",
          "    }",
          "",
          "    public static function cero(): self",
          "    {",
          "        return new self(0);",
          "    }",
          "",
          "    public function sumar(self $otro): self",
          "    {"
        ]
      }
    ],
    "part": {
      "index": 1,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "El dominio: Dinero",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Dinero.php",
        "lang": "php",
        "lines": [
          "        return new self($this->centimos + $otro->centimos);",
          "    }",
          "",
          "    public function multiplicar(int $veces): self",
          "    {",
          "        return new self($this->centimos * $veces);",
          "    }",
          "",
          "    public function esIgualA(self $otro): bool",
          "    {",
          "        return $this->centimos === $otro->centimos;",
          "    }",
          "",
          "    public function esMenorQue(self $otro): bool",
          "    {",
          "        return $this->centimos < $otro->centimos;",
          "    }",
          "",
          "    public function formatear(): string",
          "    {",
          "        return number_format($this->centimos / 100, 2, ',', '.') . ' €';",
          "    }",
          "}"
        ]
      }
    ],
    "part": {
      "index": 2,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "El dominio: ResumenDePedido",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/ResumenDePedido.php",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "namespace Tienda;",
          "",
          "final readonly class ResumenDePedido",
          "{",
          "    public function __construct(",
          "        public Dinero $subtotal,",
          "        public Dinero $envio,",
          "    ) {",
          "    }",
          "}"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "rojo-verde",
    "title": "El dominio: Carrito, antes de la regla",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Carrito.php (antes de la regla)",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "namespace Tienda;",
          "",
          "final class Carrito",
          "{",
          "    private const ENVIO_ESTANDAR_EN_CENTIMOS = 495;",
          "",
          "    private Dinero $subtotal;",
          "",
          "    public function __construct()",
          "    {",
          "        $this->subtotal = Dinero::cero();",
          "    }",
          "",
          "    public function anadir(string $producto, Dinero $precio, int $unidades = 1): void",
          "    {",
          "        $this->subtotal = $this->subtotal->sumar($precio->multiplicar($unidades));",
          "    }",
          "",
          "    public function pasarPorCaja(): ResumenDePedido",
          "    {"
        ]
      }
    ],
    "part": {
      "index": 1,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "El dominio: Carrito, antes de la regla",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Carrito.php (antes de la regla)",
        "lang": "php",
        "lines": [
          "        return new ResumenDePedido($this->subtotal, Dinero::deCentimos(self::ENVIO_ESTANDAR_EN_CENTIMOS));",
          "    }",
          "}"
        ]
      }
    ],
    "part": {
      "index": 2,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "Definiciones de verdad",
    "kind": "points",
    "points": [
      "Sustituye los snippets: cada definición traduce una frase en una llamada al dominio, sin lógica de negocio propia.",
      "El contexto no calcula el envío: se lo pregunta al carrito."
    ]
  },
  {
    "section": "rojo-verde",
    "title": "El contexto con sus definiciones",
    "kind": "code",
    "blocks": [
      {
        "label": "php · features/bootstrap/FeatureContext.php",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "use Behat\\Behat\\Context\\Context;",
          "use Behat\\Step\\Given;",
          "use Behat\\Step\\Then;",
          "use Behat\\Step\\When;",
          "use Tienda\\Carrito;",
          "use Tienda\\Dinero;",
          "use Tienda\\ResumenDePedido;",
          "",
          "final class FeatureContext implements Context",
          "{",
          "    private const CENTIMOS_POR_EURO = 100;",
          "",
          "    private Carrito $carrito;",
          "    private ResumenDePedido $resumen;",
          "",
          "    public function __construct()",
          "    {",
          "        $this->carrito = new Carrito();",
          "    }",
          ""
        ]
      }
    ],
    "part": {
      "index": 1,
      "total": 3
    }
  },
  {
    "section": "rojo-verde",
    "title": "El contexto con sus definiciones",
    "kind": "code",
    "blocks": [
      {
        "label": "php · features/bootstrap/FeatureContext.php",
        "lang": "php",
        "lines": [
          "    #[Given('que el carrito tiene productos por :importe €')]",
          "    public function queElCarritoTieneProductosPor(string $importe): void",
          "    {",
          "        $this->carrito->anadir('Productos variados', $this->dinero($importe));",
          "    }",
          "",
          "    #[When('Ana pasa por caja')]",
          "    public function anaPasaPorCaja(): void",
          "    {",
          "        $this->resumen = $this->carrito->pasarPorCaja();",
          "    }",
          "",
          "    #[Then('el envío cuesta :importe €')]",
          "    public function elEnvioCuesta(string $importe): void",
          "    {",
          "        $esperado = $this->dinero($importe);",
          "",
          "        if ($this->resumen->envio->esIgualA($esperado)) {",
          "            return;",
          "        }",
          "",
          "        throw new UnexpectedValueException(sprintf(",
          "            'Se esperaba un envío de %s y el pedido cobra %s',",
          "            $esperado->formatear(),"
        ]
      }
    ],
    "part": {
      "index": 2,
      "total": 3
    }
  },
  {
    "section": "rojo-verde",
    "title": "El contexto con sus definiciones",
    "kind": "code",
    "blocks": [
      {
        "label": "php · features/bootstrap/FeatureContext.php",
        "lang": "php",
        "lines": [
          "            $this->resumen->envio->formatear(),",
          "        ));",
          "    }",
          "",
          "    private function dinero(string $importe): Dinero",
          "    {",
          "        $euros = (float) str_replace(',', '.', $importe);",
          "",
          "        return Dinero::deCentimos((int) round($euros * self::CENTIMOS_POR_EURO));",
          "    }",
          "}"
        ]
      }
    ],
    "part": {
      "index": 3,
      "total": 3
    }
  },
  {
    "section": "rojo-verde",
    "title": "Tres detalles del contexto",
    "kind": "points",
    "points": [
      "El método del Entonces se llama `elEnvioCuesta`, sin tilde: PHP la acepta en un identificador, pero es fácil escribirlo mal al buscarlo.",
      "Las comprobaciones lanzan una excepción cuando no se cumplen: para Behat, un paso falla si lanza una excepción, y nada más.",
      "Los argumentos llegan como texto: `dinero()` convierte «49,99» en 4.999 céntimos."
    ]
  },
  {
    "section": "rojo-verde",
    "title": "Ejecutar",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · ejecutar",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "rojo-verde",
    "title": "Rojo",
    "kind": "code",
    "blocks": [
      {
        "label": "salida",
        "lang": "text",
        "lines": [
          "Característica: Envío gratis desde 50 €",
          "  Para que merezca la pena completar el pedido",
          "  como cliente de la tienda",
          "  quiero no pagar el envío cuando mi compra llega a 50 €",
          "",
          "  Escenario: Un pedido de justo 50 € no paga envío  # features/envio.feature:7",
          "    Dado que el carrito tiene productos por 50,00 € # FeatureContext::queElCarritoTieneProductosPor()",
          "    Cuando Ana pasa por caja                        # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 0,00 €                 # FeatureContext::elEnvioCuesta()",
          "      Se esperaba un envío de 0,00 € y el pedido cobra 4,95 € (UnexpectedValueException)",
          "",
          "  Escenario: Un pedido de 49,99 € paga el envío estándar # features/envio.feature:12",
          "    Dado que el carrito tiene productos por 49,99 €      # FeatureContext::queElCarritoTieneProductosPor()",
          "    Cuando Ana pasa por caja                             # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 4,95 €                      # FeatureContext::elEnvioCuesta()",
          "",
          "--- Failed scenarios:",
          "",
          "    features/envio.feature:7 (on line 10)",
          "",
          "2 scenarios (1 passed, 1 failed)",
          "6 steps (5 passed, 1 failed)",
          "0m0.02s (10.27Mb)",
          "exit=1"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "rojo-verde",
    "title": "Rojo, y por la razón correcta",
    "kind": "points",
    "points": [
      "El escenario de 49,99 € pasa (el envío estándar ya existía) y el de 50,00 € falla con el mensaje que escribiste en el contexto.",
      "`features/envio.feature:7 (on line 10)`: el escenario empieza en la línea 7 y se rompe en el paso de la línea 10."
    ]
  },
  {
    "section": "rojo-verde",
    "title": "La regla, en el dominio",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Carrito.php (con la regla)",
        "lang": "php",
        "lines": [
          "<?php",
          "",
          "declare(strict_types=1);",
          "",
          "namespace Tienda;",
          "",
          "final class Carrito",
          "{",
          "    private const ENVIO_ESTANDAR_EN_CENTIMOS = 495;",
          "    private const ENVIO_GRATIS_DESDE_EN_CENTIMOS = 5000;",
          "",
          "    private Dinero $subtotal;",
          "",
          "    public function __construct()",
          "    {",
          "        $this->subtotal = Dinero::cero();",
          "    }",
          "",
          "    public function anadir(string $producto, Dinero $precio, int $unidades = 1): void",
          "    {",
          "        $this->subtotal = $this->subtotal->sumar($precio->multiplicar($unidades));",
          "    }",
          "",
          "    public function pasarPorCaja(): ResumenDePedido"
        ]
      }
    ],
    "part": {
      "index": 1,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "La regla, en el dominio",
    "kind": "code",
    "blocks": [
      {
        "label": "php · src/Carrito.php (con la regla)",
        "lang": "php",
        "lines": [
          "    {",
          "        return new ResumenDePedido($this->subtotal, $this->envio());",
          "    }",
          "",
          "    private function envio(): Dinero",
          "    {",
          "        if ($this->subtotal->esMenorQue(Dinero::deCentimos(self::ENVIO_GRATIS_DESDE_EN_CENTIMOS))) {",
          "            return Dinero::deCentimos(self::ENVIO_ESTANDAR_EN_CENTIMOS);",
          "        }",
          "",
          "        return Dinero::cero();",
          "    }",
          "}"
        ]
      }
    ],
    "part": {
      "index": 2,
      "total": 2
    }
  },
  {
    "section": "rojo-verde",
    "title": "Verde",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat",
        "lang": "text",
        "lines": [
          "Característica: Envío gratis desde 50 €",
          "  Para que merezca la pena completar el pedido",
          "  como cliente de la tienda",
          "  quiero no pagar el envío cuando mi compra llega a 50 €",
          "",
          "  Escenario: Un pedido de justo 50 € no paga envío  # features/envio.feature:7",
          "    Dado que el carrito tiene productos por 50,00 € # FeatureContext::queElCarritoTieneProductosPor()",
          "    Cuando Ana pasa por caja                        # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 0,00 €                 # FeatureContext::elEnvioCuesta()",
          "",
          "  Escenario: Un pedido de 49,99 € paga el envío estándar # features/envio.feature:12",
          "    Dado que el carrito tiene productos por 49,99 €      # FeatureContext::queElCarritoTieneProductosPor()",
          "    Cuando Ana pasa por caja                             # FeatureContext::anaPasaPorCaja()",
          "    Entonces el envío cuesta 4,95 €                      # FeatureContext::elEnvioCuesta()",
          "",
          "2 scenarios (2 passed)",
          "6 steps (6 passed)",
          "0m0.01s (10.26Mb)",
          "exit=0"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "rojo-verde",
    "title": "El ciclo rojo-verde, un nivel más arriba",
    "kind": "points",
    "points": [
      "Junto a cada paso, Behat indica qué método lo ejecutó: la forma más rápida de saber qué código hay detrás de una frase.",
      "Es el rojo-verde de TDD un nivel más arriba: el escenario define el comportamiento desde fuera y el código de dominio lo cumple.",
      "Si la regla de `envio()` creciera, la bajarías a tests de PHPUnit de `Carrito`, más rápidos y precisos para los casos límite."
    ]
  },
  {
    "section": "salida",
    "title": "Leer la salida",
    "kind": "points",
    "points": [
      "Cada paso termina en uno de cinco estados.",
      "En el formato `pretty`, el de por defecto, se distinguen por color y por los mensajes.",
      "En `progress`, que imprime un carácter por paso, se distinguen por la letra."
    ]
  },
  {
    "section": "salida",
    "title": "Los cinco estados de un paso",
    "kind": "table",
    "head": [
      "Estado",
      "En progress",
      "Qué significa",
      "Qué haces"
    ],
    "rows": [
      [
        "passed",
        "`.`",
        "La definición se ejecutó sin lanzar excepciones",
        "Nada"
      ],
      [
        "failed",
        "`F`",
        "La definición lanzó una excepción",
        "Lee el mensaje: o falla el código o falla la expectativa"
      ],
      [
        "undefined",
        "`U`",
        "Ninguna definición casa con la frase",
        "Escribe la definición, o revisa si la frase tiene una errata"
      ],
      [
        "pending",
        "`P`",
        "La definición lanzó `PendingException`",
        "Termina de implementarla"
      ],
      [
        "skipped",
        "`-`",
        "No se ejecutó porque un paso anterior no pasó",
        "Arregla el primero que no pasó"
      ]
    ]
  },
  {
    "section": "salida",
    "title": "La ejecución roja, en progress",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat -f progress (antes de la regla)",
        "lang": "text",
        "lines": [
          "..F...",
          "",
          "--- Failed steps:",
          "",
          "001 Escenario: Un pedido de justo 50 € no paga envío # features/envio.feature:7",
          "      Entonces el envío cuesta 0,00 €                # features/envio.feature:10",
          "        Se esperaba un envío de 0,00 € y el pedido cobra 4,95 € (UnexpectedValueException)",
          "",
          "2 scenarios (1 passed, 1 failed)",
          "6 steps (5 passed, 1 failed)",
          "0m0.01s (10.25Mb)",
          "exit=1"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "salida",
    "title": "Repetir solo un escenario",
    "kind": "code",
    "blocks": [
      {
        "label": "bash · un solo escenario",
        "lang": "bash",
        "lines": [
          "vendor/bin/behat features/envio.feature:12 -f progress"
        ]
      },
      {
        "label": "salida",
        "lang": "text",
        "lines": [
          "...",
          "",
          "1 scenario (1 passed)",
          "3 steps (3 passed)",
          "0m0.01s (10.28Mb)",
          "exit=0"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "salida",
    "title": "Todas las frases que tu suite sabe ejecutar: -dl",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat -dl",
        "lang": "text",
        "lines": [
          "tienda | Given que el carrito tiene productos por :importe €",
          "tienda | When Ana pasa por caja",
          "tienda | Then el envío cuesta :importe €"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "dry-run",
    "title": "--dry-run y códigos de salida",
    "kind": "points",
    "points": [
      "`--dry-run` casa cada frase con su definición, pero no ejecuta nada, ni pasos ni hooks: todos los pasos salen como saltados.",
      "Comprueba que los `.feature` son Gherkin válido: un error de sintaxis lo para en seco.",
      "Encuentra frases sin definición sin esperar a que corra la suite entera."
    ]
  },
  {
    "section": "dry-run",
    "title": "--dry-run",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat --dry-run -f progress",
        "lang": "text",
        "lines": [
          "------",
          "",
          "2 scenarios (2 skipped)",
          "6 steps (6 skipped)",
          "0m0.01s (10.11Mb)",
          "exit=0"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "dry-run",
    "title": "Lo que devuelve Behat 4.1.1 en cada caso",
    "kind": "table",
    "head": [
      "Situación",
      "Sin opciones",
      "Con `--strict`"
    ],
    "rows": [
      [
        "Todo en verde",
        "0",
        "0"
      ],
      [
        "Algún paso fallido",
        "1",
        "1"
      ],
      [
        "Pasos indefinidos, ninguno fallido",
        "0",
        "1"
      ],
      [
        "Pasos pendientes, ninguno fallido",
        "0",
        "1"
      ]
    ]
  },
  {
    "section": "dry-run",
    "title": "En CI, --strict",
    "kind": "points",
    "points": [
      "El código de salida es lo que mira un pipeline de CI para decidir si la ejecución ha ido bien.",
      "`--strict` pasa solo si todas las pruebas pasan explícitamente.",
      "Sin él, un escenario a medias o una frase con una errata que ya no casa con ninguna definición dejan el pipeline en verde.",
      "Con `--dry-run` tienes una comprobación barata que no ejecuta nada, pero falla si hay frases sin definir."
    ]
  },
  {
    "section": "dry-run",
    "title": "--dry-run --strict, con una errata",
    "kind": "code",
    "blocks": [
      {
        "label": "salida · vendor/bin/behat --dry-run --strict -f progress (escenario con la errata «Ana vacía el carrito»)",
        "lang": "text",
        "lines": [
          "-U-",
          "",
          "1 scenario (1 undefined)",
          "3 steps (1 undefined, 2 skipped)",
          "0m0.01s (10.13Mb)",
          "exit=1"
        ]
      }
    ],
    "part": null
  },
  {
    "section": "dry-run",
    "title": "Errores típicos en los primeros pasos",
    "kind": "points",
    "points": [
      "Ejecutar en CI sin `--strict`: indefinidos y pendientes devuelven 0, y la suite «pasa» con escenarios que no comprueban nada.",
      "Seguir un tutorial de Behat 3: un `behat.yml` o un `@Given` en un comentario no hacen nada en Behat 4.",
      "Poner lógica en el contexto: el escenario probaría el contexto, no la tienda. El contexto traduce; el dominio decide.",
      "Dejar el nombre del snippet: un parámetro sin tipo y sin nombre es deuda desde el primer día. Renombra y tipa al pegarlo.",
      "Escribir `Regla:` en un fichero en español: Behat 4.1.1 no la reconoce. Escribe `Rule:`."
    ]
  },
  {
    "section": "cuando",
    "title": "Cuándo aplicarlo",
    "kind": "compare",
    "columns": [
      {
        "heading": "Automatiza con Behat cuando…",
        "items": [
          "La regla tiene ejemplos acordados con negocio y quieres que sigan siendo verdad en cada cambio",
          "Tu proyecto es PHP y el dominio se puede instanciar en un test: empieza contra el dominio, como aquí",
          "Quieres que la especificación falle en CI cuando el código deja de cumplirla"
        ]
      },
      {
        "heading": "No lo necesitas cuando…",
        "items": [
          "Nadie fuera del equipo técnico va a leer los escenarios: un test de PHPUnit hace lo mismo con menos piezas",
          "La regla todavía se está discutiendo: automatizar ejemplos que van a cambiar mañana es trabajo tirado",
          "Lo que quieres probar es un cálculo con muchos casos límite: eso es un test unitario con proveedor de datos"
        ]
      }
    ]
  },
  {
    "section": "resumen",
    "title": "Resumen",
    "kind": "keypoints",
    "heading": "Lo que te llevas",
    "items": [
      "Behat 4 se instala con `composer require --dev behat/behat`, usa atributos de PHP para los pasos y se configura en `behat.php`; los tutoriales con `@Given` o `behat.yml` son de Behat 3.",
      "`--init` crea `features/` y `features/bootstrap/FeatureContext.php`; Behat carga esa carpeta solo, y tu dominio va en `src/` con PSR-4.",
      "Un paso indefinido recibe un snippet (`--snippets-for`, `--append-snippets`); los patrones turnip (`:importe`) bastan casi siempre y la regex queda para formatos que turnip no captura.",
      "Un paso falla si lanza una excepción; tras el primero que no pasa, el resto del escenario se salta.",
      "El contexto traduce frases en llamadas al dominio; la regla vive en `Carrito`, y el ciclo es rojo, verde, como en TDD.",
      "Indefinidos y pendientes devuelven 0: en CI usa `--strict`, y `--dry-run --strict` como comprobación rápida de frases sin definir."
    ]
  }
];
