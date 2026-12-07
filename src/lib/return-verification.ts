export type VerificationStatus = "Funcionando" | "Com defeito" | "Não testado";

export const VERIFICATION_OPTIONS: VerificationStatus[] = ["Funcionando", "Com defeito", "Não testado"];

export function isVerificationStatus(value: string | undefined): value is VerificationStatus {
  return VERIFICATION_OPTIONS.includes(value as VerificationStatus);
}

/** Cor do texto de cada status — verde/vermelho seguem os tons do protótipo em cada tema. */
export function verificationColor(status: VerificationStatus, scheme: "dark" | "light", fallback: string) {
  if (status === "Funcionando") return scheme === "dark" ? "#00b226" : "#008c26";
  if (status === "Com defeito") return scheme === "dark" ? "#e54738" : "#d13326";
  return fallback;
}
