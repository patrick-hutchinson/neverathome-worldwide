// The open call closes at midnight Vienna time (CET, UTC+1) at the end of 1 December 2026.
export const applicationClosesAt = new Date("2026-12-02T00:00:00+01:00");

// People who opened the form before the deadline may still finish uploading and submitting for this long.
const serverGracePeriodMs = 30 * 60 * 1000;

export const applicationsClosedMessage = "The application period has ended. We are no longer accepting applications.";

export function isApplicationPeriodOpen(now = new Date()) {
  return now < applicationClosesAt;
}

export function isApplicationSubmissionAccepted(now = new Date()) {
  return now.getTime() < applicationClosesAt.getTime() + serverGracePeriodMs;
}
