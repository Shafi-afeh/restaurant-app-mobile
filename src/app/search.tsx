// Milestone 4: responsive search layout, keyboard management and loading skeletons.
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FoodCard } from '../components/food/FoodCard';
import { HorizontalScroll } from '../components/HorizontalScroll';
import { NetworkStatusBar } from '../components/NetworkStatusBar';
import { SearchResultsSkeleton } from '../components/Skeleton';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { createSearchPipeline, DEFAULT_SEARCH_CRITERIA, type ReactiveSearchPipeline } from '../services/searchPipeline';
import { useAppStore } from '../store/useAppStore';
import type { FoodListing, SearchFilterCriteria } from '../types';

const CATEGORIES = ['All', 'Cooked meals', 'Bakery', 'Desserts', 'Drinks', 'Buffet', 'Produce'];
const STATUS_OPTIONS: { label: string; value: SearchFilterCriteria['status'] }[] = [
  { label: 'All status', value: 'all' }, { label: 'Available', value: 'available' }, { label: 'Claimed', value: 'claimed' },
];
const SORT_OPTIONS: { label: string; value: SearchFilterCriteria['sortBy'] }[] = [
  { label: 'Nearest', value: 'distance' }, { label: 'Most servings', value: 'servings' }, { label: 'Expiring soon', value: 'expiry' },
];

