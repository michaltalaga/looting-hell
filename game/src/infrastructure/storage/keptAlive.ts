/** The most a browser sends once its page is gone, 64 KB for all requests on their way, less some room. */
const KEPT_ALIVE_LIMIT = 60_000;

/** Whether a request with this body may be sent so that it arrives even if the player leaves the page right after it. A larger one goes out as any request does. */
export const keptAlive = (body: string): boolean => body.length < KEPT_ALIVE_LIMIT;
