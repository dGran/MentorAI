# 01-verify-c775151 — ui (Playwright 1.66, Chrome estable headless)

- Rama motor-de-busqueda @ c775151 en http://localhost:8153 (worktree, árbol limpio); main @ aafccc6 en :8150; además file:// de la rama.
- Escritura letra a letra con keyboard.type (no fill), service worker bloqueado, perfil en ~/.cache/mentorai-qa-tmp borrado en finally.
- Índice generado en memoria con construir() para el cruce UI-Node; no se lee tutorials/search-index.js.

| Caso | Rama | Main | Evidencia (assets/) |
|---|---|---|---|
| Batería de 42 consultas en la UI del inicio | 40/42 (Q39 y Q40 son todo) | 27/42 | bateria-ui-rama.json, bateria-ui-main.json |
| Batería por file:// | 40/42 | - | bateria-ui-rama-file.json |
| UI = motor en Node (mismo orden en las 46 consultas) | 0 diferencias | - | resultado-battery.json |
| servidor / produccion / memoria, letra a letra | sin desplome (146 / 175 / 133 al final) | igual | resultado-letters,...json |
| Red lenta (índice a 4 s): tarjetas perdidas al llegar el índice | 0 (docker: 25, luego 71) | 0 | rama-red-lenta-*.png |
| ñ: año sin anomalías / diseno contiene diseño / espanol contiene español | sí / sí (82=82) / sí (8 contiene 7) | sí / no (0) / no (1) | rama-diseno.png |
| C# / go / ia | 2 resultados (go-que-es, sb-que-es-supabase) / curso go / marcas solo de palabra entera | C#: 0 | rama-csharp.png |
| Varios términos: los que tienen todos van primero | sí (errores en produccion, api rest, docker kubernetes) | - | casos-inicio-rama.json |
| Artículos exige todos los términos | 0 tarjetas visibles a las que les falte un término (8 consultas) | igual | resultado-letters,...json |
| Cursos y rutas por contenido | k8s, sobrevivir al fallo, outbox: curso; composer: ruta | ninguno | rama-sobrevivir-al-fallo.png |
| El fragmento resalta todos los términos presentes | 0 sin marca; ya no se marca «es» | marca «es» | fragmentos-rama.json, rama-que-es-docker.png |
| Consulta vacía / zx | baldas restauradas / «Sin resultados» | igual | rama-zx.png |
| Enter en el inicio | RECARGA (index.html?) y vacía la búsqueda | igual | rama-tras-enter.png, main-tras-enter.png |
| Enter en Artículos | no recarga | - | resultado-letters,...json |
| Temas claro y oscuro, 1280 y 375 px | sin desbordes; contraste de mark 5,96 en claro y 8,57 en oscuro | - | rama-fragmento-*.png, rama-articulos-*.png, visual.json |
| Errores de consola (http) | 0 | 0 | errors en resultado-*.json |
| Pulsación de unos 50 ms como mucho | FALLA: 53-94 ms en el inicio | 11 ms o menos | tiempos-peor-caso.json, tiempos-pulsacion.json, node-consulta-con-fragmentos.txt |
| Gates | validar: sin errores; node --test: 240 pass, 0 fail, 2 todo; offline: verde en CI (en local falta el binario google-chrome) | - | gates.txt, node-test.txt, verificar-offline-local.txt |
