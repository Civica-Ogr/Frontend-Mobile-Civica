import axios, { AxiosInstance } from 'axios';
import { getActiveApiBaseUrl } from '../config/apiConfig';
import { storage } from '../utils/storage';
import type {
  AiSuggestionDto,
  AuditCompletudeDto,
  CivicaIaChatRequest,
  CivicaIaChatResponse,
  IaStatusDto,
  PrecheckCompletudeRequest,
  ReformulateRejectionRequest,
  ReformulateRejectionResponse,
} from '../types';

function createMobileIaClient(): AxiosInstance {
  const client = axios.create({
    timeout: 15000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use(async (config) => {
    config.baseURL = getActiveApiBaseUrl();
    const token = await storage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  return client;
}

const mobileIaClient = createMobileIaClient();

export const mobileIaApi = {
  getStatus: async (): Promise<IaStatusDto> => {
    const res = await mobileIaClient.get<IaStatusDto>('/api/ia/status');
    return res.data;
  },

  chat: async (request: CivicaIaChatRequest): Promise<CivicaIaChatResponse> => {
    const res = await mobileIaClient.post<CivicaIaChatResponse>('/api/ia/chat', request);
    return res.data;
  },

  precheckCompletude: async (request: PrecheckCompletudeRequest): Promise<AuditCompletudeDto> => {
    const res = await mobileIaClient.post<AuditCompletudeDto>('/api/ia/precheck-completude', request);
    return res.data;
  },

  auditerDossier: async (numeroSuivi: string): Promise<AuditCompletudeDto> => {
    const res = await mobileIaClient.get<AuditCompletudeDto>(
      `/api/ia/dossiers/${encodeURIComponent(numeroSuivi)}/audit`
    );
    return res.data;
  },

  reformulerRejet: async (
    numeroSuivi: string,
    request?: ReformulateRejectionRequest
  ): Promise<ReformulateRejectionResponse> => {
    const res = await mobileIaClient.post<ReformulateRejectionResponse>(
      `/api/ia/dossiers/${encodeURIComponent(numeroSuivi)}/reformuler-rejet`,
      request ?? {}
    );
    return res.data;
  },

  getRecentSuggestions: async (): Promise<AiSuggestionDto[]> => {
    const res = await mobileIaClient.get<AiSuggestionDto[]>('/api/ia/suggestions');
    return res.data;
  },

  recordFeedback: async (id: number, accepted: boolean): Promise<AiSuggestionDto> => {
    const res = await mobileIaClient.post<AiSuggestionDto>(`/api/ia/suggestions/${id}/feedback`, {
      accepted,
    });
    return res.data;
  },
};

