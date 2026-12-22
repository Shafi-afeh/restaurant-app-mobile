import { useWindowDimensions } from 'react-native';

/** Shared responsive breakpoints for phone, landscape and tablet layouts. */
export function useResponsiveLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isCompact = width < 360;

  return {
    width,
    height,
    fontScale,
    isLandscape,
    isTablet,
    isCompact,
    contentMaxWidth: isTablet ? 1080 : 760,
    horizontalPadding: isCompact ? 12 : isTablet ? 24 : 16,
  };
}