export default function SearchScreen() {
  const { width, isLandscape, isTablet, horizontalPadding } = useResponsiveLayout();
  const [criteria, setCriteria] = useState<SearchFilterCriteria>(DEFAULT_SEARCH_CRITERIA);
  const [results, setResults] = useState<FoodListing[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const pipelineRef = useRef<ReactiveSearchPipeline | null>(null);
  const columns = isTablet || (isLandscape && width >= 600) ? 2 : 1;

  useEffect(() => {
    const pipeline = createSearchPipeline(() => useAppStore.getState().listings);
    pipelineRef.current = pipeline;
    const resultsSub = pipeline.results$.subscribe((items) => { setResults(items); setHasLoaded(true); });
    const searchingSub = pipeline.isSearching$.subscribe(setIsSearching);
    pipeline.updateCriteria(DEFAULT_SEARCH_CRITERIA);
    return () => {
      resultsSub.unsubscribe();
      searchingSub.unsubscribe();
      pipelineRef.current = null;
    };
  }, []);

  const handleQueryChange = (query: string) => {
    setCriteria((previous) => ({ ...previous, query }));
    pipelineRef.current?.push(query);
  };
  const updateCriteria = (patch: Partial<SearchFilterCriteria>) => {
    setCriteria((previous) => ({ ...previous, ...patch }));
    pipelineRef.current?.updateCriteria(patch);
  };
  const clearFilters = () => {
    setCriteria({ ...DEFAULT_SEARCH_CRITERIA, query: '' });
    pipelineRef.current?.updateCriteria({ ...DEFAULT_SEARCH_CRITERIA, query: '' });
  };

  const renderFilters = () => (
    <View style={styles.filterSection}>
      <HorizontalScroll contentContainerStyle={styles.chipsScroll}>
        {CATEGORIES.map((category) => {
          const active = criteria.category === category;
          return <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.chip, active && styles.chipActive]} onPress={() => updateCriteria({ category })}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{category}</Text>
          </Pressable>;
        })}
      </HorizontalScroll>
      <View style={[styles.filterRows, isLandscape && styles.filterRowsLandscape]}>
        <View style={styles.buttonGroup}>
          {STATUS_OPTIONS.map((option) => <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: criteria.status === option.value }} style={[styles.smallChip, criteria.status === option.value && styles.smallChipActive]} onPress={() => updateCriteria({ status: option.value })}>
            <Text style={[styles.smallChipText, criteria.status === option.value && styles.smallChipTextActive]}>{option.label}</Text>
          </Pressable>)}
        </View>
        <View style={styles.buttonGroup}>
          {SORT_OPTIONS.map((option) => <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: criteria.sortBy === option.value }} style={[styles.sortChip, criteria.sortBy === option.value && styles.sortChipActive]} onPress={() => updateCriteria({ sortBy: option.value })}>
            <Text style={[styles.sortChipText, criteria.sortBy === option.value && styles.sortChipTextActive]}>{option.label}</Text>
          </Pressable>)}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <NetworkStatusBar />
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}>
        <View style={[styles.content, { paddingHorizontal: horizontalPadding, maxWidth: isTablet ? 1120 : 820 }]}>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>DISCOVER FOOD RESCUE</Text>
            <Text style={styles.title}>Find surplus food</Text>
            <Text style={styles.subtitle}>Search donations shared by nearby businesses and communities.</Text>
          </View>
          <View style={styles.pipelineBanner}>
            <View style={styles.pipelineHeader}>
              <Text style={styles.pipelineTitle}>Reactive search</Text>
              {isSearching ? <View style={styles.searchingBadge}><ActivityIndicator size="small" color="#1B5E20" /><Text style={styles.searchingText}>Filtering…</Text></View> : <Text style={styles.pipelineStatus}>Ready</Text>}
            </View>
            <Text style={styles.pipelineFormula}>debounceTime · distinctUntilChanged · switchMap</Text>
          </View>
          <View style={styles.searchRow}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              accessibilityLabel="Search surplus food"
              style={styles.input}
              placeholder="Food, donor, or address…"
              placeholderTextColor="#89958A"
              value={criteria.query}
              onChangeText={handleQueryChange}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {criteria.query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Clear search and filters" style={styles.clearBtn} onPress={clearFilters}><Text style={styles.clearBtnText}>×</Text></Pressable>}
          </View>
          {renderFilters()}
          <View style={styles.resultsHeader}>
            <View><Text style={styles.resultsTitle}>Available food</Text><Text style={styles.resultsCount}>{results.length} matching {results.length === 1 ? 'listing' : 'listings'}</Text></View>
            <Pressable accessibilityRole="button" onPress={clearFilters}><Text style={styles.resetLink}>Reset filters</Text></Pressable>
          </View>
          {!hasLoaded ? <SearchResultsSkeleton count={columns === 2 ? 4 : 3} /> : (
            <FlatList
              key={`search-columns-${columns}`}
              data={results}
              numColumns={columns}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <View style={[styles.resultItem, columns === 2 && styles.resultItemGrid]}><FoodCard listing={item} layout="row" /></View>}
              ListEmptyComponent={<View style={styles.emptyContainer}><Text style={styles.emptyTitle}>No matching surplus food</Text><Text style={styles.emptyDesc}>Try another keyword or adjust your filters.</Text><Pressable style={styles.resetButton} onPress={clearFilters}><Text style={styles.resetButtonText}>Clear filters</Text></Pressable></View>}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={columns === 2 ? styles.columnWrapper : undefined}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F4F7F3' },
  container: { flex: 1 },
  content: { flex: 1, width: '100%', alignSelf: 'center' },
  heading: { paddingTop: 14, paddingBottom: 12 },
  eyebrow: { color: '#388348', fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: '#183D1C', fontSize: 25, fontWeight: '900', marginTop: 3 },
  subtitle: { color: '#68766A', fontSize: 13, lineHeight: 19, marginTop: 4 },
  pipelineBanner: { backgroundColor: '#E7F1E6', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 13, borderWidth: 1, borderColor: '#D6E6D5' },
  pipelineHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pipelineTitle: { fontSize: 12, fontWeight: '900', color: '#1B5E20' },
  searchingBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  searchingText: { fontSize: 11, color: '#1B5E20', fontWeight: '700' },
  pipelineStatus: { fontSize: 11, color: '#388E3C', fontWeight: '700' },
  pipelineFormula: { fontSize: 10, color: '#527254', marginTop: 3 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 11, marginBottom: 9, backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#DDE7DD', paddingHorizontal: 12, minHeight: 50 },
  searchIcon: { color: '#527254', fontSize: 25, marginRight: 7 },
  input: { flex: 1, paddingVertical: 11, fontSize: 14, color: '#203D23' },
  clearBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  clearBtnText: { color: '#667568', fontSize: 23, fontWeight: '500' },
  filterSection: { backgroundColor: '#FFFFFF', borderRadius: 15, paddingVertical: 9, borderWidth: 1, borderColor: '#E5ECE5' },
  chipsScroll: { paddingHorizontal: 10, gap: 7 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F2F5F1', borderWidth: 1, borderColor: '#E5EBE4' },
  chipActive: { backgroundColor: '#1B5E20', borderColor: '#1B5E20' },
  chipText: { fontSize: 11, color: '#536455', fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  filterRows: { paddingHorizontal: 10, paddingTop: 9, gap: 8 },
  filterRowsLandscape: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  buttonGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  smallChip: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, backgroundColor: '#F1F5EF' },
  smallChipActive: { backgroundColor: '#DCEBDD' },
  smallChipText: { fontSize: 10, fontWeight: '700', color: '#536455' },
  smallChipTextActive: { color: '#1B5E20' },
  sortChip: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, backgroundColor: '#F2F4F7' },
  sortChipActive: { backgroundColor: '#E1EBDD' },
  sortChipText: { fontSize: 10, fontWeight: '700', color: '#66716A' },
  sortChipTextActive: { color: '#1B5E20' },
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, paddingBottom: 5 },
  resultsTitle: { color: '#203D23', fontSize: 15, fontWeight: '900' },
  resultsCount: { color: '#7A877B', fontSize: 11, marginTop: 2 },
  resetLink: { color: '#2E7D32', fontSize: 11, fontWeight: '800' },
  listContent: { paddingBottom: 24, flexGrow: 1, gap: 8 },
  resultItem: { flex: 1 },
  resultItemGrid: { maxWidth: '50%' },
  columnWrapper: { alignItems: 'stretch' },
  emptyContainer: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 44 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#344D36' },
  emptyDesc: { fontSize: 12, color: '#829084', textAlign: 'center', marginTop: 6, marginBottom: 15 },
  resetButton: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#1B5E20', borderRadius: 11 },
  resetButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
});
