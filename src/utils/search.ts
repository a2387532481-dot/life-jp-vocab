// Match either kana script, including half-width input from mobile keyboards.
export function searchVariants(query: string): string[] {
  const normalized = query.normalize('NFKC').trim();
  if (!normalized) return [];
  const hiragana = normalized.replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
  const katakana = normalized.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
  return [...new Set([normalized, hiragana, katakana])];
}

export function escapeLike(query: string): string {
  return query.replace(/[\\%_]/g, '\\$&');
}
