// The camera owns drag and zoom. This gate only distinguishes taps, drags
// and outward zoom intent, before the camera consumes each pointer event.
export function mapGestures(onDrag, onZoomOut) {
  const points = new Map();
  let tap, pair, spread;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function down({pointerId:id, pointerType:type, clientX:x, clientY:y, button}) {
    const point = {id,type,x,y};
    points.set(id,point);
    tap = points.size === 1 && button === 0 ? {id,x,y} : null;
    pair = null;
    if (points.size === 2 && type === 'touch') {
      const first = points.values().next().value;
      if (first.type === 'touch') {
        pair = [first,point];
        spread = distance(first,point);
      }
    }
    return Boolean(tap);
  }
  function move({pointerId:id,clientX:x,clientY:y}) {
    const point = points.get(id);
    if (!point) return;
    point.x=x;
    point.y=y;
    if (tap && distance(tap,point)>6) {
      tap=null;
      onDrag();
    }
    if (!pair) return;
    const gap=distance(pair[0],pair[1]);
    // Use cumulative movement so even subpixel pinch steps count.
    if (gap>spread) spread=gap;
    else if (spread-gap>=1) {
      spread=gap;
      onZoomOut();
    }
  }
  function cancel({pointerId}) {
    if (!points.delete(pointerId)) return;
    pair=tap=null;
  }
  function up(event) {
    const select=tap?.id===event.pointerId && points.size===1 &&
      Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<=6;
    cancel(event);
    return select;
  }
  function reset() {
    const pending=points.size>0;
    points.clear();
    pair=tap=null;
    return pending;
  }
  return {down,move,up,cancel,reset,ignoreTap(){tap=null;}};
}
