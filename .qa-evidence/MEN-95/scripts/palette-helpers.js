"use strict";

async function paletteState(page) {
  return page.evaluate(() => {
    const dialog = document.getElementById("search-palette");
    const input = document.getElementById("search-palette-input");
    const status = dialog.querySelector(".search-palette__status");
    const empty = dialog.querySelector(".search-palette__empty");
    const groups = [...dialog.querySelectorAll(".search-palette__group")].map((group) => ({
      label: group.getAttribute("aria-label"),
      head: group.querySelector(".search-palette__group-head")?.textContent.trim(),
      rows: [...group.querySelectorAll('[role="option"]')].map((option) => ({
        id: option.id,
        title: (option.querySelector(".search-palette__option-title") ?? option).textContent.trim(),
        detail: option.querySelector(".search-palette__detail")?.textContent.trim() ?? null,
        fragment: option.querySelector(".search-palette__match")?.innerHTML ?? null,
        href: option.getAttribute("href"),
        isMore: option.classList.contains("search-palette__option--more"),
      })),
    }));
    const selected = dialog.querySelector('[role="option"][aria-selected="true"]');
    const active = document.activeElement;
    return {
      isOpen: dialog.open,
      role: dialog.getAttribute("role"),
      ariaModal: dialog.getAttribute("aria-modal"),
      isFocusInInput: active === input,
      activeDescendant: input.getAttribute("aria-activedescendant"),
      selected: selected ? { id: selected.id, title: (selected.querySelector(".search-palette__option-title") ?? selected).textContent.trim(), href: selected.getAttribute("href") } : null,
      statusText: status.hidden ? null : status.textContent.trim(),
      emptyText: empty.hidden ? null : empty.textContent.trim(),
      live: dialog.querySelector('[role="status"]').textContent,
      groups,
      url: location.href,
    };
  });
}

async function openWithClick(page) {
  await page.click(".search-trigger");
  await page.waitForFunction(() => document.getElementById("search-palette").open);
}

async function typeSlowly(page, text, delay = 90) {
  for (const character of text) {
    await page.keyboard.type(character);
    await page.waitForTimeout(delay);
  }
}

async function clearAndType(page, text) {
  await page.fill("#search-palette-input", "");
  await page.fill("#search-palette-input", text);
}

const waitIndexSettled = (page) =>
  page.waitForFunction(() => {
    const status = document.querySelector(".search-palette__status");
    return status.hidden || !status.textContent.includes("Buscando");
  }, null, { timeout: 30000 });

module.exports = { paletteState, openWithClick, typeSlowly, clearAndType, waitIndexSettled };
