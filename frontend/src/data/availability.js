/**
 * AVAILABILITY DATA
 * This simulates a scheduling system with availability for both locations.
 * In production, this would come from a real scheduling API.
 */

export const LOCATIONS = {
  BELLE_MEAD: 'Belle Mead Dental',
  REDDINGTON: 'Reddington Dental'
};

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
    
    // Belle Mead has more slots
    const belleMeadSlots = [
      '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM',
      '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'
    ];
    
    // Reddington has fewer slots (simulate some being booked)
    const reddingtonSlots = [
      '9:00 AM', '10:30 AM', '11:00 AM',
      '1:00 PM', '2:30 PM', '4:30 PM'
    ];
    
    // Randomly remove some slots to simulate bookings
    const removeRandom = (arr, count) => {
      const result = [...arr];
      for (let j = 0; j < count; j++) {
        if (result.length > 2) {
          result.splice(Math.floor(Math.random() * result.length), 1);
        }
      }
      return result;
    };
    
    availability[dateKey] = {
      [LOCATIONS.BELLE_MEAD]: removeRandom(belleMeadSlots, i + 1),
      [LOCATIONS.REDDINGTON]: removeRandom(reddingtonSlots, Math.min(i, 3))
    };
  }
  
  return availability;
};

// Check if a specific time is available
export const checkTimeAvailability = (location, date, requestedTime) => {
  const availability = getAvailability();
  const dateKey = date || new Date().toISOString().split('T')[0];
  
  if (!availability[dateKey]) {
    return { available: false, reason: 'Date not available' };
  }
  
  const locationSlots = availability[dateKey][location];
  if (!locationSlots) {
    return { available: false, reason: 'Location not found' };
  }
  
  // Normalize time format for comparison
  const normalizeTime = (time) => time.toLowerCase().replace(/\s/g, '');
  const normalizedRequested = normalizeTime(requestedTime);
  
  const isAvailable = locationSlots.some(slot => 
    normalizeTime(slot) === normalizedRequested
  );
  
  if (isAvailable) {
    return { available: true, time: requestedTime };
  }
  
  // Find alternative at same location
  const nearestAtLocation = findNearestTime(locationSlots, requestedTime);
  
  // Find alternative at other location
  const otherLocation = location === LOCATIONS.BELLE_MEAD ? LOCATIONS.REDDINGTON : LOCATIONS.BELLE_MEAD;
  const otherLocationSlots = availability[dateKey][otherLocation] || [];
  const hasExactAtOther = otherLocationSlots.some(slot => 
    normalizeTime(slot) === normalizedRequested
  );
  
  return {
    available: false,
    alternatives: {
      sameLocation: nearestAtLocation ? { time: nearestAtLocation, location } : null,
      otherLocation: hasExactAtOther ? { time: requestedTime, location: otherLocation } : null,
      allAvailable: {
        [location]: locationSlots,
        [otherLocation]: otherLocationSlots
      }
    }
  };
};

// Find nearest available time
const findNearestTime = (slots, requested) => {
  if (!slots.length) return null;
  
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
