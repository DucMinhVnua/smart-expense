"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useContext, createContext, useRef } from "react";
import {
  LayoutDashboard,
  Sparkles,
  ListFilter,
  ChartPie,
  CalendarDays,
  CircleCheck,
  PenLine,
  X,
} from "lucide-react";
import { Picker } from "./picker";
import { Brand } from "./brand";
import { AuthButton } from "@/app/auth-button";
import useSWR from "swr";
import {
  type Entry,
  groups,
  money as format,
} from "@/features/transactions/ui/model";
import type {
  Summary,
  Profile,
  Ledger,
  Bulk,
} from "@/features/transactions/schemas/ledger";
import { fields, requestJson } from "@/features/transactions/ui/client";

const links = [
  ["/dashboard", "Tổng quan", LayoutDashboard],
  ["/inbox", "Trợ lý AI", Sparkles],
  ["/transactions", "Giao dịch", ListFilter],
  ["/budgets", "Ngân sách", ChartPie],
] as const;
type Data = {
  cancelManual: () => void;
  rows: Entry[];
  period: string;
  choose: (m: string) => void;
  summary: Summary;
  refresh: (message: string) => void;
  add: (entries: Entry[], options?: Omit<Bulk, "items">) => Promise<void>;
  money: (value: number) => string;
  today: string;
  annual: boolean;
  loading: boolean;
  setAnnual: (annual: boolean) => void;
  userId: string;
};
const Context = createContext<Data | null>(null);
export function useBook() {
  const data = useContext(Context);
  if (!data) throw Error("Workspace required");
  return data;
}
export function Period({ onChange }: { onChange?: () => void }) {
  const { period, choose, annual, setAnnual } = useBook();
  const months = Array.from({ length: 12 }, (_, i) => ({
    value: period.slice(0, 5) + String(i + 1).padStart(2, "0"),
    title: "Tháng " + (i + 1),
    icon: <CalendarDays />,
  }));
  const years = Array.from(
    { length: 21 },
    (_, i) => Number(period.slice(0, 4)) + 10 - i,
  )
    .filter((y) => y > 0 && y < 10000)
    .map((y) => ({ value: String(y).padStart(4, "0"), title: String(y) }));
  return (
    <>
      <Picker
        label="Tháng hiển thị"
        value={annual ? "all" : period}
        options={
          onChange
            ? [
                { value: "all", title: "Cả năm", icon: <CalendarDays /> },
                ...months,
              ]
            : months
        }
        onChange={(value) => {
          setAnnual(value === "all");
          if (value !== "all") choose(value);
          onChange?.();
        }}
      />
      <Picker
        label="Năm"
        value={period.slice(0, 4)}
        options={years}
        onChange={(value) => {
          choose(value + period.slice(4));
          onChange?.();
        }}
      />
    </>
  );
}
export function Tip() {
  return (
    <aside className="tip landscape">
      <h2>Ghi chép nhẹ nhàng</h2>
      <p>
        Bạn cứ kể một cách tự nhiên. Kiểm tra số tiền và danh mục trước khi lưu
        nhé.
      </p>
    </aside>
  );
}
export function Workspace({
  name,
  profile,
  userId,
  children,
}: {
  name: string;
  profile: Profile;
  userId: string;
  children: React.ReactNode;
}) {
  const path = usePathname(),
    router = useRouter();
  const enteredFromWorkspace = useRef(false);
  useEffect(() => {
    if (path !== "/manual") enteredFromWorkspace.current = true;
  }, [path]);
  function cancelManual() {
    if (enteredFromWorkspace.current) router.back();
    else router.replace("/transactions");
  }
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: profile.timezone,
  }).format(new Date());
  const [period, choose] = useState(today.slice(0, 7));
  const [wholeYear, setAnnual] = useState(false);
  const annual = wholeYear && path === "/transactions";
  const [revision, invalidate] = useState(0);
  const url =
    "/api/transactions?year=" +
    period.slice(0, 4) +
    (annual ? "" : "&month=" + period.slice(5));
  const { data, error, mutate } = useSWR(
    [userId, url, revision],
    () => requestJson<Ledger>(url),
    { shouldRetryOnError: false },
  );
  const rows: Entry[] = (data?.items ?? []).map((r) => ({
    id: r.id,
    name: r.note,
    date: r.date,
    originalDate: r.date,
    occurredAt: r.occurredAt,
    group: Object.hasOwn(groups, r.categorySlug)
      ? (r.categorySlug as Entry["group"])
      : "other",
    amount: r.amount,
    income: r.type === "income",
  }));
  const summary = data?.summary ?? {
    ...profile,
    limits: {},
    income: 0,
    expense: 0,
  };
  const money = (n: number) => format(n, summary.currency);
  const [notice, notify] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => notify(""), 4000);
    return () => window.clearTimeout(timer);
    // Each refresh starts a new timer even when the message repeats.
  }, [notice, revision]);
  const account = useRef<HTMLDialogElement>(null);
  const initials = (name || "Bạn")
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
  function refresh(message: string) {
    invalidate((n) => n + 1);
    notify(message);
  }
  async function add(entries: Entry[], options: Omit<Bulk, "items"> = {}) {
    const { savedCount } = await requestJson<{ savedCount: number }>(
      "/api/transactions/bulk",
      "POST",
      { items: entries.map(fields), ...options },
    );
    choose(entries[0].date.slice(0, 7));
    setAnnual(false);
    refresh("Đã lưu " + savedCount + " giao dịch.");
    router.push("/transactions");
  }
  return (
    <Context.Provider
      value={{
        rows,
        period,
        choose,
        refresh,
        cancelManual,
        add,
        userId,
        summary,
        money,
        today,
        loading: !data,
        annual,
        setAnnual,
      }}
    >
      <div className="workspace">
        <a className="skip" href="#content">
          Đến nội dung
        </a>
        <aside className="rail">
          <Link href="/dashboard">
            <Brand />
          </Link>
          <small>KHÔNG GIAN CÁ NHÂN</small>
          <nav aria-label="Điều hướng chính">
            {links.map(([href, title, Icon]) => (
              <Link
                aria-current={path === href ? "page" : undefined}
                key={href}
                href={href}
              >
                <Icon />
                {title}
              </Link>
            ))}
          </nav>
          <div className="landscape mini">
            <b>
              Từng bước nhỏ,
              <br />
              tương lai lớn.
            </b>
          </div>
          <button
            className="profile"
            onClick={() => account.current?.showModal()}
          >
            <span className="avatar">{initials}</span>
            <span>
              {name}
              <small>Tài khoản cá nhân</small>
            </span>
          </button>
        </aside>
        <main id="content" className="stage">
          <header>
            <h1>
              {links.find(([href]) => href === path)?.[1] ?? "Nhập thủ công"}
            </h1>
            {(path === "/dashboard" || path === "/budgets") && (
              <div className="period">
                <Period />
              </div>
            )}
            <Link
              className="primary quick"
              href={
                path === "/dashboard" || path === "/manual"
                  ? "/inbox"
                  : "/manual"
              }
            >
              <PenLine />
              {path === "/dashboard" || path === "/manual"
                ? "Ghi bằng AI"
                : "Nhập thủ công"}
            </Link>
            <button
              className="avatar"
              aria-label="Tài khoản"
              onClick={() => account.current?.showModal()}
            >
              {initials}
            </button>
          </header>

          {notice && (
            <div className="message toast" role="status">
              <CircleCheck aria-hidden="true" />
              <span key={revision}>{notice}</span>
              <button aria-label="Đóng thông báo" onClick={() => notify("")}>
                <X />
              </button>
            </div>
          )}
          {!data &&
            !["/manual", "/inbox"].includes(path) &&
            (error ? (
              <div className="warning" role="alert">
                Không tải được dữ liệu.
                <button onClick={() => void mutate()}>Thử lại</button>
              </div>
            ) : (
              <p role="status">Đang tải dữ liệu…</p>
            ))}
          {(data || ["/transactions", "/manual", "/inbox"].includes(path)) &&
            children}
        </main>
        <dialog ref={account} aria-label="Tài khoản">
          <button
            className="close"
            aria-label="Đóng"
            onClick={() => account.current?.close()}
          >
            <X />
          </button>
          <h2>{name}</h2>
          <AuthButton />
        </dialog>
      </div>
    </Context.Provider>
  );
}
