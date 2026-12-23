import { useEffect, useState } from "react";
import type { NextPage } from "next";
import Link from "next/link";
import styles from "@styles/Page.module.css";
import pageStyles from "@styles/OAuthApps.module.css";
import { apiFetch, readIdToken, redirectToLogin } from "@lib/api";
import { hasPermission, Permission } from "@lib/member";
import { OAuthAppsManager } from "@components/portal/OAuthAppsManager";
import { OAuthGrantsManager } from "@components/portal/OAuthGrantsManager";

const OAuthAppsPage: NextPage = () => {
  const [permissions, setPermissions] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!readIdToken()) {
      redirectToLogin("portal/oauth-apps/");
      return;
    }

    apiFetch("/portal", { method: "POST" })
      .then(async response => {
        if (response.status === 401) {
          redirectToLogin("portal/oauth-apps/");
          return;
        }
        if (!response.ok) throw new Error("ポータル情報を取得できませんでした。");
        const data = await response.json();
        setPermissions(Number(data.permissions ?? 0));
      })
      .catch(error => {
        console.error("Failed to load OAuth app permissions:", error);
        setMessage("権限情報の取得に失敗しました。ページを再読み込みしてください。");
      });
  }, []);

  const canManage = permissions !== null && hasPermission(permissions, Permission.MemberManage);

  return (
    <div className={styles.container}>
      <main className={`${styles.main} ${pageStyles.main}`}>
        <Link href="/portal/?tab=integrations" className={pageStyles.backLink}>← ポータルの連携設定へ戻る</Link>
        <h1>OAuthアプリ管理</h1>
        <p className={styles.description}>電研 web-api を利用する外部アプリケーションを登録・管理します。</p>

        {message && <p className={pageStyles.notice} role="alert">{message}</p>}
        {permissions === null && !message ? (
          <p className={pageStyles.loading}>権限を確認しています…</p>
        ) : canManage ? (
          <div className={pageStyles.manager}>
            <OAuthAppsManager setMsg={setMessage} />
            <hr style={{ margin: "2.5rem 0", borderColor: "var(--border-color, #8886)" }} />
            <OAuthGrantsManager setMsg={setMessage} />
          </div>
        ) : (
          <section className={pageStyles.denied}>
            <h2>アクセスできません</h2>
            <p>このページを利用するには「部員管理」権限が必要です。</p>
            <Link href="/portal/">ポータルへ戻る</Link>
          </section>
        )}
      </main>
    </div>
  );
};

export default OAuthAppsPage;
