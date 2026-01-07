import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CalendarLinkToast from './CalendarLinkToast';

const mockTheme = {
  bgCard: '#ffffff',
  accentPrimary: '#3b82f6',
  textPrimary: '#1f2937',
  textSecondary: '#6b7280',
  textMuted: '#9ca3af',
  textInverse: '#ffffff',
  success: '#10b981',
};

describe('CalendarLinkToast', () => {
  it('should render with correct content', () => {
    const mockOnClose = vi.fn();

    render(
      <CalendarLinkToast
        link="https://calendar.google.com/test"
        onClose={mockOnClose}
        theme={mockTheme}
      />
    );

    expect(screen.getByText('Appointment Scheduled!')).toBeInTheDocument();
    expect(screen.getByText('Add to Calendar')).toBeInTheDocument();
    expect(screen.getByText('Dismiss')).toBeInTheDocument();
  });

  it('should call onClose when dismiss is clicked', () => {
    const mockOnClose = vi.fn();

    render(
      <CalendarLinkToast
        link="https://calendar.google.com/test"
        onClose={mockOnClose}
        theme={mockTheme}
      />
    );

    fireEvent.click(screen.getByText('Dismiss'));
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('should have correct link href', () => {
    const testLink = 'https://calendar.google.com/test-event';
    const mockOnClose = vi.fn();

    render(
      <CalendarLinkToast
        link={testLink}
        onClose={mockOnClose}
        theme={mockTheme}
      />
    );

    const link = screen.getByText('Add to Calendar');
    expect(link).toHaveAttribute('href', testLink);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
