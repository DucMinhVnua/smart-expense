import { Brand } from "@/shared/ui/brand";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { AuthButton } from "../auth-button";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentUser()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="login">
      <div className="landscape intro">
        <Brand />
        <div>
          <strong>
            Ghi chi tiêu bằng
            <br /> một câu ngắn.
          </strong>
          <p>
            Trợ lý AI tách từng khoản thu chi.
            <br />
            Bạn kiểm tra rồi lưu vào sổ.
          </p>
        </div>
      </div>
      <section className="panel stack">
        <h1>Đăng nhập</h1>
        <p>Chào mừng bạn trở lại!</p>
        {error && (
          <p role="alert" className="text-red-800">
            Đăng nhập Google chưa hoàn tất. Vui lòng thử lại.
          </p>
        )}
        <AuthButton login />
      </section>
    </main>
  );
}
