/** The extensions of the files AI jobs make, by how each kind's bytes begin. */
const SIGNATURES: readonly { readonly extension: string; readonly matches: (bytes: Uint8Array) => boolean }[] = [
  { extension: ".png", matches: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]) },
  { extension: ".jpg", matches: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
  { extension: ".webp", matches: (bytes) => startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && text(bytes, 8, 12) === "WEBP" },
  { extension: ".glb", matches: (bytes) => text(bytes, 0, 4) === "glTF" },
];

/** A file's extension, from how its bytes begin, as a job's files come named only by their hash. `.bin` for one not known. */
export function extensionOf(bytes: Uint8Array): string {
  return SIGNATURES.find((signature) => signature.matches(bytes))?.extension ?? ".bin";
}

const startsWith = (bytes: Uint8Array, start: readonly number[]) => start.every((byte, index) => bytes[index] === byte);
const text = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
