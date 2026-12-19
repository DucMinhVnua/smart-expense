import {
  Utensils,
  Car,
  ShoppingBag,
  House,
  Music,
  BriefcaseBusiness,
  HeartPulse,
  BookOpen,
  Plane,
  Gift,
  Users,
  ChartLine,
  Zap,
  Wallet,
} from "lucide-react";
export const groups = {
  food: ["Ăn uống", Utensils],
  transport: ["Di chuyển", Car],
  shopping: ["Mua sắm", ShoppingBag],
  housing: ["Nhà ở", House],
  entertainment: ["Giải trí", Music],
  salary: ["Thu nhập", BriefcaseBusiness],
  health: ["Sức khỏe", HeartPulse],
  education: ["Giáo dục", BookOpen],
  travel: ["Du lịch", Plane],
  bonus: ["Thưởng", Gift],
  family: ["Gia đình", Users],
  investment: ["Đầu tư", ChartLine],
  utilities: ["Điện nước", Zap],
  other: ["Khác", Wallet],
} as const;
export type Group = keyof typeof groups;
export type Entry = {
  id: string;
  name: string;
  group: Group;
  amount: number;
  date: string;
  income: boolean;
  review?: boolean;
  occurredAt?: string;
  originalDate?: string;
};
const amountFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});
export const money = (n: number, currency = "VND") =>
  amountFormat.format(n) + " " + (currency === "VND" ? "đ" : currency);
export const total = (rows: Entry[]) =>
  rows.reduce((sum, r) => sum + Math.round(r.amount * 100), 0) / 100;
export const percentage = (amount: number, limit: number) =>
  limit > 0
    ? Math.floor((Math.round(amount * 100) * 100) / Math.round(limit * 100))
    : 0;
export function duplicate(row: Entry, others: Entry[]) {
  return others.some(
    (r) =>
      r.id !== row.id &&
      r.income === row.income &&
      r.group === row.group &&
      r.amount === row.amount &&
      r.date === row.date,
  );
}
