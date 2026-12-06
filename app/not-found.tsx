import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70dvh] flex flex-col items-center justify-center p-8 text-center">
      <div className="text-[48px] font-bold text-gradient">404</div>
      <p className="text-muted mt-2">Такой страницы нет.</p>
      <Link href="/" className="mt-6 h-11 px-5 rounded-2xl bg-accent text-white font-semibold inline-flex items-center">
        На главную
      </Link>
    </div>
  );
}
