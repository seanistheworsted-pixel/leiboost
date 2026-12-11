/** A completed order can request a refill until its refill window (days after completion) runs out. */
export function refillEligible(status: string, completedAt: string | null, refillDays: number, now = Date.now()) {
  if (status !== "completed" || !completedAt || refillDays <= 0) return false;
  return now - new Date(completedAt).getTime() <= refillDays * 86_400_000;
}

export function refillEndsAt(completedAt: string | null, refillDays: number) {
  if (!completedAt || refillDays <= 0) return null;
  return new Date(new Date(completedAt).getTime() + refillDays * 86_400_000);
}
