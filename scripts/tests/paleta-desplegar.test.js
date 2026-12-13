"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { loadSearchWith } = require("./buscador-sitio.js");
const { TUTORIALS, COURSES, PATHS, CONTENT_INDEX, FROM_ROOT, nothingDone } = require("./paleta-fixture.js");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const INTERFACE_MODULES = ["search-palette-view.js", "search-palette-interaction.js", "search-palette.js"];
const QUERY = "docker";

function openPalette() {
  const sandbox = loadSearchWith({ tutorials: TUTORIALS, courses: COURSES, paths: PATHS });

  sandbox.MentorAI.Icons = { for: () => "" };

  for (const file of INTERFACE_MODULES) vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });

  const results = sandbox.MentorAI.SearchPalette.createResultsState({
    contextFor: () => ({ loaderState: sandbox.MentorAI.Search.ESTADOS_DE_CARGA.SIN_PEDIR, base: FROM_ROOT, reading: [], isDone: nothingDone }),
  });

  results.setQuery(QUERY);

  return {
    sandbox,
    selection: results.selection,
    render: () => results.build().rows,
    expand: (row) => results.expand(row),
  };
}

for (const groupId of ["courses", "lessons"]) {
  test(`expanding «Ver todos» of ${groupId} selects the first new row and keeps it when the index arrives`, () => {
    const palette = openPalette();
    const collapsed = palette.render();
    const more = collapsed.find((row) => row.id === `more:${groupId}`);

    assert.ok(more, `there is a «Ver todos» in ${groupId}`);
    assert.equal(more.isExpander, true);

    palette.expand(more);

    const selected = palette.selection.selected();

    assert.equal(selected.groupId, groupId);
    assert.ok(!collapsed.some((row) => row.id === selected.id), `${selected.id} is a new row`);

    palette.sandbox.MENTORAI_SEARCH = CONTENT_INDEX;
    palette.render();

    assert.equal(palette.selection.selected().id, selected.id);
  });
}
