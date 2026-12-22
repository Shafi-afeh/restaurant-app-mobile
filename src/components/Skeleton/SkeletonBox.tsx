import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface SkeletonBoxProps {
  width?: ViewStyle['width'];
  height?: ViewStyle['height'];
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBox({ width = '100%', height = 14, radius = 8, style }: SkeletonBoxProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    return () => {
      progress.value = 0;
    };
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.45, 0.95]),
  }));

  return (
    <Animated.View
      accessibilityLabel="Loading content"
      style={[{ width, height, borderRadius: radius, backgroundColor: '#DDE7DE' }, animatedStyle, style]}
    />
  );
}
