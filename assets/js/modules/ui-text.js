/* ============================================================
   MentorAI — Helpers de texto compartidos
   Estaban duplicados en casi todos los módulos. Cualquier dato del
   manifiesto que se inyecte como HTML pasa por escapeHtml; las búsquedas
   comparan con normalize, sin acentos ni mayúsculas.
   Sin dependencias. Funciona por file://. Parte de window.MentorAI.
   ============================================================ */

(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  MentorAI.escapeHtml = (text) =>
    String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const CORRECT_LABEL = "Correcto";
  const CHOSEN_LABEL = "Tu respuesta";
  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const CROSS_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  function answerTag(label, isCorrect) {
    const tag = document.createElement("span");

    tag.className = `answer-tag answer-tag--${isCorrect ? "correct" : "wrong"}`;
    tag.innerHTML = `${isCorrect ? CHECK_ICON : CROSS_ICON}${label}`;

    return tag;
  }

  MentorAI.markAnswer = (options, correctIndex, chosenIndex) => {
    options[correctIndex].append(answerTag(CORRECT_LABEL, true));
    options[chosenIndex].append(answerTag(CHOSEN_LABEL, chosenIndex === correctIndex));
  };

  const DECOMPOSED_ENYE = /n\u0303/g;
  const ENYE = "ñ";
  const COMBINING_MARKS = /[\u0300-\u036f]/g;

  MentorAI.normalize = (text) =>
    String(text)
      .toLowerCase()
      .normalize("NFD")
      .replace(DECOMPOSED_ENYE, ENYE)
      .replace(COMBINING_MARKS, "");

  const EMPTY_WORDS = new Set([
    "a", "al", "como", "con", "cual", "de", "del", "e", "el", "en", "es", "la", "las", "lo", "los", "o", "para", "por", "que", "se",
    "su", "sus", "u", "un", "una", "y",
  ]);

  const PLAIN_N = "n";
  const ENYE_ANYWHERE = new RegExp(ENYE, "g");
  const PLAIN_WORD = /^[a-z0-9ñ]+$/;
  const LETTERS_ONLY = /^[a-zñ]+$/;
  const SHORTEST_WORD_TO_STEM = 4;
  const SHORTEST_COMPOUND_END = 3;
  const PLURAL_ENDING = "s";
  const DOUBLE_S = "ss";
  const FINAL_E_AFTER_CONSONANT = /[^aeiou]e$/;
  const WORD_WITH_JOINERS = /[a-z0-9ñ]+(?:[-_][a-z0-9ñ]+)*/g;
  const JOINERS = /[-_]/;
  const BOUNDARY_BEFORE = "(^|[^a-z0-9ñ])";
  const WORD_CHARACTER = /[a-z0-9ñ]/;

  MentorAI.WORD_MATCH = { WHOLE: "whole", PREFIX: "prefix", END: "end" };

  MentorAI.emptyMatchCounts = () =>
    Object.fromEntries(Object.values(MentorAI.WORD_MATCH).map((match) => [match, 0]));

  MentorAI.withoutEnye = (text) => text.replace(ENYE_ANYWHERE, PLAIN_N);

  const withoutPluralEnding = (word) =>
    word.endsWith(PLURAL_ENDING) && !word.endsWith(DOUBLE_S) ? word.slice(0, -1) : word;

  const withoutFinalE = (word) =>
    word.length >= SHORTEST_WORD_TO_STEM && FINAL_E_AFTER_CONSONANT.test(word) ? word.slice(0, -1) : word;

  MentorAI.stem = (word) => {
    if (word.length < SHORTEST_WORD_TO_STEM || !LETTERS_ONLY.test(word)) return word;

    return withoutFinalE(withoutPluralEnding(word));
  };

  MentorAI.wordCounts = (normalizedText) => {
    const counts = new Map();
    const count = (word) => counts.set(word, (counts.get(word) ?? 0) + 1);

    for (const [compound] of normalizedText.matchAll(WORD_WITH_JOINERS)) {
      const parts = compound.split(JOINERS);

      parts.forEach(count);

      if (parts.length > 1) count(parts.join(""));
    }

    return counts;
  };

  const PART_OF_WORD = /[a-z0-9ñ]+/g;

  MentorAI.wordSpans = (normalizedText) =>
    Array.from(normalizedText.matchAll(WORD_WITH_JOINERS), (compound) => {
      const parts = Array.from(compound[0].matchAll(PART_OF_WORD), (part) => ({
        start: compound.index + part.index,
        end: compound.index + part.index + part[0].length,
        word: part[0],
      }));

      if (parts.length === 1) return parts;

      const joined = { start: compound.index, end: compound.index + compound[0].length, word: parts.map((part) => part.word).join("") };

      return [...parts, joined];
    }).flat();

  MentorAI.wordEntry = (word) => {
    const folded = MentorAI.withoutEnye(word);

    return { word, stem: MentorAI.stem(word), folded, foldedStem: MentorAI.stem(folded) };
  };

  const escapeForPattern = (term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  MentorAI.searchTerm = (text) => {
    const isPlainWord = PLAIN_WORD.test(text);

    return {
      text,
      stem: MentorAI.stem(text),
      hasEnye: text.includes(ENYE),
      isPlainWord,
      pattern: isPlainWord ? null : new RegExp(`${BOUNDARY_BEFORE}${escapeForPattern(text)}`, "g"),
    };
  };

  MentorAI.wordMatch = (term, entry) => {
    const word = term.hasEnye ? entry.word : entry.folded;
    const stem = term.hasEnye ? entry.stem : entry.foldedStem;

    if (stem === term.stem) return MentorAI.WORD_MATCH.WHOLE;

    if (word.startsWith(term.text)) return MentorAI.WORD_MATCH.PREFIX;

    if (term.text.length >= SHORTEST_COMPOUND_END && word.endsWith(term.text)) return MentorAI.WORD_MATCH.END;

    return null;
  };

  MentorAI.symbolMatches = (term, normalizedText) => {
    const text = term.hasEnye ? normalizedText : MentorAI.withoutEnye(normalizedText);
    const counts = MentorAI.emptyMatchCounts();

    for (const match of text.matchAll(term.pattern)) {
      const isFollowedByWord = WORD_CHARACTER.test(text.charAt(match.index + match[0].length));

      counts[isFollowedByWord ? MentorAI.WORD_MATCH.PREFIX : MentorAI.WORD_MATCH.WHOLE] += 1;
    }

    return counts;
  };

  MentorAI.searchTerms = (text) =>
    MentorAI.normalize(text)
      .split(/[^a-z0-9ñ#+.]+/)
      .filter((word) => word !== "" && !EMPTY_WORDS.has(word));

  MentorAI.termPosition = (normalizedText, term) => {
    const match = new RegExp(`(^|[^a-z0-9ñ])${escapeForPattern(term)}`).exec(normalizedText);

    return match ? match.index + match[1].length : -1;
  };

  MentorAI.containsAllTerms = (normalizedText, terms) =>
    terms.length > 0 && terms.every((term) => MentorAI.termPosition(normalizedText, term) !== -1);
})();
