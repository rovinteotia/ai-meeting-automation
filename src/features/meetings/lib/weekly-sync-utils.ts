export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
