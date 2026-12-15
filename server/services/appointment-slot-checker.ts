import { db } from '../db';
import { appointments, appointmentSettings } from '@shared/schema';
import { eq, and, notInArray } from 'drizzle-orm';
import { checkGoogleCalendarSlotBusy, getGoogleCalendarBusyRanges } from './google-calendar/google-calendar.service';

export interface SlotCheckParams {
  userId: string;
  appointmentDate: string;
  appointmentTime?: string | null;
  duration?: number;
  contactPhone?: string | null;
  allowOverlappingOverride?: boolean;
}

export interface SlotCheckResult {
  available: boolean;
  reason?: 'working_hours' | 'db_conflict' | 'calendar_conflict';
  conflictingAppointment?: {
    id: string;
    contactName: string;
    contactPhone: string;
    appointmentTime: string;
    duration: number | null;
    status: string;
  };
  samePhoneConflict?: boolean;
  availableSlots: string[];
  message: string;
}

export function normalizeDateOnly(raw: string): string {
  return String(raw || '').split('T')[0].trim();
}

export function parseTimeToMinutes(rawTime: string): number {
  const cleaned = String(rawTime || '').trim();
  const ampmMatch = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hh = parseInt(ampmMatch[1], 10);
    const mm = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3].toUpperCase();
    if (period === 'PM' && hh < 12) hh += 12;
    if (period === 'AM' && hh === 12) hh = 0;
    return hh * 60 + mm;
  }

  const parts = cleaned.split(':');
  const hh = parseInt(parts[0] || '0', 10);
  const mm = parseInt(parts[1] || '0', 10);
  return (isNaN(hh) ? 0 : hh) * 60 + (isNaN(mm) ? 0 : mm);
}

