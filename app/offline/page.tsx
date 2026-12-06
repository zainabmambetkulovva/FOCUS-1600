export const metadata = { title: "Нет подключения — FOCUS 1600" };

/** Статическая офлайн-страница: отдаётся Service Worker, если нужной страницы нет в кеше. */
export default function OfflinePage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-8 text-center">
      <div className="h-16 w-16 rounded-[20px] bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center text-white font-black text-[22px] mb-5">F</div>
      <h1 className="text-[22px] font-bold">Нет подключения</h1>
      <p className="text-muted text-[15px] mt-2 max-w-[300px]">
        Эта страница ещё не сохранена для офлайн-режима. Основные разделы работают без интернета — вернитесь на главный экран.
      </p>
      {/* Полная перезагрузка намеренно: без сети клиентская навигация невозможна */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-6 h-11 px-5 rounded-2xl bg-accent text-white font-semibold inline-flex items-center">
        На главную
      </a>
    </div>
  );
}
