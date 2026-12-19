import { Picker, DatePicker } from "@/shared/ui/picker";
import { Pencil, Trash2, LayoutGrid } from "lucide-react";
import { useBook } from "@/shared/ui/workspace";
import { problem } from "./client";
import { useState } from "react";
import { NumericFormat } from "react-number-format";
import { type Entry, type Group, groups, duplicate } from "./model";
export function Icon({ group }: { group: Group }) {
  const Symbol = groups[group][1];
  return (
    <span className={"symbol " + group}>
      <Symbol />
    </span>
  );
}
export function CategoryPicker({
  value,
  onChange,
  optional = false,
}: {
  value: string;
  onChange: (slug: string) => void;
  optional?: boolean;
}) {
  const options = Object.entries(groups).map(([slug, [title]]) => ({
    value: slug,
    title,
    icon: <Icon group={slug as Group} />,
  }));
  return (
    <Picker
      wide
      label="Danh mục"
      value={value}
      options={
        optional
          ? [{ value: "", title: "Danh mục", icon: <LayoutGrid /> }, ...options]
          : options
      }
      onChange={onChange}
    />
  );
}
export function Line({
  row,
  edit,
  remove,
}: {
  row: Entry;
  edit?: () => void;
  remove?: () => void;
}) {
  const { money } = useBook();
  return (
    <div className="line">
      <Icon group={row.group} />
      <div className="label">
        {row.name || groups[row.group][0]}
        <small>
          {groups[row.group][0]} · {row.date.split("-").reverse().join("/")}
        </small>
      </div>
      <strong className={row.income ? "positive" : ""}>
        {row.income ? "+" : "−"}
        {money(row.amount)}
      </strong>
      {edit && (
        <button aria-label={"Sửa " + row.name} onClick={edit}>
          <Pencil />
        </button>
      )}
      {remove && (
        <button
          className="danger"
          aria-label={"Xóa " + row.name}
          onClick={remove}
        >
          <Trash2 />
        </button>
      )}
    </div>
  );
}
export function Editor({
  initial,
  save,
  cancel,
  others = [],
}: {
  initial: Entry;
  save: (r: Entry, confirmed: boolean) => void | Promise<void>;
  cancel: () => void;
  others?: Entry[];
}) {
  const { summary, today } = useBook();
  const [pending, busy] = useState(false),
    [error, fail] = useState("");
  const [row, set] = useState(initial);
  const [ok, confirm] = useState(false);
  function change(p: Partial<Entry>) {
    confirm(false);
    set({ ...row, ...p });
  }
  const warn = duplicate(row, others);
  return (
    <form
      className="stack editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || row.amount <= 0 || (warn && !ok)) return;
        busy(true);
        fail("");
        try {
          await save({ ...row, review: false }, ok);
        } catch (e) {
          fail(problem(e));
        } finally {
          busy(false);
        }
      }}
    >
      <fieldset className="stack" disabled={pending}>
        <div className="switch">
          {[false, true].map((v) => (
            <button
              type="button"
              key={String(v)}
              aria-pressed={row.income === v}
              onClick={() => change({ income: v })}
            >
              {v ? "Khoản thu" : "Khoản chi"}
            </button>
          ))}
        </div>
        <label>
          Số tiền ({summary.currency})
          <NumericFormat
            inputMode="decimal"
            thousandSeparator=","
            decimalSeparator="."
            decimalScale={2}
            allowNegative={false}
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= Number.MAX_SAFE_INTEGER
            }
            required
            defaultValue={initial.amount || ""}
            onValueChange={({ floatValue }) =>
              change({ amount: floatValue ?? 0 })
            }
          />
        </label>
        <div className="picker-field">
          Danh mục
          <CategoryPicker
            value={row.group}
            onChange={(group) => change({ group: group as Group })}
          />
        </div>
        <div className="picker-field">
          Ngày giao dịch
          <DatePicker
            today={today}
            value={row.date}
            onChange={(date) => change({ date })}
          />
        </div>
        <label>
          Ghi chú
          <input
            maxLength={500}
            value={row.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
        {warn && (
          <label className="warning">
            <input
              type="checkbox"
              checked={ok}
              onChange={(e) => confirm(e.target.checked)}
            />{" "}
            Có khoản tương tự. Xác nhận đây là khoản riêng.
          </label>
        )}
        <button className="primary" disabled={row.amount <= 0 || (warn && !ok)}>
          {pending ? "Đang lưu…" : initial.id ? "Cập nhật" : "Lưu giao dịch"}
        </button>
        <button type="button" onClick={cancel}>
          Hủy
        </button>
      </fieldset>
    </form>
  );
}
