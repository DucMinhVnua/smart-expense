"use client";
import { useRef, useState } from "react";
import { Wallet, X } from "lucide-react";
import styles from "./editor.module.css";
import { NumericFormat } from "react-number-format";
import { useBook } from "@/shared/ui/workspace";
import { groups } from "@/features/transactions/ui/model";
import { supportsExpenseLimit } from "../categories";
import { problem, requestJson } from "@/features/transactions/ui/client";

const expenseGroups = Object.entries(groups).filter(([slug]) =>
  supportsExpenseLimit(slug),
);

export function BudgetEditor() {
  const { summary, period, refresh } = useBook();
  const modal = useRef<HTMLDialogElement>(null);
  const [version, reload] = useState(0);
  const [error, fail] = useState("");
  const [pending, busy] = useState(false);
  function input(key: string, value?: number | null) {
    return (
      <span className={styles.amount}>
        <NumericFormat
          name={key}
          inputMode="decimal"
          decimalScale={2}
          thousandSeparator=","
          allowNegative={false}
          defaultValue={value ?? ""}
          placeholder="Chưa đặt"
        />
        <span aria-hidden="true">
          {summary.currency === "VND" ? "đ" : summary.currency}
        </span>
      </span>
    );
  }
  return (
    <>
      <button
        onClick={() => {
          modal.current?.toggleAttribute(
            "data-gutter",
            window.innerWidth > document.documentElement.clientWidth,
          );
          modal.current?.showModal();
        }}
      >
        Thiết lập
      </button>
      <dialog
        id="budget-dialog"
        className={styles.dialog}
        aria-labelledby="budget-title"
        onCancel={(e) => {
          if (pending) e.preventDefault();
        }}
        ref={modal}
        onClose={() => {
          reload((n) => n + 1);
          fail("");
        }}
      >
        <div className={styles.heading}>
          <span className={styles.wallet}>
            <Wallet aria-hidden="true" />
          </span>
          <h2 id="budget-title">Thiết lập ngân sách</h2>
          <button
            type="button"
            aria-label="Đóng"
            disabled={pending}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <form
          key={version}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            function read(name: string) {
              const value = String(form.get(name) ?? "").replaceAll(",", "");
              return value ? Number(value) : null;
            }
            const limits = Object.fromEntries(
              expenseGroups
                .map(([key]) => [key, read(key)] as const)
                .filter(
                  ([key, value]) => value !== (summary.limits[key] ?? null),
                ),
            );
            busy(true);
            fail("");
            try {
              await requestJson("/api/budgets", "PUT", {
                period,
                monthlyBudget: read("total"),
                limits,
              });
              modal.current?.close();
              refresh("Đã cập nhật ngân sách.");
            } catch (e) {
              fail(problem(e));
            } finally {
              busy(false);
            }
          }}
        >
          <div className={styles.scroll}>
            <fieldset disabled={pending}>
              <label className={styles.total}>
                <span>
                  Tổng ngân sách<small>Áp dụng mỗi tháng</small>
                </span>
                {input("total", summary.monthlyBudget)}
              </label>
              <h3>
                Hạn mức theo danh mục{" "}
                <span>
                  Tháng {Number(period.slice(5))}/{period.slice(0, 4)}
                </span>
              </h3>
              <p>Để trống để bỏ hạn mức của tháng này.</p>
              <div className={styles.grid}>
                {expenseGroups.map(([key, [title, Symbol]]) => (
                  <label key={key}>
                    <span className={"symbol " + key}>
                      <Symbol aria-hidden="true" />
                    </span>
                    <span>{title}</span>
                    {input(key, summary.limits[key])}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <footer className={styles.actions}>
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={() => modal.current?.close()}
            >
              Hủy
            </button>
            <button className="primary" disabled={pending}>
              {pending ? "Đang lưu…" : "Lưu ngân sách"}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
