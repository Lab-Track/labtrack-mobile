import { router } from "expo-router";

import type { Loan } from "@/lib/api";

export function formatDayMonth(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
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
