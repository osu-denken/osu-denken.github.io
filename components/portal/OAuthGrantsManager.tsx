import { useCallback, useEffect, useState } from "react";
import { apiJson } from "@lib/api";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";

interface Grant {
  clientId: string;
  appName: string;
  appStatus: string;
  firebaseUid: string;
  email: string;
  studentId: string;
  scopes: string[];
  grantedAt: string;
  revokedAt: string | null;
}

export const OAuthGrantsManager = ({ setMsg }: { setMsg: (message: string) => void }) => {
  const [grants, setGrants] = useState<Grant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRevoked, setShowRevoked] = useState(true);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiJson<{ success?: boolean; grants?: Grant[] }>("/v1/oauth/apps/grants", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (!data.success) throw new Error("load failed");
      setGrants(data.grants ?? []);
    } catch (error) {
      console.error("Failed to load OAuth grants:", error);
      setMsg("OAuth連携情報の取得に失敗しました。");
    } finally {
      setLoading(false);
    }
  }, [setMsg]);

  useEffect(() => { void load(); }, [load]);

  const revoke = async (grant: Grant) => {
    if (!window.confirm(`「${grant.appName}」と「${grant.email}」の連携を解除しますか？関連するトークンも失効します。`)) return;
    try {
      const data = await apiJson<{ success?: boolean }>("/v1/oauth/apps/revoke-grant", {
        method: "POST",
        body: JSON.stringify({ clientId: grant.clientId, firebaseUid: grant.firebaseUid }),
      });
      if (!data.success) throw new Error("revoke failed");
      setMsg("OAuth連携を解除しました。");
      await load();
    } catch (error) {
      console.error("Failed to revoke OAuth grant:", error);
      setMsg("OAuth連携の解除に失敗しました。");
    }
  };

  const normalizedFilter = filter.trim().toLowerCase();
  const visible = grants.filter(grant =>
    (showRevoked || !grant.revokedAt) &&
    (!normalizedFilter || [grant.appName, grant.email, grant.studentId, grant.clientId]
      .some(value => value.toLowerCase().includes(normalizedFilter)))
  );

  return (
    <section style={{ marginTop: "2rem" }}>
      <h2>OAuth連携ユーザー・許可一覧</h2>
      <p className={styles.description}>OAuthアプリごとのユーザー許可（oauth_grants）を確認できます。解除すると対象ユーザーの認可コード・アクセストークン・リフレッシュトークンも失効します。</p>
      <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap", alignItems: "center", margin: "1rem 0" }}>
        <input className={portalStyles.portal} value={filter} onChange={e => setFilter(e.target.value)} placeholder="アプリ名・メール・学籍番号で検索" />
        <label style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
          <input type="checkbox" checked={showRevoked} onChange={e => setShowRevoked(e.target.checked)} />
          解除済みも表示
        </label>
        <button className={portalStyles.portal} type="button" onClick={() => void load()} disabled={loading}>再読み込み</button>
      </div>
      {loading ? <p className={styles.description}>読み込み中…</p> : visible.length === 0 ? (
        <p className={styles.description}>該当するOAuth連携はありません。</p>
      ) : visible.map(grant => (
        <article key={grant.clientId + grant.firebaseUid} style={{ border: "1px solid var(--border-color, #8886)", borderRadius: "10px", padding: "1rem", marginBottom: "0.8rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
            <strong>{grant.appName}</strong>
            <span>{grant.revokedAt ? "解除済み" : "有効"} · {grant.appStatus === "active" ? "アプリ有効" : "アプリ無効"}</span>
          </div>
          <p style={{ margin: "0.6rem 0 0.2rem" }}>{grant.email}</p>
          <p className={styles.description}>学籍番号: {grant.studentId || "登録なし"}</p>
          <p className={styles.description}>Client ID: <code>{grant.clientId}</code></p>
          <p className={styles.description}>Firebase UID: <code>{grant.firebaseUid}</code></p>
          <p className={styles.description}>許可スコープ: {grant.scopes.join(", ") || "なし"}</p>
          <p className={styles.description}>連携日時: {new Date(grant.grantedAt).toLocaleString("ja-JP")}</p>
          {grant.revokedAt && <p className={styles.description}>解除日時: {new Date(grant.revokedAt).toLocaleString("ja-JP")}</p>}
          {!grant.revokedAt && grant.appStatus === "active" && (
            <button className={portalStyles.portal} type="button" onClick={() => void revoke(grant)}>このユーザーの連携を解除</button>
          )}
        </article>
      ))}
      <p className={styles.description}>最大500件を表示します。</p>
    </section>
  );
};
