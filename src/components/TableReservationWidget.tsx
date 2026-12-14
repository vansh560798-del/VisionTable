import { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Users } from 'lucide-react';
import type {
  Restaurant,
  SeatingPreference,
  TableReservation,
} from '../types';
import { createTableReservation } from '../lib/firestoreService';
import { getContrastTextColor } from '../lib/validation';

interface TableReservationWidgetProps {
  restaurant: Restaurant;
  onReservationCreated?: (reservation: TableReservation) => void;
}

type MealPeriod = 'lunch' | 'dinner';

interface DayOption {
  dateKey: string;
  weekday: string;
  dayNumber: string;
  monthLabel: string;
  relativeLabel: string;
}

interface TimeSlotOption {
  label: string;
  minutesSinceMidnight: number;
  period: MealPeriod;
}

const PARTY_SIZES = [1, 2, 3, 4, 6, 8];

const SEATING_OPTIONS: { value: SeatingPreference; label: string }[] = [
  { value: 'any', label: 'Standard' },
  { value: 'indoor', label: 'Indoor' },
  { value: 'window', label: 'Window' },
  { value: 'patio', label: 'Patio' },
];

const TIME_SLOTS: TimeSlotOption[] = [
  { label: '12:00 PM', minutesSinceMidnight: 12 * 60, period: 'lunch' },
  { label: '12:30 PM', minutesSinceMidnight: 12 * 60 + 30, period: 'lunch' },
  { label: '1:00 PM', minutesSinceMidnight: 13 * 60, period: 'lunch' },
  { label: '1:30 PM', minutesSinceMidnight: 13 * 60 + 30, period: 'lunch' },
  { label: '2:00 PM', minutesSinceMidnight: 14 * 60, period: 'lunch' },
  { label: '2:30 PM', minutesSinceMidnight: 14 * 60 + 30, period: 'lunch' },
  { label: '6:00 PM', minutesSinceMidnight: 18 * 60, period: 'dinner' },
  { label: '6:30 PM', minutesSinceMidnight: 18 * 60 + 30, period: 'dinner' },
  { label: '7:00 PM', minutesSinceMidnight: 19 * 60, period: 'dinner' },
  { label: '7:30 PM', minutesSinceMidnight: 19 * 60 + 30, period: 'dinner' },
  { label: '8:00 PM', minutesSinceMidnight: 20 * 60, period: 'dinner' },
  { label: '8:30 PM', minutesSinceMidnight: 20 * 60 + 30, period: 'dinner' },
  { label: '9:00 PM', minutesSinceMidnight: 21 * 60, period: 'dinner' },
  { label: '9:30 PM', minutesSinceMidnight: 21 * 60 + 30, period: 'dinner' },
  { label: '10:00 PM', minutesSinceMidnight: 22 * 60, period: 'dinner' },
];

function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildUpcomingDays(count = 7): DayOption[] {
  const days: DayOption[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNumber = String(d.getDate());
    const monthLabel = d.toLocaleDateString('en-US', { month: 'short' });
    const relativeLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekday;
    days.push({
      dateKey: formatLocalDateKey(d),
      weekday,
      dayNumber,
      monthLabel,
      relativeLabel,
    });
  }
  return days;
}

