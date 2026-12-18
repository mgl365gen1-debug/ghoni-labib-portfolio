export function toParagraphs(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n{2,}|\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}
