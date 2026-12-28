import type { DistrictModel } from "../../../application/view/mapScreenModel";
import { el } from "../elements";
import { svgDrawing } from "../svgDrawing";

/** A horned beast's skull, seen from the front: long and bare, with holes for its eyes and its nose. */
const HORNED_SKULL = "M12 24c-1.300 0-2-1-2.300-2.500L8.900 16.500 7.200 13.800C6.500 12.700 6.600 11.300 7.300 10.200 3.700 9.900 1.200 7.600.8 4.300.6 2.700 1 1.200 1.900 0c.2 3.400 2.300 5.700 6 6.300C9 6.500 10.300 6 12 6s3 .5 4.100.3c3.700-.6 5.800-2.900 6-6.300.9 1.200 1.300 2.700 1.100 4.300-.4 3.300-2.900 5.600-6.500 5.900.7 1.100.8 2.500.1 3.600l-1.700 2.700-.8 5C14 23 13.300 24 12 24zM8.400 11.200l.9 2.600 2 .5-.4-2.100zM15.600 11.200l-2.500 1-.4 2.100 2-.5zM11.400 18.200l-.5 2.200 1.100.6 1.100-.6-.5-2.200-.6 1z";

/** How dangerous a place is, as so many horned skulls; `all`: with those it hasn't, faint, so that it is seen of how many. */
export function dangerMarks({ marks, of, label }: DistrictModel["danger"], all = false): HTMLElement {
  const skulls = Array.from({ length: all ? of : marks }, (_, index) => {
    const skull = svgDrawing(24, 24, [HORNED_SKULL], { fill: "currentColor", "fill-rule": "evenodd" });
    skull.classList.toggle("danger-none", index >= marks);
    return skull;
  });
  return el("span", { className: "danger-marks", attrs: { role: "img", "aria-label": label, title: label } }, ...skulls);
}