function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function TableReservationWidget({
  restaurant,
  onReservationCreated,
}: TableReservationWidgetProps) {
  const theme = restaurant.theme;
  const isDark = theme.mode === 'dark';
  const primaryColor = theme.primaryColor;
  const primaryTextColor = getContrastTextColor(primaryColor);

  const days = useMemo(() => buildUpcomingDays(7), []);
  const todayKey = days[0]?.dateKey ?? '';

  const initialPeriod: MealPeriod = useMemo(() => {
    const mins = getCurrentMinutes();
    return mins < 14 * 60 + 15 ? 'lunch' : 'dinner';
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [partySize, setPartySize] = useState<number>(2);
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>(initialPeriod);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [seatingPreference, setSeatingPreference] = useState<SeatingPreference>('any');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<TableReservation | null>(null);

  const nowMinutes = getCurrentMinutes();
  const isToday = selectedDate === todayKey;

  const visibleSlots = useMemo(
    () =>
      TIME_SLOTS.filter((slot) => slot.period === mealPeriod).map((slot) => ({
        ...slot,
        disabled: isToday && slot.minutesSinceMidnight <= nowMinutes + 15,
      })),
    [mealPeriod, isToday, nowMinutes]
  );

  const activeSlot = useMemo(() => {
    const match = visibleSlots.find((s) => s.label === selectedSlot && !s.disabled);
    if (match) return match.label;
    return visibleSlots.find((s) => !s.disabled)?.label ?? '';
  }, [visibleSlots, selectedSlot]);

  const cardRadius =
    theme.buttonShape === 'pill'
      ? 'rounded-3xl'
      : theme.buttonShape === 'sharp'
      ? 'rounded-lg'
      : 'rounded-2xl';
  const controlRadius =
    theme.buttonShape === 'pill'
      ? 'rounded-full'
      : theme.buttonShape === 'sharp'
      ? 'rounded-md'
      : 'rounded-xl';

  const surfaceBorder = isDark ? 'border-zinc-800' : 'border-[#E6E1D5]';
  const surfaceBg = isDark ? 'bg-[#18181B]/95' : 'bg-[#FFFFFF]/92';
  const innerBg = isDark ? 'bg-[#09090B]' : 'bg-[#F4F0E6]/75';
  const textMuted = isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]';
  const textInk = isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activeSlot) {
      setError('No open slots left for this period today. Try tomorrow or switch to Dinner.');
      return;
    }

    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setError('Please enter a valid contact phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createTableReservation(restaurant.id, {
        reservationDate: selectedDate,
        timeSlot: activeSlot,
        partySize,
        guestName: cleanName,
        guestPhone: cleanPhone,
        seatingPreference,
        notes: notes.trim() || undefined,
      });
      setConfirmed(created);
      onReservationCreated?.(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not complete your reservation.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDayMeta = days.find((d) => d.dateKey === selectedDate);

  return (
    <section
      id="reserve-table-widget"
      aria-labelledby="reserve-table-heading"
      className={`border ${surfaceBorder} ${surfaceBg} ${cardRadius} p-4 sm:p-5 shadow-sm scroll-mt-6`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
          >
            <Calendar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2
              id="reserve-table-heading"
              className={`text-sm sm:text-base font-semibold leading-tight ${textInk}`}
            >
              Reserve a Table
            </h2>
            <p className={`text-xs mt-0.5 truncate ${textMuted}`}>
              Pick party size, date &amp; open time slot
            </p>
          </div>
        </div>
        {!confirmed && activeSlot && (
          <span
            className={`text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${textMuted}`}
          >
            {selectedDayMeta?.relativeLabel} · {activeSlot}
          </span>
        )}
      </div>

      {confirmed ? (
        <div className={`border ${surfaceBorder} ${innerBg} rounded-2xl p-4 sm:p-5 space-y-4`}>
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}1F`, color: primaryColor }}
            >
              <Check className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${textInk}`}>
                Table request received for {confirmed.guestName}
              </p>
              <p className={`text-xs mt-1 tabular-nums ${textMuted}`}>
                {confirmed.reservationDate} · {confirmed.timeSlot} · {confirmed.partySize}{' '}
                {confirmed.partySize === 1 ? 'guest' : 'guests'}
                {confirmed.seatingPreference && confirmed.seatingPreference !== 'any'
                  ? ` · ${confirmed.seatingPreference} seating`
                  : ''}
              </p>
              <p className={`text-xs mt-1 ${textMuted}`}>
                Host desk will confirm via {confirmed.guestPhone} shortly.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              setNotes('');
            }}
            className={`w-full min-h-[44px] px-4 ${controlRadius} border ${surfaceBorder} text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85 ${textInk}`}
          >
            Book Another Time Slot
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Party Size */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`text-xs font-medium inline-flex items-center gap-1.5 ${textInk}`}>
                <Users className="w-3.5 h-3.5 opacity-75" />
                <span>Party size</span>
              </label>
              <span className={`text-[11px] tabular-nums ${textMuted}`}>
                {partySize} {partySize === 1 ? 'guest' : 'guests'}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {PARTY_SIZES.map((size) => {
                const selected = partySize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setPartySize(size)}
                    className={`min-h-[44px] ${controlRadius} border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? 'border-transparent'
                        : `${surfaceBorder} ${innerBg} ${textInk} hover:opacity-85`
                    }`}
                    style={
                      selected
                        ? { backgroundColor: primaryColor, color: primaryTextColor }
                        : undefined
                    }
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7-Day Date Strip */}
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${textInk}`}>
              Select date
            </label>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {days.map((day) => {
                const selected = selectedDate === day.dateKey;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDate(day.dateKey);
                      setError(null);
                    }}
                    className={`min-w-[74px] min-h-[54px] px-2.5 py-1.5 ${controlRadius} border flex flex-col items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'border-transparent'
                        : `${surfaceBorder} ${innerBg} ${textInk} hover:opacity-85`
                    }`}
                    style={
                      selected
                        ? { backgroundColor: primaryColor, color: primaryTextColor }
                        : undefined
                    }
                  >
                    <span className="text-[10px] font-medium opacity-85 whitespace-nowrap">
                      {day.relativeLabel}
                    </span>
                    <span className="text-xs font-bold tabular-nums whitespace-nowrap mt-0.5">
                      {day.dayNumber} {day.monthLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meal Period Tabs & Time Slots */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className={`text-xs font-medium inline-flex items-center gap-1.5 ${textInk}`}>
                <Clock className="w-3.5 h-3.5 opacity-75" />
                <span>Available time slots</span>
              </label>

              <div
                className={`inline-flex p-0.5 rounded-lg border ${surfaceBorder} ${innerBg}`}
                role="tablist"
                aria-label="Meal period"
              >
                {(
                  [
                    { key: 'lunch', label: 'Lunch' },
                    { key: 'dinner', label: 'Dinner' },
                  ] as const
                ).map((period) => {
                  const active = mealPeriod === period.key;
                  return (
                    <button
                      key={period.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setMealPeriod(period.key);
                        setError(null);
                      }}
                      className={`min-h-[32px] px-3 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active ? '' : `${textMuted} hover:opacity-85`
                      }`}
                      style={
                        active
                          ? { backgroundColor: primaryColor, color: primaryTextColor }
                          : undefined
                      }
                    >
                      {period.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {visibleSlots.map((slot) => {
                const isSelected = activeSlot === slot.label && !slot.disabled;
                return (
                  <button
                    key={slot.label}
                    type="button"
                    disabled={slot.disabled}
                    onClick={() => {
                      setSelectedSlot(slot.label);
                      setError(null);
                    }}
                    className={`min-h-[44px] px-2 ${controlRadius} border text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      slot.disabled
                        ? `opacity-35 cursor-not-allowed ${surfaceBorder} ${innerBg} ${textMuted} line-through`
                        : isSelected
                        ? 'border-transparent cursor-pointer'
                        : `${surfaceBorder} ${innerBg} ${textInk} hover:opacity-85 cursor-pointer`
                    }`}
                    style={
                      isSelected
                        ? { backgroundColor: primaryColor, color: primaryTextColor }
                        : undefined
                    }
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>

            {visibleSlots.every((s) => s.disabled) && (
              <p className={`text-[11px] mt-1.5 ${textMuted}`}>
                All {mealPeriod} slots for today have passed. Switch to Dinner or choose tomorrow.
              </p>
            )}
          </div>

          {/* Seating Preference */}
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${textInk}`}>
              Seating preference
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {SEATING_OPTIONS.map((opt) => {
                const selected = seatingPreference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSeatingPreference(opt.value)}
                    className={`min-h-[40px] px-2 ${controlRadius} border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      selected
                        ? 'border-transparent font-semibold'
                        : `${surfaceBorder} ${innerBg} ${textMuted}`
                    }`}
                    style={
                      selected
                        ? { backgroundColor: `${primaryColor}20`, borderColor: primaryColor, color: primaryColor }
                        : undefined
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guest Contact Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="res-guest-name" className={`block text-xs font-medium mb-1 ${textInk}`}>
                Your name
              </label>
              <input
                id="res-guest-name"
                type="text"
                required
                maxLength={80}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Aarav Mehta"
                className={`w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border ${surfaceBorder} ${innerBg} ${textInk} focus:outline-none`}
              />
            </div>
            <div>
              <label htmlFor="res-guest-phone" className={`block text-xs font-medium mb-1 ${textInk}`}>
                Phone number
              </label>
              <input
                id="res-guest-phone"
                type="tel"
                required
                maxLength={24}
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className={`w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border ${surfaceBorder} ${innerBg} ${textInk} focus:outline-none`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="res-notes" className={`block text-xs font-medium mb-1 ${textInk}`}>
              Special request (optional)
            </label>
            <input
              id="res-notes"
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Birthday table, baby high chair, allergy note..."
              className={`w-full min-h-[42px] px-3 py-2 text-xs rounded-xl border ${surfaceBorder} ${innerBg} ${textInk} focus:outline-none`}
            />
          </div>

          {error && (
            <p className={`text-xs ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting || !activeSlot}
            style={{ backgroundColor: primaryColor, color: primaryTextColor }}
            className={`w-full min-h-[48px] px-4 ${controlRadius} text-xs sm:text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer`}
          >
            {submitting
              ? 'Booking table...'
              : activeSlot
              ? `Request Table · ${activeSlot} (${partySize} ${partySize === 1 ? 'Guest' : 'Guests'})`
              : 'Select an available time slot'}
          </button>
        </form>
      )}
    </section>
  );
}
