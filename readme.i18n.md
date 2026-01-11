# Internationalization (i18n) Added

This build adds **multi-language support** (English, Português do Brasil, Español) to your SoccerFootballSim - Match Simulator

## What changed

- New files:
  - `i18n/en.json`, `i18n/pt-BR.json`, `i18n/es.json`: translation dictionaries. Keys are the original English strings found in the HTML.
  - `js/i18n.js`: tiny runtime that:
    - Detects current language (URL `?lang=`, `#lang=`, or localStorage `ms_lang`).
    - Loads the corresponding JSON and replaces UI text + placeholders on the page.
    - Adds a floating language switcher in the bottom-right corner.
  - `css/i18n.css`: lightweight styles for the language switcher.

- Each `*.html` page now links `css/i18n.css` and `js/i18n.js` and has `<html lang="...">` set.

## How it works

The translation dictionaries use the **exact English text** as keys. At runtime we replace:
- Plain text nodes whose trimmed text equals a key.
- Common attributes (`placeholder`, `title`, `value`, `aria-label`) when they match a key.
- If you add elements with `data-i18n="Some English Text"` we will force-translate even if the element contains children. You can also use `data-i18n-attr="placeholder"` to target a specific attribute.

### Switching languages

- Use the floating selector (bottom-right), or
- Append `?lang=pt-BR` or `?lang=es` to any page URL.
- The last selection is remembered in `localStorage` key `ms_lang`.

## Extending translations

If you add new UI strings later:

1. Put the new text in English in your HTML.
2. Add that string as a key in each of:
   - `i18n/en.json` (value can be identical to the key)
   - `i18n/pt-BR.json`
   - `i18n/es.json`
3. (Optional) For elements with dynamic/compound text, set `data-i18n="Exact English Key"` on the element for deterministic replacement.

> Tip: if a string isn’t being replaced automatically (e.g. because it includes variables), switch to `data-i18n` on that element.

## Notes

- All existing behavior and JS remain unchanged—i18n runs **after** the DOM is ready and only touches display text.
- This is a client-side approach, so it works with static hosting (e.g., GitHub Pages, VS Code Live Server).
- You can theme the switcher by editing `css/i18n.css`.

Generated on: 2025-11-08T22:17:44.805483Z
