/**
 * Google Calendar Integration Service
 * 
 * This service handles creating calendar events for scheduled appointments.
 * Uses Google Calendar API to create events with appointment details.
 */

// Calendar event creation using Google Calendar API
export const GoogleCalendarService = {
    /**
     * Create a calendar event for an appointment
     * @param {Object} appointment - Appointment details
     * @returns {Promise<Object>} - Created event details or link
     */
    async createEvent(appointment) {
        const {
            firstName,
            lastName,
            email,
            phoneNumber,
            location,
            appointmentDate,
            appointmentTime,
            reasonForVisit,
            insuranceProvider
        } = appointment;

        // Parse the appointment time to create proper datetime
        const eventDateTime = this.parseDateTime(appointmentDate, appointmentTime);

        // Create event details
        const eventDetails = {
            title: `Dental Appointment - ${firstName} ${lastName}`,
            description: `
Patient: ${firstName} ${lastName}
Phone: ${phoneNumber}
Email: ${email || 'Not provided'}
Insurance: ${insuranceProvider || 'Not provided'}
Reason: ${reasonForVisit || 'General appointment'}
Location: ${location}

Booked via Maya AI Scheduler
      `.trim(),
            location: location,
            startTime: eventDateTime.start,
            endTime: eventDateTime.end,
            attendeeEmail: email
        };

        // Generate Google Calendar URL (no OAuth required)
        const calendarUrl = this.generateCalendarUrl(eventDetails);

        console.log('[GoogleCalendar] Event URL generated:', calendarUrl);

        return {
            success: true,
            calendarUrl,
            eventDetails
        };
    },

    /**
     * Parse date and time strings into ISO format
     */
    parseDateTime(dateStr, timeStr) {
        let date;

        // Handle various date formats
        if (!dateStr || dateStr === 'today') {
            date = new Date();
        } else if (dateStr === 'tomorrow') {
            date = new Date();
            date.setDate(date.getDate() + 1);
        } else {
            date = new Date(dateStr);
        }

        // Parse time (e.g., "4:00 PM", "10:30 AM")
        const timeMatch = timeStr.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)?/i);
        if (timeMatch) {
            let hours = parseInt(timeMatch[1]);
            const minutes = parseInt(timeMatch[2] || '0');
            const period = timeMatch[3]?.toUpperCase();

            if (period === 'PM' && hours !== 12) hours += 12;
            if (period === 'AM' && hours === 12) hours = 0;

            date.setHours(hours, minutes, 0, 0);
        }

        const start = new Date(date);
        const end = new Date(date);
        end.setMinutes(end.getMinutes() + 30); // 30-minute appointments

        return {
            start: start.toISOString(),
            end: end.toISOString()
        };
    },

    /**
     * Generate a Google Calendar URL that opens the "Add Event" dialog
     * This works without OAuth - user just clicks the link
     */
    generateCalendarUrl(eventDetails) {
        const baseUrl = 'https://calendar.google.com/calendar/render';

        // Format dates for Google Calendar (YYYYMMDDTHHmmssZ)
        const formatForGoogle = (isoString) => {
            return isoString.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        };

        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: eventDetails.title,
            details: eventDetails.description,
            location: eventDetails.location,
            dates: `${formatForGoogle(eventDetails.startTime)}/${formatForGoogle(eventDetails.endTime)}`,
        });

        // Add attendee if email provided
        if (eventDetails.attendeeEmail) {
            params.append('add', eventDetails.attendeeEmail);
        }

        return `${baseUrl}?${params.toString()}`;
    },

    /**
     * Create event using Google Calendar API (requires OAuth)
     * This is for when we have proper OAuth setup
     */
    async createEventWithAPI(appointment, accessToken) {
        const eventDateTime = this.parseDateTime(appointment.appointmentDate, appointment.appointmentTime);

        const event = {
            summary: `Dental Appointment - ${appointment.firstName} ${appointment.lastName}`,
            description: `
Patient: ${appointment.firstName} ${appointment.lastName}
Phone: ${appointment.phoneNumber}
Email: ${appointment.email || 'Not provided'}
Insurance: ${appointment.insuranceProvider || 'Not provided'}
Reason: ${appointment.reasonForVisit || 'General appointment'}

Booked via Maya AI Scheduler
      `.trim(),
            location: appointment.location,
            start: {
                dateTime: eventDateTime.start,
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
            },
            end: {
                dateTime: eventDateTime.end,
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
            },
            attendees: appointment.email ? [{ email: appointment.email }] : [],
            reminders: {
                useDefault: false,
                overrides: [
                    { method: 'email', minutes: 24 * 60 }, // 1 day before
                    { method: 'popup', minutes: 60 }        // 1 hour before
                ]
            }
        };

        try {
            const response = await fetch(
                'https://www.googleapis.com/calendar/v3/calendars/primary/events',
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(event)
                }
            );

            if (!response.ok) {
                throw new Error(`Calendar API error: ${response.status}`);
            }

            const data = await response.json();
            return {
                success: true,
                eventId: data.id,
                eventLink: data.htmlLink
            };
        } catch (error) {
            console.error('[GoogleCalendar] API Error:', error);
            // Fallback to URL method
            return this.createEvent(appointment);
        }
    }
};

export default GoogleCalendarService;
