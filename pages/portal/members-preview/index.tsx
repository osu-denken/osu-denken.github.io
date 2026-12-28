import type { NextPage } from "next";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { readIdToken, redirectToLogin } from "@lib/api";
import type { AdminMember } from "@lib/member";
import type { ManagedAccount } from "@lib/portal/member-management";
import { useMemberManagement } from "@lib/portal/useMemberManagement";
import { MemberPanel } from "@components/portal/MemberPanel";
import { AccountEditor } from "@components/portal/members/AccountEditor";
import { AccountInviteForm } from "@components/portal/members/AccountInviteForm";
import { AccountsTable } from "@components/portal/members/AccountsTable";
import { PendingInvitesTable } from "@components/portal/members/PendingInvitesTable";
import { MemberCreateForm } from "@components/portal/members/MemberCreateForm";
import { MembersTable } from "@components/portal/members/MembersTable";

type Filter = "all" | "members" | "accounts" | "pending" | "active" | "graduated" | "withdrawn" | "rejected" | "disabled";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "members", label: "部員" },
  { id: "accounts", label: "外部アカウント" },
  { id: "pending", label: "承認待ち" },
  { id: "active", label: "在籍" },
  { id: "graduated", label: "卒業" },
  { id: "withdrawn", label: "退部" },
  { id: "rejected", label: "却下" },
  { id: "disabled", label: "停止アカウント" },
];

