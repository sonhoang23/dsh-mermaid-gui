/** Pane-based layout budget, measured in CSS pixels, not screen/device pixels.
 * A docked desktop pane needs the same non-layout-shifting controls as a phone.
 * Wide and tall panes can keep the full editing workbench. */
export function needsCompactPane(width:number,height:number):boolean{
  return width>0&&height>0&&(width<1180||height<620)
}
