import type { SubjectDef } from "../types";
import { TR_MONTH_1 } from "./turkish-1";
import { TR_MONTH_2 } from "./turkish-2";
import { TR_MONTH_3 } from "./turkish-3";
import { mc, sp, wr } from "./h";

const ids = (ls: { id: string; kind?: string }[]) => ls.filter((l) => l.kind !== "assessment").map((l) => l.id);
const NOT_CERT = "Внутренняя проверка приложения. Не является официальным сертификатом (TYS / CEFR).";

/** Диагностика: пары заданий по темам месяца 1. Начинаем не с алфавита — он уже известен. */
const DIAG = [
  ["tr-01", mc("«Мне 15 лет»:", ["On beş yaşındayım.", "On beş yaşım var.", "Ben on beş yıl.", "On beş yaştayım."], 0, "… yaşındayım.", { skill: "vocabulary" })],
  ["tr-01", mc("«Я из Кыргызстана»:", ["Kırgızistanlıyım.", "Kırgızistan'dayım.", "Kırgızistan'ım.", "Kırgızistanım."], 0, "-lı + -yım.", { skill: "grammar" })],
  ["tr-02", mc("Biz öğrenci___.", ["-yiz", "-yız", "-siniz", "-iz"], 0, "После гласной y + iz.", { skill: "grammar" })],
  ["tr-02", mc("Sen doktor___.", ["-sun", "-sın", "-sin", "-um"], 0, "o → -sun.", { skill: "grammar" })],
  ["tr-04", mc("Множественное число «göz»:", ["gözler", "gözlar", "gözlör", "gözlür"], 0, "ö → -ler.", { skill: "grammar" })],
  ["tr-04", mc("Множественное число «kitap»:", ["kitaplar", "kitapler", "kitablar", "kitaplır"], 0, "a → -lar.", { skill: "grammar" })],
  ["tr-05", mc("«Я читаю (сейчас)»:", ["Okuyorum.", "Okurum.", "Okudum.", "Okuyacağım."], 0, "-iyor — сейчас.", { skill: "grammar" })],
  ["tr-05", mc("«Фильм начинается»:", ["Film başlıyor.", "Film başlayor.", "Film başlayıyor.", "Film başlar."], 0, "başla → başlıyor.", { skill: "grammar" })],
  ["tr-06", mc("«Я не ученик»:", ["Öğrenci değilim.", "Öğrenci yokum.", "Öğrencimiyorum.", "Öğrenci değil ben."], 0, "değil + im.", { skill: "grammar" })],
  ["tr-06", mc("«Я не понимаю»:", ["Anlamıyorum.", "Anlamayorum.", "Anlıyorum değil.", "Anlamadım değil."], 0, "anla-mı-yor-um.", { skill: "grammar" })],
  ["tr-07", mc("«Ты знаешь турецкий?»", ["Türkçe biliyor musun?", "Türkçe biliyorsun mu?", "Türkçe musun biliyor?", "Türkçe bilir misin mi?"], 0, "-yor + mu + sun.", { skill: "grammar" })],
  ["tr-07", mc("«Вы учитель?»", ["Öğretmen misiniz?", "Öğretmen mısınız?", "Öğretmensiniz mi?", "Öğretmen musunuz?"], 0, "e → mi + siniz.", { skill: "grammar" })],
  ["tr-08", mc("«Я иду в школу»:", ["Okula gidiyorum.", "Okulda gidiyorum.", "Okuldan gidiyorum.", "Okulu gidiyorum."], 0, "Направление -a.", { skill: "grammar" })],
  ["tr-08", mc("«в книге»:", ["kitapta", "kitapda", "kitabda", "kitaba"], 0, "Глухая p → -ta.", { skill: "grammar" })],
  ["tr-09", mc("Ответ остающегося на «Hoşça kal!»:", ["Güle güle!", "Hoşça kal!", "Rica ederim!", "Afiyet olsun!"], 0, "Güle güle.", { skill: "speaking" })],
  ["tr-09", mc("Ответ на «Teşekkür ederim»:", ["Rica ederim.", "Lütfen.", "Özür dilerim.", "Sağ ol."], 0, "Rica ederim.", { skill: "speaking" })],
  ["tr-10", mc("«Я сделал»:", ["Yaptım.", "Yapdım.", "Yaptim.", "Yapıyordum."], 0, "p → -tı.", { skill: "grammar" })],
  ["tr-10", mc("«Ты пришёл?»", ["Geldin mi?", "Geldi misin?", "Gel mi geldin?", "Geldin mısın?"], 0, "geldin + mi.", { skill: "grammar" })],
] as const;

