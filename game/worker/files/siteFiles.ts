// The game's own files: this version's, and those of the versions before and after it. A game left open over an update
// goes on asking for its own version's scripts and models, and while an update spreads over Cloudflare's machines, one
// that still has the version before is asked for the new one's. So every version's files are in a bucket too, put there
// before the version goes live (infra/keptFiles).

/** Where the files whose names change with their content are served. */
const LASTING_FILES_PATH = "/assets/";
/** Such a file never changes, so a browser keeps it for good, as `public/_headers` says of this version's own. */
const KEPT_FOR_GOOD = "public, max-age=31536000, immutable";
/** Any site may use it, as `public/_headers` says of this version's own. */
const BY_ANY_SITE = "*";
/** That a file isn't there may be over in a second, so a browser must ask again. */
const NEVER_KEPT = "no-store";
const NOT_FOUND = 404;

/** The assets binding: this version's files. */
export interface VersionFiles {
  fetch(request: Request): Promise<Response>;
}

/** A file in the bucket: the part of Cloudflare's R2 type that the Worker uses. */
export interface KeptFile {
  readonly body: ReadableStream;
  readonly httpEtag: string;
  readonly httpMetadata?: { readonly contentType?: string };
}

/** The bucket binding: every version's files, each by its path on the site. */
export interface KeptFiles {
  get(path: string): Promise<KeptFile | null>;
}

/** Answers with this version's file, or another version's when this one has none by that name. */
export async function answerSiteFile(request: Request, version: VersionFiles, everyVersion: KeptFiles): Promise<Response> {
  const answer = await version.fetch(request);
  if (answer.status !== NOT_FOUND) return answer;
  const { pathname } = new URL(request.url);
  const kept = pathname.startsWith(LASTING_FILES_PATH) ? await everyVersion.get(pathname.slice(1)) : null;
  return kept ? fileAnswer(kept) : notKept(answer);
}

function fileAnswer({ body, httpEtag, httpMetadata }: KeptFile): Response {
  return new Response(body, { headers: { "Content-Type": httpMetadata?.contentType ?? "application/octet-stream", "Cache-Control": KEPT_FOR_GOOD, "Access-Control-Allow-Origin": BY_ANY_SITE, ETag: httpEtag } });
}

/** `public/_headers` goes by the address alone, so without this a browser would keep "not found" for a year. */
function notKept(answer: Response): Response {
  const told = new Response(answer.body, answer);
  told.headers.set("Cache-Control", NEVER_KEPT);
  return told;
}
