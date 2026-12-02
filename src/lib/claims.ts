export type Status = "Pending" | "Approved" | "Rejected";

export type Claim = {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  status: Status;
};

export const CATEGORIES: string[] = [
  "Travel",
  "Meals & Entertainment",
  "Office Supplies",
  "Software",
  "Training",
  "Other",
];

export const hkd = (n: number) =>
  new Intl.NumberFormat("en-HK", { style: "currency", currency: "HKD" }).format(n);
