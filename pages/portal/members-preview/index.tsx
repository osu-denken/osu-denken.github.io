import type { NextPage } from "next";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { apiJson, readIdToken, redirectToLogin } from "@lib/api";
import {
  AdminMember, hasPermission, Permission, PublicMember,
  PERMISSION_ENTRIES, dateLabel, roleLabel, statusLabel
} from "@lib/member";
import { MemberPanel } from "@components/portal/MemberPanel";

interface ManagedAccount {
  id: number; email: string; name: string; status: "active" | "disabled";
  permBits: number; createdAt: string;
}
type Filter = "all" | "members" | "accounts" | "pending" | "disabled";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "すべて" }, { id: "members", label: "部員" },
  { id: "accounts", label: "外部アカウント" }, { id: "pending", label: "承認待ち" },
  { id: "disabled", label: "停止中" },
];
const ASSIGNABLE = new Set<number>([
  Permission.DiscordInviteView, Permission.MemberView, Permission.BlogEdit,
  Permission.PageEdit, Permission.SwitchBotControl, Permission.PrivatePostView,
  Permission.ImageUpload, Permission.ImageDelete,
]);
const ACCOUNT_PERMISSIONS = PERMISSION_ENTRIES.filter(([bit]) => ASSIGNABLE.has(bit));
const toggleBit = (current: number, bit: number) => current & bit ? current & ~bit : current | bit;

