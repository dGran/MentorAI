(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const WORD_CHARACTERS = "\\p{L}\\p{N}_";
  const IDENTIFIER_JOINERS = ".:/\\-";
  const IDENTIFIER_PREFIXES = "$>";
  const FILE_EXTENSION_MARK = ".";

  function escapeForRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function pronouncer(dictionary) {
    const terms = Object.keys(dictionary ?? {}).sort((first, second) => second.length - first.length);

    if (terms.length === 0) return (text) => text;

    const start = `(^|[^${WORD_CHARACTERS}${IDENTIFIER_JOINERS}${IDENTIFIER_PREFIXES}])`;
    const end = `(?![${WORD_CHARACTERS}]|[${IDENTIFIER_JOINERS}][${WORD_CHARACTERS}])`;
    const extensions = terms.filter((term) => term.startsWith(FILE_EXTENSION_MARK));
    const anyTerm = `${start}(${terms.map(escapeForRegExp).join("|")})${end}`;
    const extensionEnd = `(?![${WORD_CHARACTERS}])`;
    const extensionAfterFileName = `([${WORD_CHARACTERS}])(${extensions.map(escapeForRegExp).join("|")})${extensionEnd}`;
    const alternatives = extensions.length === 0 ? [anyTerm] : [anyTerm, extensionAfterFileName];
    const pattern = new RegExp(alternatives.join("|"), "gu");

    return (text) =>
      text.replace(pattern, (match, before, term, fileName, extension) =>
        term === undefined ? `${fileName} ${dictionary[extension]}` : before + dictionary[term],
      );
  }

  MentorAI.Pronunciation = { pronouncer };
})();
