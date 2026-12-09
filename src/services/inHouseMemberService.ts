// src/services/inHouseMemberService.ts
//
// ADMIN — manage every Agent and Sub-Agent (/api/inhouse-members).
// (This replaces InHouseCreateMemberService.ts, whose name only mentioned
// "create" although it also lists, reads and updates.)
import { createMemberApi } from "@/services/memberApi";

export type {
  CreateMemberInput,
  InHouseMember,
  InHouseMemberRole,
} from "@/types/inhouseMember";

export const inHouseMemberService = createMemberApi("/inhouse-members");