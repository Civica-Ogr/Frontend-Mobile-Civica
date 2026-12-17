import { apiClient } from './apiClient';
import {
  JwtResponse,
  LoginRequest,
  ResendCodeRequest,
  Role,
  SignupRequest,
  Utilisateur,
  VerifyEmailRequest,
} from '../types';

export class CitizenOnlyRoleError extends Error {
  readonly role: Role;

  constructor(role: Role) {
    super(
      "Cette application mobile est réservée exclusivement aux comptes citoyens. Veuillez utiliser le portail Web CIVICA pour l'espace administratif."
    );
    this.name = 'CitizenOnlyRoleError';
    this.role = role;
  }
}

export function assertCitizenRole(role: Role): void {
  if (role !== 'ROLE_CITOYEN') {
    throw new CitizenOnlyRoleError(role);
  }
}

export const authService = {
  signin: async (data: LoginRequest): Promise<JwtResponse> => {
    const res = await apiClient.post<JwtResponse>('/api/auth/signin', data);
    assertCitizenRole(res.data.role);
    return res.data;
  },

  signup: async (data: SignupRequest): Promise<{ message: string }> => {
    const res = await apiClient.post<{ message: string }>('/api/auth/signup', data);
    return res.data;
  },

  verifyEmail: async (data: VerifyEmailRequest): Promise<JwtResponse> => {
    const res = await apiClient.post<JwtResponse>('/api/auth/verify-email', data);
    assertCitizenRole(res.data.role);
    return res.data;
  },

  resendCode: async (data: ResendCodeRequest): Promise<{ message: string }> => {
    const res = await apiClient.post<{ message: string }>('/api/auth/resend-code', data);
    return res.data;
  },

  getCurrentUser: async (): Promise<Utilisateur> => {
    const res = await apiClient.get<Utilisateur>('/api/auth/me');
    assertCitizenRole(res.data.role);
    return res.data;
  },
};

