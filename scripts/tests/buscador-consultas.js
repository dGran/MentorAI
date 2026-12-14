"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MANIFEST = path.join(__dirname, "..", "..", "tutorials", "manifest.js");
const MAXIMUM_SHARE_OF_LESSONS_FOR_COPY = 0.2;

function publishedTutorials() {
  const sandbox = {};
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(MANIFEST, "utf8"), sandbox);

  return Array.from(sandbox.ACADEMIA_TUTORIALS).filter((tutorial) => tutorial.status !== "soon").length;
}

const MAXIMUM_RESULTS_FOR_COPY = Math.floor(publishedTutorials() * MAXIMUM_SHARE_OF_LESSONS_FOR_COPY);
const MAXIMUM_RESULTS_FOR_SUMMARY = 100;
const MAXIMUM_RESULTS_FOR_A_PHRASE = 150;
const TOP_RESULTS = 5;
const TYPOS_ARE_OUT_OF_SCOPE = "tolerancia a erratas: fuera de MEN-98";
const PHRASES_ARE_OUT_OF_SCOPE = "búsqueda por frase entre comillas: fuera de MEN-98";

const includes = (list, ...slugs) => slugs.every((slug) => list.includes(slug));
const PIECES_DEDICATED_TO_AUTHENTICATION = ["autenticacion", "lg-autenticacion"];

const casesFor = (sameResults) => [
  { id: "Q01", query: "test", check: (r) => includes(r.tutorials, "tests-que-no-estorban", "tipos-de-test") },
  { id: "Q02", query: "contenedores", check: (r) => includes(r.tutorials, "contenedor-di") },
  { id: "Q03", query: "patrones", check: (r) => includes(r.tutorials, "sd-outbox") },
  { id: "Q04", query: "índices", check: (r) => includes(r.tutorials, "cr-consultas-lentas") },
  { id: "Q05", query: "colas", check: (r) => includes(r.tutorials, "sd-colas-y-topicos", "rabbitmq") },
  { id: "Q06", query: "cola", check: (r) => !r.tutorials.includes("sd-falacias") },
  { id: "Q07", query: "kube", check: (r) => includes(r.courses, "k8s-para-devs") && includes(r.tutorials, "k8s-objetos") },
  { id: "Q08", query: "postgr", check: (r) => includes(r.tutorials, "postgres-jsonb") && includes(r.courses, "supabase") },
  { id: "Q09", query: "CI/CD", check: (r) => includes(r.courses, "ci-cd") && includes(r.tutorials, "ci-cd-que-es") },
  { id: "Q10", query: "C#", check: (r) => includes(r.tutorials, "go-que-es", "sb-que-es-supabase") },
  { id: "Q11", query: ".env", check: (r) => includes(r.tutorials, "config-y-entornos", "inf-configuracion-y-secretos") },
  { id: "Q12", query: "PHP 8.4", check: (r) => includes(r.tutorials, "patrones-en-el-framework", "interfaces") },
  { id: "Q13", query: "N+1", check: (r) => r.tutorials[0] === "problema-n-mas-1" },
  { id: "Q14", query: "pgvector", check: (r) => includes(r.tutorials, "sb-vectores-e-ia", "ia-embeddings-y-rag") },
  { id: "Q15", query: "Ctrl+K", check: (r) => r.tutorials.length === 0 },
  { id: "Q16", query: "ÍNDICE", check: () => sameResults("ÍNDICE", "indice") },
  {
    id: "Q17",
    query: "autenticación",
    check: (r) => sameResults("autenticación", "autenticacion") && PIECES_DEDICATED_TO_AUTHENTICATION.includes(r.tutorials[0]),
  },
  { id: "Q18", query: "docker kubernetes", check: (r) => includes(r.tutorials, "k8s-desplegar-tu-app") },
  { id: "Q19", query: "compose docker", check: () => sameResults("compose docker", "docker compose") },
  { id: "Q20", query: "  docker   compose  ", check: () => sameResults("  docker   compose  ", "docker compose") },
  { id: "Q21", query: "hash_equals", check: (r) => includes(r.tutorials, "pr-firmas-y-replay", "sec-csrf-moderno") },
  { id: "Q22", query: "X-Accel-Buffering", check: (r) => includes(r.tutorials, "pr-sse") },
  { id: "Q23", query: "kubernetes para desarrolladores", check: (r) => includes(r.courses, "k8s-para-devs") },
  { id: "Q24", query: "k8s", check: (r) => includes(r.courses, "k8s-para-devs") },
  { id: "Q25", query: "sobrevivir al fallo", check: (r) => includes(r.courses, "sistemas-distribuidos") },
  { id: "Q26", query: "grado que no hiciste", check: (r) => includes(r.paths, "el-grado-que-no-hiciste") },
  { id: "Q27", query: "más allá de PHP", check: (r) => includes(r.paths, "mas-alla-de-php") },
  { id: "Q28", query: "channels", check: (r) => r.tutorials[0] === "go-channels" && includes(r.courses, "go") },
  { id: "Q29", query: "sb-rls", check: (r) => includes(r.tutorials, "sb-rls") },
  { id: "Q30", query: "go", check: (r) => includes(r.courses, "go") && includes(r.tutorials, "go-channels") },
  { id: "Q31", query: "btree", check: (r) => includes(r.tutorials, "indices-btree") },
  { id: "Q32", query: "sql", check: (r) => includes(r.tutorials, "sd-replicacion") },
  { id: "Q33", query: "cómo funciona un índice", check: (r) => r.tutorials.slice(0, TOP_RESULTS).includes("indices-btree") },
  { id: "Q34", query: "copiar", check: (r) => r.tutorials.length < MAXIMUM_RESULTS_FOR_COPY },
  { id: "Q35", query: "resumen", check: (r) => r.tutorials.length < MAXIMUM_RESULTS_FOR_SUMMARY },
  { id: "Q36", query: "año", check: (r) => !r.tutorials.includes("bd-anomalias-en-dos-terminales") },
  { id: "Q37", query: "node.js", check: (r) => includes(r.tutorials, "rust-async-tokio") },
  { id: "Q38", query: "8592", check: (r) => r.tutorials.length === 0 },
  { id: "Q39", query: "dokcer", check: (r) => r.tutorials.length > 0, todo: TYPOS_ARE_OUT_OF_SCOPE },
  { id: "Q40", query: '"base de datos"', check: (r) => r.tutorials.length < MAXIMUM_RESULTS_FOR_A_PHRASE, todo: PHRASES_ARE_OUT_OF_SCOPE },
  { id: "Q41", query: "vector", check: (r) => includes(r.tutorials, "busqueda-full-text") },
  { id: "Q42", query: "de la", check: (r) => r.terms.length === 0 },
];

module.exports = { MAXIMUM_RESULTS_FOR_COPY, TOP_RESULTS, casesFor };
