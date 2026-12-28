import type { NextPage } from "next";
import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { apiJson, readIdToken, redirectToLogin } from "@lib/api";
import { AdminMember, hasPermission, MemberStatus, Permission, PublicMember, dateLabel, roleLabel, statusLabel } from "@lib/member";
import { MemberPanel } from "@components/portal/MemberPanel";

interface ManagedAccount {
  id: number;
  email: string;
  name: string;
  status: "active" | "disabled";
  permBits: number;
  createdAt: string;
}
type Filter = "all" | "members" | "accounts" | "pending" | "disabled";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "members", label: "部員" },
  { id: "accounts", label: "外部アカウント" },
  { id: "pending", label: "承認待ち" },
  { id: "disabled", label: "停止中" },
];

const MembersPreviewPage: NextPage = () => {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [permissions, setPermissions] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<AdminMember | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const canManage = hasPermission(permissions, Permission.MemberManage);

  const load = useCallback(async () => {
    const portal = await apiJson<{ permissions?: number }>("/portal", { method: "POST" });
    const currentPermissions = portal.permissions ?? 0;
    setPermissions(currentPermissions);
    const publicMembers = await apiJson<PublicMember[]>("/portal/members", { method: "GET" });
    setMembers((publicMembers ?? []).map((member, index) => ({
      ...member,
      id: index,
      email: "",
      permBits: 0,
      approvedAt: null,
      hasAccount: false,
    })));
    if (hasPermission(currentPermissions, Permission.MemberManage)) {
      const [adminData, accountData] = await Promise.all([
        apiJson<{ members?: AdminMember[] }>("/members/list", { method: "POST" }),
        apiJson<{ accounts?: ManagedAccount[] }>("/accounts/list", { method: "POST" }),
      ]);
      setMembers(adminData.members ?? []);
      setAccounts(accountData.accounts ?? []);
    }
  }, []);

  useEffect(() => {
    if (!readIdToken()) {
      redirectToLogin("portal/members-preview/");
      return;
    }
    load()
      .catch(error => {
        console.error("Failed to load unified member preview:", error);
        setMessage("メンバー情報を取得できませんでした。権限またはAPIの応答を確認してください。");
      })
      .finally(() => setLoading(false));
  }, [load]);

  const visibleMembers = useMemo(() => members.filter(member => {
    if (filter === "pending" && member.status !== "pre-active") return false;
    if (filter === "members" || filter === "all" || filter === "pending") {
      // 続く検索条件へ
    } else return false;
    const haystack = [member.name, member.studentId, member.furigana ?? ""].join(" ").toLowerCase();
    return haystack.includes(query.toLowerCase());
  }), [members, filter, query]);

  const visibleAccounts = useMemo(() => accounts.filter(account => {
    if (filter !== "all" && filter !== "accounts" && filter !== "disabled") return false;
    if (filter === "disabled" && account.status !== "disabled") return false;
    return [account.name, account.email].join(" ").toLowerCase().includes(query.toLowerCase());
  }), [accounts, filter, query]);

  const showMembers = filter !== "accounts" && filter !== "disabled";
  const showAccounts = filter !== "members" && filter !== "pending";

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={portalStyles.pageHeader}>
          <div>
            <h1>メンバー管理（試作）</h1>
            <p className={styles.description}>既存の名簿・部員管理・アカウント管理を1画面にまとめた確認用ページです。</p>
          </div>
          <a className={portalStyles.portal} href="/portal/?tab=main">戻る</a>
        </div>

        {message && <div className={portalStyles.notice}>{message}</div>}
        {loading ? <p className={styles.description}>読み込み中...</p> : (
          <>
            <div className={portalStyles.fieldGrid} style={{ marginTop: "1.5rem", marginBottom: "1.25rem" }}>
              <div><strong>{members.length}</strong><p className={styles.description}>部員</p></div>
              {canManage && <div><strong>{accounts.length}</strong><p className={styles.description}>外部アカウント</p></div>}
              {canManage && <div><strong>{members.filter(m => m.status === "pre-active").length}</strong><p className={styles.description}>承認待ち</p></div>}
            </div>

            <div className={portalStyles.field} style={{ marginBottom: "1rem" }}>
              <label htmlFor="member-search">メンバーを検索</label>
              <input id="member-search" className={portalStyles.portal} type="text" value={query}
                placeholder="名前・学籍番号・メールアドレス" onChange={event => setQuery(event.target.value)} />
            </div>

            <div className={portalStyles.subTabBar}>
              {FILTERS.map(item => (
                <button key={item.id} type="button"
                  className={`${portalStyles.subTabButton} ${filter === item.id ? portalStyles.subActive : ""}`}
                  onClick={() => setFilter(item.id)}>{item.label}</button>
              ))}
            </div>

            {selectedMember && canManage && (
              <MemberPanel member={selectedMember} permissions={permissions}
                onChanged={() => { setSelectedMember(null); void load(); }}
                onClose={() => setSelectedMember(null)} onError={setMessage} />
            )}

            {showMembers && (
              <section>
                <h2 className={portalStyles.sectionTitle}>部員 {canManage ? "" : "名簿"}</h2>
                <div className={portalStyles.tableScroll}>
                  <table>
                    <thead><tr><th>学籍番号</th><th>氏名</th><th>役職</th><th>在籍</th><th>アカウント</th><th>入部日</th>{canManage && <th></th>}</tr></thead>
                    <tbody>
                      {visibleMembers.map(member => (
                        <tr key={member.id}>
                          <td>{member.studentId}</td>
                          <td><ruby>{member.name}<rp>（</rp><rt>{member.furigana}</rt><rp>）</rp></ruby></td>
                          <td>{roleLabel(member.roleBits)}</td>
                          <td>{statusLabel(member.status)}</td>
                          <td>{canManage ? (member.hasAccount ? "あり" : "なし") : "—"}</td>
                          <td>{dateLabel(member.joinDate)}</td>
                          {canManage && <td><button className={portalStyles.portal} type="button" onClick={() => setSelectedMember(member)}>詳細・編集</button></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {visibleMembers.length === 0 && <p className={styles.description}>該当する部員はいません。</p>}
              </section>
            )}

            {showAccounts && canManage && (
              <section style={{ marginTop: "2rem" }}>
                <h2 className={portalStyles.sectionTitle}>外部アカウント</h2>
                <div className={portalStyles.tableScroll}>
                  <table>
                    <thead><tr><th>表示名</th><th>メールアドレス</th><th>状態</th><th>付与権限</th></tr></thead>
                    <tbody>
                      {visibleAccounts.map(account => (
                        <tr key={account.id}>
                          <td>{account.name}</td><td>{account.email}</td>
                          <td>{account.status === "active" ? "有効" : "停止中"}</td>
                          <td>{account.permBits ? "個別権限あり" : "なし"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {visibleAccounts.length === 0 && <p className={styles.description}>該当する外部アカウントはいません。</p>}
              </section>
            )}
            {canManage && <p className={styles.description} style={{ marginTop: "1.5rem" }}>試作段階のため、外部アカウントの招待・編集操作はまだ接続していません。既存ページは変更していません。</p>}
          </>
        )}
      </main>
    </div>
  );
};

export default MembersPreviewPage;
