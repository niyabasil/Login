import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

// ── Types ────────────────────────────────────────────────────────────────────

type Resident = {
  id: string;
  displayName: string;
  fullName: string;
};

type ShiftLocation = {
  id: string;
  name: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
};

type Shift = {
  id: string;
  type: string;
  typeLabel: string;
  accentColour: string;
  status: string;
  durationHours: number;
  displayTimeRange: string;
  location: ShiftLocation;
  distanceKm: number | null;
  residents: Resident[];
  groupLabel: string | null;
  residentIcon: 'person' | 'group';
  notes: string | null;
  isClockInAvailable: boolean;
  isClockOutAvailable: boolean;
  clockInStatus: string;
};

type DayEntry = {
  date: string;
  dayName: string;
  displayDate: string;
  hasOpenShifts: boolean;
  shift: Shift | null;
};

type ScheduleResponse = {
  weekStart: string;
  weekEnd: string;
  totalHours: number;
  contractedHours: number;
  days: DayEntry[];
  meta: { cachedAt: string; isOfflineCache: boolean };
};

// ── Config ───────────────────────────────────────────────────────────────────

const API_URL = 'http://localhost:3000';
const TIMEZONE = 'Europe/London';

const WEEK_TABS = [
  { label: 'Last Week', offset: -1 },
  { label: 'This Week', offset: 0 },
  { label: 'Next Week', offset: 1 },
];

// ── Screen ───────────────────────────────────────────────────────────────────