const MembersPreviewPage: NextPage = () => {
  const {
    members, accounts, pendingInvites, permissions, canManage, loading, busy, setLoading,
    reload, createMember, inviteAccount, updateAccount, setAccountStatus, cancelInvite,
  } = useMemberManagement();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<AdminMember | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<ManagedAccount | null>(null);
  const [showNewMember, setShowNewMember] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!readIdToken()) {
      redirectToLogin("portal/members-preview/");
      return;
    }
    reload()
      .catch(error => {
        console.error("Failed to load member management:", error);
        setMessage(error instanceof Error ? error.message : "メンバー情報を取得できませんでした。");
      })
      .finally(() => setLoading(false));
  }, [reload, setLoading]);

  const visibleFilters = canManage ? FILTERS : [{ id: "all" as Filter, label: "名簿" }];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleMembers = useMemo(() => members.filter(member => {
    if (filter === "accounts" || filter === "disabled") return false;
    if (filter === "pending" && member.status !== "pre-active") return false;
    if (filter === "members" && (member.status === "pre-active" || member.status === "rejected")) return false;
    if ((filter === "active" || filter === "graduated" || filter === "withdrawn" || filter === "rejected") &&
        member.status !== filter) return false;
    return [member.name, member.studentId, member.furigana ?? "", member.email]
      .join(" ").toLocaleLowerCase().includes(normalizedQuery);
  }), [members, filter, normalizedQuery]);

  const visibleAccounts = useMemo(() => accounts.filter(account => {
    if (filter !== "all" && filter !== "accounts" && filter !== "disabled") return false;
    if (filter === "disabled" && account.status !== "disabled") return false;
    return [account.name, account.email].join(" ").toLocaleLowerCase().includes(normalizedQuery);
  }), [accounts, filter, normalizedQuery]);

  const showMembers = filter !== "accounts" && filter !== "disabled";
  const showAccounts = canManage && (filter === "all" || filter === "accounts" || filter === "disabled");

  const handleCreateMember = async (input: {
    studentId: string; name: string; furigana: string; joinDate: string;
  }): Promise<boolean> => {
    try {
      const result = await createMember(input);
      setShowNewMember(false);
      setSelectedMember(null);
      setMessage(result.refreshed
        ? "部員を追加しました。"
        : "部員を追加しました。一覧を更新できなかったため、ページを再読み込みしてください。");
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "部員を追加できませんでした。");
      return false;
    }
  };

  const handleInvite = async (input: { name: string; email: string; permBits: number }): Promise<boolean> => {
    try {
      const result = await inviteAccount(input);
      setInviteUrl(`${window.location.origin}/register-by-code/?code=${encodeURIComponent(result.token)}`);
      setShowInviteForm(true);
      setMessage(result.refreshed
        ? "招待リンクを発行しました。対象者本人に共有してください。"
        : "招待リンクを発行しました。一覧を更新できなかったため、ページを再読み込みしてください。");
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "招待リンクを発行できませんでした。");
      return false;
    }
  };

  const handleAccountSave = async (input: { id: number; name: string; permBits: number }) => {
    try {
      const result = await updateAccount(input);
      setSelectedAccount(null);
      setMessage(result.refreshed
        ? "外部アカウントを更新しました。"
        : "外部アカウントを更新しました。一覧を更新できなかったため、ページを再読み込みしてください。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "外部アカウントを更新できませんでした。");
    }
  };

  const handleCancelInvite = async (invite: { id: number; name: string; email: string }) => {
    if (!window.confirm(`${invite.name}（${invite.email}）への招待を取り消しますか？`)) return;
    try {
      const result = await cancelInvite(invite.id);
      setInviteUrl("");
      setMessage(result.refreshed
        ? "招待を取り消しました。"
        : "招待を取り消しました。一覧を更新できなかったため、ページを再読み込みしてください。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "招待を取り消せませんでした。");
    }
  };

  const handleAccountStatus = async (account: ManagedAccount) => {
    const nextStatus = account.status === "active" ? "disabled" : "active";
    const action = nextStatus === "disabled" ? "停止" : "再有効化";
    if (!window.confirm(`${account.name}（${account.email}）を${action}しますか？`)) return;
    try {
      const result = await setAccountStatus(account, nextStatus);
      setMessage(result.refreshed
        ? `外部アカウントを${action}しました。`
        : `外部アカウントを${action}しました。一覧を更新できなかったため、ページを再読み込みしてください。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "アカウントの状態を変更できませんでした。");
    }
  };

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={portalStyles.pageHeader}>
          <div>
            <h1>{loading ? "メンバー" : canManage ? "メンバー管理（試作）" : "構成員名簿"}</h1>
            <p className={styles.description}>
              {canManage
                ? "部員名簿と外部アカウントをまとめて管理します。"
                : "部員の構成や在籍状況を確認できます。"}
            </p>
          </div>
          <Link className={portalStyles.portal} href="/portal/?tab=main">戻る</Link>
        </div>

        {message && <div className={portalStyles.notice} role="status">{message}</div>}

        {loading ? <p className={styles.description}>読み込み中...</p> : <>
          <div className={portalStyles.fieldGrid} style={{ margin: "1.5rem 0 1.25rem" }}>
            <div><strong>{members.length}</strong><p className={styles.description}>部員</p></div>
            {canManage && <>
              <div><strong>{accounts.length}</strong><p className={styles.description}>外部アカウント</p></div>
              <div><strong>{pendingInvites.length}</strong><p className={styles.description}>招待中</p></div>
              <div><strong>{members.filter(member => member.status === "pre-active").length}</strong><p className={styles.description}>承認待ち</p></div>
            </>}
          </div>

          <div className={portalStyles.field} style={{ marginBottom: "1rem" }}>
            <label htmlFor="member-search">メンバーを検索</label>
            <input id="member-search" type="search" className={portalStyles.portal} value={query}
              placeholder="名前・学籍番号・メールアドレス" onChange={event => setQuery(event.target.value)} />
          </div>

          <div className={portalStyles.subTabBar}>
            {visibleFilters.map(item => (
              <button key={item.id} type="button"
                className={`${portalStyles.subTabButton} ${filter === item.id ? portalStyles.subActive : ""}`}
                onClick={() => {
                  setFilter(item.id);
                  setSelectedMember(null);
                  setSelectedAccount(null);
                  setShowNewMember(false);
                }}>{item.label}</button>
            ))}
          </div>

          {canManage && showMembers && <div className={portalStyles.editorActions} style={{ margin: "1rem 0" }}>
            <button type="button" className={portalStyles.portal} onClick={() => setShowNewMember(value => !value)}>
              {showNewMember ? "追加フォームを閉じる" : "＋ 部員を追加"}
            </button>
          </div>}

          {showNewMember && canManage && <MemberCreateForm
            busy={busy}
            onSubmit={handleCreateMember}
            onCancel={() => setShowNewMember(false)} />}

          {selectedMember && canManage && <MemberPanel
            member={selectedMember}
            permissions={permissions}
            onChanged={() => {
              setSelectedMember(null);
              void reload().catch(error => setMessage(error instanceof Error ? error.message : "再読み込みに失敗しました。"));
            }}
            onClose={() => setSelectedMember(null)}
            onError={setMessage} />}

          {showMembers && <MembersTable
            members={visibleMembers}
            canManage={canManage}
            onSelect={setSelectedMember} />}

          {showAccounts && <>
            {(filter === "all" || filter === "accounts") && <div className={portalStyles.editorActions} style={{ marginTop: "1.5rem" }}>
              <button type="button" className={portalStyles.portal} onClick={() => setShowInviteForm(value => !value)}>
                {showInviteForm ? "招待フォームを閉じる" : "＋ 外部アカウントを招待"}
              </button>
            </div>}
            {showInviteForm && (filter === "all" || filter === "accounts") ? <section style={{ marginTop: "1rem" }}>
              <AccountInviteForm
                busy={busy}
                inviteUrl={inviteUrl}
                onSubmit={handleInvite}
                onCopyInvite={() => {
                  navigator.clipboard.writeText(inviteUrl)
                    .then(() => setMessage("招待リンクをコピーしました。"))
                    .catch(() => setMessage("リンクをコピーできませんでした。"));
                }} />
            </section> : null}

            {(filter === "all" || filter === "accounts") &&
              <PendingInvitesTable invites={pendingInvites} busy={busy} onCancel={handleCancelInvite} />}

            <div style={{ marginTop: "2rem" }}>
              <AccountsTable
                accounts={visibleAccounts}
                busy={busy}
                onEdit={setSelectedAccount}
                onToggleStatus={account => void handleAccountStatus(account)} />
            </div>
            {selectedAccount && <div style={{ marginTop: "1.5rem" }}>
              <AccountEditor
                account={selectedAccount}
                busy={busy}
                onSave={handleAccountSave}
                onCancel={() => setSelectedAccount(null)} />
            </div>}
          </>}
        </>}
      </main>
    </div>
  );
};

export default MembersPreviewPage;
