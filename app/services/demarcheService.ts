import { apiClient } from './apiClient';
import {
  CircuitEvaluationResult,
  Demarche,
  ServiceAdministratif,
} from '../types';

export const demarcheService = {
  getDemarches: async (): Promise<Demarche[]> => {
    const res = await apiClient.get<Demarche[]>('/api/demarches');
    return res.data;
  },

  getDemarcheByCode: async (code: string): Promise<Demarche> => {
    const res = await apiClient.get<Demarche>(`/api/demarches/${encodeURIComponent(code)}`);
    return res.data;
  },

  getServices: async (): Promise<ServiceAdministratif[]> => {
    try {
      const res = await apiClient.get<ServiceAdministratif[]>('/api/organisations/services');
      return res.data;
    } catch {
      return [];
    }
  },

  evaluerCircuitActeNaissance: async (
    joursDepuisNaissance: number,
    naissanceCameroun: boolean
  ): Promise<CircuitEvaluationResult> => {
    const res = await apiClient.get<CircuitEvaluationResult>('/api/demarches/evaluer-circuit', {
      params: { joursDepuisNaissance, naissanceCameroun },
    });
    return res.data;
  },
};

