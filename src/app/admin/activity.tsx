// Admin activity — live event stream (RxJS pipeline), connection controls,
// and the offline action queue with manual sync.

import React, { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { realtimeSync } from '../../services/realtimeSync';
import { remoteSync } from '../../services/remoteSync';
import { useAppStore } from '../../store/useAppStore';
import { colors, radius, type as typography } from '../../theme/tokens';
import type { ConnectionStatus, OfflineAction } from '../../types';

interface LogEntry {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  title: string;
  detail: string;
  time: string;
}

const EVENT_META: Record<string, { icon: keyof typeof Ionicons.glyphMap; tint: string }> = {
  LISTING_CREATED: { icon: 'add-circle', tint: colors.accent },
  LISTING_CLAIMED: { icon: 'pricetag', tint: colors.blue },
  LISTING_UPDATED: { icon: 'create', tint: colors.purple },
  LISTING_REMOVED: { icon: 'trash', tint: colors.red },
  SNAPSHOT: { icon: 'server', tint: colors.teal },
  OFFLINE_SYNC: { icon: 'cloud-upload', tint: colors.teal },
  HEARTBEAT: { icon: 'pulse', tint: colors.labelTertiary },
};

const STATUS_META: Record<ConnectionStatus, { label: string; tone: 'green' | 'orange' | 'red' }> = {
  connected: { label: 'Connected', tone: 'green' },
  connecting: { label: 'Connecting', tone: 'orange' },
  reconnecting: { label: 'Reconnecting', tone: 'orange' },
  offline: { label: 'Offline', tone: 'red' },
};

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function AdminActivityScreen() {
  const { isTablet, horizontalPadding } = useResponsiveLayout();
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const pendingActions = useAppStore((s) => s.pendingOfflineActions);
  const serverConnected = useAppStore((s) => s.serverConnected);
  const [log, setLog] = useState<LogEntry[]>([]);
  const counter = useRef(0);

  useEffect(() => {
    const push = (entry: Omit<LogEntry, 'id'>) => {
      counter.current += 1;
      setLog((prev) => [{ ...entry, id: `log_${counter.current}` }, ...prev].slice(0, 40));
    };

    push({
      icon: 'sparkles',
      tint: colors.accent,
      title: 'Pipeline ready',
      detail: 'Subscribed to the real-time event stream',
      time: formatTime(new Date().toISOString()),
    });

    const eventsSub = realtimeSync.events$.subscribe((event) => {
      const meta = EVENT_META[event.type] ?? { icon: 'ellipse', tint: colors.labelTertiary };
      push({
        icon: meta.icon,
        tint: meta.tint,
        title: event.type.replace(/_/g, ' '),
        detail: event.message,
        time: formatTime(event.timestamp),
      });
    });

    const statusSub = realtimeSync.status$.subscribe((status) => {
      const meta = STATUS_META[status];
      push({
        icon: status === 'connected' ? 'wifi' : status === 'offline' ? 'cloud-offline' : 'sync',
        tint: status === 'connected' ? colors.accent : status === 'offline' ? colors.red : colors.orange,
        title: `Connection: ${meta.label}`,
        detail: status === 'offline' ? 'Serving cached data; actions will queue' : 'Real-time channel status changed',
        time: formatTime(new Date().toISOString()),
      });
    });

    return () => {
      eventsSub.unsubscribe();
      statusSub.unsubscribe();
    };
  }, []);

  const status = STATUS_META[connectionStatus];
  const connected = connectionStatus === 'connected';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.column, { paddingHorizontal: horizontalPadding }, isTablet && styles.columnTablet]}>
        <Text style={styles.title}>Activity</Text>
        <Text style={styles.subtitle}>Real-time pipeline events & offline sync</Text>

        {/* Connection control */}
        <Card style={styles.connCard}>
          <View style={styles.connRow}>
            <View style={styles.connLeft}>
              <Ionicons name={connected ? 'wifi' : 'cloud-offline'} size={20} color={connected ? colors.accent : colors.red} />
              <View style={styles.connTextWrap}>
                <Text style={styles.connTitle}>Pipeline</Text>
                <Text style={styles.connSub}>{connected ? 'Streaming live events' : 'Not connected'}</Text>
              </View>
            </View>
            <Badge label={status.label.toUpperCase()} tone={status.tone} />
          </View>
          <Button
            label={connected ? 'Simulate disconnect' : 'Reconnect now'}
            variant={connected ? 'secondary' : 'primary'}
            size="md"
            icon={connected ? 'cloud-offline-outline' : 'refresh'}
            onPress={() => realtimeSync.toggleConnection()}
            style={styles.connButton}
          />
        </Card>

        {/* Sync server */}
        <Card style={styles.connCard}>
          <View style={styles.connRow}>
            <View style={styles.connLeft}>
              <Ionicons name={serverConnected ? 'server' : 'server-outline'} size={20} color={serverConnected ? colors.accent : colors.labelTertiary} />
              <View style={styles.connTextWrap}>
                <Text style={styles.connTitle}>Sync server</Text>
                <Text style={styles.connSub}>
                  {serverConnected ? `${remoteSync.serverUrl()} — all devices synced` : 'Not running — start with npm run server'}
                </Text>
              </View>
            </View>
            <Badge label={serverConnected ? 'LIVE' : 'SIM'} tone={serverConnected ? 'green' : 'gray'} />
          </View>
        </Card>

        {/* Offline queue */}
        <Card style={styles.queueCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Offline queue</Text>
            <Text style={styles.cardMeta}>{pendingActions.length} pending</Text>
          </View>
          {pendingActions.length === 0 ? (
            <Text style={styles.emptyQueue}>Queue is empty — all reservations are synced.</Text>
          ) : (
            <>
              {pendingActions.map((action) => (
                <QueueRow key={action.id} action={action} />
              ))}
              <Button
                label="Flush & sync queue"
                icon="cloud-upload-outline"
                variant="tinted"
                size="md"
                onPress={() => void realtimeSync.syncOfflineQueue()}
                style={styles.syncButton}
              />
            </>
          )}
        </Card>

        {/* Event stream */}
        <View style={styles.cardHeader}>
          <Text style={styles.sectionTitle}>Live event stream</Text>
          <Ionicons name="radio-outline" size={15} color={colors.accentBright} />
        </View>
        <FlatList
          data={log}
          keyExtractor={(item) => item.id}
          style={styles.log}
          contentContainerStyle={styles.logContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.logRow}>
              <View style={[styles.logIcon, { backgroundColor: `${item.tint}1A` }]}>
                <Ionicons name={item.icon} size={14} color={item.tint} />
              </View>
              <View style={styles.logBody}>
                <Text style={styles.logTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.logDetail} numberOfLines={2}>{item.detail}</Text>
              </View>
              <Text style={styles.logTime}>{item.time}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyQueue}>Waiting for events…</Text>}
        />
      </View>
    </SafeAreaView>
  );
}

