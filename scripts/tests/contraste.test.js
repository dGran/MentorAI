"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { matrizDeContraste, ratioDeContraste } = require("../contraste");

const STYLES = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "css", "styles.css"), "utf8");

test("contrast ratio matches the WCAG formula", () => {
  assert.equal(ratioDeContraste("#000000", "#ffffff").toFixed(1), "21.0");
  assert.equal(ratioDeContraste("#ffffff", "#ffffff").toFixed(1), "1.0");
});

test("every token pair in both themes reaches its minimum contrast", () => {
  const failing = matrizDeContraste(STYLES).filter((row) => !row.isValida);

  assert.deepEqual(
    failing.map((row) => `${row.tema} ${row.texto}/${row.fondo} ${row.ratio.toFixed(2)} < ${row.minimo}`),
    []
  );
});

test("a token that falls below its minimum is reported", () => {
  const faded = STYLES.replace(/--text-muted:\s*#[0-9a-f]{6};/i, "--text-muted: #9aa1b2;");

  assert.ok(matrizDeContraste(faded).some((row) => !row.isValida && row.texto === "--text-muted"));
});

const FIELD_PAIRS = [
  { token: "--field-border", backgrounds: ["--bg", "--surface"], minimum: 3 },
  { token: "--field-placeholder", backgrounds: ["--surface"], minimum: 4.5 },
];

for (const { token, backgrounds, minimum } of FIELD_PAIRS) {
  test(`the matrix measures ${token} in both themes against ${backgrounds.join(" and ")} with a minimum of ${minimum}`, () => {
    const rows = matrizDeContraste(STYLES).filter((row) => row.texto === token);
    const measured = rows.map((row) => `${row.tema} ${row.fondo} ${row.minimo}`).sort();
    const expected = ["claro", "oscuro"].flatMap((theme) => backgrounds.map((background) => `${theme} ${background} ${minimum}`)).sort();

    assert.deepEqual(measured, expected);
    assert.ok(rows.every((row) => row.isValida), JSON.stringify(rows));
  });
}

test("the catalog search field draws its border and placeholder with the field tokens", () => {
  assert.match(STYLES, /\.catalog-search__input\s*\{[^}]*border:\s*1px solid var\(--field-border\)/);
  assert.match(STYLES, /\.catalog-search__input::placeholder\s*\{[^}]*color:\s*var\(--field-placeholder\)/);
});
