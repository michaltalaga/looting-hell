/** Where a model is among the site's models, without its ending: what pictures made of it are named for. */
export const modelName = (model: string): string => model.replace(/^models\//, "").replace(/\.glb$/, "");
