const overscan = 4;

export function listWindow(count: number, rowHeight: number, height: number, scrollTop: number) {
  const top = Math.max(0, Math.min(scrollTop, count * rowHeight - height));
  return {
    start: Math.max(0, Math.floor(top / rowHeight) - overscan),
    end: Math.min(count, Math.ceil((top + height) / rowHeight) + overscan),
  };
}

export function revealListRow(index: number, rowHeight: number, height: number, top: number) {
  const start = index * rowHeight;
  return Math.max(0, Math.min(start, Math.max(top, start + rowHeight - height)));
}
