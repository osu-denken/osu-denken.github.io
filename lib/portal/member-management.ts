import { Permission, PERMISSION_ENTRIES } from "@lib/member";

export interface ManagedAccount {
  id: number;
  email: string;
  name: string;
  status: "active" | "disabled";
  permBits: number;
  createdAt: string;
}

export interface PendingInvite {
  id: number;
  email: string;
  name: string;
  permBits: number;
  createdAt: string;
  expiresAt: string;
}

export interface CreateMemberInput {
  studentId: string;
  name: string;
  furigana: string;
  joinDate: string;
}

export interface InviteAccountInput {
  name: string;
  email: string;
  permBits: number;
}

export const ACCOUNT_PERMISSION_OPTIONS = PERMISSION_ENTRIES.filter(([bit]) => new Set<number>([
  Permission.DiscordInviteView,
  Permission.MemberView,
  Permission.BlogEdit,
  Permission.PageEdit,
  Permission.SwitchBotControl,
  Permission.PrivatePostView,
  Permission.ImageUpload,
  Permission.ImageDelete,
]).has(bit));

export const togglePermission = (current: number, bit: number): number =>
  current & bit ? current & ~bit : current | bit;

export const accountPermissionLabel = (permBits: number): string =>
  ACCOUNT_PERMISSION_OPTIONS
    .filter(([bit]) => permBits & bit)
    .map(([, label]) => label)
    .join("、") || "なし";
