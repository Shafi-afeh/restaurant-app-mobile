// Admin "New listing" — add surplus food to the live feed.
// Image can be uploaded from the device (or pasted as a URL);
// the listing lands in the global store so it appears on the
// customer Home/Nearby feed immediately and is cached offline.

import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PressableScale } from '../../components/ui/PressableScale';
import { TextField } from '../../components/ui/TextField';
import { CATEGORIES } from '../../components/food/CategoryBar';
import { artFor } from '../../components/food/foodMeta';
import { cacheListings } from '../../services/offlineCache';
import { useAppStore } from '../../store/useAppStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { colors, radius, type as typography } from '../../theme/tokens';
import type { FoodListing } from '../../types';

const DONOR_TYPES: { value: FoodListing['donorType']; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'restaurant', label: 'Restaurant', icon: 'restaurant-outline' },
  { value: 'hotel', label: 'Hotel', icon: 'bed-outline' },
  { value: 'grocery', label: 'Grocery', icon: 'basket-outline' },
  { value: 'cafe', label: 'Café', icon: 'cafe-outline' },
];

const CATEGORY_OPTIONS = CATEGORIES.filter((c) => c !== 'All');
const HOUR_OPTIONS = [2, 4, 6, 12];

// Jakarta centre — used when GPS isn't granted so the pin still lands near the demo feed.
const FALLBACK_LOC = { latitude: -6.2088, longitude: 106.8456 };

