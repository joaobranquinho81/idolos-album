// Language selection is independent of country, collection edition and inventory.
const CommunityI18n = (() => {
  "use strict";
  const messages = {/*COMUNIDADE_IDIOMAS*/};
  function resolve(preference, languages) {
    if (preference === "pt" || preference === "en") return preference;
    for (const tag of Array.isArray(languages) ? languages : []) {
      if (typeof tag !== "string") continue;
      const base = tag.toLowerCase().split(/[-_]/)[0];
      if (base === "pt" || base === "en") return base;
    }
    return "en";
  }
  function text(key, language) {
    return messages[language]?.[key] ?? messages.pt?.[key] ?? key;
  }
  function apply(root, language) {
    root.lang = language;
    for (const node of root.querySelectorAll("[data-ci18n]")) node.textContent = text(node.dataset.ci18n, language);
    for (const node of root.querySelectorAll("[data-ci18n-placeholder]")) node.setAttribute("placeholder", text(node.dataset.ci18nPlaceholder, language));
    for (const node of root.querySelectorAll("[data-ci18n-label]")) node.setAttribute("aria-label", text(node.dataset.ci18nLabel, language));
  }
  return Object.freeze({ resolve, text, apply });
})();
if (typeof module !== "undefined" && module.exports) module.exports = CommunityI18n;
