/** Все предметы учебной программы (порядок = порядок карточек на экране «Учёба»). */
import type { SubjectDef } from "../types";
import { ENGLISH } from "./english";
import { TURKISH } from "./turkish";
import { CHINESE } from "./chinese";
import { MATH } from "./math";

export const SUBJECTS: SubjectDef[] = [ENGLISH, TURKISH, CHINESE, MATH];
