import { router } from "expo-router";

import type { Loan } from "@/lib/api";

export function formatDayMonth(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatDDMMYYYY(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

export function parseDDMMYYYY(text: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day, 23, 59, 59);
  if (date.getDate() !== day || date.getMonth() !== month - 1 || date.getFullYear() !== year) {
    return null;
  }
  return date;
}

/**
 * Insere as barras automaticamente enquanto o técnico digita num teclado numérico (que não tem
 * "/"), sem deixar ele digitar as próprias barras. Sempre reconstrói a partir só dos dígitos, o
 * que também faz o backspace remover um dígito de cada vez, do jeito esperado.
 */
export function maskDateInput(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  return [day, month, year].filter(Boolean).join("/");
}

export function isOverdue(loan: Loan): boolean {
  return new Date(loan.expectedReturnDate).getTime() < Date.now();
}

/** Dias inteiros de atraso (0 se ainda está no prazo). */
export function daysOverdue(loan: Loan): number {
  const diff = Date.now() - new Date(loan.expectedReturnDate).getTime();
  return diff > 0 ? Math.floor(diff / 86_400_000) : 0;
}

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Agrupa os empréstimos ativos pelo nome do equipamento — a listagem de empréstimos não traz o
 * equipmentId, então o cruzamento é por nome. Cada lista vem do prazo mais antigo para o mais novo.
 */
export function groupLoansByEquipmentName(loans: Loan[]): Map<string, Loan[]> {
  const map = new Map<string, Loan[]>();
  for (const loan of loans) {
    if (!loan.equipmentName) continue;
    const key = nameKey(loan.equipmentName);
    map.set(key, [...(map.get(key) ?? []), loan]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => new Date(a.expectedReturnDate).getTime() - new Date(b.expectedReturnDate).getTime());
  }
  return map;
}

export function loansForEquipment(loansByName: Map<string, Loan[]>, equipmentName: string): Loan[] {
  return loansByName.get(nameKey(equipmentName)) ?? [];
}

/** Abre a tela 9 (Foto de devolução) para o empréstimo informado. */
export function startReturn(loan: Loan, equipmentName: string) {
  router.push({
    pathname: "/foto-devolucao",
    params: {
      loanId: String(loan.loanId),
      equipmentName,
      studentName: loan.studentName,
      studentRegistration: loan.studentRegistrationNumber,
      loanQuantity: String(loan.quantity),
      expectedReturnDate: loan.expectedReturnDate,
    },
  });
}
