window.MENTORAI_SUBTITLES = window.MENTORAI_SUBTITLES || {};
window.MENTORAI_SUBTITLES["gk-behat-primeros-pasos"] = [
  [
    6.28,
    11.16,
    "Un fichero .feature solo es una\nespecificación ejecutable cuando algo lo"
  ],
  [
    11.16,
    11.7,
    "ejecuta."
  ],
  [
    11.7,
    13.46,
    "En PHP, ese algo es Behat."
  ],
  [
    14.36,
    19.27,
    "Behat lee tus escenarios, busca el código\nde cada frase y te dice, paso a paso, qué"
  ],
  [
    19.27,
    20.4,
    "se cumple y qué no."
  ],
  [
    21.3,
    25.56,
    "Partimos de la regla del envío gratis,\nescrita como dos ejemplos frontera."
  ],
  [
    26.46,
    30.05,
    "Un pedido de 50 euros no paga envío."
  ],
  [
    30.05,
    33.54,
    "Uno de 49,99 euros paga 4,95 euros."
  ],
  [
    34.44,
    36.44,
    "Hasta ahora era un texto revisable."
  ],
  [
    36.44,
    40.11,
    "En esta lección se convierte en una\ncomprobación que se ejecuta."
  ],
  [
    41.01,
    46.02,
    "Vas a instalar Behat, conectarlo con una\nclase Carrito y recorrer los estados de un"
  ],
  [
    46.02,
    48.85,
    "escenario: indefinido, pendiente, rojo y\nverde."
  ],
  [
    49.75,
    55.43,
    "Todo se ha ejecutado en Docker, con la\nimagen de Composer 2.7.2 y PHP 8.3."
  ],
  [
    55.43,
    58.27,
    "Las salidas que verás son las reales."
  ],
  [
    59.17,
    63.59,
    "Si trabajas igual, antepón a cada comando\nel docker run que indica la lección."
  ],
  [
    64.49,
    69.06,
    "La línea exit que cierra algunas salidas\nno la imprime Behat: es el código de"
  ],
  [
    69.06,
    70.18,
    "salida del comando."
  ],
  [
    70.18,
    72.26,
    "Más adelante verás por qué importa."
  ],
  [
    73.16,
    79.37,
    "Un dato que caduca: la lección está\nescrita contra Behat 4.1.1, de noviembre"
  ],
  [
    79.37,
    80.02,
    "de 2026."
  ],
  [
    80.92,
    83.84,
    "Behat 4 rompe con la versión 3 en dos\ncosas."
  ],
  [
    83.84,
    89.08,
    "Ya no hay anotaciones en comentarios, como\narroba Given: solo atributos de PHP."
  ],
  [
    89.98,
    94.6,
    "Y ya no hay behat.yml: la configuración es\nun fichero behat.php."
  ],
  [
    94.6,
    99,
    "Un ejemplo que use cualquiera de las dos\ncosas es de Behat 3."
  ],
  [
    99.9,
    102.38,
    "Primero, instalar Behat con Composer."
  ],
  [
    103.28,
    108.36,
    "Behat es una dependencia de desarrollo,\ncomo PHPUnit: va en require-dev y no viaja"
  ],
  [
    108.36,
    109.17,
    "a producción."
  ],
  [
    110.07,
    113.44,
    "Si Composer te suena poco, tienes su\nlección enlazada aquí."
  ],
  [
    114.34,
    118.57,
    "Se instala con un solo comando de\nComposer, como dependencia de desarrollo."
  ],
  [
    119.47,
    124.11,
    "Además de Behat, Composer instala el\npaquete Gherkin, que analiza los ficheros"
  ],
  [
    124.11,
    126.67,
    ".feature, y algunos componentes de\nSymfony."
  ],
  [
    127.57,
    130.19,
    "El ejecutable queda en vendor, bin, behat."
  ],
  [
    131.09,
    135.93,
    "Tu código de dominio vive en src, con su\nautoload PSR-4, como en cualquier"
  ],
  [
    135.93,
    136.52,
    "proyecto."
  ],
  [
    137.42,
    142.52,
    "Este es el composer.json completo: el\nespacio de nombres Tienda apunta a src, y"
  ],
  [
    142.52,
    144.07,
    "Behat va en require-dev."
  ],
  [
    144.97,
    146.34,
    "Ahora, el esqueleto."
  ],
  [
    146.34,
    148.59,
    "Lo crea Behat con la opción init."
  ],
  [
    149.49,
    152.11,
    "Crea tres cosas, y cada una tiene su\npapel."
  ],
  [
    153.01,
    156.04,
    "La carpeta features guarda los ficheros\n.feature."
  ],
  [
    156.94,
    161.84,
    "features/bootstrap guarda los contextos:\nlas clases PHP con el código de cada paso."
  ],
  [
    162.74,
    165.79,
    "Behat registra esa carpeta en su propio\nautoload."
  ],
  [
    165.79,
    170.7,
    "Por eso sus clases no necesitan espacio de\nnombres ni entrada en composer.json."
  ],
  [
    171.6,
    175.73,
    "Y FeatureContext.php es el contexto\ninicial, vacío."
  ],
  [
    176.63,
    181.44,
    "Fíjate en el comentario del constructor:\ncada escenario recibe su propia instancia"
  ],
  [
    181.44,
    182.2,
    "del contexto."
  ],
  [
    183.1,
    187.54,
    "Esa es la garantía que hace independientes\na los escenarios: lo que guardes en una"
  ],
  [
    187.54,
    189.81,
    "propiedad no llega al escenario siguiente."
  ],
  [
    190.71,
    193.55,
    "Volverás a ello en la lección de\ndefiniciones de pasos."
  ],
  [
    194.45,
    198.28,
    "Siguiente pieza: la configuración, en\nbehat.php."
  ],
  [
    199.18,
    202.15,
    "La opción init no crea fichero de\nconfiguración."
  ],
  [
    202.15,
    206.86,
    "Sin él, Behat usa una suite por defecto\nque lee features con FeatureContext."
  ],
  [
    207.76,
    212.02,
    "En cuanto tengas más de un contexto o más\nde una suite lo necesitarás, así que mejor"
  ],
  [
    212.02,
    213.39,
    "tenerlo desde el principio."
  ],
  [
    214.29,
    217.19,
    "Es un fichero PHP que devuelve un objeto\nConfig."
  ],
  [
    218.09,
    220.44,
    "Config es la raíz, y agrupa perfiles."
  ],
  [
    221.34,
    224.9,
    "Un perfil es un conjunto de opciones que\neliges al ejecutar."
  ],
  [
    224.9,
    227.99,
    "El perfil default es el que se usa si no\ndices nada."
  ],
  [
    228.89,
    232.77,
    "La suite dice qué .feature se ejecutan y\ncon qué contextos."
  ],
  [
    232.77,
    235.4,
    "Su nombre, tienda, aparece en la salida."
  ],
  [
    236.3,
    240.39,
    "Y paths.base es la carpeta donde está\nbehat.php."
  ],
  [
    241.29,
    245.68,
    "Al ser PHP, tienes autocompletado y\nerrores de tipos en el editor, y puedes"
  ],
  [
    245.68,
    247.91,
    "construir la configuración con código."
  ],
  [
    248.81,
    253.63,
    "Los perfiles para CI, los formatos y los\nfiltros por tags llegan en la lección de"
  ],
  [
    253.63,
    255.06,
    "CI y documentación viva."
  ],
  [
    255.96,
    259.76,
    "La primera característica es la que ya\nescribiste, sin cambios."
  ],
  [
    260.66,
    264.82,
    "Envío gratis desde 50 euros, con su para\nqué, su quién y lo que quiere."
  ],
  [
    265.72,
    266.79,
    "Dos escenarios."
  ],
  [
    266.79,
    269.79,
    "Un pedido de justo 50 euros no paga envío."
  ],
  [
    270.69,
    276.7,
    "Y un pedido de 49,99 euros paga el envío\nestándar, de 4,95 euros."
  ],
  [
    277.6,
    280.93,
    "Ejecuta Behat antes de escribir una sola\nlínea de PHP."
  ],
  [
    281.83,
    286.89,
    "Con la opción snippets-for le dices en qué\ncontexto quieres los fragmentos de código."
  ],
  [
    286.89,
    289.51,
    "Sin ella, Behat te lo pregunta por\npantalla."
  ],
  [
    290.41,
    294.98,
    "Behat ha leído los dos escenarios y no ha\nencontrado código para ninguna frase: dos"
  ],
  [
    294.98,
    296.96,
    "escenarios y seis pasos indefinidos."
  ],
  [
    297.86,
    302.18,
    "Te propone un snippet por cada frase\ndistinta: tres, no seis, porque los dos"
  ],
  [
    302.18,
    303.77,
    "escenarios comparten frases."
  ],
  [
    304.67,
    311.57,
    "Mira cómo ha generalizado: 50,00 y 4,95 se\nhan convertido en un argumento, arg1."
  ],
  [
    312.47,
    316.8,
    "Behat detecta los números y los textos\nentre comillas, y los convierte en"
  ],
  [
    316.8,
    317.45,
    "argumentos."
  ],
  [
    318.35,
    320.81,
    "Y fíjate en la última línea: exit cero."
  ],
  [
    320.81,
    323.77,
    "Con pasos indefinidos, Behat termina con\néxito."
  ],
  [
    323.77,
    326.41,
    "Volverás a ello con los códigos de salida."
  ],
  [
    327.31,
    331.68,
    "Puedes copiar los snippets a mano, o\npedirle a Behat que los escriba él, con la"
  ],
  [
    331.68,
    332.95,
    "opción append-snippets."
  ],
  [
    333.85,
    336.78,
    "En formato progress, cada U es un paso\nindefinido."
  ],
  [
    336.78,
    340.11,
    "Debajo, las tres definiciones que ha\nañadido al contexto."
  ],
  [
    341.01,
    345.7,
    "Ahora cada paso tiene definición, pero las\ndefiniciones lanzan PendingException."
  ],
  [
    345.7,
    348.28,
    "El escenario pasa de indefinido a\npendiente."
  ],
  [
    349.18,
    352.01,
    "Solo se ejecuta el primer paso de cada\nescenario."
  ],
  [
    352.01,
    356.24,
    "En cuanto uno no pasa, Behat salta los\nsiguientes: los cuatro skipped del"
  ],
  [
    356.24,
    356.7,
    "resumen."
  ],
  [
    357.6,
    361.28,
    "No tiene sentido comprobar el resultado de\nuna acción que no se ha hecho."
  ],
  [
    362.18,
    366.65,
    "El texto del atributo Given es un patrón\ncon el que Behat casa las frases."
  ],
  [
    366.65,
    367.68,
    "Hay dos sintaxis."
  ],
  [
    368.58,
    373.34,
    "La que genera por defecto se llama turnip:\ntexto literal con marcadores, que empiezan"
  ],
  [
    373.34,
    374.18,
    "por dos puntos."
  ],
  [
    375.08,
    380.52,
    "Según el código de Behat 4.1.1 y el\nlaboratorio, un marcador captura una"
  ],
  [
    380.52,
    385.05,
    "palabra de letras, números, puntos y\ncomas: 3, 49,99 o café."
  ],
  [
    385.95,
    389.44,
    "O un texto entre comillas, sin las\ncomillas, como Taza de cerámica."
  ],
  [
    390.34,
    392.39,
    "Turnip tiene además dos atajos."
  ],
  [
    392.39,
    397.73,
    "Un texto entre paréntesis es opcional:\nunidad casa con 1 unidad y con 3 unidades."
  ],
  [
    398.63,
    403.13,
    "Y una barra separa palabras alternativas:\ncarrito o pedido casan con al carrito y"
  ],
  [
    403.13,
    403.91,
    "con al pedido."
  ],
  [
    404.81,
    408.02,
    "La otra sintaxis son expresiones\nregulares, entre barras."
  ],
  [
    408.02,
    411.17,
    "Behat las genera si se lo pides con\nsnippets-type regex."
  ],
  [
    412.07,
    416.5,
    "El snippet de regex ha partido el importe\nen dos argumentos, euros y céntimos, que"
  ],
  [
    416.5,
    417.63,
    "no es lo que quieres."
  ],
  [
    418.53,
    423.08,
    "Con expresiones regulares tienes control\ntotal, pero también todo el trabajo:"
  ],
  [
    423.08,
    425.26,
    "anclar, escapar y decidir los grupos."
  ],
  [
    426.16,
    427.47,
    "Usa turnip por defecto."
  ],
  [
    427.47,
    432.21,
    "Pasa a regex solo cuando el argumento no\nencaje: una fecha con barras, por ejemplo,"
  ],
  [
    432.21,
    433.47,
    "turnip no la reconoce."
  ],
  [
    434.37,
    436.39,
    "Lo verás en definiciones de pasos."
  ],
  [
    437.29,
    438.75,
    "Ahora sí, el código."
  ],
  [
    439.65,
    441.77,
    "La tienda ya existe y ya cobra envío."
  ],
  [
    441.77,
    446.3,
    "Los importes son céntimos dentro de un\nobjeto Dinero, para no arrastrar errores"
  ],
  [
    446.3,
    447.28,
    "de coma flotante."
  ],
  [
    448.18,
    453.29,
    "Dinero se crea a partir de céntimos, suma,\nmultiplica, compara y se formatea en"
  ],
  [
    453.29,
    453.68,
    "euros."
  ],
  [
    454.58,
    457.15,
    "ResumenDePedido guarda el subtotal y el\nenvío."
  ],
  [
    458.05,
    463.46,
    "Y Carrito guarda el subtotal y, al pasar\npor caja, devuelve un resumen con el envío"
  ],
  [
    463.46,
    465.54,
    "estándar de 4,95 euros, siempre."
  ],
  [
    466.44,
    469.42,
    "Sustituye los snippets por definiciones de\nverdad."
  ],
  [
    469.42,
    472.58,
    "Cada una traduce una frase en una llamada\nal dominio."
  ],
  [
    473.48,
    476.66,
    "El Dado añade al carrito productos por ese\nimporte."
  ],
  [
    476.66,
    479.41,
    "El Cuando pasa por caja y guarda el\nresumen."
  ],
  [
    480.31,
    483.32,
    "Y el Entonces compara el envío del resumen\ncon el esperado."
  ],
  [
    484.22,
    488.55,
    "El contexto no tiene lógica de negocio\npropia: no calcula el envío, se lo"
  ],
  [
    488.55,
    489.73,
    "pregunta al carrito."
  ],
  [
    490.63,
    491.49,
    "Tres detalles."
  ],
  [
    491.49,
    496.37,
    "El método se llama elEnvioCuesta, sin\ntilde: PHP la acepta en un nombre, pero es"
  ],
  [
    496.37,
    498.39,
    "fácil escribirlo mal al buscarlo."
  ],
  [
    499.29,
    503.81,
    "Las comprobaciones lanzan una excepción\ncuando no se cumplen, porque para Behat un"
  ],
  [
    503.81,
    506.35,
    "paso falla si lanza una excepción, y nada\nmás."
  ],
  [
    507.25,
    514.27,
    "Y los argumentos llegan como texto: el\nmétodo dinero convierte 49,99 en 4.999"
  ],
  [
    514.27,
    515.09,
    "céntimos."
  ],
  [
    515.99,
    517.86,
    "Ejecutas Behat, y rojo."
  ],
  [
    518.76,
    523.03,
    "Y por la razón correcta: el escenario de\n50 euros falla con el mensaje que"
  ],
  [
    523.03,
    524.53,
    "escribiste en el contexto."
  ],
  [
    525.43,
    529.78,
    "El de 49,99 pasa, porque el envío estándar\nya existía."
  ],
  [
    530.68,
    535.25,
    "El resumen te dice dónde mirar: el\nescenario que empieza en la línea 7, roto"
  ],
  [
    535.25,
    536.81,
    "en el paso de la línea 10."
  ],
  [
    537.71,
    542.93,
    "Ahora la regla, en el dominio: si el\nsubtotal es menor que 50 euros, envío"
  ],
  [
    542.93,
    543.57,
    "estándar."
  ],
  [
    543.57,
    544.84,
    "Si no, envío cero."
  ],
  [
    545.74,
    548.65,
    "Y verde: dos escenarios y seis pasos que\npasan."
  ],
  [
    549.55,
    552.84,
    "Junto a cada paso, Behat indica qué método\nlo ejecutó."
  ],
  [
    552.84,
    556.92,
    "Es la forma más rápida de saber qué código\nhay detrás de una frase."
  ],
  [
    557.82,
    562.72,
    "Es el mismo ciclo rojo y verde de TDD, un\nnivel más arriba: el escenario define el"
  ],
  [
    562.72,
    565.76,
    "comportamiento desde fuera, y el dominio\nlo cumple."
  ],
  [
    566.66,
    571.3,
    "Si la regla del envío creciera, la\nbajarías a tests de PHPUnit del Carrito,"
  ],
  [
    571.3,
    574.08,
    "más rápidos y precisos para los casos\nlímite."
  ],
  [
    574.98,
    576.05,
    "Leer la salida."
  ],
  [
    576.05,
    579.05,
    "Cada paso termina en uno de cinco estados."
  ],
  [
    579.95,
    584.36,
    "En el formato pretty, el de por defecto,\nse distinguen por color y por los"
  ],
  [
    584.36,
    584.9,
    "mensajes."
  ],
  [
    584.9,
    588.47,
    "En progress, que imprime un carácter por\npaso, por la letra."
  ],
  [
    589.37,
    593.31,
    "Passed, un punto: la definición se ejecutó\nsin excepciones."
  ],
  [
    593.31,
    594.25,
    "No haces nada."
  ],
  [
    595.15,
    597.61,
    "Failed, una F: lanzó una excepción."
  ],
  [
    597.61,
    601.69,
    "Lee el mensaje: o falla el código, o falla\nla expectativa."
  ],
  [
    602.59,
    606.12,
    "Undefined, una U: ninguna definición casa\ncon la frase."
  ],
  [
    606.12,
    609.26,
    "Escríbela, o revisa si la frase tiene una\nerrata."
  ],
  [
    610.16,
    613.77,
    "Pending, una P: la definición lanzó\nPendingException."
  ],
  [
    613.77,
    615.48,
    "Termina de implementarla."
  ],
  [
    616.38,
    620.13,
    "Y skipped, un guion: no se ejecutó porque\nun paso anterior no pasó."
  ],
  [
    620.13,
    621.87,
    "Arregla el primero que no pasó."
  ],
  [
    622.77,
    627.7,
    "Esta es la ejecución roja en formato\nprogress: dos puntos, una F y tres puntos,"
  ],
  [
    627.7,
    629.39,
    "con el paso fallido debajo."
  ],
  [
    630.29,
    634.56,
    "Para repetir solo un escenario mientras lo\narreglas, pásale la ruta con la línea en"
  ],
  [
    634.56,
    635.18,
    "que empieza."
  ],
  [
    636.08,
    640.45,
    "Y para ver todas las frases que tu suite\nsabe ejecutar, usa la opción dl,"
  ],
  [
    640.45,
    642.18,
    "abreviatura de definitions l."
  ],
  [
    643.08,
    644.97,
    "Dry-run y códigos de salida."
  ],
  [
    645.87,
    650.9,
    "Dry-run recorre los escenarios y casa cada\nfrase con su definición, pero no ejecuta"
  ],
  [
    650.9,
    652.35,
    "nada: ni pasos ni hooks."
  ],
  [
    652.35,
    653.93,
    "Todos salen como saltados."
  ],
  [
    654.83,
    656.04,
    "Sirve para dos cosas."
  ],
  [
    656.04,
    660.49,
    "Comprobar que los .feature son Gherkin\nválido, porque un error de sintaxis lo"
  ],
  [
    660.49,
    661.24,
    "para en seco."
  ],
  [
    662.14,
    666.03,
    "Y encontrar frases sin definición sin\nesperar a que corra la suite entera."
  ],
  [
    666.93,
    670.69,
    "El código de salida es lo que mira un\npipeline de CI para decidir si la"
  ],
  [
    670.69,
    671.85,
    "ejecución ha ido bien."
  ],
  [
    672.75,
    676.96,
    "Todo en verde devuelve cero, y un paso\nfallido devuelve uno, con strict o sin él."
  ],
  [
    677.86,
    681.8,
    "Pero con pasos indefinidos o pendientes,\nsin strict devuelve cero."
  ],
  [
    681.8,
    682.75,
    "Con strict, uno."
  ],
  [
    683.65,
    688.27,
    "La ayuda de Behat lo describe así: strict\npasa solo si todas las pruebas pasan"
  ],
  [
    688.27,
    689.16,
    "explícitamente."
  ],
  [
    690.06,
    694.64,
    "Sin él, un escenario a medias, o una frase\ncon una errata que ya no casa con ninguna"
  ],
  [
    694.64,
    696.71,
    "definición, deja el pipeline en verde."
  ],
  [
    697.61,
    701.85,
    "Combinado con dry-run tienes una\ncomprobación barata: no ejecuta nada, pero"
  ],
  [
    701.85,
    704.67,
    "falla si hay frases sin definir, como esta\nerrata."
  ],
  [
    705.57,
    708.06,
    "Errores típicos en los primeros pasos."
  ],
  [
    708.06,
    710.09,
    "Uno: ejecutar en CI sin strict."
  ],
  [
    710.09,
    713.49,
    "La suite pasa con escenarios que no\ncomprueban nada."
  ],
  [
    714.39,
    716.71,
    "Dos: seguir un tutorial de Behat 3."
  ],
  [
    716.71,
    721.55,
    "Un behat.yml o un arroba Given en un\ncomentario no hacen nada en Behat 4."
  ],
  [
    722.45,
    727.21,
    "Probado en el laboratorio: un behat.yml\nque apunta a un contexto inexistente no da"
  ],
  [
    727.21,
    730.28,
    "ningún error, y el paso anotado sale como\nindefinido."
  ],
  [
    731.18,
    733.35,
    "Tres: poner lógica en el contexto."
  ],
  [
    733.35,
    737.62,
    "Si calcula el envío, el escenario prueba\nel contexto, no la tienda."
  ],
  [
    737.62,
    740.11,
    "El contexto traduce; el dominio decide."
  ],
  [
    741.01,
    743.07,
    "Cuatro: dejar el nombre del snippet."
  ],
  [
    743.07,
    746.74,
    "Un parámetro sin tipo y sin nombre es\ndeuda desde el primer día."
  ],
  [
    746.74,
    748.51,
    "Renómbralo y tipalo al pegarlo."
  ],
  [
    749.41,
    752.75,
    "Y cinco: escribir Regla en un fichero en\nespañol."
  ],
  [
    752.75,
    757.79,
    "Behat 4.1.1 no la reconoce: escribe Rule,\naunque el resto esté en español."
  ],
  [
    758.69,
    759.69,
    "¿Cuándo aplicarlo?"
  ],
  [
    760.59,
    765.19,
    "Automatiza con Behat cuando la regla tiene\nejemplos acordados con negocio y quieres"
  ],
  [
    765.19,
    767.35,
    "que sigan siendo verdad en cada cambio."
  ],
  [
    768.25,
    772.92,
    "Cuando tu proyecto es PHP y el dominio se\npuede instanciar en un test: empieza"
  ],
  [
    772.92,
    774.65,
    "contra el dominio, como aquí."
  ],
  [
    775.55,
    779.33,
    "Y cuando quieres que la especificación\nfalle en CI si el código deja de"
  ],
  [
    779.33,
    779.86,
    "cumplirla."
  ],
  [
    780.76,
    785.74,
    "No lo necesitas si nadie fuera del equipo\ntécnico va a leer los escenarios: un test"
  ],
  [
    785.74,
    788.26,
    "de PHPUnit hace lo mismo con menos piezas."
  ],
  [
    789.16,
    793.4,
    "Ni si la regla todavía se está\ndiscutiendo: automatizar ejemplos que van"
  ],
  [
    793.4,
    795.46,
    "a cambiar mañana es trabajo tirado."
  ],
  [
    796.36,
    800.38,
    "Ni para un cálculo con muchos casos\nlímite: eso es un test unitario con"
  ],
  [
    800.38,
    801.46,
    "proveedor de datos."
  ],
  [
    802.36,
    803.14,
    "En resumen."
  ],
  [
    803.14,
    808.29,
    "Behat 4 se instala con Composer, usa\natributos de PHP para los pasos y se"
  ],
  [
    808.29,
    809.92,
    "configura en behat.php."
  ],
  [
    810.82,
    813.61,
    "Init crea features y su FeatureContext."
  ],
  [
    813.61,
    818.2,
    "Behat carga esa carpeta solo, y tu dominio\nva en src, con PSR-4."
  ],
  [
    819.1,
    821.33,
    "Un paso indefinido recibe un snippet."
  ],
  [
    821.33,
    826.14,
    "Turnip basta casi siempre, y la regex\nqueda para formatos que turnip no captura."
  ],
  [
    827.04,
    831.98,
    "Un paso falla si lanza una excepción, y\ntras el primero que no pasa, el resto del"
  ],
  [
    831.98,
    833.14,
    "escenario se salta."
  ],
  [
    834.04,
    837.35,
    "El contexto traduce frases en llamadas al\ndominio."
  ],
  [
    837.35,
    840.8,
    "La regla vive en Carrito, y el ciclo es\nrojo, verde."
  ],
  [
    841.7,
    844.33,
    "Indefinidos y pendientes devuelven cero."
  ],
  [
    844.33,
    848.53,
    "En CI usa strict, y dry-run con strict\ncomo comprobación rápida."
  ]
];
