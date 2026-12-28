import { useCallback, useEffect, useState } from "react";
import { apiJson } from "@lib/api";
import styles from "@styles/OAuthApps.module.css";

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
  const [showRevoked, setShowRevoked] = useState(false);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiJson<{ success?: boolean; grants?: Grant[] }>("/v1/oauth/apps/grants", {
        method: "POST", body: JSON.stringify({}),
      });
      if (!data.success) throw new Error("load failed");
      setGrants(data.grants ?? []);
    } catch (error) {
      console.error("Failed to load OAuth grants:", error);
      setMsg("OAuth連携情報を取得できませんでした。");
    } finally {
      setLoading(false);
    }
  }, [setMsg]);

  useEffect(() => { void load(); }, [load]);

  const revoke = async (grant: Grant) => {
    if (!window.confirm(`「${grant.appName}」と「${grant.email}」の連携を解除しますか？関連するトークンも失効します。`)) return;
    try {
      const data = await apiJson<{ success?: boolean }>("/v1/oauth/apps/revoke-grant", {
        method: "POST", body: JSON.stringify({ clientId: grant.clientId, firebaseUid: grant.firebaseUid }),
      });
      if (!data.success) throw new Error("revoke failed");
      setMsg("OAuth連携を解除しました。");
      await load();
    } catch (error) {
      console.error("Failed to revoke OAuth grant:", error);
      setMsg("OAuth連携を解除できませんでした。");
    }
  };

  const normalizedFilter = filter.trim().toLowerCase();
  const visible = grants.filter(grant =>
    (showRevoked || !grant.revokedAt) &&
    (!normalizedFilter || [grant.appName, grant.email, grant.studentId, grant.clientId]
      .some(value => value.toLowerCase().includes(normalizedFilter)))
  );

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>ユーザーの連携状況</h2>
          <p>どのユーザーが、どのアプリにアクセスを許可しているか確認できます。</p>
        </div>
        <button className={styles.secondaryButton} type="button" onClick={() => void load()} disabled={loading}>再読み込み</button>
      </div>
      <div className={styles.grantTools}>
        <input className={styles.searchInput} value={filter} onChange={e => setFilter(e.target.value)} placeholder="アプリ名・メール・学籍番号で検索" />
        <label className={styles.checkboxInline}><input type="checkbox" checked={showRevoked} onChange={e => setShowRevoked(e.target.checked)} />解除済みも表示</label>
        <span className={styles.resultCount}>{visible.length} 件</span>
      </div>
      {loading ? <p className={styles.emptyState}>連携情報を読み込んでいます…</p> : visible.length === 0 ? (
        <div className={styles.emptyState}>{filter ? "検索条件に一致する連携はありません。" : "現在、有効なOAuth連携はありません。"}</div>
      ) : (
        <div className={styles.grantList}>
          {visible.map(grant => (
            <article key={grant.clientId + grant.firebaseUid} className={styles.grantCard}>
              <div className={styles.grantHeader}>
                <div><h3>{grant.appName}</h3><p>{grant.email}</p></div>
                <span className={grant.revokedAt ? styles.statusDisabled : styles.statusActive}>{grant.revokedAt ? "解除済み" : "連携中"}</span>
              </div>
              <div className={styles.grantMeta}>
                <span>学籍番号：{grant.studentId || "未登録"}</span>
                <span>許可：{grant.scopes.map(scope => scope === "api" ? "web-api" : scope).join("、") || "なし"}</span>
                <span>連携日時：{new Date(grant.grantedAt).toLocaleString("ja-JP")}</span>
                {grant.revokedAt && <span>解除日時：{new Date(grant.revokedAt).toLocaleString("ja-JP")}</span>}
              </div>
              <details className={styles.technicalDetails}>
                <summary>技術情報</summary>
                <p>Client ID：<code>{grant.clientId}</code></p>
                <p>Firebase UID：<code>{grant.firebaseUid}</code></p>
                <p>アプリ状態：{grant.appStatus === "active" ? "有効" : "無効"}</p>
              </details>
              {!grant.revokedAt && grant.appStatus === "active" && (
                <div className={styles.cardActions}><button className={styles.dangerButton} type="button" onClick={() => void revoke(grant)}>このユーザーの連携を解除</button></div>
              )}
            </article>
          ))}
        </div>
      )}
      <p className={styles.hint}>最大500件を表示します。</p>
    </section>
  );
};
