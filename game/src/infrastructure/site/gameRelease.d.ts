/** Which release of the game this build is (`tools/site/gameRelease.ts`). */
declare module "virtual:game-release" {
  const release: import("../../application/title/gameRelease").GameRelease;
  export default release;
}
