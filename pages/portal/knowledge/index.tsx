import type { NextPage } from "next";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { useEffect, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { apiFetch, readIdToken, redirectToLogin } from "@lib/api";
import { hasPermission } from "@lib/member";
import { KnowledgeTab } from "@components/portal/KnowledgeTab";

const KNOWLEDGE_VIEW = 1 << 16;

const KnowledgePage: NextPage = () => {
  const [permissions, setPermissions] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!readIdToken()) {
      redirectToLogin("portal/knowledge/");
      return;
    }

    apiFetch("/portal", { method: "POST" })
      .then(async response => {
        if (response.status === 401) {
          redirectToLogin("portal/knowledge/");
          return;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        setPermissions(data.permissions ?? 0);
      })
      .catch(error => {
        console.error("Failed to load knowledge permissions:", error);
        setMessage("権限情報を取得できませんでした。ページを再読み込みしてください。");
      });
  }, []);

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div style={{ marginBottom: "1.25rem" }}>
          <Link href="/portal/" className={portalStyles.menuItem} style={{ display: "inline-flex", width: "auto", border: 0, padding: "0.5rem 0" }}>
            <Icon icon="fa6-solid:arrow-left" className={portalStyles.menuIcon} />
            ポータルメニューへ戻る
          </Link>
        </div>
        {message && <div className={portalStyles.notice}>{message}</div>}
        {permissions === null ? (
          <p>権限を確認しています…</p>
        ) : hasPermission(permissions, KNOWLEDGE_VIEW) ? (
          <KnowledgeTab permissions={permissions} setMsg={setMessage} />
        ) : (
          <div>
            <h1>ナレッジベース</h1>
            <p>このページを閲覧する権限がありません。</p>
            <p>必要な場合は幹部に権限の付与を依頼してください。</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default KnowledgePage;
