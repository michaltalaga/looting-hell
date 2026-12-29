import type { Material, Scene } from "@babylonjs/core";
import { Mesh, VertexBuffer, VertexData } from "@babylonjs/core";
import type { BoardHighlights } from "../../../application/view/battle/boardHighlights";
import type { Point } from "../../../domain/battle/point";
import type { MarkStyle } from "../marks/groundMarks";
import { areSame, GROUND_MARKS } from "../marks/groundMarks";
import type { StoreysInView } from "../storeysInView";

/** Makes what a mark is drawn with, in the look of the board. The first texture coordinate of each corner says how far inside the mark's edge it lies, in metres. */
export type MarkPaint = (name: string, style: MarkStyle) => Material;

/** A mark's mesh, and what it shows now. */
interface Drawn {
  readonly mesh: Mesh;
  spots: readonly Point[];
}

/** What the battle lights up on ground that shows no cells, of the storey in view: each kind of mark is one mesh, made anew only as what it marks changes. */
export class GroundMarksView {
  private readonly marks: readonly Drawn[];
  private storeys: StoreysInView | null = null;

  constructor(scene: Scene, paint: MarkPaint) {
    this.marks = GROUND_MARKS.map(({ name, style }, index) => {
      const mesh = new Mesh(name, scene);
      mesh.material = paint(name, style);
      mesh.alphaIndex = index;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.setEnabled(false);
      return { mesh, spots: [] };
    });
  }

  get drawn(): readonly Mesh[] {
    return this.marks.map(({ mesh }) => mesh);
  }

  draw(highlights: BoardHighlights, storeys: StoreysInView): void {
    const isOtherView = storeys !== this.storeys;
    this.storeys = storeys;
    this.marks.forEach((drawn, index) => {
      const { of, shape } = GROUND_MARKS[index] as (typeof GROUND_MARKS)[number];
      const spots = of(highlights);
      if (!isOtherView && areSame(spots, drawn.spots)) return;
      drawn.spots = spots;
      const { positions, inside, indices } = shape(spots, storeys, highlights);
      drawn.mesh.setEnabled(indices.length > 0);
      if (indices.length === 0) return;
      const data = new VertexData();
      data.positions = positions;
      data.normals = positions.map((_, axis) => (axis % 3 === 1 ? 1 : 0));
      data.uvs = inside.flatMap((metres) => [metres, 0]);
      data.indices = indices;
      drawn.mesh.setVerticesData(VertexBuffer.PositionKind, [], true);
      data.applyToMesh(drawn.mesh, true);
    });
  }

  dispose(): void {
    for (const { mesh } of this.marks) mesh.dispose(false, true);
  }
}
