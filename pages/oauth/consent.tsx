import type { NextPage } from "next";
import Head from "next/head";
import { useCallback, useEffect, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { apiFetch, readIdToken, redirectToLogin } from "@lib/api";

interface ConsentDetails {
  application: { name: string; description: string };
  user: { email: string; studentId: string };
  scopes: string[];
  expiresAt: string;
}

const KansukeConsentPage: NextPage = () => {
  const [requestId, setRequestId] = useState("");
  const [details, setDetails] = useState<ConsentDetails | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("request_id") ?? "";
    setRequestId(id);
    if (!id) {
      setError("連携リクエストが見つかりません。Kansukeからもう一度連携を開始してください。");
      return;
    }

    const returnTo = `oauth/consent/?request_id=${encodeURIComponent(id)}`;
    if (!readIdToken()) {
      redirectToLogin(returnTo);
      return;
    }

    void (async () => {
      try {
        const response = await apiFetch(
          `/oauth/kansuke/consent/details?request_id=${encodeURIComponent(id)}`,
          { method: "GET" },
        );
        if (response.status === 401) {
          redirectToLogin(returnTo);
          return;
        }
        const data = await response.json();
        if (!response.ok || !data?.success || !data.application || !data.user) {
          setError(data?.message ?? "連携リクエストが無効か、有効期限が切れています。");
          return;
        }
        setDetails(data as ConsentDetails);
      } catch {
        setError("連携情報を取得できませんでした。時間をおいて再度お試しください。");
      }
    })();
  }, []);

  const decide = useCallback(async (approved: boolean) => {
    if (!requestId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/oauth/kansuke/consent/decision", {
        method: "POST",
        body: JSON.stringify({ request_id: requestId, approved }),
      });
      if (response.status === 401) {
        redirectToLogin(`oauth/consent/?request_id=${encodeURIComponent(requestId)}`);
        return;
      }
      const data = await response.json();
      if (!response.ok || !data?.success || !data.redirectUrl) {
        throw new Error(data?.message ?? "連携処理に失敗しました。");
      }
      window.location.replace(data.redirectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "連携処理に失敗しました。");
      setBusy(false);
    }
  }, [requestId, busy]);

  return (
    <>
      <Head>
        <title>Kansukeとの連携 | osu-denken</title>
        <meta name="referrer" content="no-referrer" />
      </Head>
      <div className={styles.container}>
        <main className={styles.main} style={{ maxWidth: 640, margin: "0 auto" }}>
          <section style={{
            background: "#1d1d1d",
            border: "1px solid #ffffff24",
            borderRadius: 14,
            padding: "1.5rem",
            color: "#f5f5f5",
          }}>
            <h1 style={{ marginTop: 0 }}>Kansukeとの連携</h1>
            {error && (
              <div role="alert" className={portalStyles.notice} style={{ marginBottom: "1rem" }}>
                {error}
              </div>
            )}
            {!details && !error && <p>連携情報を確認しています…</p>}
            {details && (
              <>
                <p>
                  <strong>{details.application.name}</strong> がweb-apiを利用しようとしています。
                </p>
                <p className={styles.description}>
                  この操作にはweb-apiへのログインが必要です。表示されているアカウントが、Kansukeで利用している本人のアカウントであることを確認してください。
                </p>
                {details.application.description && (
                  <p className={styles.description}>{details.application.description}</p>
                )}
                <div style={{
                  background: "#ffffff0d",
                  border: "1px solid #ffffff20",
                  borderRadius: 10,
                  padding: "1rem",
                  margin: "1rem 0",
                }}>
                  <p style={{ marginTop: 0, marginBottom: ".35rem", color: "#aaa" }}>連携するアカウント</p>
                  <p style={{ margin: 0, fontWeight: 700 }}>{details.user.email}</p>
                  {details.user.studentId && (
                    <p style={{ margin: ".35rem 0 0", color: "#bbb" }}>
                      学籍番号: {details.user.studentId}
                    </p>
                  )}
                </div>
                <h2 style={{ fontSize: "1.1rem" }}>許可する内容</h2>
                <ul>
                  <li>web-apiの情報をあなたのアカウントとして参照する</li>
                  <li>あなたがweb-apiで許可されている操作を実行する</li>
                </ul>
                <p className={styles.description}>
                  Kansukeに管理者権限が付与されるわけではありません。実際に可能な操作は、web-api側であなたに設定されている権限によって制限されます。
                </p>
                <p className={styles.description}>
                  連携はKansukeの設定画面、またはこのサイトの「ポータル → 連携」からいつでも解除できます。
                </p>
                <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginTop: "1.5rem" }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(false)}
                    style={{
                      padding: ".7rem 1.1rem",
                      borderRadius: 8,
                      border: "1px solid #777",
                      background: "transparent",
                      color: "#eee",
                      cursor: busy ? "wait" : "pointer",
                    }}
                  >
                    許可しない
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(true)}
                    style={{
                      padding: ".7rem 1.1rem",
                      borderRadius: 8,
                      border: 0,
                      background: "#268a55",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: busy ? "wait" : "pointer",
                    }}
                  >
                    {busy ? "処理中…" : "連携を許可"}
                  </button>
                </div>
              </>
            )}
          </section>
        </main>
      </div>
    </>
  );
};

export default KansukeConsentPage;
