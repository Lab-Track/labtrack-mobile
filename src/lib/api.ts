import { Platform } from "react-native";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8080";

export type LoginResponse = {
  token: string;
  expiresAt: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: username, password }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Usuário ou senha inválidos.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao entrar. Tente novamente.", response.status);
  }
  return response.json();
}

export type EquipmentStatus = "DISPONIVEL" | "EMPRESTADO" | "MANUTENCAO" | "DANIFICADO" | "INATIVO";

export type Equipment = {
  id: number;
  nome: string;
  codigo: string;
  fotoUrl: string | null;
  status: EquipmentStatus;
  categoria: string | null;
  laboratorio: string | null;
  qtdDisponivel: number;
  qtdTotal: number;
  cadastradoEm: string;
};

export type Page<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
};

export async function listEquipment(
  token: string,
  params: { status?: EquipmentStatus; search?: string; page?: number; size?: number } = {},
): Promise<Page<Equipment>> {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  query.set("page", String(params.page ?? 0));
  query.set("size", String(params.size ?? 20));

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment?${query.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao carregar equipamentos. Tente novamente.", response.status);
  }
  return response.json();
}

export type Loan = {
  loanId: number;
  equipmentId: number | null;
  equipmentName: string;
  quantity: number;
  studentName: string;
  studentRegistrationNumber: string;
  professorId: number;
  professorName: string;
  technicianName: string;
  checkoutDate: string;
  expectedReturnDate: string;
  loanStatus: string;
  notes: string | null;
};

export async function listActiveLoans(token: string): Promise<Loan[]> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/loans`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao carregar empréstimos. Tente novamente.", response.status);
  }
  return response.json();
}

export async function getEquipment(token: string, id: number): Promise<Equipment> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao carregar o equipamento. Tente novamente.", response.status);
  }
  return response.json();
}

export type Professor = {
  id: number;
  name: string;
};

export async function listProfessors(token: string): Promise<Professor[]> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/professors`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao carregar professores. Tente novamente.", response.status);
  }
  return response.json();
}

const FORBIDDEN_MESSAGE = "Seu perfil não tem permissão para esta ação.";

export type ProfessorRequest = {
  name: string;
  email: string;
};

export async function createProfessor(token: string, request: ProfessorRequest): Promise<Professor> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/professors`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ nome: request.name, email: request.email }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao cadastrar o professor. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export type Project = {
  id: number;
  nome: string;
  professorId: number;
  professorResponsavel: string;
};

export type ProjectRequest = {
  name: string;
  professorId: number;
};

export async function listProjects(token: string): Promise<Project[]> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/projects`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao carregar projetos. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function getProject(token: string, id: number): Promise<Project> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/projects/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao carregar o projeto. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function createProject(token: string, request: ProjectRequest): Promise<Project> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/projects`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ nome: request.name, professorId: request.professorId }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao cadastrar o projeto. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function updateProject(token: string, id: number, request: ProjectRequest): Promise<Project> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/projects/${id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ nome: request.name, professorId: request.professorId }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao salvar o projeto. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function deleteProject(token: string, id: number): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/projects/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 403) {
    throw new ApiError(FORBIDDEN_MESSAGE, 403);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao excluir o projeto. Tente novamente."),
      response.status,
    );
  }
}

export type Student = {
  id: number;
  name: string;
  registrationNumber: string;
  email: string;
  phone: string | null;
  reliabilityRate: number | null;
  registrationDate: string;
};

/** Retorna null quando a matrícula não corresponde a nenhum aluno (não é um erro). */
export async function getStudentByRegistration(
  token: string,
  registration: string,
): Promise<Student | null> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/students/${encodeURIComponent(registration)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 404) return null;
  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao consultar aluno. Tente novamente.", response.status);
  }
  return response.json();
}

export type StudentRequest = {
  name: string;
  registrationNumber: string;
  email: string;
  phone?: string;
};

export async function createStudent(token: string, request: StudentRequest): Promise<Student> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/students`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: request.name,
        registrationNumber: request.registrationNumber,
        email: request.email,
        phone: request.phone,
      }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (response.status === 409) {
    throw new ApiError("Matrícula já cadastrada.", 409);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao cadastrar o aluno. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export type ActiveLoanItem = {
  loanItemId: number;
  equipmentId: number;
  equipmentName: string;
  checkoutPhoto: string | null;
  checkoutCondition: string | null;
  itemStatus: string;
};

export type ActiveLoan = {
  loanId: number;
  checkoutDate: string;
  expectedReturnDate: string;
  extendedDate: string | null;
  loanStatus: string;
  items?: ActiveLoanItem[];
};

export async function getStudentActiveLoans(
  token: string,
  registration: string,
): Promise<ActiveLoan[]> {
  let response: Response;
  try {
    response = await fetch(
      `${API_URL}/api/students/${encodeURIComponent(registration)}/active-loans`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 404) return [];
  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao consultar pendências do aluno. Tente novamente.", response.status);
  }
  return response.json();
}

/** Converte o caminho salvo pela API (ex.: "/uploads/...") numa URL que o app consegue exibir. */
export function resolvePhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  // A API pode salvar a URL completa com o host de quem fez o upload (ex.: http://localhost:8080/uploads/...),
  // que não funciona no celular. Para fotos servidas pela API, usa sempre o endereço configurado no app.
  const uploads = path.indexOf("/uploads/");
  if (uploads >= 0) return `${API_URL}${path.slice(uploads)}`;
  if (/^https?:\/\//.test(path)) return path;
  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.message === "string" && body.message) return body.message;
  } catch {
    // Corpo não é JSON; usa a mensagem padrão.
  }
  return fallback;
}

