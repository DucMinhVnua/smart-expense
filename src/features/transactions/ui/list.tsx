"use client";
import { useState, useRef } from "react";
import { fields, requestJson, problem } from "./client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Picker, DatePicker } from "@/shared/ui/picker";
import {
  Search,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
} from "lucide-react";
import { Period, Tip, useBook } from "@/shared/ui/workspace";
import { groups, type Entry } from "./model";
import { Line, Editor, CategoryPicker } from "./entries";
export function Manual() {
  const { period, rows, add, today, cancelManual } = useBook();
  const source = useSearchParams().get("from");
  return (
    <div className="columns">
      <section className="panel">
        <Editor
          initial={{
            name: "",
            id: "",
            date: today.startsWith(period) ? today : period + "-01",
            income: false,
            amount: 0,
            group: "food",
          }}
          others={rows}
          save={(r, confirmed) =>
            add([r], {
              confirmDuplicate: confirmed,
              afterAiDiscarded: source === "discard",
              afterAiError: source === "error",
            })
          }
          cancel={cancelManual}
        />
      </section>
      <Tip />
    </div>
  );
}
export function Transactions() {
  const { today, period, loading, rows, refresh, choose, annual, setAnnual } =
    useBook();
  const [q, search] = useState(""),
    [group, filter] = useState(""),
    [type, select] = useState(""),
    [day, setDay] = useState("");
  const [current, set] = useState<Entry>(),
    [deleting, remove] = useState(false);
  const [error, fail] = useState(""),
    [pending, busy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  function open(row: Entry, del = false) {
    fail("");
    set(row);
    remove(del);
    dialog.current?.showModal();
  }
  const list = rows
    .filter(
      (r) =>
        (!day || r.date === day) &&
        (!group || r.group === group) &&
        (!type || r.income === (type === "income")) &&
        (r.name + " " + groups[r.group][0])
          .toLowerCase()
          .includes(q.toLowerCase().trim()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="stack">
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="Tìm giao dịch"
          maxLength={200}
          placeholder="Tìm giao dịch"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="filters">
        <Period onChange={() => setDay("")} />
        <CategoryPicker optional value={group} onChange={filter} />
        <Picker
          label="Thu chi"
          value={type}
          onChange={select}
          options={[
            { value: "", title: "Thu / chi", icon: <ArrowLeftRight /> },
            { value: "income", title: "Khoản thu", icon: <ArrowDownLeft /> },
            { value: "expense", title: "Khoản chi", icon: <ArrowUpRight /> },
          ]}
        />
        <DatePicker
          optional
          value={day}
          today={today}
          period={period}
          onChange={(date) => {
            setDay(date);
            if (date) {
              if (annual) setAnnual(false);
              choose(date.slice(0, 7));
            }
          }}
        />
        <Link className="primary" href="/manual">
          Nhập thủ công
        </Link>
      </div>
      <section aria-label="Danh sách giao dịch" className="panel">
        {list.map((row) => (
          <Line
            key={row.id}
            row={row}
            edit={() => open(row)}
            remove={() => open(row, true)}
          />
        ))}
        {!loading && !list.length && (
          <p role="status">Không tìm thấy giao dịch phù hợp.</p>
        )}
      </section>
      <dialog
        onClose={() => set(undefined)}
        ref={dialog}
        aria-labelledby="action"
      >
        <button
          className="close"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2 id="action">{deleting ? "Xóa giao dịch?" : "Sửa giao dịch"}</h2>
        {error && <p role="alert">{error}</p>}
        {current &&
          (deleting ? (
            <div className="stack">
              <p>{current.name}</p>
              <button
                className="primary"
                disabled={pending}
                onClick={async () => {
                  busy(true);
                  try {
                    await requestJson(
                      "/api/transactions/" + current.id,
                      "DELETE",
                    );
                    dialog.current?.close();
                    refresh("Đã xóa giao dịch.");
                  } catch (e) {
                    fail(problem(e));
                  } finally {
                    busy(false);
                  }
                }}
              >
                Xác nhận xóa
              </button>
              <button onClick={() => dialog.current?.close()}>Hủy</button>
            </div>
          ) : (
            <Editor
              key={current.id}
              initial={current}
              others={rows}
              save={async (value, confirmed) => {
                await requestJson("/api/transactions/" + value.id, "PATCH", {
                  ...fields(value),
                  confirmDuplicate: confirmed,
                });
                dialog.current?.close();
                refresh("Đã cập nhật giao dịch.");
              }}
              cancel={() => dialog.current?.close()}
            />
          ))}
      </dialog>
    </div>
  );
}
