export const savingsGoals = [
  "Emergency fund",
  "Home deposit",
  "Education",
  "Business",
  "Travel",
  "Wedding",
  "Family support",
  "General savings",
] as const;

export type SavingsGoal = (typeof savingsGoals)[number];