export const TURKISH: SubjectDef = {
  id: "turkish",
  title: "Türkçe",
  titleRu: "Турецкий язык",
  lang: "tr",
  icon: "🇹🇷",
  color: "#F43F5E",
  gradient: ["#FB7185", "#BE123C"],
  startLevel: "A1.1",
  targetLevel: "C1",
  extraGoal: "Сравнения с кыргызским языком на каждом уроке",
  skills: ["vocabulary", "grammar", "speaking", "listening", "reading", "writing", "pronunciation"],
  levels: [
    {
      code: "A1",
      title: "A1 · Başlangıç",
      description: "12 недель: от знакомства до проверки готовности к A2. Алфавит уже известен — начинаем сразу с речи и грамматики.",
      modules: [
        { id: "tr-a1-m1", title: "Месяц 1 · Основы", description: "Знакомство, личные окончания, гармония гласных, şimdiki zaman, вопросы, падежи, прошедшее время.", lessons: TR_MONTH_1 },
        { id: "tr-a1-m2", title: "Месяц 2 · Повседневная жизнь", description: "Будущее время, притяжательность, семья, друзья, школа, работа, покупки, путешествия, аудирование.", lessons: TR_MONTH_2 },
        { id: "tr-a1-m3", title: "Месяц 3 · Навстречу A2", description: "Модальность, сравнение, союзы, желания, чтение рассказов, диалоги, проверка готовности к A2.", lessons: TR_MONTH_3 },
      ],
      goals: ["Рассказать о себе, семье, школе", "Бытовые диалоги", "Три времени и модальность", "Чтение коротких рассказов"],
    },
    {
      code: "A2",
      title: "A2 · Temel",
      description: "Следующий этап — уроки будут добавлены после проверки готовности к A2.",
      modules: [{ id: "tr-a2-m1", title: "A2 · Уверенное общение", description: "Контент в разработке.", lessons: [], planned: ["Geniş zaman (настояще-будущее)", "Условное наклонение -se", "Причастия -en, -dik", "Расширение словаря: 1500 слов", "Все падежи и времена в речи"] }],
      goals: ["Уверенное повседневное общение", "Расширение словарного запаса", "Падежи и времена"],
    },
    {
      code: "B1",
      title: "B1 · Orta",
      description: "Самостоятельная речь.",
      modules: [{ id: "tr-b1-m1", title: "B1 · Самостоятельные рассказы", description: "Контент в разработке.", lessons: [], planned: ["Самостоятельные рассказы", "Фильмы и простые книги", "Сложные предложения"] }],
      goals: ["Самостоятельные рассказы", "Понимание фильмов и простых книг", "Сложные предложения"],
    },
    {
      code: "B2",
      title: "B2 · Orta üstü",
      description: "Свободное общение.",
      modules: [{ id: "tr-b2-m1", title: "B2 · Продвинутая грамматика", description: "Контент в разработке.", lessons: [], planned: ["Продвинутая грамматика", "Обсуждение разных тем", "Свободное общение"] }],
      goals: ["Продвинутая грамматика", "Обсуждение различных тем", "Свободное общение"],
    },
    {
      code: "C1",
      title: "C1 · İleri",
      description: "Академический и профессиональный турецкий.",
      modules: [{ id: "tr-c1-m1", title: "C1 · Академический турецкий", description: "Контент в разработке.", lessons: [], planned: ["Академический и профессиональный турецкий", "Сложные тексты", "Уверенная разговорная речь"] }],
      goals: ["Академический и профессиональный турецкий", "Понимание сложных текстов", "Уверенная разговорная речь"],
    },
  ],
  assessments: [
    {
      id: "tr-diagnostic",
      subject: "turkish",
      kind: "diagnostic",
      title: "Диагностика (месяц 1)",
      description: "18 заданий по темам месяца 1. Темы, где оба задания верны, можно пропустить после мини-теста урока.",
      week: 1,
      passPct: 0,
      timeLimitSec: 15 * 60,
      items: DIAG.map(([, e]) => e),
      diagnosticMap: Object.fromEntries(DIAG.map(([l], i) => [i, l])),
      disclaimer: "Начальная письменная диагностика уже учтена: 2 из 8 ответов полностью верны, 5 — частично, 1 — неверен. Аудирование и говорение пока не проверялись.",
    },
    {
      id: "tr-listening",
      subject: "turkish",
      kind: "level_check",
      title: "Проверка аудирования",
      description: "Вопросы по услышанным фразам (голос браузера). Без турецкого голоса задания недоступны.",
      week: 12,
      passPct: 80,
      items: [
        mc("Listen: во сколько урок?", ["в 8:00", "в 8:30", "в 9:30", "в 10:00"], 1, "«Ders saat sekiz buçukta başlıyor.»", { skill: "listening", say: { text: "Ders saat sekiz buçukta başlıyor.", lang: "tr" } }),
        mc("Listen: что болит?", ["голова", "зуб", "горло", "живот"], 2, "«Boğazım ağrıyor.»", { skill: "listening", say: { text: "Dünden beri boğazım ağrıyor.", lang: "tr" } }),
        mc("Listen: куда идти?", ["прямо, потом налево", "прямо, потом направо", "назад", "направо, потом прямо"], 0, "«Düz gidin, sonra sola dönün.»", { skill: "listening", say: { text: "Düz gidin, sonra sola dönün.", lang: "tr" } }),
        mc("Listen: сколько стоит?", ["150 лир", "115 лир", "500 лир", "50 лир"], 0, "«Yüz elli lira.»", { skill: "listening", say: { text: "Bu çanta yüz elli lira.", lang: "tr" } }),
        mc("Listen: что будет делать говорящий летом?", ["работать", "поедет к бабушке", "учить английский", "останется дома"], 1, "«Yazın anneanneme gideceğim.»", { skill: "listening", say: { text: "Yazın anneanneme gideceğim.", lang: "tr" } }),
      ],
      disclaimer: NOT_CERT,
    },
    {
      id: "tr-speaking",
      subject: "turkish",
      kind: "level_check",
      title: "Проверка говорения и письма (самопроверка)",
      description: "Открытые задания. Произношение автоматически не оценивается — сравните ответ с критериями или проверьте текст в ChatGPT.",
      week: 12,
      passPct: 80,
      items: [
        sp("Расскажите о себе и своей семье (1 минута).", "tr", ["Знакомство", "Семья с притяжательными окончаниями", "Без длинных пауз"]),
        sp("Опишите, что вы делали в прошлые выходные и что будете делать в следующие.", "tr", ["Прошедшее -di", "Будущее -ecek", "Связки önce/sonra/çünkü"]),
        wr("Напишите сообщение (50–70 слов) другу из Турции: пригласите его в Кыргызстан и расскажите, что вы покажете.", ["Приветствие и прощание", "-elim / -ebilir", "Сравнение (en / daha)", "Не менее 3 союзов"], undefined, { lang: "tr" }),
      ],
      disclaimer: NOT_CERT,
    },
    {
      id: "tr-final",
      subject: "turkish",
      kind: "final",
      title: "Итоговый экзамен 12 недель",
      description: "25 заданий из мини-тестов всех уроков.",
      week: 12,
      passPct: 80,
      timeLimitSec: 30 * 60,
      fromLessons: ids([...TR_MONTH_1, ...TR_MONTH_2, ...TR_MONTH_3]),
      sample: 25,
      disclaimer: NOT_CERT,
    },
  ],
  resources: [
    { title: "Yunus Emre Enstitüsü — Türkçe öğren", url: "https://www.yee.org.tr/", note: "Официальный институт турецкого языка: курсы, экзамен TYS" },
    { title: "Türk Dil Kurumu — Sözlük", url: "https://sozluk.gov.tr/", note: "Официальный толковый словарь" },
    { title: "TRT Çocuk", url: "https://www.trtcocuk.net.tr/", note: "Простое аудио и видео на турецком" },
  ],
};
