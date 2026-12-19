"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  LoaderCircle,
  TriangleAlert,
  CircleCheck,
} from "lucide-react";
import { Tip, useBook } from "@/shared/ui/workspace";
import { parsed, needsReview, maxInputLength } from "../schemas/parse";
import {
  type Entry,
  duplicate,
  groups,
} from "@/features/transactions/ui/model";
import type { Bulk } from "@/features/transactions/schemas/ledger";
import { problem } from "@/features/transactions/ui/client";
import { Editor, Line } from "@/features/transactions/ui/entries";

export function Inbox() {
  const { userId, rows, add, summary, money } = useBook();
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, loading] = useState(false),
    [error, fail] = useState("");
  const [items, set] = useState<Entry[]>([]);
  const [edit, choose] = useState("");
  const [confirmed, confirm] = useState(false);
  const request = useRef<AbortController | null>(null);
  const review = useRef<Bulk["review"]>(undefined);
  const opened = useRef(0);
  const [saving, pending] = useState(false);
  const id = useRef("");
  useEffect(() => () => request.current?.abort(), []);
  async function run() {
    if (!text.trim() || busy) return;
    const ac = new AbortController();
    request.current = ac;
    loading(true);
    fail("");
    try {
      const response = await fetch("/api/ai/parse-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: ac.signal,
      });
      const body = await response.json();
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        fail(body.error || "AI chưa phản hồi.");
        return;
      }
      const data = parsed.parse(body);
      if (!data.items.length) {
        fail("Không tìm thấy giao dịch.");
        return;
      }
      id.current = response.headers.get("X-Parse-Id") ?? "";
      review.current = {
        parseId: id.current,
        signature: response.headers.get("X-Review-Signature") ?? "",
        original: data.items,
      };
      opened.current = Date.now();
      const localDate = (iso: string) =>
        new Intl.DateTimeFormat("sv-SE", { timeZone: summary.timezone }).format(
          new Date(iso),
        );
      set(
        data.items.map((i) => ({
          id: crypto.randomUUID(),
          name: i.note,
          group: Object.hasOwn(groups, i.categorySlug)
            ? (i.categorySlug as Entry["group"])
            : "other",
          date: localDate(i.occurredAt),
          originalDate: localDate(i.occurredAt),
          occurredAt: i.occurredAt,
          income: i.type === "income",
          amount: i.amount,
          review: needsReview(i),
        })),
      );
    } catch {
      if (!ac.signal.aborted)
        fail("AI chưa phản hồi. Hãy thử lại hoặc nhập thủ công.");
    } finally {
      if (request.current === ac) loading(false);
    }
  }
  function discard(manual: boolean) {
    request.current?.abort();
    if (items.length && id.current) {
      const parseId = id.current;
      void import("@/client/analytics/parse")
        .then((m) =>
          m.discardParse(
            userId,
            parseId,
            manual ? "switch_to_manual" : "cancel",
          ),
        )
        .catch(() => {});
    }
    set([]);
    confirm(false);
    choose("");
    if (manual)
      router.push(
        items.length
          ? "/manual?from=discard"
          : error
            ? "/manual?from=error"
            : "/manual",
      );
    fail("");
  }
  const warn = items.some((i) => duplicate(i, [...rows, ...items]));
  return (
    <div className="columns">
      <fieldset className="panel stack" disabled={saving}>
        {items.length ? (
          <>
            <div className="split">
              <h2>
                {confirmed ? "Xác nhận lưu" : "Duyệt kết quả AI"} ·{" "}
                {items.length} khoản
              </h2>
              <b>
                {money(
                  items.reduce(
                    (s, r) => s + (r.income ? r.amount : -r.amount),
                    0,
                  ),
                )}
              </b>
            </div>
            {items.map((r) => (
              <div className="review" key={r.id}>
                {edit === r.id ? (
                  <Editor
                    initial={r}
                    cancel={() => choose("")}
                    save={(v) => {
                      set(items.map((i) => (i.id === r.id ? v : i)));
                      choose("");
                      confirm(false);
                    }}
                  />
                ) : (
                  <>
                    <Line row={r} edit={() => choose(r.id)} />
                    <small className={r.review ? "attention" : ""}>
                      {r.review ? "Cần xem lại · Needs Review" : "Đã nhận diện"}
                    </small>
                  </>
                )}
              </div>
            ))}
            {error && (
              <p className="warning" role="alert">
                {error}
              </p>
            )}
            {warn &&
              (confirmed ? (
                <div className="message">
                  <CircleCheck />
                  Đã xác nhận khoản mới.
                </div>
              ) : (
                <label className="warning">
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => confirm(true)}
                  />
                  Có giao dịch tương tự. Xác nhận đây là khoản mới.
                </label>
              ))}
            <button
              className="primary"
              disabled={!!edit || (warn && !confirmed)}
              onClick={async () => {
                if (!review.current || saving) return;
                pending(true);
                fail("");
                try {
                  await add(items, {
                    confirmDuplicate: confirmed,
                    review: {
                      ...review.current,
                      reviewMs: Math.max(0, Date.now() - opened.current),
                    },
                  });
                } catch (e) {
                  fail(problem(e));
                  pending(false);
                }
              }}
            >
              {saving ? "Đang lưu…" : "Lưu " + items.length + " giao dịch"}
            </button>
            <button
              onClick={() => (confirmed ? confirm(false) : discard(false))}
            >
              {confirmed ? "Quay lại" : "Hủy"}
            </button>
          </>
        ) : (
          <>
            <h2>
              <Sparkles /> Ghi thu chi bằng AI
            </h2>
            <label>
              Nhập một hoặc nhiều khoản cùng lúc.
              <textarea
                maxLength={maxInputLength}
                aria-describedby="ai-count"
                disabled={busy}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  fail("");
                }}
                placeholder="Trưa ăn bún chả 60k, Grab về nhà 42k."
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void run();
                }}
              />
            </label>
            <small id="ai-count" className="block text-right tabular-nums">
              {text.length}/{maxInputLength} ký tự
            </small>
            {busy ? (
              <div role="status" className="message">
                <LoaderCircle className="motion-safe:animate-spin" />
                Đang tách giao dịch…
              </div>
            ) : error ? (
              <div role="alert" className="warning">
                <TriangleAlert />
                {error}
              </div>
            ) : (
              <div>
                Thử một ví dụ
                <div className="chips">
                  {["Lương 18 triệu", "Cà phê 35k"].map((v) => (
                    <button key={v} onClick={() => setText(v)}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p>
              Nội dung sẽ được gửi đến Gemini khi bạn chọn phân tích. Chỉ dùng
              dữ liệu giả với Gemini miễn phí. Nhập tay nếu thông tin nhạy cảm.
            </p>
            {busy ? (
              <button
                className="secondary"
                onClick={() => request.current?.abort()}
              >
                Hủy phân tích
              </button>
            ) : (
              <button className="primary" disabled={!text.trim()} onClick={run}>
                {error ? "Thử lại" : "Phân tích bằng AI"}
              </button>
            )}
          </>
        )}
        <button className="secondary" onClick={() => discard(true)}>
          Nhập thủ công
        </button>
      </fieldset>
      <Tip />
    </div>
  );
}
