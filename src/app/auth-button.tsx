"use client";
import { createAuthClient } from "better-auth/react";
import { useState } from "react";
const client = createAuthClient();
export function AuthButton({ login = false }: { login?: boolean }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function handleClick() {
    setPending(true);
    setFailed(false);
    try {
      if (login) {
        const result = await client.signIn.social({
          provider: "google",
          callbackURL: "/",
          errorCallbackURL: "/login?error=oauth",
        });
        if (result.error || !result.data?.url) throw new Error();
      } else {
        const result = await client.signOut();
        if (result.error) throw new Error();
        window.location.replace("/login");
      }
    } catch {
      setFailed(true);
      setPending(false);
    }
  }
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={handleClick}
        className="primary"
      >
        {pending
          ? "Đang xử lý…"
          : login
            ? "Đăng nhập bằng Google"
            : "Đăng xuất"}
      </button>
      {failed && (
        <p role="alert" className="text-red-800">
          Không thể {login ? "đăng nhập" : "đăng xuất"}. Vui lòng thử lại.
        </p>
      )}
    </>
  );
}
