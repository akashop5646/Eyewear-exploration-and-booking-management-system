const SESSION_RULES = {
  Morning: {
    label: 'Morning Checkup',
    window: '10:00 AM - 11:30 AM',
    endHour: 11,
    endMinute: 30,
    allowedDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
  },
  Evening: {
    label: 'Evening Checkup',
    window: '5:00 PM - 7:00 PM',
    endHour: 19,
    endMinute: 0,
    allowedDays: [1, 2, 3, 4, 5], // Mon-Fri
  },
};

const SESSION_VALUES = Object.keys(SESSION_RULES);

const toDate = (dateValue) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const getAvailableSessionsForDate = (dateValue) => {
  const date = toDate(dateValue);
  if (!date) return [];
  const day = date.getDay(); // 0=Sun
  return SESSION_VALUES.filter((session) => SESSION_RULES[session].allowedDays.includes(day));
};

const isSessionAvailableOnDate = (dateValue, session) => {
  return getAvailableSessionsForDate(dateValue).includes(session);
};

const getSessionDisplayLabel = (session) => {
  const sessionRule = SESSION_RULES[session];
  if (!sessionRule) return session || 'N/A';
  return `${sessionRule.label} (${sessionRule.window})`;
};

const getSessionEndTime = (dateValue, session, graceMinutes = 0) => {
  const date = toDate(dateValue);
  const rule = SESSION_RULES[session];
  if (!date || !rule) return null;

  const end = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    rule.endHour,
    rule.endMinute,
    0,
    0,
  );

  return new Date(end.getTime() + Math.max(0, Number(graceMinutes) || 0) * 60 * 1000);
};

module.exports = {
  SESSION_RULES,
  SESSION_VALUES,
  getAvailableSessionsForDate,
  isSessionAvailableOnDate,
  getSessionDisplayLabel,
  getSessionEndTime,
};
