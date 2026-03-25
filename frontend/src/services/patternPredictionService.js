/**
 * PATTERN PREDICTION SERVICE
 * 
 * Professional analytics engine for clinic practice management.
 * Analyzes scheduling patterns to optimize operations and increase revenue.
 * 
 * Key Metrics:
 * - Patient flow optimization
 * - Provider utilization
 * - Revenue opportunity identification
 * - No-show risk assessment
 * - Recall compliance tracking
 */

export const PatternPredictionService = {
    /**
     * Comprehensive pattern analysis from appointment data
     * @param {Array} appointments - Historical appointment data
     * @returns {Object} Complete analytics report
     */
    analyzePatterns(appointments) {
        if (!appointments || appointments.length === 0) {
            return this.getEmptyAnalysis();
        }

        const hourlyDistribution = this.getHourlyDistribution(appointments);
        const dailyDistribution = this.getDailyDistribution(appointments);
        const weeklyTrend = this.getWeeklyTrend(appointments);
        const locationStats = this.getLocationStats(appointments);
        const peakTimes = this.identifyPeakTimes(hourlyDistribution);
        const predictions = this.generatePredictions(appointments, hourlyDistribution, dailyDistribution);
        const clinicMetrics = this.calculateClinicMetrics(appointments);

        return {
            hourlyDistribution,
            dailyDistribution,
            weeklyTrend,
            locationStats,
            peakTimes,
            predictions,
            clinicMetrics,
            insights: this.generateProfessionalInsights(predictions, peakTimes, dailyDistribution, clinicMetrics),
            recommendations: this.generateActionableRecommendations(predictions, peakTimes, clinicMetrics),
            lastUpdated: new Date().toISOString()
        };
    },

    /**
     * Calculate clinic-specific business metrics
     */
    calculateClinicMetrics(appointments) {
        const total = appointments.length;
        const confirmed = appointments.filter(a => a.status === 'confirmed').length;
        const newPatients = appointments.filter(a => a.isNewPatient || a.reasonForCall?.toLowerCase().includes('new')).length;

        // Calculate by appointment type if available
        const byType = {
            cleaning: 0,
            checkup: 0,
            emergency: 0,
            consultation: 0,
            other: 0
        };

        appointments.forEach(apt => {
            const reason = (apt.reasonForCall || apt.reasonForVisit || '').toLowerCase();
            if (reason.includes('clean') || reason.includes('hygiene')) {
                byType.cleaning++;
            } else if (reason.includes('check') || reason.includes('exam')) {
                byType.checkup++;
            } else if (reason.includes('emergency') || reason.includes('pain') || reason.includes('urgent')) {
                byType.emergency++;
            } else if (reason.includes('consult') || reason.includes('new')) {
                byType.consultation++;
            } else {
                byType.other++;
            }
        });

        // Estimated chair time utilization (assuming 30-min slots, 8 hours/day)
        const totalSlots = 16; // Available slots per day
        const uniqueDays = new Set(appointments.map(a => new Date(a.timestamp).toDateString())).size || 1;
        const avgPerDay = total / uniqueDays;
        const utilizationRate = Math.min(100, Math.round((avgPerDay / totalSlots) * 100));

        return {
            totalAppointments: total,
            confirmationRate: total > 0 ? Math.round((confirmed / total) * 100) : 0,
            newPatientRate: total > 0 ? Math.round((newPatients / total) * 100) : 0,
            appointmentsByType: byType,
            avgAppointmentsPerDay: Math.round(avgPerDay * 10) / 10,
            chairUtilization: utilizationRate,
            estimatedRevenueOpportunity: this.calculateRevenueOpportunity(avgPerDay, utilizationRate)
        };
    },

    /**
     * Calculate potential revenue from unfilled slots
     */
    calculateRevenueOpportunity(avgPerDay, utilizationRate) {
        const avgRevenuePerVisit = 250; // Industry average
        const workingDaysPerMonth = 22;
        const maxSlotsPerDay = 16;
        const unfilledSlots = maxSlotsPerDay - avgPerDay;

        if (unfilledSlots <= 0) return 0;

        return Math.round(unfilledSlots * avgRevenuePerVisit * workingDaysPerMonth);
    },

    /**
     * Get hourly appointment distribution
     */
    getHourlyDistribution(appointments) {
        const hours = {};

        for (let i = 9; i <= 17; i++) {
            const hourLabel = i <= 12 ? `${i}:00 AM` : `${i - 12}:00 PM`;
            hours[hourLabel] = 0;
        }

        appointments.forEach(apt => {
            const time = apt.appointmentTime;
            if (time) {
                const normalized = this.normalizeTime(time);
                if (hours[normalized] !== undefined) {
                    hours[normalized]++;
                }
            }
        });

        return hours;
    },

    /**
     * Get daily appointment distribution
     */
    getDailyDistribution(appointments) {
        const days = {
            'Monday': 0,
            'Tuesday': 0,
            'Wednesday': 0,
            'Thursday': 0,
            'Friday': 0,
            'Saturday': 0,
            'Sunday': 0
        };

        appointments.forEach(apt => {
            const date = new Date(apt.timestamp || apt.appointmentDate);
            if (!isNaN(date.getTime())) {
                const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
                if (days[dayName] !== undefined) {
                    days[dayName]++;
                }
            }
        });

        return days;
    },

    /**
     * Get weekly trend analysis
     */
    getWeeklyTrend(appointments) {
        const weeks = [];
        const now = new Date();

        for (let i = 7; i >= 0; i--) {
            const weekStart = new Date(now);
            weekStart.setDate(weekStart.getDate() - (i * 7));
            weekStart.setHours(0, 0, 0, 0);

            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 7);

            const count = appointments.filter(apt => {
                const aptDate = new Date(apt.timestamp || apt.appointmentDate);
                return aptDate >= weekStart && aptDate < weekEnd;
            }).length;

            weeks.push({
                weekStart: weekStart.toISOString().split('T')[0],
                count,
                label: `Week ${8 - i}`
            });
        }

        // Calculate trend direction
        const recentWeeks = weeks.slice(-4);
        const trend = recentWeeks.length >= 2
            ? recentWeeks[recentWeeks.length - 1].count - recentWeeks[0].count
            : 0;

        return {
            data: weeks,
            trend: trend > 0 ? 'increasing' : trend < 0 ? 'decreasing' : 'stable',
            trendValue: trend
        };
    },

    /**
     * Get location-based statistics
     */
    getLocationStats(appointments) {
        const locations = {};

        appointments.forEach(apt => {
            const loc = apt.location || 'Unknown';
            if (!locations[loc]) {
                locations[loc] = {
                    total: 0,
                    confirmed: 0,
                    pending: 0,
                    avgPerDay: 0
                };
            }
            locations[loc].total++;

            if (apt.status === 'confirmed') {
                locations[loc].confirmed++;
            } else {
                locations[loc].pending++;
            }
        });

        Object.keys(locations).forEach(loc => {
            const locAppts = appointments.filter(a => a.location === loc);
            const uniqueDays = new Set(locAppts.map(a =>
                new Date(a.timestamp).toDateString()
            )).size;

            locations[loc].avgPerDay = uniqueDays > 0
                ? Math.round(locations[loc].total / uniqueDays * 10) / 10
                : 0;
        });

        return locations;
    },

    /**
     * Identify peak and slow periods
     */
    identifyPeakTimes(hourlyDistribution) {
        const entries = Object.entries(hourlyDistribution);
        const sorted = entries.sort((a, b) => b[1] - a[1]);

        const total = entries.reduce((sum, [_, count]) => sum + count, 0);
        const average = total / entries.length;

        return {
            busiest: sorted.slice(0, 3).map(([time, count]) => ({ time, count })),
            slowest: sorted.slice(-3).reverse().map(([time, count]) => ({ time, count })),
            average: Math.round(average * 10) / 10,
            peakHour: sorted[0]?.[0] || 'N/A',
            peakCount: sorted[0]?.[1] || 0
        };
    },

    /**
     * Generate forward-looking predictions
     */
    generatePredictions(appointments, hourlyDist, dailyDist) {
        const predictions = {
            nextWeek: {},
            staffingRecommendations: {},
            alerts: []
        };

        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        for (let i = 0; i < 7; i++) {
            const date = new Date();
            date.setDate(date.getDate() + i);
            const dayName = dayNames[date.getDay()];
            const dateStr = date.toISOString().split('T')[0];

            const historicalAvg = dailyDist[dayName] || 0;
            const totalWeeks = Math.max(1, Math.ceil(appointments.length / 7));
            const predicted = Math.round(historicalAvg / totalWeeks);

            predictions.nextWeek[dateStr] = {
                dayName,
                predicted,
                confidence: this.calculateConfidence(appointments.length)
            };

            // Staffing calculations based on patient volume
            const hygienistsNeeded = Math.max(1, Math.ceil(predicted / 8));
            const assistantsNeeded = Math.max(1, Math.ceil(predicted / 6));

            predictions.staffingRecommendations[dateStr] = {
                hygienists: hygienistsNeeded,
                assistants: assistantsNeeded,
                expectedVolume: predicted > 12 ? 'High' : predicted > 6 ? 'Moderate' : 'Light'
            };
        }

        return predictions;
    },

    /**
     * Generate professional, actionable insights
     */
    generateProfessionalInsights(predictions, peakTimes, dailyDist, clinicMetrics) {
        const insights = [];

        // Total Appointments Insight
        insights.push({
            category: 'Volume',
            title: 'Total Appointments',
            value: `${clinicMetrics.totalAppointments}`,
            description: clinicMetrics.totalAppointments >= 50
                ? 'Strong appointment volume. Continue monitoring trends for growth opportunities.'
                : clinicMetrics.totalAppointments >= 20
                    ? 'Moderate volume with room for expansion. Focus on patient retention and referrals.'
                    : 'Building your patient base. Consider outreach and marketing initiatives.',
            status: clinicMetrics.totalAppointments >= 50 ? 'positive' : clinicMetrics.totalAppointments >= 20 ? 'neutral' : 'attention',
            icon: 'activity'
        });

        // Peak Hours Insight
        if (peakTimes.peakHour !== 'N/A') {
            insights.push({
                category: 'Scheduling',
                title: 'Peak Appointment Hour',
                value: peakTimes.peakHour,
                description: `Highest patient volume occurs at ${peakTimes.peakHour}. Ensure adequate staffing and minimize administrative tasks during this time.`,
                status: 'neutral',
                icon: 'clock'
            });
        }

        // Busiest Day Insight
        const busiestDay = Object.entries(dailyDist).sort((a, b) => b[1] - a[1])[0];
        if (busiestDay && busiestDay[1] > 0) {
            insights.push({
                category: 'Scheduling',
                title: 'Highest Volume Day',
                value: busiestDay[0],
                description: `${busiestDay[0]}s account for the highest patient volume. Consider scheduling complex procedures on lighter days.`,
                status: 'neutral',
                icon: 'calendar'
            });
        }

        // New Patient Rate
        insights.push({
            category: 'Growth',
            title: 'New Patient Acquisition',
            value: `${clinicMetrics.newPatientRate}%`,
            description: clinicMetrics.newPatientRate >= 20
                ? 'Strong new patient flow indicates healthy practice growth.'
                : 'Consider marketing initiatives to increase new patient acquisition.',
            status: clinicMetrics.newPatientRate >= 20 ? 'positive' : clinicMetrics.newPatientRate >= 10 ? 'neutral' : 'attention',
            icon: 'users'
        });

        // Top Appointment Type
        const appointmentTypes = clinicMetrics.appointmentsByType || {};
        const topType = Object.entries(appointmentTypes).sort((a, b) => b[1] - a[1])[0];
        if (topType && topType[1] > 0) {
            const typeLabels = {
                cleaning: 'Cleanings',
                checkup: 'Check-ups',
                emergency: 'Emergency',
                consultation: 'Consultations',
                other: 'Other'
            };
            insights.push({
                category: 'Services',
                title: 'Top Appointment Type',
                value: typeLabels[topType[0]] || topType[0],
                description: `${typeLabels[topType[0]] || topType[0]} are your most common appointments. Ensure resources are optimized for this service type.`,
                status: 'neutral',
                icon: 'activity'
            });
        }

        return insights;
    },

    /**
     * Generate specific, actionable recommendations
     */
    generateActionableRecommendations(predictions, peakTimes, clinicMetrics) {
        const recommendations = [];

        // Low utilization recommendation
        if (clinicMetrics.chairUtilization < 70) {
            recommendations.push({
                priority: 'High',
                category: 'Patient Acquisition',
                title: 'Increase Appointment Volume',
                actions: [
                    'Implement patient recall automation for overdue hygiene appointments',
                    'Launch targeted marketing for slow periods',
                    'Consider offering same-day emergency appointments'
                ]
            });
        }

        // Slow period optimization
        if (peakTimes.slowest && peakTimes.slowest.length > 0) {
            const slowestTime = peakTimes.slowest[0].time;
            recommendations.push({
                priority: 'Medium',
                category: 'Schedule Optimization',
                title: 'Fill Low-Volume Time Slots',
                actions: [
                    `Offer incentives for appointments at ${slowestTime}`,
                    'Schedule routine follow-ups during slower periods',
                    'Consider reduced pricing for off-peak hygiene appointments'
                ]
            });
        }

        // Confirmation rate improvement
        if (clinicMetrics.confirmationRate < 80) {
            recommendations.push({
                priority: 'High',
                category: 'Patient Communication',
                title: 'Improve Confirmation Rate',
                actions: [
                    'Implement automated appointment reminders (SMS/Email)',
                    'Add 48-hour confirmation calls for all appointments',
                    'Create waitlist to fill last-minute cancellations'
                ]
            });
        }

        // Staffing optimization
        recommendations.push({
            priority: 'Medium',
            category: 'Resource Planning',
            title: 'Optimize Staff Scheduling',
            actions: [
                'Align hygienist schedules with predicted patient volume',
                'Cross-train front desk staff for peak period support',
                'Consider part-time staff for high-volume days'
            ]
        });

        return recommendations;
    },

    /**
     * Calculate confidence level based on data volume
     */
    calculateConfidence(dataSize) {
        if (dataSize >= 100) return 'High';
        if (dataSize >= 30) return 'Medium';
        return 'Low';
    },

    /**
     * Normalize time string to standard format
     */
    normalizeTime(timeStr) {
        const match = timeStr.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)?/i);
        if (!match) return timeStr;

        let hour = parseInt(match[1]);
        const period = match[3]?.toUpperCase() || (hour >= 12 ? 'PM' : 'AM');

        if (hour > 12) hour -= 12;
        if (hour === 0) hour = 12;

        return `${hour}:00 ${period}`;
    },

    /**
     * Return empty analysis structure for new practices
     */
    getEmptyAnalysis() {
        return {
            hourlyDistribution: {},
            dailyDistribution: {},
            weeklyTrend: { data: [], trend: 'stable', trendValue: 0 },
            locationStats: {},
            peakTimes: { busiest: [], slowest: [], average: 0, peakHour: 'N/A', peakCount: 0 },
            predictions: { nextWeek: {}, staffingRecommendations: {}, alerts: [] },
            clinicMetrics: {
                totalAppointments: 0,
                confirmationRate: 0,
                newPatientRate: 0,
                appointmentsByType: {},
                avgAppointmentsPerDay: 0,
                chairUtilization: 0,
                estimatedRevenueOpportunity: 0
            },
            insights: [{
                category: 'Getting Started',
                title: 'Begin Tracking',
                value: '0',
                description: 'Schedule appointments to generate practice analytics and predictions.',
                status: 'neutral',
                icon: 'chart'
            }],
            recommendations: [{
                priority: 'Medium',
                category: 'Setup',
                title: 'Configure Your Practice',
                actions: [
                    'Add your practice locations',
                    'Configure available time slots',
                    'Start booking appointments through Maya'
                ]
            }],
            lastUpdated: new Date().toISOString()
        };
    }
};

export default PatternPredictionService;
