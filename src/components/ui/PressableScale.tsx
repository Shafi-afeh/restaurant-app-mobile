/* eslint-disable react-hooks/immutability -- Reanimated shared values are mutable by design */
import React from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends PressableProps {
  pressedScale?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Apple-style tactile press: subtle scale-down spring on touch. */
export function PressableScale({ pressedScale = 0.97, style, children, onPressIn, onPressOut, ...rest }: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = (event: GestureResponderEvent) => {
    scale.value = withSpring(pressedScale, { damping: 15, stiffness: 280 });
    onPressIn?.(event);
  };
  const handlePressOut = (event: GestureResponderEvent) => {
    scale.value = withSpring(1, { damping: 13, stiffness: 240 });
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable {...rest} onPressIn={handlePressIn} onPressOut={handlePressOut} style={[style, animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}