const MembersPreviewPage: NextPage = () => {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [permissions, setPermissions] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<AdminMember | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<ManagedAccount | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showNewMember, setShowNewMember] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [memberName, setMemberName] = useState("");
  const [furigana, setFurigana] = useState("");
  const [joinDate, setJoinDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountName, setAccountName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [invitePermissions, setInvitePermissions] = useState(0);
  const [inviteUrl, setInviteUrl] = useState("");
  const [editAccountName, setEditAccountName] = useState("");
  const [editAccountPermissions, setEditAccountPermissions] = useState(0);

  const canManage = hasPermission(permissions, Permission.MemberManage);
  const load = useCallback(async () => {
    const portal = await apiJson<{ permissions?: number }>("/portal", { method: "POST" });
    const current = portal.permissions ?? 0;
    setPermissions(current);
    if (hasPermission(current, Permission.MemberManage)) {
      const [memberData, accountData] = await Promise.all([
        apiJson<{ members?: AdminMember[] }>("/members/list", { method: "POST" }),
        apiJson<{ accounts?: ManagedAccount[] }>("/accounts/list", { method: "POST" }),
      ]);
      setMembers(memberData.members ?? []);
      setAccounts(accountData.accounts ?? []);
    } else {
      const publicMembers = await apiJson<PublicMember[]>("/portal/members", { method: "GET" });
      setMembers((publicMembers ?? []).map((member, index) => ({
        ...member, id: index, email: "", permBits: 0, approvedAt: null, hasAccount: false,
      })));
    }
  }, []);

  useEffect(() => {
    if (!readIdToken()) { redirectToLogin("portal/members-preview/"); return; }
    load().catch(error => {
      console.error("Failed to load unified member preview:", error);
      setMessage("メンバー情報を取得できませんでした。権限またはAPIの応答を確認してください。");
    }).finally(() => setLoading(false));
  }, [load]);

  const visibleMembers = useMemo(() => members.filter(member => {
    if (filter === "pending" && member.status !== "pre-active") return false;
    if (filter === "accounts" || filter === "disabled") return false;
    return [member.name, member.studentId, member.furigana ?? "", member.email]
      .join(" ").toLowerCase().includes(query.toLowerCase());
  }), [members, filter, query]);
  const visibleAccounts = useMemo(() => accounts.filter(account => {
    if (filter !== "all" && filter !== "accounts" && filter !== "disabled") return false;
    if (filter === "disabled" && account.status !== "disabled") return false;
    return [account.name, account.email].join(" ").toLowerCase().includes(query.toLowerCase());
  }), [accounts, filter, query]);
  const showMembers = filter !== "accounts" && filter !== "disabled";
  const showAccounts = filter !== "members" && filter !== "pending";

  const createMember = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const result = await apiJson<{ success?: boolean; message?: string }>("/members/create", {
        method: "POST", body: JSON.stringify({ studentId, name: memberName, furigana, joinDate }),
      });
      if (!result.success) throw new Error(result.message ?? "部員を追加できませんでした。");
      setMessage("部員を追加しました。");
      setStudentId(""); setMemberName(""); setFurigana("");
      setShowNewMember(false); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "部員の追加に失敗しました。"); }
    finally { setBusy(false); }
  };

  const createInvite = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage(""); setInviteUrl("");
    try {
      const result = await apiJson<{ success?: boolean; token?: string; message?: string }>("/accounts/invite", {
        method: "POST", body: JSON.stringify({ email: accountEmail, name: accountName, permBits: invitePermissions }),
      });
      if (!result.success || !result.token) throw new Error(result.message ?? "招待の発行に失敗しました。");
      setInviteUrl(`${window.location.origin}/register-by-code/?code=${encodeURIComponent(result.token)}`);
      setMessage("招待リンクを発行しました。対象者本人に共有してください。");
      setAccountName(""); setAccountEmail(""); setInvitePermissions(0); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "招待の発行に失敗しました。"); }
    finally { setBusy(false); }
  };

  const beginAccountEdit = (account: ManagedAccount) => {
    setSelectedAccount(account); setEditAccountName(account.name); setEditAccountPermissions(account.permBits);
  };
  const saveAccount = async () => {
    if (!selectedAccount) return;
    setBusy(true);
    try {
      const result = await apiJson<{ success?: boolean; message?: string }>("/accounts/update", {
        method: "POST", body: JSON.stringify({ id: selectedAccount.id, name: editAccountName, permBits: editAccountPermissions }),
      });
      if (!result.success) throw new Error(result.message ?? "変更を保存できませんでした。");
      setMessage("外部アカウントを更新しました。"); setSelectedAccount(null); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "更新に失敗しました。"); }
    finally { setBusy(false); }
  };
  const toggleAccount = async (account: ManagedAccount) => {
    const action = account.status === "active" ? "停止" : "再有効化";
    if (!window.confirm(`${account.name} のアカウントを${action}しますか？`)) return;
    setBusy(true);
    try {
      const result = await apiJson<{ success?: boolean; message?: string }>("/accounts/update", {
        method: "POST", body: JSON.stringify({ id: account.id, status: account.status === "active" ? "disabled" : "active" }),
      });
      if (!result.success) throw new Error(result.message ?? "状態を変更できませんでした。");
      setMessage(`アカウントを${action}しました。`); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "状態変更に失敗しました。"); }
    finally { setBusy(false); }
  };

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={portalStyles.pageHeader}>
          <div><h1>メンバー管理（試作）</h1><p className={styles.description}>部員名簿と外部アカウントをまとめて管理します。</p></div>
          <Link className={portalStyles.portal} href="/portal/?tab=main">戻る</Link>
        </div>
        {message && <div className={portalStyles.notice}>{message}</div>}
        {loading ? <p className={styles.description}>読み込み中...</p> : <>
          <div className={portalStyles.fieldGrid} style={{ marginTop: "1.5rem", marginBottom: "1.25rem" }}>
            <div><strong>{members.length}</strong><p className={styles.description}>部員・名簿</p></div>
            {canManage && <div><strong>{accounts.length}</strong><p className={styles.description}>外部アカウント</p></div>}
            {canManage && <div><strong>{members.filter(m => m.status === "pre-active").length}</strong><p className={styles.description}>承認待ち</p></div>}
          </div>
          <div className={portalStyles.field} style={{ marginBottom: "1rem" }}>
            <label htmlFor="member-search">メンバーを検索</label>
            <input id="member-search" className={portalStyles.portal} type="search" value={query}
              placeholder="名前・学籍番号・メールアドレス" onChange={event => setQuery(event.target.value)} />
          </div>
          <div className={portalStyles.subTabBar}>
            {FILTERS.map(item => <button key={item.id} type="button"
              className={`${portalStyles.subTabButton} ${filter === item.id ? portalStyles.subActive : ""}`}
              onClick={() => { setFilter(item.id); setSelectedMember(null); setSelectedAccount(null); }}>{item.label}</button>)}
          </div>

          {canManage && showMembers && <div className={portalStyles.editorActions} style={{ margin: "1rem 0" }}>
            <button type="button" className={portalStyles.portal} onClick={() => setShowNewMember(v => !v)}>
              {showNewMember ? "追加フォームを閉じる" : "＋ 部員を追加"}
            </button>
          </div>}
          {showNewMember && canManage && <section className={portalStyles.memberEditor}>
            <h2>新規部員の追加</h2>
            <p className={styles.description}>学籍番号から大学メールアドレスを自動的に決定し、在籍中の一般部員として登録します。アカウント連携は本人の初回ログイン時に行われます。</p>
            <form onSubmit={createMember}>
              <div className={portalStyles.fieldGrid}>
                <div className={portalStyles.field}><label htmlFor="new-student-id">学籍番号</label><input id="new-student-id" className={portalStyles.portal} value={studentId} onChange={e => setStudentId(e.target.value)} placeholder="s99x999" required /></div>
                <div className={portalStyles.field}><label htmlFor="new-member-name">氏名</label><input id="new-member-name" className={portalStyles.portal} value={memberName} onChange={e => setMemberName(e.target.value)} required /></div>
                <div className={portalStyles.field}><label htmlFor="new-member-kana">ふりがな</label><input id="new-member-kana" className={portalStyles.portal} value={furigana} onChange={e => setFurigana(e.target.value)} /></div>
                <div className={portalStyles.field}><label htmlFor="new-member-date">入部日</label><input id="new-member-date" type="date" className={portalStyles.portal} value={joinDate} onChange={e => setJoinDate(e.target.value)} /></div>
              </div>
              <div className={portalStyles.editorActions}><button type="submit" className={portalStyles.portal} disabled={busy}>追加する</button></div>
            </form>
          </section>}

          {selectedMember && canManage && <MemberPanel member={selectedMember} permissions={permissions}
            onChanged={() => { setSelectedMember(null); void load(); }} onClose={() => setSelectedMember(null)} onError={setMessage} />}

          {showMembers && <section>
            <h2 className={portalStyles.sectionTitle}>部員名簿</h2>
            <div className={portalStyles.tableScroll}><table>
              <thead><tr><th>学籍番号</th><th>氏名</th><th>役職</th><th>在籍</th><th>アカウント</th><th>入部日</th>{canManage && <th>操作</th>}</tr></thead>
              <tbody>{visibleMembers.map(member => <tr key={member.id}>
                <td>{member.studentId}</td><td><ruby>{member.name}<rp>（</rp><rt>{member.furigana}</rt><rp>）</rp></ruby></td>
                <td>{roleLabel(member.roleBits)}</td><td>{statusLabel(member.status)}</td>
                <td>{canManage ? (member.hasAccount ? "連携済み" : "未連携") : "—"}</td><td>{dateLabel(member.joinDate)}</td>
                {canManage && <td><button className={portalStyles.portal} type="button" onClick={() => setSelectedMember(member)}>詳細・編集</button></td>}
              </tr>)}</tbody>
            </table></div>
            {visibleMembers.length === 0 && <p className={styles.description}>該当する部員はいません。</p>}
          </section>}

          {showAccounts && canManage && <section style={{ marginTop: "2rem" }}>
            <div className={portalStyles.pageHeader}><h2 className={portalStyles.sectionTitle}>外部アカウント</h2></div>
            {filter === "all" || filter === "accounts" ? <section className={portalStyles.memberEditor}>
              <h3>外部アカウントを招待</h3>
              <p className={styles.description}>顧問・OB・共用アカウントなど、部員名簿に属さないアカウントを招待します。</p>
              <form onSubmit={createInvite}>
                <div className={portalStyles.fieldGrid}>
                  <div className={portalStyles.field}><label htmlFor="account-name">氏名・表示名</label><input id="account-name" className={portalStyles.portal} value={accountName} onChange={e => setAccountName(e.target.value)} required /></div>
                  <div className={portalStyles.field}><label htmlFor="account-email">メールアドレス</label><input id="account-email" type="email" className={portalStyles.portal} value={accountEmail} onChange={e => setAccountEmail(e.target.value)} required /></div>
                </div>
                <div className={portalStyles.field}><label>付与する権限</label><div className={portalStyles.inputGroup}>
                  {ACCOUNT_PERMISSIONS.map(([bit, label]) => <label key={bit}><input type="checkbox" checked={Boolean(invitePermissions & bit)} onChange={() => setInvitePermissions(v => toggleBit(v, bit))} />{label}</label>)}
                </div></div>
                <div className={portalStyles.editorActions}><button type="submit" className={portalStyles.portal} disabled={busy}>招待リンクを発行</button></div>
              </form>
              {inviteUrl && <div className={portalStyles.field}><label>招待リンク（7日間有効・メールアドレス一致が必要）</label><input className={portalStyles.portal} value={inviteUrl} readOnly /><button type="button" className={portalStyles.portal} onClick={() => navigator.clipboard.writeText(inviteUrl).then(() => setMessage("招待リンクをコピーしました。"))}>リンクをコピー</button></div>}
            </section> : null}
            <div className={portalStyles.tableScroll}><table>
              <thead><tr><th>表示名</th><th>メールアドレス</th><th>状態</th><th>付与権限</th><th>操作</th></tr></thead>
              <tbody>{visibleAccounts.map(account => <tr key={account.id}>
                <td>{account.name}</td><td>{account.email}</td><td>{account.status === "active" ? "有効" : "停止中"}</td>
                <td>{ACCOUNT_PERMISSIONS.filter(([bit]) => account.permBits & bit).map(([, label]) => label).join("、") || "なし"}</td>
                <td><button type="button" className={portalStyles.portal} disabled={busy} onClick={() => beginAccountEdit(account)}>編集</button>{" "}
                  <button type="button" className={portalStyles.portal} disabled={busy} onClick={() => void toggleAccount(account)}>{account.status === "active" ? "停止" : "再有効化"}</button></td>
              </tr>)}</tbody>
            </table></div>
            {visibleAccounts.length === 0 && <p className={styles.description}>該当する外部アカウントはいません。</p>}
          </section>}

          {selectedAccount && <section className={portalStyles.memberEditor} style={{ marginTop: "1.5rem" }}>
            <h3>外部アカウントの編集：{selectedAccount.email}</h3>
            <div className={portalStyles.field}><label htmlFor="edit-account-name">氏名・表示名</label><input id="edit-account-name" className={portalStyles.portal} value={editAccountName} onChange={e => setEditAccountName(e.target.value)} /></div>
            <div className={portalStyles.field}><label>権限</label><div className={portalStyles.inputGroup}>
              {ACCOUNT_PERMISSIONS.map(([bit, label]) => <label key={bit}><input type="checkbox" checked={Boolean(editAccountPermissions & bit)} onChange={() => setEditAccountPermissions(v => toggleBit(v, bit))} />{label}</label>)}
            </div></div>
            <div className={portalStyles.editorActions}><button type="button" className={portalStyles.portal} disabled={busy} onClick={() => void saveAccount()}>保存</button><button type="button" className={portalStyles.portal} onClick={() => setSelectedAccount(null)}>キャンセル</button></div>
          </section>}
        </>}
      </main>
    </div>
  );
};
export default MembersPreviewPage;
