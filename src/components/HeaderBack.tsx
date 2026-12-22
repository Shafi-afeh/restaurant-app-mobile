// Header back button for pushed stack screens. React Navigation only renders
// a back chevron when the stack has history — after router.replace (e.g. the
// login → listing return flow) there is none, so this always renders and
// falls back to the customer home when there's nothing to pop.

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { hitSlop } from '../theme/tokens';

export function HeaderBack({ tint = '#FFFFFF' }: { tint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={hitSlop}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      style={styles.btn}
    >
      <Ionicons name="chevron-back" size={24} color={tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingHorizontal: 6, paddingVertical: 4, marginLeft: -4 },
});
