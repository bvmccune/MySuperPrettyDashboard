/** System templates may be local image references or opaque style identifiers. */
export function templateImageUri(raw:string):string|undefined {
  if (!raw || /[\u0000-\u001f]/.test(raw)) return;
  if (/^content:\/\/[^/]+\/.+/.test(raw) || /^file:\/\/\/[^/]/.test(raw)) return raw;
  if (/^\/[^/]/.test(raw)) return 'file://' + raw;
}
