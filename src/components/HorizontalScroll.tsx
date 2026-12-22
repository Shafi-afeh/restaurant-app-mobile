// Horizontal ScrollView that also responds to the mouse wheel on web.
// RN Web horizontal ScrollViews ignore wheel events, so carousels feel
// "stuck" on desktop — this maps deltaY to scrollLeft there and is a
// plain horizontal ScrollView on native.

import React, { useEffect, useRef } from 'react';
import { Platform, ScrollView, type ScrollViewProps } from 'react-native';

export function HorizontalScroll(props: ScrollViewProps) {
  // RN 0.88's ScrollView ref type is a component-instance union; on web it
  // exposes getScrollableNode() which returns the underlying DOM element.
  const ref = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node: HTMLElement | null =
      ref.current?.getScrollableNode?.() ??
      (ref.current instanceof HTMLElement ? ref.current : null);
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const { scrollLeft, scrollWidth, clientWidth } = node;
      const atStart = scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = scrollLeft + clientWidth >= scrollWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return; // let the page scroll vertically at edges
      e.preventDefault();
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      {...props}
    />
  );
}
