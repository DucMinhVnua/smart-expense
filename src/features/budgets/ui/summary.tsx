"use client";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  TriangleAlert,
} from "lucide-react";
import { useBook } from "@/shared/ui/workspace";
import {
  groups,
  type Group,
  percentage,
  total,
} from "@/features/transactions/ui/model";
import { BudgetEditor } from "./editor";
import { Icon, Line } from "@/features/transactions/ui/entries";

export function Summary({ budgets = false }: { budgets?: boolean }) {
  const { rows, period, summary, money } = useBook();
  const list = rows
    .filter((r) => r.date.startsWith(period))
    .sort((a, b) => b.date.localeCompare(a.date));
  const expenses = list.filter((r) => !r.income);
  const { expense: spent, income, monthlyBudget: limit } = summary;
  const stats = Object.entries(summary.limits)
    .filter(([slug]) => Object.hasOwn(groups, slug))
    .map(([slug, max]) => {
      const group = slug as Group;
      const value = total(expenses.filter((r) => r.group === group));
      return { group, max, value, percent: percentage(value, max) };
    });
  const weeks = Array.from(
    {
      length: Math.ceil(
        new Date(
          Number(period.slice(0, 4)),
          Number(period.slice(5)),
          0,
        ).getDate() / 7,
      ),
    },
    (_, i) => i,
  ).map((i) =>
    total(
      expenses.filter(
        (r) => Math.floor((Number(r.date.slice(-2)) - 1) / 7) === i,
      ),
    ),
  );
  const warning = stats
    .filter((s) => s.percent >= 80)
    .map((s) => (
      <div className="warning" key={s.group}>
        <TriangleAlert />
        {groups[s.group][0]} đã dùng {Math.floor(s.percent)}% hạn mức.
      </div>
    ));
  const banner = (
    <section className="balance landscape">
      <span>
        {!limit
          ? "Đã chi"
          : spent > limit
            ? "Vượt ngân sách"
            : "Ngân sách còn lại"}{" "}
        · Tháng {Number(period.slice(-2))}
      </span>
      <strong>{money(Math.abs((limit ?? 0) - spent))}</strong>
      {limit ? (
        <>
          <b>Đã chi {percentage(spent, limit)}% hạn mức</b>
          <progress aria-label="Ngân sách đã dùng" value={spent} max={limit} />
        </>
      ) : (
        <b>Chưa đặt ngân sách tổng</b>
      )}
    </section>
  );
  const breakdown = (
    <section className="panel breakdown">
      <div className="split">
        <h2>Ngân sách tháng</h2>
        {budgets ? (
          <BudgetEditor key={period} />
        ) : (
          <Link href="/budgets">Thiết lập</Link>
        )}
      </div>
      {!stats.length && <p>Chưa có hạn mức theo danh mục.</p>}
      {stats.map(({ group, max, value, percent }) => (
        <div className={"quota " + (percent >= 80 ? "high" : "")} key={group}>
          <Icon group={group} />
          <div>
            <b>{groups[group][0]}</b>
            <strong>{Math.floor(percent)}%</strong>
            <progress aria-label={groups[group][0]} max={max} value={value} />
            <small>
              {money(value)} / {money(max)}
            </small>
          </div>
        </div>
      ))}
    </section>
  );
  if (budgets)
    return (
      <div className="columns budget">
        <div className="stack">
          {banner}
          <section className="panel weekly">
            <h2>Chi tiêu theo tuần</h2>
            <div className="bars">
              {weeks.map((v, i) => (
                <div key={i}>
                  <small>{money(v)}</small>
                  <span
                    style={{
                      height: Math.round((v / Math.max(...weeks, 1)) * 130) + 2,
                    }}
                  />
                  Tuần {i + 1}
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="stack">
          {warning}
          {breakdown}
        </div>
      </div>
    );
  return (
    <div className="overview">
      {banner}
      <div className="totals">
        {[income, spent].map((n, i) => (
          <div className="panel" key={i}>
            <span className={"symbol " + (i ? "food" : "")}>
              {i ? <ArrowUpRight /> : <ArrowDownLeft />}
            </span>
            <div>
              <small>{i ? "Chi tiêu" : "Thu nhập"}</small>
              <strong>{money(n)}</strong>
            </div>
          </div>
        ))}
      </div>
      <Link href="/inbox" className="prompt">
        <div>
          <h2>
            <Sparkles /> Ghi nhanh với AI
          </h2>
          <p>Thử nhập “Ăn trưa 60k, xe 42k”</p>
        </div>
        <span className="primary">Mở trợ lý AI</span>
        <ArrowRight />
      </Link>
      {warning.length > 0 && <div className="mobile-alert">{warning}</div>}
      <section className="panel recent">
        <div className="split">
          <h2>Giao dịch gần đây</h2>
          <Link href="/transactions">Xem tất cả →</Link>
        </div>
        {list.slice(0, 5).map((r) => (
          <Line key={r.id} row={r} />
        ))}
        {!list.length && <p>Tháng này chưa có giao dịch.</p>}
      </section>
      {breakdown}
    </div>
  );
}
