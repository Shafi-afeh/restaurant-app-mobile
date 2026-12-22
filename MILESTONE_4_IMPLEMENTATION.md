# FoodRescueApp — Milestone 4 Implementation Notes

## Implemented scope

### 1. Responsive Flexbox and rotation
- Added `src/hooks/useResponsiveLayout.ts`, a shared hook backed by `useWindowDimensions`.
- Updated the native map home screen: portrait uses a map-first layout with a horizontal listing rail; landscape uses a side-by-side map and vertical listing panel.
- Updated search results to use a responsive one- or two-column grid.
- Set Expo orientation to `default` and Android keyboard layout to `resize`.

### 2. Reanimated micro-interactions
- Added `AnimatedButton` with a spring press response.
- Added `AnimatedListingCard` with subtle press feedback.
- Animated the selected map marker scale.
- Added a short entrance transition to listing details.
- Added a low-cost opacity pulse to skeleton placeholders.

### 3. Keyboard, safe area and skeleton states
- Kept the existing single `SafeAreaProvider` in `src/app/_layout.tsx`.
- Added bottom safe-area handling to the main, search, and detail screens.
- Added `KeyboardAvoidingView` to Search and configured Android keyboard resizing.
- Added reusable `SkeletonBox`, `ListingSkeleton`, and `SearchResultsSkeleton` components.
- Home skeleton visibility follows the actual async inventory initialization; search skeleton remains until the RxJS result stream emits its first result.

## Files changed/added

- `app.json`
- `README.md`
- `src/app/index.tsx`
- `src/app/search.tsx`
- `src/app/listing/[id].tsx`
- `src/components/FoodMarker.tsx`
- `src/components/Animated/AnimatedButton.tsx`
- `src/components/Animated/AnimatedCard.tsx`
- `src/components/Skeleton/SkeletonBox.tsx`
- `src/components/Skeleton/ListingSkeleton.tsx`
- `src/components/Skeleton/index.ts`
- `src/hooks/useResponsiveLayout.ts`

## Device validation checklist

- [ ] Restart Metro with `npx expo start -c` after config changes.
- [ ] Verify portrait layout on a physical Android device.
- [ ] Rotate to landscape and verify the map/list split layout.
- [ ] Verify no clipping at compact phone and tablet widths.
- [ ] Focus the Search input and verify it remains accessible with the keyboard open.
- [ ] Verify initial skeletons are replaced by actual data.
- [ ] Verify card, marker, and reservation-button press feedback.
- [ ] Re-run GPS, Haversine, reservation, RxJS, and offline/reconnect tests from Milestones 9–11.

## Build note

The source archive was updated, but a full Expo/TypeScript build could not be completed in this execution environment because dependency installation (`npm ci`) timed out. Run `npm ci`, `npx expo-doctor`, and the device validation checklist locally before treating this milestone as fully verified. A fresh native/EAS build is recommended because the app orientation and Android keyboard behavior changed in Expo config.
