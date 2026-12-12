import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Flame,
  Image as ImageIcon,
  MapPin,
  MoreVertical,
  Pencil,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Star,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { Coordinates, NoteItem, RoutineItem, ShiftType } from '../types/app';
import {
  getCurrentCoordinates,
  startLocationWatcher,
  triggerLocalAlert,
} from '../services/native';
import {
  calculateHaversineDistanceMeters,
  formatDistance,
} from '../utils/dateAndMath';
import { computeGrowthSummary } from '../utils/growthStats';
import { BottomSheet } from './BottomSheet';
import { LocationPickerMap } from './LocationPickerMap';

interface NotesTabProps {
  notes: NoteItem[];
  saveNote: (input: Omit<NoteItem, 'id' | 'updatedAt'> & { id?: string }) => void;
  toggleNoteImportant: (id: string) => void;
  deleteNote: (id: string) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
  externalAddTrigger?: number;
  externalSearchOpen?: boolean;
  onCloseSearch?: () => void;
  getShiftForDate: (dateKey: string) => ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  onOpenRoutine: () => void;
}

type NoteFilter = 'all' | 'location' | 'important';

const FILTER_TABS: { id: NoteFilter; label: string }[] = [
  { id: 'all', label: 'All Notes' },
  { id: 'location', label: 'Location' },
  { id: 'important', label: 'Important' },
];

const RADIUS_PRESETS = [100, 200, 500, 1000];
const DEFAULT_LAT = 28.6315;
const DEFAULT_LNG = 77.2167;

function formatNoteDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const NotesTab = memo(function NotesTab({
  notes,
  saveNote,
  toggleNoteImportant,
  deleteNote,
  onNotify,
  externalAddTrigger = 0,
  externalSearchOpen = false,
  onCloseSearch,
  getShiftForDate,
  getRoutinesForDate,
  isRoutineCompleted,
  onOpenRoutine,
}: NotesTabProps) {
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [menuNoteId, setMenuNoteId] = useState<string | null>(null);
  const [motivationExpanded, setMotivationExpanded] = useState(true);

  const growth = useMemo(
    () =>
      computeGrowthSummary({
        rangeDays: 30,
        getShiftForDate,
        getRoutinesForDate,
        isRoutineCompleted,
      }),
    [getShiftForDate, getRoutinesForDate, isRoutineCompleted]
  );

  // Add/Edit Note sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [important, setImportant] = useState(false);

  // Remote Map Location Reminder form state
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [locationLabel, setLocationLabel] = useState('');
  const [lat, setLat] = useState<number>(DEFAULT_LAT);
  const [lng, setLng] = useState<number>(DEFAULT_LNG);
  const [radiusMeters, setRadiusMeters] = useState<number>(200);

  // Active nearby watcher state
  const [isCheckingOnce, setIsCheckingOnce] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [lastPosition, setLastPosition] = useState<Coordinates | null>(null);
  const [distanceByNoteId, setDistanceByNoteId] = useState<Record<string, number>>({});
  const stopWatcherRef = useRef<(() => void) | null>(null);
  const alertedNoteIdsRef = useRef<Set<string>>(new Set());
  const lastAddTriggerRef = useRef(externalAddTrigger);

  const locationNotes = useMemo(
    () => notes.filter((n) => n.locationReminder?.enabled),
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === 'location' && !n.locationReminder?.enabled) return false;
      if (filter === 'important' && !n.important) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        (n.locationReminder?.label || '').toLowerCase().includes(q)
      );
    });
  }, [notes, filter, searchQuery]);

  // Open add modal when header '+' button is tapped
  useEffect(() => {
    if (externalAddTrigger > lastAddTriggerRef.current) {
      lastAddTriggerRef.current = externalAddTrigger;
      openAddSheet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAddTrigger]);

  const evaluateDistances = (coords: Coordinates, notifyOnEnter: boolean) => {
    setLastPosition(coords);
    const nextDistances: Record<string, number> = {};
    const triggered: NoteItem[] = [];

    locationNotes.forEach((note) => {
      const rem = note.locationReminder;
      if (!rem || !rem.enabled) return;
      const dist = calculateHaversineDistanceMeters(
        coords.lat,
        coords.lng,
        rem.lat,
        rem.lng
      );
      nextDistances[note.id] = dist;

      if (dist <= rem.radiusMeters) {
        if (!alertedNoteIdsRef.current.has(note.id) || notifyOnEnter) {
          alertedNoteIdsRef.current.add(note.id);
          triggered.push(note);
        }
      } else {
        alertedNoteIdsRef.current.delete(note.id);
      }
    });

    setDistanceByNoteId(nextDistances);

    triggered.forEach((note) => {
      const place = note.locationReminder?.label || 'Saved Location';
      const distText = formatDistance(nextDistances[note.id] ?? 0);
      triggerLocalAlert(
        `Nearby: ${place}`,
        `${note.title} (${distText} away)`
      ).catch(() => {});
      onNotify(
        `You're near ${place}!`,
        `${note.title} — ${distText} away`,
        'success'
      );
    });

    return { triggeredCount: triggered.length, nextDistances };
  };

  useEffect(() => {
    return () => {
      stopWatcherRef.current?.();
      stopWatcherRef.current = null;
    };
  }, []);

  const handleCheckNearbyOnce = async () => {
    if (locationNotes.length === 0) {
      onNotify(
        'No location notes yet',
        'Attach a map pin to any note first.',
        'neutral'
      );
      return;
    }

    setIsCheckingOnce(true);
    try {
      const coords = await getCurrentCoordinates();
      const { triggeredCount, nextDistances } = evaluateDistances(coords, true);
      if (triggeredCount === 0) {
        const nearestEntry = Object.entries(nextDistances).sort(
          (a, b) => a[1] - b[1]
        )[0];
        if (nearestEntry) {
          const nearestNote = locationNotes.find((n) => n.id === nearestEntry[0]);
          onNotify(
            'Checked nearby reminders',
            `Nearest: ${nearestNote?.locationReminder?.label || 'Pin'} (${formatDistance(
              nearestEntry[1]
            )})`,
            'neutral'
          );
        }
      }
    } catch (err) {
      onNotify(
        'GPS unavailable',
        err instanceof Error
          ? err.message
          : 'Enable location permission to check nearby reminders.',
        'warning'
      );
    } finally {
      setIsCheckingOnce(false);
    }
  };

  const handleToggleWatcher = async () => {
    if (isWatching) {
      stopWatcherRef.current?.();
      stopWatcherRef.current = null;
      setIsWatching(false);
      onNotify('Live radar stopped', 'Background GPS monitoring paused.', 'neutral');
      return;
    }

    if (locationNotes.length === 0) {
      onNotify(
        'Add a location note first',
        'Drop a pin on a note to activate live GPS watch.',
        'neutral'
      );
      return;
    }

    setIsWatching(true);
    alertedNoteIdsRef.current.clear();

    const stopFn = await startLocationWatcher(
      (coords) => {
        evaluateDistances(coords, false);
      },
      (errMsg) => {
        setIsWatching(false);
        stopWatcherRef.current?.();
        stopWatcherRef.current = null;
        onNotify('GPS watcher paused', errMsg, 'warning');
      }
    );

    stopWatcherRef.current = stopFn;
    onNotify(
      'Live location radar active',
      `Monitoring ${locationNotes.length} saved geofence${
        locationNotes.length === 1 ? '' : 's'
      }.`,
      'success'
    );
  };

  const openAddSheet = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setImportant(false);
    setLocationEnabled(false);
    setLocationLabel('');
    setLat(lastPosition?.lat ?? DEFAULT_LAT);
    setLng(lastPosition?.lng ?? DEFAULT_LNG);
    setRadiusMeters(200);
    setSheetOpen(true);
  };

  const openEditSheet = (note: NoteItem) => {
    setMenuNoteId(null);
    setEditingId(note.id);
    setTitle(note.title);
    setDescription(note.description);
    setImportant(Boolean(note.important));
    if (note.locationReminder?.enabled) {
      setLocationEnabled(true);
      setLocationLabel(note.locationReminder.label);
      setLat(note.locationReminder.lat);
      setLng(note.locationReminder.lng);
      setRadiusMeters(note.locationReminder.radiusMeters);
    } else {
      setLocationEnabled(false);
      setLocationLabel('');
      setLat(lastPosition?.lat ?? DEFAULT_LAT);
      setLng(lastPosition?.lng ?? DEFAULT_LNG);
      setRadiusMeters(200);
    }
    setSheetOpen(true);
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    saveNote({
      id: editingId || undefined,
      title: cleanTitle,
      description: description.trim(),
      important,
      locationReminder: locationEnabled
        ? {
            enabled: true,
            label: locationLabel.trim() || 'Pinned Location',
            lat,
            lng,
            radiusMeters: Math.max(50, radiusMeters),
          }
        : undefined,
    });

    setSheetOpen(false);
    onNotify(
      editingId ? 'Note updated' : 'Note saved',
      locationEnabled
        ? `${cleanTitle} · Pin set at ${locationLabel.trim() || 'Map location'}`
        : cleanTitle,
      'success'
    );
  };

  const activeFilterIdx = FILTER_TABS.findIndex((t) => t.id === filter);
  const featuredLocation = locationNotes[0]?.locationReminder;

  const improvementCardStyle =
    growth.motivation.urgency === 'surge'
      ? 'glass-panel-emerald'
      : growth.motivation.urgency === 'reset' ||
          growth.motivation.urgency === 'warning'
        ? 'glass-panel border-amber-300/55'
        : 'glass-panel-cyan';

  const improvementValueColor =
    growth.motivation.urgency === 'reset' ||
    growth.motivation.urgency === 'warning'
      ? 'text-amber-300'
      : 'text-emerald-300';

  return (
    <div className="animate-tab-enter space-y-4">
      {/* Highlighted Improvement Percentage Motivation Spotlight */}
      <section
        aria-label="Improvement Percentage Motivation"
        className={`${improvementCardStyle} relative overflow-hidden rounded-[24px] p-4 sm:p-5`}
      >
        {/* Top Row: Kicker + Live State + Collapse Toggle */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-sky-100/90">
            {growth.todayWasReset ? (
              <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" />
            ) : growth.motivation.urgency === 'warning' ? (
              <Flame className="h-4 w-4 shrink-0 text-amber-300" />
            ) : (
              <TrendingUp className="h-4 w-4 shrink-0 text-emerald-300" />
            )}
            <span className="truncate font-bold text-white">
              My Improvement Score
            </span>
            <span aria-hidden="true" className="text-sky-300/55">
              ·
            </span>
            <span
              className={`truncate font-bold ${
                growth.todayWasReset || growth.motivation.urgency === 'warning'
                  ? 'text-amber-200'
                  : 'text-emerald-200'
              }`}
            >
              {growth.motivation.statusLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMotivationExpanded((v) => !v)}
            aria-label={
              motivationExpanded
                ? 'Compact improvement card'
                : 'Expand improvement card'
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
          >
            {motivationExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Dominant Highlighted Improvement % Hero Readout */}
        <div className="mt-2.5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5">
              <span
                className={`font-mono text-4xl font-black tracking-tight tabular-nums sm:text-5xl ${improvementValueColor}`}
              >
                {growth.todayWasReset
                  ? '0.00%'
                  : `+${growth.totalGrowth.toFixed(2)}%`}
              </span>
              <span className="text-xs font-bold text-sky-100/85">
                30D Growth
              </span>
            </div>

            {/* Clean unboxed inline metrics */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-sky-100/85">
              <span className="font-mono font-bold text-emerald-200 tabular-nums">
                Today: {growth.todayWasReset ? '0.00%' : `+${growth.todayGain.toFixed(2)}%`} / +1.00%
              </span>
              <span aria-hidden="true" className="text-sky-300/50">
                ·
              </span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {growth.todayDone}/{growth.todayTotal} done ({growth.todayCompletionPct}%)
              </span>
              {growth.strongStreakDays > 0 && (
                <>
                  <span aria-hidden="true" className="text-sky-300/50">
                    ·
                  </span>
                  <span className="font-mono font-semibold text-cyan-200 tabular-nums">
                    {growth.strongStreakDays}d strong streak
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right Milestone Target Callout */}
          <div className="rounded-2xl border border-sky-300/30 bg-[#06163E]/85 px-3.5 py-2 text-right">
            <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-sky-200/85">
              <Target className="h-3.5 w-3.5 text-cyan-300" />
              <span>Next Milestone</span>
            </div>
            <p className="mt-0.5 font-mono text-lg font-extrabold text-white tabular-nums">
              +{growth.nextMilestone}%
            </p>
            <p className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
              +{growth.toNextMilestone.toFixed(2)}% to go
            </p>
          </div>
        </div>

        {/* Milestone Climb Progress Bar */}
        <div className="mt-3.5">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-sky-100/85">
            <span className="font-mono tabular-nums">
              +{growth.prevMilestone}%
            </span>
            <span>
              {growth.todayWasReset
                ? 'Fresh Start — Push back up!'
                : `Climb to +${growth.nextMilestone}%`}
            </span>
            <span className="font-mono font-bold text-cyan-200 tabular-nums">
              +{growth.nextMilestone}%
            </span>
          </div>
          <div
            className="glow-bar-track h-2.5 w-full overflow-hidden rounded-full"
            role="progressbar"
            aria-valuenow={Math.round(growth.milestoneProgressRatio * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Improvement milestone progress"
          >
            <div
              className="glow-bar-fill h-full w-full origin-left rounded-full transition-transform duration-300 ease-out"
              style={{
                transform: `scaleX(${Math.max(
                  0.03,
                  growth.milestoneProgressRatio
                )})`,
              }}
            />
          </div>
        </div>

        {/* High-Drive Motivational Push Note + Action Button */}
        {motivationExpanded && (
          <div className="motivation-spotlight mt-3.5 rounded-2xl p-3.5">
            <p className="text-sm font-extrabold tracking-tight text-amber-200">
              {growth.motivation.headline}
            </p>
            <p className="mt-1 text-[13px] font-bold leading-snug text-white">
              {growth.motivation.message}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-amber-300/25 pt-3">
              <span className="text-[11px] font-medium text-sky-100/85">
                Daily 100% = +1.00% · 3 days &lt;50% resets to 0%
              </span>
              <button
                type="button"
                onClick={onOpenRoutine}
                className="glow-pill-active flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-transform duration-150 active:scale-95"
              >
                <span>{growth.motivation.ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Collapsible Search Bar triggered from header */}
      {(externalSearchOpen || searchQuery.length > 0) && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-3.5 py-2">
          <Search className="h-4 w-4 shrink-0 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes or pinned places..."
            autoFocus
            className="min-h-[36px] flex-1 bg-transparent text-sm text-white placeholder:text-sky-300/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onCloseSearch?.();
            }}
            aria-label="Close search"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Pills: All Notes | Location | Important (Screen 3 exact match) */}
      <div className="relative grid grid-cols-3 rounded-full border border-sky-400/30 bg-[#091C4A]/90 p-1">
        <div
          aria-hidden="true"
          className="glow-pill-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-transform duration-200 ease-out"
          style={{
            transform: `translate3d(${activeFilterIdx * 100}%, 0, 0)`,
          }}
        />
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`relative z-10 min-h-[38px] rounded-full text-xs font-bold transition-colors ${
                active ? 'text-white' : 'text-sky-200/80 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Location Reminders Active Radar Card (Screen 3 Hero Card) */}
      <section className="glass-panel-cyan relative overflow-hidden rounded-[22px] p-4">
        {/* Luminous cyan radar rings on the right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 flex h-24 w-24 -translate-y-1/2 items-center justify-center"
        >
          <span
            className={`absolute h-16 w-16 rounded-full border border-cyan-300/65 ${
              isWatching ? 'animate-radar-active' : 'opacity-45'
            }`}
          />
          <span className="h-14 w-14 rounded-full border border-cyan-300/40" />
          <span className="absolute h-8 w-8 rounded-full border border-cyan-200/55 bg-cyan-400/20" />
          <span className="absolute h-2.5 w-2.5 rounded-full bg-cyan-200 shadow-[0_0_10px_#67E8F9]" />
        </div>

        <div className="relative z-10 flex items-start gap-3 pr-14">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-[0_0_16px_rgba(56,189,248,0.55)]">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                Location Reminders Active
              </h2>
              {isWatching && (
                <span className="text-[11px] font-bold text-emerald-300">
                  · Live
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-sky-100/90">
              {featuredLocation
                ? `Near: ${featuredLocation.label} (${featuredLocation.radiusMeters}m)${
                    locationNotes.length > 1
                      ? ` +${locationNotes.length - 1} more`
                      : ''
                  }`
                : 'Attach a remote map pin to any note'}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-3.5 flex items-center gap-2">
          <button
            type="button"
            disabled={isCheckingOnce}
            onClick={handleCheckNearbyOnce}
            className="glow-pill-active flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-full px-3.5 text-xs font-bold transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
          >
            <span>
              {isCheckingOnce ? 'Checking GPS...' : 'Check Nearby Reminders'}
            </span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleWatcher}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-transform duration-150 active:scale-95 ${
              isWatching
                ? 'border-emerald-300/60 bg-emerald-500/25 text-emerald-100'
                : 'glow-pill-idle text-sky-100'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{isWatching ? 'Stop' : 'Watch'}</span>
          </button>
        </div>
      </section>

      {/* Notes Cards List (Screen 3: Warm Gold Ice Card for Important + Frosted Ice-White Cards) */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {filteredNotes.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-center md:col-span-2">
            <p className="text-sm font-bold text-white">No notes here yet</p>
            <p className="mt-1 text-xs text-sky-200/80">
              Tap + Add Note to save checklists or remote map reminders.
            </p>
          </div>
        ) : (
          filteredNotes.map((note, idx) => {
            const rem = note.locationReminder;
            const liveDistance = distanceByNoteId[note.id];
            const insideRadius =
              rem?.enabled &&
              liveDistance !== undefined &&
              liveDistance <= rem.radiusMeters;
            const isMenuOpen = menuNoteId === note.id;

            return (
              <article
                key={note.id}
                className={`relative rounded-[20px] p-3.5 transition-colors duration-150 ${
                  note.important ? 'blue-item-card-gold' : 'blue-item-card'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Left Leading Visual Icon */}
                  <button
                    type="button"
                    onClick={() => toggleNoteImportant(note.id)}
                    aria-label={
                      note.important
                        ? 'Unmark important note'
                        : 'Mark note as important'
                    }
                    className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 active:scale-90 ${
                      note.important
                        ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-sm'
                        : idx % 2 === 1
                          ? 'bg-gradient-to-br from-blue-500 to-emerald-400 text-white shadow-sm'
                          : 'bg-gradient-to-br from-teal-500 to-cyan-500 text-white shadow-sm'
                    }`}
                  >
                    {note.important ? (
                      <Star className="h-5 w-5 fill-white" />
                    ) : idx % 2 === 1 ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : (
                      <Briefcase className="h-5 w-5" />
                    )}
                  </button>

                  {/* Main Text Content (Crisp White Ink on Deep Sapphire Blue Card) */}
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => openEditSheet(note)}
                  >
                    <h3 className="truncate text-[15px] font-bold text-white">
                      {note.title}
                    </h3>
                    {note.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-sky-100/85">
                        {note.description}
                      </p>
                    )}

                    {/* Meta Footer: Location Pin or Date */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      {rem?.enabled ? (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            insideRadius ? 'text-emerald-300' : 'text-amber-200'
                          }`}
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="max-w-[180px] truncate">
                            {rem.label} · {rem.radiusMeters}m
                          </span>
                          {liveDistance !== undefined && (
                            <span className="font-mono text-sky-200 tabular-nums">
                              ({formatDistance(liveDistance)})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-sky-200/85">
                          <Calendar className="h-3 w-3 text-cyan-300" />
                          <span>{formatNoteDate(note.updatedAt)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Three-dots context menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setMenuNoteId(isMenuOpen ? null : note.id)
                      }
                      aria-label={`More options for ${note.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-sky-200 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute top-10 right-0 z-30 w-40 overflow-hidden rounded-xl border border-sky-400/40 bg-[#081A45] py-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => openEditSheet(note)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-blue-500/25"
                        >
                          <Pencil className="h-3.5 w-3.5 text-cyan-300" />
                          <span>Edit Note</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleNoteImportant(note.id);
                            setMenuNoteId(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-blue-500/25"
                        >
                          <Star className="h-3.5 w-3.5 text-amber-300" />
                          <span>
                            {note.important ? 'Remove Star' : 'Mark Important'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuNoteId(null);
                            deleteNote(note.id);
                            onNotify('Note deleted', note.title, 'neutral');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Primary Glowing Add Note CTA */}
      <button
        type="button"
        onClick={openAddSheet}
        className="glow-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
      >
        <Plus className="h-5 w-5" />
        <span>Add Note / Location Pin</span>
      </button>

      {/* Add / Edit Note Bottom Sheet with Leaflet Remote Map Picker */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingId ? 'Edit Note' : 'New Note & Location Pin'}
      >
        <form onSubmit={handleSubmitNote} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-sky-200">
              Note Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Shopping List, Buy Medicine"
              className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-sky-200">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write details, checklist items, or reminders..."
              className="w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 py-2.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {/* Important Star Toggle */}
          <div className="flex items-center justify-between rounded-xl border border-amber-300/35 bg-amber-400/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <Star
                className={`h-4 w-4 ${
                  important ? 'fill-amber-400 text-amber-400' : 'text-amber-300'
                }`}
              />
              <div>
                <p className="text-xs font-bold text-white">
                  Mark as Important
                </p>
                <p className="text-[11px] text-amber-200/85">
                  Highlights card in warm gold &amp; Important filter
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={important}
              onClick={() => setImportant((v) => !v)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                important ? 'bg-amber-400' : 'bg-[#122B68]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                  important ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Remote Map Location Reminder Toggle */}
          <div className="rounded-2xl border border-cyan-400/35 bg-[#0A1F52] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 text-cyan-300" />
                <div>
                  <p className="text-xs font-bold text-white">
                    Remote Map Location Reminder
                  </p>
                  <p className="text-[11px] text-sky-200/80">
                    Pin any market or shop from home on OpenStreetMap
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={locationEnabled}
                onClick={() => setLocationEnabled((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  locationEnabled ? 'bg-cyan-400' : 'bg-[#122B68]'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                    locationEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {locationEnabled && (
              <div className="mt-3.5 space-y-3 border-t border-sky-400/25 pt-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-sky-200">
                    Location Name
                  </label>
                  <input
                    type="text"
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="e.g., Sabji Market, City Medical"
                    className="min-h-[42px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-xs text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                {/* Trigger Radius Selector */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-sky-200">
                      Alert Radius
                    </span>
                    <span className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                      {radiusMeters}m
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RADIUS_PRESETS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRadiusMeters(r)}
                        className={`min-h-[36px] rounded-xl text-xs font-bold transition-colors ${
                          radiusMeters === r
                            ? 'glow-pill-active'
                            : 'glow-pill-idle'
                        }`}
                      >
                        {r >= 1000 ? `${r / 1000}km` : `${r}m`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interactive Leaflet + OpenStreetMap Picker */}
                <LocationPickerMap
                  lat={lat}
                  lng={lng}
                  radiusMeters={radiusMeters}
                  onSelectLocation={(nextLat, nextLng, suggestedLabel) => {
                    setLat(nextLat);
                    setLng(nextLng);
                    if (suggestedLabel && !locationLabel.trim()) {
                      setLocationLabel(suggestedLabel);
                    }
                  }}
                  onGpsError={(msg) => onNotify('GPS Notice', msg, 'warning')}
                />
              </div>
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  deleteNote(editingId);
                  setSheetOpen(false);
                  onNotify('Note deleted', title, 'neutral');
                }}
                aria-label="Delete note"
                className="flex min-h-[46px] items-center justify-center rounded-xl border border-amber-300/45 bg-amber-400/20 px-4 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="glow-btn-primary min-h-[46px] flex-1 rounded-xl text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
            >
              {editingId ? 'Save Changes' : 'Save Note'}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
});
