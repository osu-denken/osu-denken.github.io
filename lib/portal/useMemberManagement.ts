import { useCallback, useState } from "react";
import { apiJson } from "@lib/api";
import { hasPermission, Permission } from "@lib/member";
import type { AdminMember, PublicMember } from "@lib/member";
import type {
  CreateMemberInput, InviteAccountInput, ManagedAccount, PendingInvite
} from "@lib/portal/member-management";

interface PortalResponse { permissions?: number; }
interface MembersResponse { members?: AdminMember[]; message?: string; success?: boolean; }
interface AccountsResponse { accounts?: ManagedAccount[]; invites?: PendingInvite[]; message?: string; success?: boolean; }
interface ApiResult { success?: boolean; message?: string; }

const requireSuccess = (result: ApiResult, fallback: string): void => {
  if (!result.success) throw new Error(result.message || fallback);
};

export const useMemberManagement = () => {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [permissions, setPermissions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const canManage = hasPermission(permissions, Permission.MemberManage);

  const reload = useCallback(async () => {
    const portal = await apiJson<PortalResponse>("/portal", { method: "POST" });
    const nextPermissions = portal.permissions ?? 0;

    if (hasPermission(nextPermissions, Permission.MemberManage)) {
      const [memberData, accountData] = await Promise.all([
        apiJson<MembersResponse>("/members/list", { method: "POST" }),
        apiJson<AccountsResponse>("/accounts/list", { method: "POST" }),
      ]);
      if (!memberData.success) throw new Error(memberData.message || "部員名簿を取得できませんでした。");
      if (!accountData.success) throw new Error(accountData.message || "外部アカウントを取得できませんでした。");
      setMembers(memberData.members ?? []);
      setAccounts(accountData.accounts ?? []);
      setPendingInvites(accountData.invites ?? []);
    } else {
      const publicMembers = await apiJson<PublicMember[]>("/portal/members", { method: "GET" });
      setMembers((publicMembers ?? []).map((member, index) => ({
        ...member, id: index, email: "", permBits: 0, approvedAt: null, hasAccount: false,
      })));
      setAccounts([]);
      setPendingInvites([]);
    }
    setPermissions(nextPermissions);
  }, []);

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    setBusy(true);
    try { return await action(); }
    finally { setBusy(false); }
  }, []);

  const createMember = useCallback((input: CreateMemberInput) => run(async () => {
    const result = await apiJson<ApiResult & { id?: number }>("/members/create", {
      method: "POST", body: JSON.stringify(input),
    });
    requireSuccess(result, "部員を追加できませんでした。");
    await reload();
  }), [reload, run]);

  const inviteAccount = useCallback((input: InviteAccountInput) => run(async () => {
    const result = await apiJson<ApiResult & { token?: string }>("/accounts/invite", {
      method: "POST", body: JSON.stringify(input),
    });
    requireSuccess(result, "招待リンクを発行できませんでした。");
    if (!result.token) throw new Error("招待リンクがAPIから返されませんでした。");
    return result.token;
  }), [run]);

  const updateAccount = useCallback((input: { id: number; name: string; permBits: number }) => run(async () => {
    const result = await apiJson<ApiResult>("/accounts/update", {
      method: "POST", body: JSON.stringify(input),
    });
    requireSuccess(result, "外部アカウントを更新できませんでした。");
    await reload();
  }), [reload, run]);

  const setAccountStatus = useCallback((account: ManagedAccount, status: "active" | "disabled") => run(async () => {
    const result = await apiJson<ApiResult>("/accounts/update", {
      method: "POST", body: JSON.stringify({ id: account.id, status }),
    });
    requireSuccess(result, "アカウントの状態を変更できませんでした。");
    await reload();
  }), [reload, run]);

  const cancelInvite = useCallback((id: number) => run(async () => {
    const result = await apiJson<ApiResult>("/accounts/cancel-invite", {
      method: "POST", body: JSON.stringify({ id }),
    });
    requireSuccess(result, "招待を取り消せませんでした。");
    await reload();
  }), [reload, run]);

  return {
    members, accounts, pendingInvites, permissions, canManage, loading, busy, setLoading,
    reload, createMember, inviteAccount, updateAccount, setAccountStatus, cancelInvite,
  };
};
