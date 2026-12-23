import { useEffect, useMemo, useState } from "react";
import type { NextPage } from "next";
import { apiJson, readIdToken } from "@lib/api";
import styles from "@styles/Page.module.css";

interface ConsentResponse {
  success?: boolean;
  consentRequired?: boolean;
  application?: { name: string; description: string };
  scopes?: string[];
  user?: { email: string };
  redirectUrl?: string;
  message?: string;
  error?: string;
}

const OAuthAuthorizePage: NextPage = () => {
  const [consent, setConsent] = useState<ConsentResponse | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const params = useMemo(() => {
    if (typeof window === "undefined") return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const requestBody = useMemo(() => ({
    client_id: params.get("client_id") ?? "",
    redirect_uri: params.get("redirect_uri") ?? "",
    scope: params.get("scope") ?? "api",
    state: params.get("state") ?? "",
    code_challenge: params.get("code_challenge") ?? "",
    code_challenge_method: params.get("code_challenge_method") ?? "",
  }), [params]);

  const submit = async (approved: boolean) => {
    setBusy(true);
    setError("");
    try {
      const data = await apiJson<ConsentResponse>("/oauth/authorize", {
        method: "POST",
        body: JSON.stringify({ ...requestBody, approved }),
      });
      if (!data.success) throw new Error(data.message || data.error || "認証に失敗しました。");
      if (data.redirectUrl) {
        window.location.replace(data.redirectUrl);
        return;
      }
      setConsent(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "連携の確認に失敗しました。");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!requestBody.client_id || !requestBody.redirect_uri || !requestBody.state ||
        !requestBody.code_challenge || requestBody.code_challenge_method !== "S256") {
      setError("連携リクエストが不完全です。Kansukeからもう一度連携を開始してください。");
      return;
    }

    if (!readIdToken()) {
      const returnTo = `oauth/authorize?${new URLSearchParams(requestBody).toString()}`;
      window.location.replace(`/?i=${encodeURIComponent(returnTo)}#login`);
      return;
    }

    void submit(false);
    // The authorization request is intentionally evaluated once per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancel = async () => {
    if (!consent) {
      window.location.href = "/portal/?tab=integrations";
      return;
    }
    setBusy(true);
    try {
      const data = await apiJson<ConsentResponse>("/oauth/authorize", {
        method: "POST",
        body: JSON.stringify({ ...requestBody, denied: true }),
      });
      if (data.redirectUrl) {
        window.location.replace(data.redirectUrl);
        return;
      }
    } catch (e) {
      console.error("Failed to deny OAuth authorization.", e);
    }
    window.location.href = "/portal/?tab=integrations";
  };

  return (
    <div className={styles.container} style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "2rem 1rem" }}>
      <main style={{ width: "100%", maxWidth: "34rem", border: "1px solid var(--border-color, #8885)", borderRadius: "1rem", padding: "1.5rem", background: "var(--background, #fff)" }}>
        <p style={{ marginTop: 0, opacity: 0.7 }}>アプリ連携の確認</p>
        <h1 style={{ marginTop: 0 }}>web-apiへのアクセスを許可しますか？</h1>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button type="button" onClick={cancel}>戻る</button>
          </>
        ) : !consent ? (
          <p>連携情報を確認しています…</p>
        ) : (
          <>
            <h2>{consent.application?.name ?? "外部アプリ"}</h2>
            {consent.application?.description && <p>{consent.application.description}</p>}
            <p>
              <strong>{consent.user?.email}</strong> として、次のアクセスを許可しようとしています。
            </p>
            <div style={{ borderRadius: "0.75rem", padding: "1rem", background: "var(--card-background, #8881)", margin: "1rem 0" }}>
              <strong>要求されている権限</strong>
              <ul>
                {(consent.scopes ?? []).map(scope => (
                  <li key={scope}>{scope === "api" ? "web-apiの利用（あなた自身の権限の範囲内）" : scope}</li>
                ))}
              </ul>
              <p style={{ fontSize: "0.9em", opacity: 0.75, marginBottom: 0 }}>
                アプリに管理者権限が付与されるわけではありません。実際に利用できる機能は、あなた自身のweb-api権限によって制限されます。
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button type="button" onClick={cancel} disabled={busy}>許可しない</button>
              <button type="button" onClick={() => void submit(true)} disabled={busy}>
                {busy ? "処理中…" : "連携を許可"}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default OAuthAuthorizePage;
