(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const CODE_MARK = "`";

  function element(tagName, className, text) {
    const node = document.createElement(tagName);

    if (className) node.className = className;

    if (text !== undefined) node.append(...richText(text));

    return node;
  }

  function richText(text) {
    return text.split(CODE_MARK).map((part, index) => {
      if (index % 2 === 0) return document.createTextNode(part);

      const code = document.createElement("code");
      code.textContent = part;

      return code;
    });
  }

  function list(items, className) {
    const node = element("ul", className);

    items.forEach((item) => node.append(element("li", null, item)));

    return node;
  }

  function titleOf(slide) {
    if (!slide.part) return slide.title;

    return `${slide.title} (${slide.part.index} de ${slide.part.total})`;
  }

  function codeBlock(block) {
    const wrapper = element("div", "slide__code");
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    const source = block.lines.join("\n");
    const highlighted = MentorAI.SyntaxHighlighter?.highlight?.(source, block.lang);

    if (block.label) wrapper.append(element("p", "slide__code-label", block.label));

    if (highlighted === undefined) code.textContent = source;

    if (highlighted !== undefined) code.innerHTML = highlighted;

    pre.append(code);
    wrapper.append(pre);

    return wrapper;
  }

  function table(slide) {
    const wrapper = element("div", "slide__table");
    const node = document.createElement("table");
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    const body = document.createElement("tbody");

    slide.head.forEach((cell) => headRow.append(element("th", null, cell)));
    slide.rows.forEach((row) => {
      const tableRow = document.createElement("tr");

      row.forEach((cell) => tableRow.append(element("td", null, cell)));
      body.append(tableRow);
    });
    head.append(headRow);
    node.append(head, body);
    wrapper.append(node);

    return wrapper;
  }

  function column(heading, items) {
    const node = element("div", "slide__column");

    node.append(element("p", "slide__column-heading", heading), list(items, "slide__points"));

    return node;
  }

  function columns(entries) {
    const node = element("div", "slide__columns");

    entries.forEach((entry) => node.append(column(entry.heading, entry.items)));

    return node;
  }

  const BODIES = {
    cover: (slide) => [element("p", "slide__subtitle", slide.subtitle)],
    points: (slide) => [list(slide.points, "slide__points")],
    code: (slide) => slide.blocks.map(codeBlock),
    table: (slide) => [table(slide)],
    compare: (slide) => [columns(slide.columns)],
    keypoints: (slide) => [column(slide.heading, slide.items)],
  };

  function render(slide) {
    const node = element("div", `slide slide--${slide.kind}`);

    node.append(element("h3", "slide__title", titleOf(slide)), ...BODIES[slide.kind](slide));

    return node;
  }

  MentorAI.SlideRender = { render, titleOf };
})();
