import type { NextPage } from "next";
import Head from "next/head";
import { useCallback, useEffect, useState } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import consentStyles from "@styles/OAuthConsent.module.css";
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
      <div className={consentStyles.page}>
        <main className={consentStyles.panel}>
            <h1 className={consentStyles.title}>Kansukeとの連携</h1>
            {error && (
              <div role="alert" className={portalStyles.notice} style={{ marginBottom: "1rem" }}>
                {error}
              </div>
            )}
            {!details && !error && <p>連携情報を確認しています…</p>}
            {details && (
              <>
                <p className={consentStyles.lead}>
                  <strong>{details.application.name}</strong> がweb-apiを利用しようとしています。
                </p>
                <p className={consentStyles.description}>
                  この操作にはweb-apiへのログインが必要です。表示されているアカウントが、Kansukeで利用している本人のアカウントであることを確認してください。
                </p>
                {details.application.description && (
                  <p className={styles.description}>{details.application.description}</p>
                )}
                <div className={consentStyles.account}>
                  <p className={consentStyles.accountLabel}>連携するアカウント</p>
                  <p className={consentStyles.accountEmail}>{details.user.email}</p>
                  {details.user.studentId && (
                    <p className={consentStyles.accountMeta}>
                      学籍番号: {details.user.studentId}
                    </p>
                  )}
                </div>
                <h2 className={consentStyles.sectionTitle}>許可する内容</h2>
                <ul className={consentStyles.scopeList}>
                  <li>web-apiの情報をあなたのアカウントとして参照する</li>
                  <li>あなたがweb-apiで許可されている操作を実行する</li>
                </ul>
                <p className={styles.description}>
                  Kansukeに管理者権限が付与されるわけではありません。実際に可能な操作は、web-api側であなたに設定されている権限によって制限されます。
                </p>
                <p className={styles.description}>
                  連携はKansukeの設定画面、またはこのサイトの「ポータル → 連携」からいつでも解除できます。
                </p>
                <div className={consentStyles.actions}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(false)}
                    className={`${consentStyles.button} ${consentStyles.deny}`}
                  >
                    許可しない
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(true)}
                    className={`${consentStyles.button} ${consentStyles.approve}`}
                  >
                    {busy ? "処理中…" : "連携を許可"}
                  </button>
                </div>
              </>
            )}
        </main>
      </div>
    </>
  );
};

export default KansukeConsentPage;
