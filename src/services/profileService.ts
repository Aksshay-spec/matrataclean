// frontend/src/services/profileService.ts
import { api } from "@/lib/api";

export type ProfileRole = "ADMIN" | "AGENT" | "SUB_AGENT" | "CENTER";

export type Profile = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: ProfileRole;
  // NEVER the real hash — just whether one exists, so the UI can render
  // a masked password field without ever seeing the value.
  hasPassword: boolean;
  address: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type UpdateProfilePayload = {
  phoneNumber?: string;
  // Leave empty/omit to keep the current password unchanged.
  password?: string;
  address?: string;
  state?: string;
  city?: string;
};

export const profileService = {
  async getMyProfile(): Promise<Profile> {
    const response = await api.get("/profile/me");
    return response.data.data;
  },

  async updateMyProfile(payload: UpdateProfilePayload): Promise<Profile> {
    const response = await api.patch("/profile/me", payload);
    return response.data.data;
  },
};