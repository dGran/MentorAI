"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { loadSearchWith } = require("./buscador-sitio.js");
const { TUTORIALS, COURSES, PATHS, CONTENT_INDEX, FROM_ROOT, nothingDone } = require("./paleta-fixture.js");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const INTERFACE_MODULES = ["search-palette-view.js", "search-palette-interaction.js"];
const QUERY = "docker";

function openPalette() {
  const sandbox = loadSearchWith({ tutorials: TUTORIALS, courses: COURSES, paths: PATHS });

  sandbox.MentorAI.Icons = { for: () => "" };

  for (const file of INTERFACE_MODULES) vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });

  const { PaletteResults, PaletteView, PaletteInteraction } = sandbox.MentorAI;
  const expandedGroups = new Set();
  const selection = PaletteInteraction.createSelection();

  function render() {
    const found = PaletteResults.search(QUERY);
    const groups = PaletteResults.groupsOf(found, { query: QUERY, base: FROM_ROOT, expandedGroups, isDone: nothingDone });
    const { rows } = PaletteView.list(groups);

    selection.replace(rows, { isPreselected: true });

    return rows;
  }

  function expand(row) {
    const position = selection.positionOf(row.id);

    expandedGroups.add(row.groupId);
    render();
    selection.selectAt(position);
  }

  return { sandbox, selection, render, expand };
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
