import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata = {
  title: "登录",
};

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-[#111214]">
        <span className="text-sm text-white/30">加载中...</span>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
