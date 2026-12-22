// Reminder tone rule, mirroring py/akonta/routes/reminders.py (MATH 359, propositional logic).
// tests/test_routes_reminders.py checks every case against the Python.
export function suggestTone(daysLate, timesLate, timesOnTime) {
  const final = daysLate >= 30 || (timesLate >= 2 && daysLate >= 14);
  const goodRecord = timesOnTime >= 2 && timesLate === 0;
  const firm = !final && daysLate >= 8 && !goodRecord;
  return final ? "final" : firm ? "firm" : "friendly";
}
