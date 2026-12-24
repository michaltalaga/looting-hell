/** Where the built site serves each file whose address changes with its content (`tools/site/keptFiles.ts`), by its path in `public/`; nothing on the development server. */
declare module "virtual:kept-files" {
  const addresses: Readonly<Record<string, string>>;
  export default addresses;
}
