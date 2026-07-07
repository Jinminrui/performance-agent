import { budgetSchema, defaultBudget, type Budget } from "@performance-agent/shared";

const STORAGE_KEY = "performance-agent-budget";

export async function getBudget(): Promise<Budget> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = budgetSchema.safeParse(result[STORAGE_KEY]);
  return parsed.success ? parsed.data : defaultBudget;
}

export async function saveBudget(budget: Budget): Promise<void> {
  const parsed = budgetSchema.parse(budget);
  await chrome.storage.local.set({ [STORAGE_KEY]: parsed });
}