function QueueRow({ action }: { action: OfflineAction }) {
  return (
    <View style={styles.queueRow}>
      <Ionicons name="time-outline" size={15} color={colors.orange} />
      <View style={styles.queueBody}>
        <Text style={styles.queueTitle} numberOfLines={1}>{action.type.replace(/_/g, ' ')}</Text>
        <Text style={styles.queueMeta} numberOfLines={1}>
          {typeof action.data?.title === 'string' ? action.data.title : action.listingId} · {formatTime(action.timestamp)}
        </Text>
      </View>
      <Badge label="QUEUED" tone="orange" />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  column: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingTop: 18 },
  columnTablet: { maxWidth: 860 },
  title: { ...typography.title1 },
  subtitle: { ...typography.footnote, marginTop: 3, marginBottom: 16 },
  connCard: { marginBottom: 12 },
  connRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  connLeft: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  connTextWrap: {},
  connTitle: { fontSize: 14.5, fontWeight: '700', color: colors.label },
  connSub: { fontSize: 12, color: colors.labelSecondary, marginTop: 1 },
  connButton: { marginTop: 12 },
  queueCard: { marginBottom: 18 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardTitle: { ...typography.title3 },
  cardMeta: { ...typography.caption },
  sectionTitle: { ...typography.title3 },
  emptyQueue: { fontSize: 12.5, color: colors.labelSecondary },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  queueBody: { flex: 1 },
  queueTitle: { fontSize: 13, fontWeight: '700', color: colors.label },
  queueMeta: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 1 },
  syncButton: { marginTop: 12 },
  log: { flex: 1 },
  logContent: { paddingBottom: 28, gap: 6 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  logIcon: { width: 28, height: 28, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  logBody: { flex: 1 },
  logTitle: { fontSize: 12.5, fontWeight: '700', color: colors.label },
  logDetail: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 1 },
  logTime: { fontSize: 10.5, color: colors.labelTertiary, fontVariant: ['tabular-nums'] },
});