export function minutesToHHMM(totalMinutes: number): string {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function normalizePhoneDigits(phone?: string | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function getTimezoneMinutesOfDay(isoStr: string, timeZone: string): number {
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return -1;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    const h = map.hour === 24 ? 0 : map.hour;
    return h * 60 + map.minute;
  } catch {
    return dt.getUTCHours() * 60 + dt.getUTCMinutes();
  }
}

export async function checkAppointmentSlotAvailability(params: SlotCheckParams): Promise<SlotCheckResult> {
  const cleanDate = normalizeDateOnly(params.appointmentDate);
  const duration = Math.max(15, Number(params.duration) || 30);

  const [settings] = await db
    .select()
    .from(appointmentSettings)
    .where(eq(appointmentSettings.userId, params.userId))
    .limit(1);

  const defaultWorkingHours: Record<string, { start: string; end: string; enabled: boolean }> = {
    monday: { start: '09:00', end: '17:00', enabled: true },
    tuesday: { start: '09:00', end: '17:00', enabled: true },
    wednesday: { start: '09:00', end: '17:00', enabled: true },
    thursday: { start: '09:00', end: '17:00', enabled: true },
    friday: { start: '09:00', end: '17:00', enabled: true },
    saturday: { start: '09:00', end: '17:00', enabled: false },
    sunday: { start: '09:00', end: '17:00', enabled: false },
  };

  let dayStartMin = 9 * 60;
  let dayEndMin = 17 * 60;
  let dayEnabled = true;
  let dayLabel = cleanDate;

  const parsedDate = new Date(`${cleanDate}T12:00:00`);
  if (!isNaN(parsedDate.getTime())) {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
    const dayName = dayNames[parsedDate.getDay()];
    dayLabel = dayName.charAt(0).toUpperCase() + dayName.slice(1);
    const userWH = settings?.workingHours as Record<string, { start: string; end: string; enabled: boolean }> | undefined;
    const dayCfg = userWH?.[dayName]
      ? { ...defaultWorkingHours[dayName], ...userWH[dayName] }
      : defaultWorkingHours[dayName];
    dayEnabled = dayCfg.enabled !== false;
    dayStartMin = parseTimeToMinutes(dayCfg.start || '09:00');
    dayEndMin = parseTimeToMinutes(dayCfg.end || '17:00');
  }

  if (!dayEnabled) {
    return {
      available: false,
      reason: 'working_hours',
      availableSlots: [],
      message: `We are closed on ${dayLabel}s. Please ask the caller to pick another working day.`,
    };
  }

  const allowOverlapping = params.allowOverlappingOverride ?? settings?.allowOverlapping ?? false;
  const bufferMinutes = Number(settings?.bufferMinutes ?? 0);

  // Fetch all active appointments for this user on cleanDate (handling both YYYY-MM-DD and ISO timestamps)
  const userAppointments = await db
    .select({
      id: appointments.id,
      contactName: appointments.contactName,
      contactPhone: appointments.contactPhone,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      duration: appointments.duration,
      status: appointments.status,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.userId, params.userId),
        notInArray(appointments.status, ['cancelled', 'no_show'])
      )
    );

  const sameDayAppointments = userAppointments.filter(
    (a) => normalizeDateOnly(String(a.appointmentDate)) === cleanDate
  );

  // Also fetch Google Calendar busy ranges for that day
  const gcalFb = await getGoogleCalendarBusyRanges(params.userId, cleanDate).catch(() => null);
  const gcalBusyMinRanges: Array<{ start: number; end: number }> = [];
  if (gcalFb?.busyRanges) {
    for (const b of gcalFb.busyRanges) {
      const startIso = b.start;
      const endIso = b.end;
      const startDate = new Date(startIso);
      const endDate = new Date(endIso);
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) continue;
      // Convert ISO bounds into minutes relative to cleanDate in user's timezone
      const startLocalDate = startDate.toLocaleDateString('en-CA', { timeZone: gcalFb.timezone });
      const endLocalDate = endDate.toLocaleDateString('en-CA', { timeZone: gcalFb.timezone });
      if (endLocalDate < cleanDate || startLocalDate > cleanDate) continue;
      const sMin = startLocalDate < cleanDate ? 0 : getTimezoneMinutesOfDay(startIso, gcalFb.timezone);
      const eMin = endLocalDate > cleanDate ? 24 * 60 : getTimezoneMinutesOfDay(endIso, gcalFb.timezone);
      if (sMin >= 0 && eMin > sMin) {
        gcalBusyMinRanges.push({ start: sMin, end: eMin });
      }
    }
  }

  // Helper to check if [s, s + dur] collides with any DB appointment or Google Calendar busy range
  const findConflict = (reqStart: number, reqDur: number) => {
    const reqEnd = reqStart + reqDur;
    const dbConflict = sameDayAppointments.find((apt) => {
      const aptStart = parseTimeToMinutes(String(apt.appointmentTime || '00:00'));
      const aptEnd = aptStart + (Number(apt.duration) || 30) + bufferMinutes;
      const bufferedReqEnd = reqEnd + bufferMinutes;
      return reqStart < aptEnd && bufferedReqEnd > aptStart;
    });

    const gcalConflict = gcalBusyMinRanges.some((b) => reqStart < b.end && reqEnd > b.start);
    return { dbConflict, gcalConflict };
  };

  // Compute available candidate slots on that day (30-min increments within working hours)
  const availableSlots: string[] = [];
  const step = 30;
  for (let m = dayStartMin; m + duration <= dayEndMin; m += step) {
    const { dbConflict, gcalConflict } = findConflict(m, duration);
    if (allowOverlapping || (!dbConflict && !gcalConflict)) {
      availableSlots.push(minutesToHHMM(m));
    }
  }

  if (!params.appointmentTime) {
    return {
      available: availableSlots.length > 0,
      availableSlots: availableSlots.slice(0, 8),
      message:
        availableSlots.length > 0
          ? `Available slots on ${cleanDate}: ${availableSlots.slice(0, 6).join(', ')}.`
          : `No free slots are available on ${cleanDate}. Please offer another date.`,
    };
  }

  const reqStartMin = parseTimeToMinutes(params.appointmentTime);
  const reqEndMin = reqStartMin + duration;
  const formattedReqTime = minutesToHHMM(reqStartMin);

  if (reqStartMin < dayStartMin || reqEndMin > dayEndMin) {
    return {
      available: false,
      reason: 'working_hours',
      availableSlots: availableSlots.slice(0, 6),
      message: `${formattedReqTime} is outside our available hours (${minutesToHHMM(dayStartMin)} to ${minutesToHHMM(dayEndMin)}) on ${dayLabel}. Suggest available slots: ${availableSlots.slice(0, 4).join(', ') || 'another day'}.`,
    };
  }

  if (!allowOverlapping) {
    const { dbConflict } = findConflict(reqStartMin, duration);
    if (dbConflict) {
      const callerDigits = normalizePhoneDigits(params.contactPhone);
      const conflictDigits = normalizePhoneDigits(dbConflict.contactPhone);
      const samePhoneConflict = Boolean(callerDigits && conflictDigits && callerDigits === conflictDigits);
      const altText =
        availableSlots.length > 0
          ? `Available free slots on ${cleanDate} are: ${availableSlots.slice(0, 5).join(', ')}.`
          : `There are no other free slots left on ${cleanDate}; ask them for another date.`;

      return {
        available: false,
        reason: 'db_conflict',
        conflictingAppointment: dbConflict,
        samePhoneConflict,
        availableSlots: availableSlots.slice(0, 6),
        message: `SLOT_ALREADY_BOOKED: The ${formattedReqTime} time slot on ${cleanDate} already has a confirmed/scheduled booking. Politely tell the caller right now that another booking already exists for ${formattedReqTime} on ${cleanDate}, so this slot is not free. ${altText}`,
      };
    }

    const calBusy = await checkGoogleCalendarSlotBusy(params.userId, cleanDate, formattedReqTime, duration).catch(
      () => ({ connected: false, busy: false, timezone: 'Asia/Kolkata', busyRanges: [] })
    );
    if (calBusy.connected && calBusy.busy) {
      const altText =
        availableSlots.length > 0
          ? `Available free slots on ${cleanDate} are: ${availableSlots.slice(0, 5).join(', ')}.`
          : `There are no other free slots left on ${cleanDate}; ask them for another date.`;

      return {
        available: false,
        reason: 'calendar_conflict',
        availableSlots: availableSlots.slice(0, 6),
        message: `CALENDAR_SLOT_BUSY: The ${formattedReqTime} slot on ${cleanDate} is already busy on Google Calendar. Politely tell the caller right now that there is already another booking/event at ${formattedReqTime}, and offer another time. ${altText}`,
      };
    }
  }

  return {
    available: true,
    availableSlots: availableSlots.slice(0, 6),
    message: `The ${formattedReqTime} slot on ${cleanDate} is available.`,
  };
}
