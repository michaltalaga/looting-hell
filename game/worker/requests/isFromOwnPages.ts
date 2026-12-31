/** Whether a request was made by the site's own pages, as a browser tells of any that changes something. */
export const isFromOwnPages = (request: Request): boolean => request.headers.get("origin") === new URL(request.url).origin;
