/** The page's address asking for this instead, and for everything else it asks for now. */
export function addressWith(search: string, name: string, value: string): string {
  const asked = new URLSearchParams(search);
  asked.set(name, value);
  return `?${asked}`;
}
