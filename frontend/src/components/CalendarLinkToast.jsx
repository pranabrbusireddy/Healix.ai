import { Calendar } from 'lucide-react';

/**
 * Toast notification for calendar event creation
 * @param {Object} props
 * @param {string} props.link - Google Calendar event URL
 * @param {() => void} props.onClose - Callback when toast is dismissed
 * @param {Object} props.theme - Theme object with color values
 */
export default function CalendarLinkToast({ link, onClose, theme }) {
  return (
    <div
      className="fixed bottom-6 right-6 rounded-2xl p-4 shadow-2xl max-w-sm animate-slide-up z-50 border"
      style={{
        backgroundColor: theme.bgCard,
        borderColor: `${theme.accentPrimary}40`,
        boxShadow: theme.shadowLg
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${theme.accentPrimary}20` }}
        >
          <Calendar className="w-5 h-5" style={{ color: theme.accentPrimary }} />
        </div>
        <div className="flex-1">
          <p className="font-semibold mb-1" style={{ color: theme.textPrimary }}>Appointment Scheduled!</p>
          <p className="text-sm mb-3" style={{ color: theme.textSecondary }}>Add to your Google Calendar</p>
          <div className="flex gap-2">
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 font-medium rounded-lg text-sm transition-colors"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.textInverse
              }}
            >
              Add to Calendar
            </a>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm transition-colors"
              style={{
                backgroundColor: `${theme.textPrimary}10`,
                color: theme.textPrimary
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
