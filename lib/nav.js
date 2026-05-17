// Classifies a chrome messaging/scripting error message as "the page
// navigated or reloaded and tore down the content script". These are
// recoverable by waiting for the tab to settle and retrying, unlike a
// genuine stall or a restricted-page error.
const NAV_TEARDOWN =
  /message channel closed|Frame with ID|frame was removed|context invalidated|No tab with id|Receiving end does not exist|tab was closed|Cannot access contents|No frame with id/i;

export function isNavigationTeardown(message) {
  return NAV_TEARDOWN.test(String(message || ""));
}