export default function ScheduleScreen() {
  const [activeTab, setActiveTab] = useState(1);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSchedule = useCallback(async (weekOffset: number) => {
    setLoading(true);
    setError(null);
    try {
      const token = await AsyncStorage.getItem('token');

      if (!token) {
        setError('Not logged in. Please log in first.');
        return;
      }

      const res = await fetch(
        `${API_URL}/rota/shifts/mine?weekOffset=${weekOffset}&timezone=${encodeURIComponent(TIMEZONE)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (res.status === 401) {
        setError('Session expired. Please log in again.');
        return;
      }

      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }

      const data: ScheduleResponse = await res.json();
      setSchedule(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load schedule. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedule(WEEK_TABS[activeTab].offset);
  }, [activeTab, fetchSchedule]);

  return (
    <View style={styles.container}>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>JD</Text>
        </View>
        <Text style={styles.appName}>CareShift</Text>
        <TouchableOpacity style={styles.filterBtn}>
          <Ionicons name="options-outline" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Title */}
      <Text style={styles.title}>My Schedule</Text>

      {/* Week Tabs */}
      <View style={styles.tabs}>
        {WEEK_TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab.offset}
            onPress={() => setActiveTab(i)}
            style={styles.tab}
          >
            <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]}>
              {tab.label}
            </Text>
            {activeTab === i && <View style={styles.tabUnderline} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* Body */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={TEAL} size="large" />
          <Text style={styles.loadingText}>Loading schedule...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Ionicons name="cloud-offline-outline" size={40} color={TEXT_SECONDARY} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => fetchSchedule(WEEK_TABS[activeTab].offset)}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {!schedule || schedule.days.length === 0 ? (
            <View style={styles.centered}>
              <Text style={styles.emptyWeekText}>No shifts this week</Text>
            </View>
          ) : (
            <>
              {schedule.days.map((day) => (
                <View key={day.date} style={styles.daySection}>
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayName}>{day.dayName}</Text>
                    <Text style={styles.dayDate}>{day.displayDate}</Text>
                  </View>

                  {day.shift ? (
                    <ShiftCard shift={day.shift} />
                  ) : (
                    <EmptyDayCard hasOpenShifts={day.hasOpenShifts} />
                  )}
                </View>
              ))}

              {/* Hours summary */}
              <View style={styles.hoursSummary}>
                <Text style={styles.hoursText}>
                  {schedule.totalHours}h scheduled · {schedule.contractedHours}h contracted
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ── Shift Card ────────────────────────────────────────────────────────────────

function ShiftCard({ shift }: { shift: Shift }) {
  const resident = shift.residents?.[0];
  const residentLabel = shift.groupLabel ?? resident?.displayName ?? null;

  return (
    <View style={[styles.card, { borderLeftColor: shift.accentColour }]}>
      <Text style={styles.shiftType}>{shift.typeLabel}</Text>
      <Text style={styles.locationName}>{shift.location?.name}</Text>

      <View style={styles.cardRow}>
        <Ionicons name="calendar-outline" size={15} color={TEAL} />
        <Text style={styles.cardRowText}>
          {shift.displayTimeRange}
          <Text style={styles.cardRowMuted}> ({shift.durationHours} hours)</Text>
        </Text>
      </View>

      {shift.distanceKm !== null && shift.distanceKm !== undefined && (
        <View style={styles.cardRow}>
          <Ionicons name="location-outline" size={15} color={TEAL} />
          <Text style={styles.cardRowText}>{shift.distanceKm} KM away</Text>
        </View>
      )}

      {residentLabel && (
        <View style={styles.cardRow}>
          <Ionicons
            name={shift.residentIcon === 'group' ? 'people-outline' : 'person-outline'}
            size={15}
            color={TEAL}
          />
          <Text style={styles.cardRowText}>{residentLabel}</Text>
        </View>
      )}

      {shift.isClockInAvailable && (
        <TouchableOpacity style={styles.clockInBtn}>
          <Ionicons name="time-outline" size={16} color="#fff" />
          <Text style={styles.clockInText}>Clock In</Text>
        </TouchableOpacity>
      )}

      {shift.isClockOutAvailable && (
        <TouchableOpacity style={[styles.clockInBtn, styles.clockOutBtn]}>
          <Ionicons name="log-out-outline" size={16} color="#fff" />
          <Text style={styles.clockInText}>Clock Out</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Empty Day Card ────────────────────────────────────────────────────────────

function EmptyDayCard({ hasOpenShifts }: { hasOpenShifts: boolean }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyCardText}>Nothing scheduled today</Text>
      {hasOpenShifts && (
        <TouchableOpacity>
          <Text style={styles.openShiftsLink}>View available shifts ›</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Colors ────────────────────────────────────────────────────────────────────

const BG          = '#0B1120';
const CARD_BG     = '#131F35';
const TEXT_PRIMARY   = '#FFFFFF';
const TEXT_SECONDARY = '#6B7A8D';
const TEAL        = '#00C9A7';

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
    paddingTop: Platform.OS === 'web' ? 24 : 56,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: TEAL,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  appName: {
    flex: 1,
    color: TEXT_PRIMARY,
    fontSize: 18,
    fontWeight: '700',
  },
  filterBtn: {
    padding: 4,
  },

  // Title
  title: {
    color: TEXT_PRIMARY,
    fontSize: 32,
    fontWeight: '800',
    paddingHorizontal: 20,
    marginBottom: 20,
  },

  // Week tabs
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 24,
    gap: 28,
  },
  tab: {
    paddingBottom: 6,
  },
  tabText: {
    color: TEXT_SECONDARY,
    fontSize: 15,
    fontWeight: '500',
  },
  tabTextActive: {
    color: TEXT_PRIMARY,
    fontWeight: '700',
  },
  tabUnderline: {
    height: 2,
    backgroundColor: TEXT_PRIMARY,
    borderRadius: 1,
    marginTop: 4,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  // States
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: {
    color: TEXT_SECONDARY,
    fontSize: 14,
    marginTop: 8,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: TEAL,
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  emptyWeekText: {
    color: TEXT_SECONDARY,
    fontSize: 15,
  },

  // Day section
  daySection: {
    marginBottom: 28,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 10,
  },
  dayName: {
    color: TEXT_PRIMARY,
    fontSize: 18,
    fontWeight: '700',
  },
  dayDate: {
    color: TEXT_SECONDARY,
    fontSize: 14,
  },

  // Shift card
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    gap: 8,
  },
  shiftType: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: '700',
  },
  locationName: {
    color: TEXT_SECONDARY,
    fontSize: 13,
    marginBottom: 4,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardRowText: {
    color: TEXT_PRIMARY,
    fontSize: 14,
    flexShrink: 1,
  },
  cardRowMuted: {
    color: TEXT_SECONDARY,
    fontSize: 13,
  },
  clockInBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: TEAL,
    borderRadius: 8,
    paddingVertical: 10,
  },
  clockOutBtn: {
    backgroundColor: '#3b93f3',
  },
  clockInText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },

  // Empty day card
  emptyCard: {
    borderWidth: 1,
    borderColor: '#2A3A50',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyCardText: {
    color: TEXT_SECONDARY,
    fontSize: 14,
  },
  openShiftsLink: {
    color: TEAL,
    fontSize: 14,
    fontWeight: '600',
  },

  // Hours summary
  hoursSummary: {
    marginTop: 4,
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E2D45',
  },
  hoursText: {
    color: TEXT_SECONDARY,
    fontSize: 13,
  },
});
