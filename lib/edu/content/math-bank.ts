/** Банк задач по математике (школа 9 класс + SAT Math). Заполняется в math-bank-data. */
import type { Exercise } from "../types";

export interface BankItem {
  id: string;
  ex: Exercise;
  module: string;
  sat: boolean;
  school: boolean;
}

export const MATH_BANK: BankItem[] = [];
