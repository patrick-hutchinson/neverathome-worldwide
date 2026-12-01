import { useEffect, useState } from "react";

import { applicationClosesAt, isApplicationPeriodOpen } from "@/lib/applicationDeadline";

// Starts open so server and client render the same markup, then follows the clock and flips at the deadline.
export function useApplicationPeriodOpen() {
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    if (!isApplicationPeriodOpen()) {
      setIsOpen(false);
      return undefined;
    }

    const timeout = window.setTimeout(() => setIsOpen(false), applicationClosesAt.getTime() - Date.now());
    return () => window.clearTimeout(timeout);
  }, []);

  return isOpen;
}
