/**
 * Where the server the browser tests run against keeps what it stores (accounts, games, kept files): apart from what `npm start` stores,
 * whose own admin would be there before the test player, who then is none. Whatever a test puts in that server's storage goes here too.
 */
export const SERVER_STATE = ".wrangler/browser-tests";