export default function NewListingScreen() {
  const addListing = useAppStore((s) => s.addListing);
  const userLocation = useAppStore((s) => s.userLocation);
  const pushNotification = useNotificationStore((s) => s.push);

  const [title, setTitle] = useState('');
  const [donorName, setDonorName] = useState('');
  const [donorType, setDonorType] = useState<FoodListing['donorType']>('restaurant');
  const [category, setCategory] = useState<string>(CATEGORY_OPTIONS[0]);
  const [servings, setServings] = useState('');
  const [address, setAddress] = useState('');
  const [hours, setHours] = useState(4);
  const [image, setImage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const effectiveImage = image || imageUrl.trim();
  const art = artFor(category);

  const pickImage = async () => {
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const uri = asset.base64
        ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      setImage(uri);
      setImageUrl('');
      setError('');
    } catch {
      setError('Could not open the photo library. You can paste an image URL instead.');
    } finally {
      setPicking(false);
    }
  };

  const validate = (): string => {
    if (title.trim().length < 3) return 'Give the food a title (at least 3 characters).';
    if (donorName.trim().length < 2) return 'Enter the donor / restaurant name.';
    const n = Number.parseInt(servings, 10);
    if (!Number.isFinite(n) || n <= 0) return 'Servings must be a number greater than 0.';
    if (address.trim().length < 5) return 'Enter the pickup address (at least 5 characters).';
    return '';
  };

  const submit = () => {
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    setSubmitting(true);

    const base = userLocation ?? FALLBACK_LOC;
    const jitter = () => (Math.random() - 0.5) * 0.03; // ± ~1.5 km so pins don't stack
    const listing: FoodListing = {
      id: `admin-${Date.now()}`,
      title: title.trim(),
      donorName: donorName.trim(),
      donorType,
      category,
      servings: Number.parseInt(servings, 10),
      location: { latitude: base.latitude + jitter(), longitude: base.longitude + jitter() },
      address: address.trim(),
      availableUntil: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
      status: 'available',
      ...(effectiveImage ? { image: effectiveImage } : {}),
    };

    addListing(listing);
    void cacheListings(useAppStore.getState().listings);
    pushNotification({
      kind: 'listing',
      title: 'New surplus nearby',
      body: `${listing.title} · ${listing.servings} servings from ${listing.donorName}`,
    });
    router.back();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/admin/listings'));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <PressableScale onPress={back} accessibilityRole="button" style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={colors.label} />
          </PressableScale>
          <View style={styles.headerText}>
            <Text style={styles.title}>Add food</Text>
            <Text style={styles.subtitle}>Published instantly to the customer feed</Text>
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Photo */}
          <Card style={styles.photoCard}>
            {effectiveImage ? (
              <Image source={{ uri: effectiveImage }} style={styles.photo} resizeMode="cover" />
            ) : (
              <View style={[styles.photoPlaceholder, { backgroundColor: art.soft }]}>
                <Text style={styles.photoEmoji}>{art.emoji}</Text>
                <Text style={styles.photoHint}>No photo yet</Text>
              </View>
            )}
            <View style={styles.photoActions}>
              <Button
                label={image ? 'Replace photo' : 'Upload photo'}
                icon="image-outline"
                variant="secondary"
                size="sm"
                loading={picking}
                onPress={() => void pickImage()}
              />
              {!!effectiveImage && (
                <Button label="Remove" icon="trash-outline" variant="ghost" size="sm" onPress={() => { setImage(''); setImageUrl(''); }} />
              )}
            </View>
            <TextField
              icon="link"
              placeholder="…or paste an image URL"
              value={imageUrl}
              onChangeText={(t) => { setImageUrl(t); if (t) setImage(''); }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              containerStyle={styles.urlField}
            />
          </Card>

          {/* Details */}
          <TextField label="Food title" icon="fast-food-outline" placeholder="e.g. Margherita pizza boxes" value={title} onChangeText={setTitle} />
          <TextField label="Donor name" icon="storefront-outline" placeholder="e.g. Warung Bu Sari" value={donorName} onChangeText={setDonorName} containerStyle={styles.field} />

          <Text style={styles.label}>Donor type</Text>
          <View style={styles.chips}>
            {DONOR_TYPES.map((t) => (
              <Chip key={t.value} label={t.label} icon={t.icon} active={donorType === t.value} onPress={() => setDonorType(t.value)} />
            ))}
          </View>

          <Text style={styles.label}>Category</Text>
          <View style={styles.chips}>
            {CATEGORY_OPTIONS.map((c) => (
              <Chip key={c} label={c} icon={undefined} active={category === c} onPress={() => setCategory(c)} />
            ))}
          </View>

          <TextField
            label="Servings"
            icon="people-outline"
            placeholder="e.g. 6"
            value={servings}
            onChangeText={(t) => setServings(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            containerStyle={styles.field}
          />
          <TextField label="Pickup address" icon="location-outline" placeholder="e.g. Jl. Merdeka 12, Jakarta" value={address} onChangeText={setAddress} containerStyle={styles.field} />

          <Text style={styles.label}>Available for</Text>
          <View style={styles.chips}>
            {HOUR_OPTIONS.map((h) => (
              <Chip key={h} label={`${h} hours`} icon="time-outline" active={hours === h} onPress={() => setHours(h)} />
            ))}
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.red} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Button
            label="Publish listing"
            icon="cloud-upload-outline"
            loading={submitting}
            onPress={submit}
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Chip({ label, icon, active, onPress }: { label: string; icon?: keyof typeof Ionicons.glyphMap; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      {icon && <Ionicons name={icon} size={13} color={active ? '#FFFFFF' : colors.labelSecondary} />}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  backBtn: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  title: { ...typography.title2 },
  subtitle: { ...typography.footnote },
  content: { paddingHorizontal: 16, paddingBottom: 40, paddingTop: 10, maxWidth: 560, width: '100%', alignSelf: 'center' },
  photoCard: { padding: 0, overflow: 'hidden', marginBottom: 16 },
  photo: { width: '100%', height: 190 },
  photoPlaceholder: { height: 190, alignItems: 'center', justifyContent: 'center', gap: 6 },
  photoEmoji: { fontSize: 46 },
  photoHint: { fontSize: 12, color: colors.labelSecondary, fontWeight: '600' },
  photoActions: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 12 },
  urlField: { marginHorizontal: 14, marginBottom: 14, marginTop: 8 },
  field: { marginTop: 12 },
  label: { ...typography.footnote, fontWeight: '700', color: colors.labelSecondary, marginTop: 16, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 12.5, fontWeight: '600', color: colors.labelSecondary },
  chipTextActive: { color: '#FFFFFF' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.redSoft,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 16,
  },
  errorText: { flex: 1, fontSize: 12.5, color: colors.red, fontWeight: '600' },
  submit: { marginTop: 20 },
});
