import { useCallback, useEffect, useState } from "react";
import type { NextPage } from "next";
import styles from "@styles/Page.module.css";
import { apiFetch, readIdToken } from "@lib/api";

interface ConsentData {
  success?: boolean;
  consentRequired?: boolean;
  application?: { name: string; description: string };
  scopes?: string[];
  user?: { email: string };
  redirectUrl?: string;
  message?: string;
  error?: string;
}

const API_PATH = "/v1/oauth/authorize";

const OAuthAuthorizePage: NextPage = () => {
  const [consent, setConsent] = useState<ConsentData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useState<Record<string, string> | null>(null);

  const returnToLogin = useCallback(() => {
    const returnPath = "oauth/authorize/" + window.location.search;
    window.location.href = "/?i=" + encodeURIComponent(returnPath) + "#login";
  }, []);

  const send = useCallback(async (decision?: "approve" | "deny") => {
    if (!params) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(API_PATH, {
        method: "POST",
        body: JSON.stringify({
          ...params,
          ...(decision === "approve" ? { approved: true } : {}),
          ...(decision === "deny" ? { denied: true } : {}),
        }),
      });
      const data: ConsentData = await response.json();
      if (!response.ok || !data.success) {
        if (response.status === 401) {
          returnToLogin();
          return;
        }
        throw new Error(data.message || data.error || "認可リクエストに失敗しました。");
      }
      if (data.redirectUrl) {
        window.location.replace(data.redirectUrl);
        return;
      }
      if (data.consentRequired) {
        setConsent(data);
        return;
      }
      throw new Error("web-apiから不正な認可応答が返されました。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "認可処理に失敗しました。");
    } finally {
      setBusy(false);
    }
  }, [params, returnToLogin]);

  useEffect(() => {
    if (!readIdToken()) {
      returnToLogin();
      return;
    }
    const query = new URLSearchParams(window.location.search);
    const required = ["client_id", "redirect_uri", "response_type", "state", "code_challenge", "code_challenge_method"];
    const values: Record<string, string> = {};
    for (const key of required) values[key] = query.get(key) ?? "";
    values.scope = query.get("scope") ?? "api";
    if (required.some(key => !values[key]) || values.response_type !== "code" || values.code_challenge_method !== "S256") {
      setError("OAuth認可リクエストの内容が不足しているか、不正です。");
      return;
    }
    setParams(values);
  }, [returnToLogin]);

  useEffect(() => {
    if (params) void send();
  }, [params, send]);

  return (
    <main className={styles.container}>
      <section className={styles.main} style={{ maxWidth: "36rem", margin: "4rem auto", padding: "1.5rem" }}>
        <h1>アプリ連携の確認</h1>
        {error && <p role="alert">{error}</p>}
        {!consent && !error && <p>認可リクエストを確認しています…</p>}
        {consent?.consentRequired && (
          <>
            <h2>{consent.application?.name ?? "外部アプリ"}</h2>
            {consent.application?.description && <p>{consent.application.description}</p>}
            <p><strong>{consent.user?.email}</strong> としてログイン中です。</p>
            <p>このアプリに次の権限を許可しますか？</p>
            <ul>{(consent.scopes ?? []).map(scope => <li key={scope}>{scope === "api" ? "web-apiの許可されたAPIへのアクセス" : scope}</li>)}</ul>
            <p>許可すると、このアプリはあなたのweb-apiアカウントに結び付いた権限の範囲で操作できます。</p>
            <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap" }}>
              <button type="button" disabled={busy} onClick={() => void send("approve")}>許可する</button>
              <button type="button" disabled={busy} onClick={() => void send("deny")}>許可しない</button>
            </div>
          </>
        )}
      </section>
    </main>
  );
};

export default OAuthAuthorizePage;
