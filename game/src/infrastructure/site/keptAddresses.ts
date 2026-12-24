/** Only the path counts, so any origin will do. */
const ANY_SITE = "https://site.invalid/";

/** Where the site serves the files the game names, given the addresses of those served under another name: any other file is where it is said to be. */
export function keptAddresses(addresses: Readonly<Record<string, string>>): (url: string) => string {
  // A model names its moves by a path from its own folder, so the way there may go up and down again.
  return (url) => addresses[new URL(url, ANY_SITE).pathname.slice(1)] ?? url;
}
