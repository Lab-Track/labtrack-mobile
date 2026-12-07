import { Modal, Pressable, StyleSheet, Text } from "react-native";

import type { Loan } from "@/lib/api";
import { formatDayMonth, isOverdue } from "@/lib/loans";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

/**
 * Escolha de qual empréstimo devolver quando o mesmo equipamento está em mais de um empréstimo
 * ativo. Não existe no protótipo — segue o visual dos outros modais do app.
 */
export function LoanPickerModal({
  equipmentName,
  loans,
  onSelect,
  onClose,
}: {
  equipmentName: string | null;
  loans: Loan[];
  onSelect: (loan: Loan) => void;
  onClose: () => void;
}) {
  const { scheme, colors } = useTheme();
  const isDark = scheme === "dark";

  return (
    <Modal visible={!!equipmentName} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: isDark ? "#171a30" : colors.card }]}>
          <Text style={[styles.title, { color: colors.title }]}>Qual empréstimo devolver?</Text>
          <Text style={[styles.body, { color: colors.subtitle }]} numberOfLines={1}>
            {equipmentName}
          </Text>
          {loans.map((loan) => {
            const overdue = isOverdue(loan);
            return (
              <Pressable
                key={loan.loanId}
                style={[styles.option, { borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.1)" }]}
                onPress={() => onSelect(loan)}
                accessibilityRole="button"
              >
                <Text style={[styles.optionTitle, { color: colors.title }]} numberOfLines={1}>
                  {loan.studentName} · {loan.studentRegistrationNumber}
                </Text>
                <Text
                  style={[styles.optionSubtitle, { color: overdue ? "#e54738" : colors.subtitle }]}
                  numberOfLines={1}
                >
                  {loan.quantity} {loan.quantity === 1 ? "unidade" : "unidades"} ·{" "}
                  {overdue ? "atrasado" : `vence ${formatDayMonth(loan.expectedReturnDate)}`}
                </Text>
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 20,
    padding: 22,
    gap: 10,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginBottom: 4,
  },
  option: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 2,
  },
  optionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
  },
  optionSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
  },
});
