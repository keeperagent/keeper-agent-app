// The navigation the unsaved-workflow dialog interrupted: the dialog goes on
// with it after "No" (leave without saving) or "Yes" (save first), and drops
// it on "Cancel"
let pendingNavigation: (() => void) | null = null;

export const setPendingNavigation = (navigate: (() => void) | null) => {
  pendingNavigation = navigate;
};

// returns the pending navigation once, and forgets it
export const takePendingNavigation = (): (() => void) | null => {
  const navigate = pendingNavigation;
  pendingNavigation = null;
  return navigate;
};
