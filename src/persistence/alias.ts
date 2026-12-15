const ALIAS_FORBIDDEN = /[\p{Cc}\u2028\u2029]/u;

export type AliasIssue = 'tipo' | 'prohibido' | 'corto' | 'largo';

export type AliasInspection =
  | { ok: true; alias: string }
  | { ok: false; issue: AliasIssue };

export function inspectAlias(value: unknown): AliasInspection {
  if (typeof value !== 'string') return { ok: false, issue: 'tipo' };
  if (ALIAS_FORBIDDEN.test(value)) return { ok: false, issue: 'prohibido' };
  const alias = value.trim();
  let length = 0;
  for (const _ of new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(alias)) {
    length += 1;
    if (length > 16) return { ok: false, issue: 'largo' };
  }
  if (length < 3) return { ok: false, issue: 'corto' };
  return { ok: true, alias };
}

export function aliasErrorMessage(issue: AliasIssue): string {
  if (issue === 'prohibido') {
    return 'El alias no puede incluir saltos de línea ni caracteres de control.';
  }
  return 'El alias debe tener entre 3 y 16 caracteres.';
}
