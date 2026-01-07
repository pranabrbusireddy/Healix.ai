import { AppointmentService } from '../services/appointmentService';

/**
 * AVAILABILITY DATA
 * In production, this would come from a real scheduling API.
 */

export const LOCATIONS = {
  BELLE_MEAD: 'Belle Mead Dental',
  REDDINGTON: 'Reddington Dental'
};

// Static slots for fallback/initial prompt
const STATIC_BELLE_MEAD_SLOTS = [
  '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM',
  '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'
];

const STATIC_REDDINGTON_SLOTS = [
  '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM',
  '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'
];

// Mock availability data - In production, fetch from API
// Format: { date: { location: [available_times] } }
export const getAvailability = () => {
  const today = new Date();
  const availability = {};

  // Generate availability for next 7 days
  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const dateKey = date.toISOString().split('T')[0];

    availability[dateKey] = {
      [LOCATIONS.BELLE_MEAD]: [...STATIC_BELLE_MEAD_SLOTS],
      [LOCATIONS.REDDINGTON]: [...STATIC_REDDINGTON_SLOTS]
    };
  }

  return availability;
};

// Check if a specific time is available (ASYNC now)
export const checkTimeAvailability = async (location, date, requestedTime) => {
  console.log(`[Availability] Checking: ${location} on ${date} at ${requestedTime}`);

  try {
    // 1. Fetch configured slots from Firebase
    const slots = await AppointmentService.getTimeSlots(location, date);
    console.log(`[Availability] Fetched ${slots.length} slots from Firebase.`);

    // 2. Fetch existing confirmed appointments to cross-reference
    // Note: In a real app, you might query only appointments for this day/location.
    // For now, we'll fetch all or rely on AppointmentService if it optimized this.
    // Ideally, AppointmentService.getTimeSlots should handled booked slots, 
    // but looking at its code, it returns *configured* slots.
    // We need to check if any *confirmed* appointment exists at this time.

    const appointments = await AppointmentService.getConfirmedAppointments({ location });
    const bookedTimes = appointments
      .filter(app => app.appointmentDate === date && app.appointmentTime === requestedTime)
      .map(app => app.appointmentTime); // Should be exact match

    if (bookedTimes.includes(requestedTime)) {
      console.log(`[Availability] Slot ${requestedTime} is BOOKED.`);
      return { available: false, reason: 'Already booked' };
    }

    // 3. Check if the time exists in the configured slots (and is available)
    const normalizeTime = (time) => time.toLowerCase().replace(/\s/g, '');
    const normalizedRequested = normalizeTime(requestedTime);

    const matchingSlot = slots.find(slot =>
      normalizeTime(slot.time) === normalizedRequested && slot.isAvailable !== false
    );

    if (matchingSlot) {
      console.log(`[Availability] Slot ${requestedTime} is AVAILABLE.`);
      return { available: true, time: requestedTime };
    } else {
      console.log(`[Availability] Slot ${requestedTime} not found or set to unavailable.`);
    }

    // 4. Find alternatives if not available
    // We use the static list or the fetched list for alternatives
    // For simplicity, let's look at the fetched slots that are NOT booked

    // Filter out booked times from the slots list
    const bookedTimesSet = new Set(
      appointments
        .filter(app => app.appointmentDate === date)
        .map(app => normalizeTime(app.appointmentTime))
    );

    const availableSlots = slots
      .filter(s => s.isAvailable !== false && !bookedTimesSet.has(normalizeTime(s.time)))
      .map(s => s.time);

    const nearestAtLocation = findNearestTime(availableSlots, requestedTime);

    // Check other location
    const otherLocation = location === LOCATIONS.BELLE_MEAD ? LOCATIONS.REDDINGTON : LOCATIONS.BELLE_MEAD;
    const otherSlots = await AppointmentService.getTimeSlots(otherLocation, date);

    // Check bookings for other location
    const otherAppointments = await AppointmentService.getConfirmedAppointments({ location: otherLocation });
    const otherBookedSet = new Set(
      otherAppointments
        .filter(app => app.appointmentDate === date)
        .map(app => normalizeTime(app.appointmentTime))
    );

    const otherAvailableSlots = otherSlots
      .filter(s => s.isAvailable !== false && !otherBookedSet.has(normalizeTime(s.time)))
      .map(s => s.time);

    const hasExactAtOther = otherAvailableSlots.some(t => normalizeTime(t) === normalizedRequested);

    console.log(`[Availability] Alternatives found: SameLoc=${nearestAtLocation}, OtherLoc=${hasExactAtOther ? requestedTime : 'None'}`);

    return {
      available: false,
      alternatives: {
        sameLocation: nearestAtLocation ? { time: nearestAtLocation, location } : null,
        otherLocation: hasExactAtOther ? { time: requestedTime, location: otherLocation } : null,
        allAvailable: {
          [location]: availableSlots,
          [otherLocation]: otherAvailableSlots
        }
      }
    };

  } catch (error) {
    console.error('[Availability] Error checking availability:', error);
    // Fallback to static data if Firebase fails
    const availability = getAvailability();
    const dateKey = date || new Date().toISOString().split('T')[0];

    if (!availability[dateKey]) {
      return { available: false, reason: 'Date not available' };
    }
    const locationSlots = availability[dateKey][location];
    const normalizeTime = (time) => time.toLowerCase().replace(/\s/g, '');
    const normalizedRequested = normalizeTime(requestedTime);

    if (locationSlots && locationSlots.some(s => normalizeTime(s) === normalizedRequested)) {
      return { available: true, time: requestedTime };
    }
    return { available: false, reason: 'Error checking real availability, fallback says detailed check' };
  }
};

// Find nearest available time
const findNearestTime = (slots, requested) => {
  if (!slots || !slots.length) return null;

  const parseTime = (timeStr) => {
    const [time, period] = timeStr.split(' ');
    let [hours, minutes] = time.split(':').map(Number);
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  };

  const requestedMinutes = parseTime(requested);

  let nearest = slots[0];
  let minDiff = Math.abs(parseTime(slots[0]) - requestedMinutes);

  slots.forEach(slot => {
    const diff = Math.abs(parseTime(slot) - requestedMinutes);
    if (diff < minDiff) {
      minDiff = diff;
      nearest = slot;
    }
  });

  return nearest;
};

// Format availability for AI consumption
// Note: This remains synchronous for the system prompt constant.
// It uses the static/mock data (without random removal now) to give the AI a "general sense" of hours.
// The AI should always verify with checkAvailability tool.
export const formatAvailabilityForAI = () => {
  const availability = getAvailability();
  const today = new Date().toISOString().split('T')[0];
  const todaySlots = availability[today];

  return `
CURRENT AVAILABILITY (${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}):

BELLE MEAD DENTAL:
${todaySlots[LOCATIONS.BELLE_MEAD].join(', ')}

REDDINGTON DENTAL:
${todaySlots[LOCATIONS.REDDINGTON].join(', ')}
`;
};
