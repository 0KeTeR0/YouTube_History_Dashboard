/**
 * HTML of the tooltips of ECharts, which writes it into the page as is. A tooltip is built only by the `html`
 * template tag: every text it inserts (names of channels and videos come from YouTube) is escaped, so that a
 * name with `<` or `&` shows as written; only another `html` value is inserted as markup. The chart options take
 * `Html`, never a string, so a tooltip cannot skip the escaping.
 */
export type Html = { readonly html: string };

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** A text with the characters of HTML escaped. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character] as string);
}

/** Nothing to show (ECharts shows no tooltip for an empty text). */
export const NO_HTML: Html = { html: '' };

/** Markup written by the code, with its inserted texts and numbers escaped and its `Html` values kept. */
export function html(strings: TemplateStringsArray, ...values: readonly (Html | string | number)[]): Html {
  let out = strings[0] as string;
  values.forEach((value, index) => {
    out += typeof value === 'object' ? value.html : escapeHtml(String(value));
    out += strings[index + 1] as string;
  });
  return { html: out };
}
