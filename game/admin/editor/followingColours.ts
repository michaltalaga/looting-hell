import { messageOf } from "./messageOf.ts";
import type { Path } from "./paths.ts";
import type { PictureColours } from "./pictureColours.ts";
import type { ColorsField } from "./schema.ts";
import type { SourceFiles } from "./sourceFiles.ts";
import type { Workspace } from "./workspace.ts";

/** Takes the colours of a picture just put in a record's file field into the colours fields that follow it, keeping the old ones where it can't be read. Says why where it couldn't, and null where no field follows it. */
export async function takeColours(workspace: Workspace, colours: PictureColours, files: SourceFiles, { collectionId, recordId, path, file }: { readonly collectionId: string; readonly recordId: string; readonly path: Path; readonly file: string }): Promise<readonly string[] | null> {
  const fields = path.length === 1 ? (workspace.collection(collectionId)?.schema.fields ?? []) : [];
  const following = fields.filter((field): field is ColorsField => field.kind === "colors" && field.fromPicture?.key === path[0]);
  if (following.length === 0) return null;
  const failures: string[] = [];
  for (const field of following) {
    try {
      const taken = await colours.coloursOf(files.url(file), field.fromPicture?.count ?? 0);
      if (taken.length > 0) workspace.edit(collectionId, recordId, [field.key], [...taken]);
    } catch (error) {
      failures.push(messageOf(error));
    }
  }
  return failures;
}
