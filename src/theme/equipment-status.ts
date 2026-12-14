import type { EquipmentStatus } from "@/lib/api";

/** Cor de cada status de equipamento: a mesma no gráfico da Home e nos badges da lista. */
export const EQUIPMENT_STATUS_COLORS: Record<EquipmentStatus, string> = {
  DISPONIVEL: "#00b226",
  EMPRESTADO: "#6f4de8",
  MANUTENCAO: "#d1891a",
  DANIFICADO: "#e54738",
  INATIVO: "#969696",
};
