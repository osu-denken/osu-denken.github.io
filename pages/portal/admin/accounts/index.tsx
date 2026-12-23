import type { NextPage } from "next";
import { useCallback, useEffect, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { apiJson, readIdToken, redirectToLogin } from "@lib/api";
import { hasPermission, Permission, PERMISSION_ENTRIES } from "@lib/member";

interface ManagedAccount {
  id: number;
  email: string;
  name: string;
  status: "active" | "disabled";
  permBits: number;
  createdAt: string;
}

const ASSIGNABLE = new Set<number>([
  Permission.DiscordInviteView,
  Permission.MemberView,
  Permission.BlogEdit,
  Permission.PageEdit,
  Permission.SwitchBotControl,
  Permission.PrivatePostView,
  Permission.ImageUpload,
  Permission.ImageDelete,
]);
const PERMISSIONS = PERMISSION_ENTRIES.filter(([bit]) => ASSIGNABLE.has(bit));

const AccountManagementPage: NextPage = () => {
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [permissions, setPermissions] = useState(0);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [invitePermissions, setInvitePermissions] = useState(0);
  const [inviteUrl, setInviteUrl] = useState("");
  const [message, setMessage] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPermissions, setEditPermissions] = useState(0);

  const load = useCallback(async () => {
    const data = await apiJson<{ success?: boolean; accounts?: ManagedAccount[] }>("/accounts/list", { method: "POST" });
    setAccounts(data.accounts ?? []);
  }, []);

  useEffect(() => {
    if (!readIdToken()) {
      redirectToLogin("portal/admin/accounts/");
      return;
    }
    apiJson<{ permissions?: number }>("/portal", { method: "POST" })
      .then(async data => {
        const current = data.permissions ?? 0;
        setPermissions(current);
        if (hasPermission(current, Permission.MemberManage)) await load();
      })
      .catch(error => {
        console.error("Failed to load account management:", error);
        setMessage("アカウント情報を取得できませんでした。");
      })
      .finally(() => setChecking(false));
  }, [load]);

  const toggleBit = (current: number, bit: number) => current & bit ? current & ~bit : current | bit;

  const createInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    const data = await apiJson<{ success?: boolean; token?: string; message?: string }>("/accounts/invite", {
      method: "POST",
      body: JSON.stringify({ email, name, permBits: invitePermissions }),
    }).catch(() => null);

    if (!data?.success || !data.token) {
      setMessage(data?.message ?? "招待の発行に失敗しました。");
      return;
    }

    setInviteUrl(`${window.location.origin}/register-by-code/?code=${encodeURIComponent(data.token)}`);
    setMessage("招待リンクを発行しました。対象者本人に共有してください。");
    setEmail("");
    setName("");
    await load();
  };

  const beginEdit = (account: ManagedAccount) => {
    setSelectedId(account.id);
    setEditName(account.name);
    setEditPermissions(account.permBits);
  };

  const saveEdit = async (account: ManagedAccount) => {
    const result = await apiJson<{ success?: boolean; message?: string }>("/accounts/update", {
      method: "POST",
      body: JSON.stringify({ id: account.id, name: editName, permBits: editPermissions }),
    }).catch(() => null);
    if (!result?.success) {
      setMessage(result?.message ?? "変更を保存できませんでした。");
      return;
    }
    setMessage("アカウントを更新しました。");
    setSelectedId(null);
    await load();
  };

  const toggleStatus = async (account: ManagedAccount) => {
    const result = await apiJson<{ success?: boolean; message?: string }>("/accounts/update", {
      method: "POST",
      body: JSON.stringify({ id: account.id, status: account.status === "active" ? "disabled" : "active" }),
    }).catch(() => null);
    if (!result?.success) {
      setMessage(result?.message ?? "状態を変更できませんでした。");
      return;
    }
    setMessage(account.status === "active" ? "アカウントを停止しました。" : "アカウントを再有効化しました。");
    await load();
  };

  if (checking) {
    return <div className={styles.container}><main className={styles.main}><p>読み込み中...</p></main></div>;
  }

  if (!hasPermission(permissions, Permission.MemberManage)) {
    return (
      <div className={styles.container}>
        <main className={styles.main}>
          <h1>アカウント管理</h1>
          <p className={styles.description}>この画面を開く権限がありません。</p>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <h1>アカウント管理</h1>
        <p className={styles.description}>
          部員名簿とは別に、顧問・OB・部活共用アカウントなどを管理できます。
          Firebaseに既に登録されているアカウントも、同じメールアドレス宛てに招待を発行すれば追加できます。
          招待先のメールアドレスを確認し、必要な機能だけを付与してください。
        </p>
        {message && <div className={portalStyles.notice}>{message}</div>}

        <section className={portalStyles.memberEditor}>
          <h2>アカウントを追加</h2>
          <p className={styles.description}>
            招待リンクを発行した後、既存アカウントの場合はそのアカウントでログインしてリンクを開いてください。
            新規アカウントの場合はリンクから登録できます。受諾が完了すると下の一覧に表示されます。
          </p>
          <form onSubmit={createInvite}>
            <div className={portalStyles.field}>
              <label htmlFor="account-name">氏名・表示名</label>
              <input id="account-name" type="text" className={portalStyles.portal} value={name}
                onChange={event => setName(event.target.value)} required />
            </div>
            <div className={portalStyles.field}>
              <label htmlFor="account-email">メールアドレス</label>
              <input id="account-email" type="email" className={portalStyles.portal} value={email}
                onChange={event => setEmail(event.target.value)} required />
            </div>
            <div className={portalStyles.field}>
              <label>付与する権限</label>
              <div className={portalStyles.inputGroup}>
                {PERMISSIONS.map(([bit, label]) => (
                  <label key={bit}>
                    <input type="checkbox" checked={Boolean(invitePermissions & bit)}
                      onChange={() => setInvitePermissions(value => toggleBit(value, bit))} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div className={portalStyles.editorActions}>
              <button type="submit" className={portalStyles.portal}>招待リンクを発行</button>
            </div>
          </form>
          {inviteUrl && (
            <div className={portalStyles.field}>
              <label>招待リンク（7日間有効・メールアドレス一致が必要）</label>
              <input className={portalStyles.portal} value={inviteUrl} readOnly />
              <button type="button" className={portalStyles.portal}
                onClick={() => navigator.clipboard.writeText(inviteUrl).then(() => setMessage("招待リンクをコピーしました。"))}>
                リンクをコピー
              </button>
            </div>
          )}
        </section>

        <h2>登録済みアカウント</h2>
        {accounts.length === 0 ? (
          <p className={styles.description}>発行済みアカウントはありません。</p>
        ) : (
          <div className={portalStyles.tableScroll}>
            <table>
              <thead><tr><th>氏名</th><th>メールアドレス</th><th>状態</th><th>権限</th><th></th></tr></thead>
              <tbody>
                {accounts.map(account => (
                  <tr key={account.id}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td>{account.status === "active" ? "有効" : "停止中"}</td>
                    <td>{PERMISSIONS.filter(([bit]) => account.permBits & bit).map(([, label]) => label).join("、") || "なし"}</td>
                    <td>
                      <button type="button" className={portalStyles.portal} onClick={() => beginEdit(account)}>編集</button>
                      <button type="button" className={portalStyles.portal} onClick={() => toggleStatus(account)}>
                        {account.status === "active" ? "停止" : "再有効化"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedId !== null && (
          <section className={portalStyles.memberEditor}>
            <h2>アカウントの編集</h2>
            <div className={portalStyles.field}>
              <label htmlFor="edit-account-name">氏名・表示名</label>
              <input id="edit-account-name" className={portalStyles.portal} value={editName}
                onChange={event => setEditName(event.target.value)} />
            </div>
            <div className={portalStyles.field}>
              <label>権限</label>
              <div className={portalStyles.inputGroup}>
                {PERMISSIONS.map(([bit, label]) => (
                  <label key={bit}>
                    <input type="checkbox" checked={Boolean(editPermissions & bit)}
                      onChange={() => setEditPermissions(value => toggleBit(value, bit))} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div className={portalStyles.editorActions}>
              <button type="button" className={portalStyles.portal}
                onClick={() => {
                  const account = accounts.find(item => item.id === selectedId);
                  if (account) void saveEdit(account);
                }}>保存</button>
              <button type="button" className={portalStyles.portal} onClick={() => setSelectedId(null)}>キャンセル</button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default AccountManagementPage;
