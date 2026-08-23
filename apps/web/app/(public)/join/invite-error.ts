/** Maps join API failures to traveler-facing copy without inventing extra claims. */
export function inviteErrorCopy(detail: string | undefined, status: number): string {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (status === 400) {
    return "This share code isn't valid. Check the invite and try again.";
  }
  return "This share link is no longer available. It may have expired or been turned off.";
}
