import { apiClient } from './apiClient';
import {
  BaremePaiement,
  DossierFinanceResume,
  InitierPaiementRequest,
  Paiement,
} from '../types';

export const financeService = {
  getCatalogueBaremes: async (): Promise<BaremePaiement[]> => {
    const res = await apiClient.get<BaremePaiement[]>('/api/finance/baremes');
    return res.data;
  },

  getBaremeForDemarche: async (
    demarcheCode: string,
    variante?: string,
    serviceId?: number
  ): Promise<BaremePaiement> => {
    const params: Record<string, string | number> = {};
    if (variante) params.variante = variante;
    if (serviceId !== undefined && serviceId !== null) params.serviceId = serviceId;
    const res = await apiClient.get<BaremePaiement>(
      `/api/finance/baremes/${encodeURIComponent(demarcheCode)}`,
      { params: Object.keys(params).length > 0 ? params : undefined }
    );
    return res.data;
  },

  getResumeFinancierDossier: async (numeroSuivi: string): Promise<DossierFinanceResume> => {
    const res = await apiClient.get<DossierFinanceResume>(
      `/api/finance/dossiers/${encodeURIComponent(numeroSuivi.trim())}/resume`
    );
    return res.data;
  },

  initierPaiement: async (data: InitierPaiementRequest): Promise<Paiement> => {
    const res = await apiClient.post<Paiement>('/api/finance/paiements/initier', data);
    return res.data;
  },

  getMesPaiements: async (): Promise<Paiement[]> => {
    const res = await apiClient.get<Paiement[]>('/api/finance/mes-paiements');
    return res.data;
  },

  getMesPaiementsDisponibles: async (demarcheCode?: string): Promise<Paiement[]> => {
    const params = demarcheCode ? { demarcheCode } : undefined;
    const res = await apiClient.get<Paiement[]>(
      '/api/finance/pre-paiements/disponibles',
      { params }
    );
    return res.data;
  },
};

