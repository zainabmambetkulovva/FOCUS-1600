/**
 * Конфигурации тестов. Администратор может изменить любую из них в админ-панели без изменения кода
 * (изменённые записи seed больше не перезаписывает).
 *
 * ВАЖНО о параметрах экзамена: официальный сайт ЦООМО (testing.kg) из среды разработки был недоступен,
 * поэтому структура пробных экзаменов взята из открытых вторичных источников и помечена verified: false.
 * Перед использованием как «официальной» её нужно сверить с брошюрой ЦООМО текущего года и отметить
 * «подтверждено» в админ-панели. Параметры ОРТ-2027 на момент подготовки не публиковались.
 */
import type { OrtTestDef } from "../types";

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${String(i + 1).padStart(2, "0")}`);

const UNVERIFIED_MAIN =
  "Структура по открытым вторичным источникам (ortprep.kg, today.kg, 2025–2026): математика 60 заданий / 90 мин, аналогии 30 / 30 мин, чтение 30 / 60 мин, грамматика 30 / 35 мин. Официальная брошюра ЦООМО не проверена. Это НЕ подтверждённые параметры ОРТ-2027.";
const UNVERIFIED_SUBJECT =
  "Число заданий и время — по странице testing.kg о предметных тестах прошлых лет (цитируется в открытых источниках). Не сверено с брошюрой текущего года; НЕ является подтверждёнными параметрами 2027 года.";
const FOCUS_STRUCTURE = "Структура FOCUS 1600: официальные параметры этого теста не найдены. Число заданий и время выбраны для тренировки.";

const base = { descriptionRu: "", descriptionKy: "", passPct: 0, verified: false, year: null, sourceNote: "", published: true } as const;

export const DIAGNOSTIC: OrtTestDef = {
  ...base,
  id: "diag-main",
  kind: "diagnostic",
  subjectId: null,
  titleRu: "Диагностика FOCUS: 60 заданий",
  titleKy: "FOCUS диагностикасы: 60 тапшырма",
  descriptionRu:
    "Авторская диагностика FOCUS 1600, не официальный тест ЦООМО. 60 заданий разной сложности: математика 15, аналогии и логика 10, чтение 10, грамматика 10, государственный язык 15. По результату строится индивидуальный маршрут.",
  descriptionKy:
    "FOCUS 1600 авторлук диагностикасы, ЦООМОнун расмий тести эмес. Ар кандай татаалдыктагы 60 тапшырма: математика 15, аналогиялар жана логика 10, окуу 10, грамматика 10, мамлекеттик тил 15. Жыйынтыгы боюнча жеке маршрут түзүлөт.",
  minutes: 90,
  sourceNote: "Авторская диагностика FOCUS 1600",
  sortOrder: 0,
  parts: [
    { titleRu: "Математика", titleKy: "Математика", sectionId: "main-math", questionIds: range("dm-", 15), count: 15, minutes: null },
    { titleRu: "Аналогии и логика", titleKy: "Аналогиялар жана логика", sectionId: "main-analogies", questionIds: [...range("da-ru-", 10), ...range("da-ky-", 10)], count: 10, minutes: null },
    { titleRu: "Чтение и понимание", titleKy: "Окуу жана түшүнүү", sectionId: "main-reading", questionIds: [...range("dr-ru-", 10), ...range("dr-ky-", 10)], count: 10, minutes: null },
    { titleRu: "Практическая грамматика", titleKy: "Практикалык грамматика", sectionId: "main-grammar", questionIds: [...range("dg-ru-", 10), ...range("dg-ky-", 10)], count: 10, minutes: null },
    { titleRu: "Государственный язык", titleKy: "Мамлекеттик тил", subjectId: "state", questionIds: range("dsl-", 15), count: 15, minutes: null },
  ],
};

const SUBJECTS: { id: string; ru: string; ky: string; mock: { count: number; minutes: number; note: string } }[] = [
  { id: "s-math", ru: "Математика", ky: "Математика", mock: { count: 40, minutes: 80, note: UNVERIFIED_SUBJECT } },
  { id: "s-bio", ru: "Биология", ky: "Биология", mock: { count: 40, minutes: 60, note: UNVERIFIED_SUBJECT } },
  { id: "s-chem", ru: "Химия", ky: "Химия", mock: { count: 40, minutes: 80, note: UNVERIFIED_SUBJECT } },
  { id: "s-phys", ru: "Физика", ky: "Физика", mock: { count: 40, minutes: 80, note: UNVERIFIED_SUBJECT } },
  { id: "s-hist", ru: "История", ky: "Тарых", mock: { count: 40, minutes: 60, note: FOCUS_STRUCTURE } },
  { id: "s-eng", ru: "Английский язык", ky: "Англис тили", mock: { count: 50, minutes: 60, note: UNVERIFIED_SUBJECT } },
  { id: "s-kyrlit", ru: "Кыргызский язык и литература", ky: "Кыргыз тили жана адабияты", mock: { count: 40, minutes: 60, note: FOCUS_STRUCTURE } },
  { id: "s-rulit", ru: "Русский язык и литература", ky: "Орус тили жана адабияты", mock: { count: 40, minutes: 60, note: FOCUS_STRUCTURE } },
];

const subjectTests: OrtTestDef[] = SUBJECTS.flatMap((s, i) => [
  {
    ...base,
    id: `mini-${s.id}`,
    kind: "mini_diagnostic" as const,
    subjectId: s.id,
    titleRu: `Мини-диагностика: ${s.ru}`,
    titleKy: `Мини-диагностика: ${s.ky}`,
    descriptionRu: "Короткая авторская проверка FOCUS по разным темам предмета, чтобы определить стартовый уровень.",
    descriptionKy: "Сабактын ар кайсы темалары боюнча кыска FOCUS текшерүүсү — баштапкы деңгээлди аныктоо үчүн.",
    minutes: 15,
    sourceNote: "Авторская мини-диагностика FOCUS 1600",
    sortOrder: 10 + i,
    parts: [{ titleRu: s.ru, titleKy: s.ky, subjectId: s.id, count: 8, minutes: null }],
  },
  {
    ...base,
    id: `subj-${s.id}`,
    kind: "subject" as const,
    subjectId: s.id,
    titleRu: `Тренировочный тест: ${s.ru}`,
    titleKy: `Машыгуу тести: ${s.ky}`,
    descriptionRu: "Задания по всем темам предмета из банка FOCUS. Если банк меньше 20 заданий, тест будет короче.",
    descriptionKy: "FOCUS банкынан сабактын бардык темалары боюнча тапшырмалар. Банкта 20дан аз болсо, тест кыскараак болот.",
    minutes: 40,
    sourceNote: "Структура FOCUS 1600",
    sortOrder: 30 + i,
    parts: [{ titleRu: s.ru, titleKy: s.ky, subjectId: s.id, count: 20, minutes: null }],
  },
  {
    ...base,
    id: `mock-${s.id}`,
    kind: "mock_subject" as const,
    subjectId: s.id,
    titleRu: `Пробный предметный тест: ${s.ru}`,
    titleKy: `Сыноо предметтик тести: ${s.ky}`,
    descriptionRu: `${s.mock.count} заданий, ${s.mock.minutes} мин. Параметры не подтверждены официально — см. примечание об источнике.`,
    descriptionKy: `${s.mock.count} тапшырма, ${s.mock.minutes} мүн. Параметрлер расмий ырасталган эмес — булак жөнүндөгү эскертүүнү караңыз.`,
    minutes: s.mock.minutes,
    sourceNote: s.mock.note,
    sortOrder: 50 + i,
    parts: [{ titleRu: s.ru, titleKy: s.ky, subjectId: s.id, count: s.mock.count, minutes: null }],
  },
]);

export const ORT_TESTS: OrtTestDef[] = [
  DIAGNOSTIC,
  {
    ...base,
    id: "mock-main",
    kind: "mock_main",
    subjectId: "main",
    titleRu: "Пробный основной тест",
    titleKy: "Негизги тесттин сыноосу",
    descriptionRu: "Полный пробный основной тест: 4 раздела подряд. Структура не подтверждена официально — см. примечание об источнике.",
    descriptionKy: "Толук сыноо негизги тести: 4 бөлүм катары менен. Түзүлүшү расмий ырасталган эмес — булак жөнүндөгү эскертүүнү караңыз.",
    minutes: 215,
    year: 2026,
    sourceNote: UNVERIFIED_MAIN,
    sortOrder: 1,
    parts: [
      { titleRu: "Математика", titleKy: "Математика", sectionId: "main-math", count: 60, minutes: 90 },
      { titleRu: "Аналогии и дополнение предложений", titleKy: "Аналогиялар жана сүйлөмдөрдү толуктоо", sectionId: "main-analogies", count: 30, minutes: 30 },
      { titleRu: "Чтение и понимание", titleKy: "Окуу жана түшүнүү", sectionId: "main-reading", count: 30, minutes: 60 },
      { titleRu: "Практическая грамматика", titleKy: "Практикалык грамматика", sectionId: "main-grammar", count: 30, minutes: 35 },
    ],
  },
  {
    ...base,
    id: "mock-state",
    kind: "mock_state",
    subjectId: "state",
    titleRu: "Тренировочный тест по государственному языку",
    titleKy: "Мамлекеттик тил боюнча машыгуу тести",
    descriptionRu: "Отдельный тест по кыргызскому языку. Время 60 мин указано в открытых источниках; официальное число заданий не найдено — 30 заданий выбрано FOCUS для тренировки.",
    descriptionKy: "Кыргыз тили боюнча өзүнчө тест. 60 мүнөт ачык булактарда көрсөтүлгөн; расмий тапшырмалардын саны табылган жок — машыгуу үчүн FOCUS 30 тапшырма тандады.",
    minutes: 60,
    year: 2026,
    sourceNote: "Время — по открытым вторичным источникам; число заданий — выбор FOCUS 1600, не официальный параметр.",
    sortOrder: 2,
    parts: [{ titleRu: "Мамлекеттик тил", titleKy: "Мамлекеттик тил", subjectId: "state", count: 30, minutes: null }],
  },
  ...subjectTests,
];

/** Тесты по теме и разделу создаются автоматически (виртуальные), если администратор не задал свои. */
export const TOPIC_TEST = { count: 5, minutes: 10, minPool: 3 };
export const SECTION_TEST = { count: 10, minutes: 20, minPool: 5 };