/** Faz upload de uma foto (URI local do expo-image-picker) e retorna a URL pública salva. */
export async function uploadPhoto(token: string, photoUri: string): Promise<string> {
  const form = new FormData();
  if (Platform.OS === "web") {
    // No navegador o expo-image-picker devolve uma URL blob:, e o FormData do DOM só aceita Blob/File.
    const blob = await (await fetch(photoUri)).blob();
    const extension = blob.type === "image/png" ? "png" : "jpg";
    form.append("foto", blob, `foto.${extension}`);
  } else {
    const filename = photoUri.split("/").pop() ?? "foto.jpg";
    const extension = filename.split(".").pop()?.toLowerCase();
    const mimeType = extension === "png" ? "image/png" : "image/jpeg";
    // @ts-expect-error RN aceita esse formato de arquivo em FormData, mas o tipo padrão do DOM não.
    form.append("foto", { uri: photoUri, name: filename, type: mimeType });
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, "Erro ao enviar a foto. Tente novamente."), response.status);
  }
  const data: { fotoUrl: string } = await response.json();
  return data.fotoUrl;
}

export type LoanItemRequest = {
  equipmentId: number;
  checkoutPhoto: string;
  checkoutCondition: string;
};

export type LoanRequest = {
  studentRegistrationNumber?: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  professorId: number;
  expectedReturnDate?: string;
  items: LoanItemRequest[];
};

export async function createLoan(token: string, request: LoanRequest): Promise<{ loanId: number }> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/loans`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        alunoMatricula: request.studentRegistrationNumber,
        alunoNome: request.studentName,
        alunoEmail: request.studentEmail,
        alunoTelefone: request.studentPhone,
        professorId: request.professorId,
        dataPrevistaDevolucao: request.expectedReturnDate,
        itens: request.items.map((item) => ({
          equipamentoId: item.equipmentId,
          fotoRetirada: item.checkoutPhoto,
          estadoRetirada: item.checkoutCondition,
        })),
      }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao registrar o empréstimo. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export type EquipmentRequest = {
  name: string;
  identificationPhoto: string;
  status: EquipmentStatus;
  laboratory: string;
  quantity: number;
};

export async function createEquipment(token: string, request: EquipmentRequest): Promise<Equipment> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: request.name,
        fotoUrl: request.identificationPhoto,
        status: request.status,
        laboratorio: request.laboratory,
        qtdTotal: request.quantity,
      }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao cadastrar o equipamento. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export type LoanReturnRequest = {
  quantity: number;
  returnCondition: string;
  returnPhoto: string;
  verificationStatus: string;
  notes?: string;
};

export type LoanReturnResponse = {
  loanId: number;
  loanStatus: string;
  remainingQuantity: number;
  returnedLoanItemIds: number[];
  returnDate: string;
  overdue: boolean;
};

export async function returnLoan(
  token: string,
  loanId: number,
  request: LoanReturnRequest,
): Promise<LoanReturnResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/loans/${loanId}/return`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        quantidade: request.quantity,
        estadoDevolucao: request.returnCondition,
        fotoDevolucao: request.returnPhoto,
        verificacaoFuncionamento: request.verificationStatus,
        observacoes: request.notes,
      }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao registrar a devolução. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export type LoanUpdateRequest = {
  professorId: number;
  expectedReturnDate: string;
  notes?: string;
};

export type LoanUpdateResponse = {
  loanId: number;
  professorId: number;
  professorName: string;
  expectedReturnDate: string;
  notes: string | null;
  loanStatus: string;
};

export async function updateLoan(
  token: string,
  loanId: number,
  request: LoanUpdateRequest,
): Promise<LoanUpdateResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/loans/${loanId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        professorId: request.professorId,
        previsaoDevolucao: request.expectedReturnDate,
        observacoes: request.notes,
      }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao salvar as alterações. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function updateEquipmentStatus(
  token: string,
  id: number,
  status: EquipmentStatus,
  reason?: string,
): Promise<Equipment> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment/${id}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status, motivo: reason }),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao alterar o status. Tente novamente."),
      response.status,
    );
  }
  return response.json();
}

export async function deleteEquipment(token: string, id: number): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError(
      await extractErrorMessage(response, "Erro ao excluir o equipamento. Tente novamente."),
      response.status,
    );
  }
}

export type EquipmentHistoryEvent = {
  loanId: number;
  eventType: "RETIRADA" | "DEVOLUCAO" | string;
  eventDate: string;
  studentName: string;
  professorName: string;
  quantity: number;
};

export async function getEquipmentHistory(
  token: string,
  id: number,
  params: { page?: number; size?: number } = {},
): Promise<Page<EquipmentHistoryEvent>> {
  const query = new URLSearchParams({
    page: String(params.page ?? 0),
    size: String(params.size ?? 100),
  });
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/equipment/${id}/history?${query.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.");
  }

  if (response.status === 401) {
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }
  if (!response.ok) {
    throw new ApiError("Erro ao carregar o histórico. Tente novamente.", response.status);
  }
  return response.json();
}
