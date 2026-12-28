import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiJson } from "@lib/api";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";

interface OAuthApp {
  clientId: string;
  name: string;
  description: string;
  redirectUris: string[];
  status: string;
  serverOnly: boolean;
  createdAt: string;
}

interface OAuthAppsManagerProps {
  setMsg: (message: string) => void;
}

export const OAuthAppsManager = ({ setMsg }: OAuthAppsManagerProps) => {
  const [apps, setApps] = useState<OAuthApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [redirectUris, setRedirectUris] = useState("");
  const [serverOnly, setServerOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issuedSecret, setIssuedSecret] = useState<{ clientId: string; clientSecret: string } | null>(null);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRedirectUris, setEditRedirectUris] = useState("");
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiJson<{ success?: boolean; apps?: OAuthApp[] }>("/v1/oauth/apps/list", { method: "POST" });
      if (!data.success) throw new Error("list failed");
      setApps(data.apps ?? []);
    } catch (error) {
      console.error("Failed to load OAuth apps:", error);
      setMsg("OAuthアプリ一覧の取得に失敗しました。");
    } finally {
      setLoading(false);
    }
  }, [setMsg]);

  useEffect(() => { void load(); }, [load]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const uris = redirectUris.split("\n").map(uri => uri.trim()).filter(Boolean);
    if (!name.trim()) {
      setMsg("アプリ名を入力してください。");
      return;
    }
    if (uris.length === 0) {
      setMsg("OAuthアプリにはリダイレクトURIが必要です。");
      return;
    }
    setSaving(true);
    setIssuedSecret(null);
    try {
      const data = await apiJson<{ success?: boolean; clientId?: string; clientSecret?: string }>("/v1/oauth/apps/create", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), description: description.trim(), redirectUris: uris, serverOnly }),
      });
      if (!data.success || !data.clientId || !data.clientSecret) throw new Error("create failed");
      setIssuedSecret({ clientId: data.clientId, clientSecret: data.clientSecret });
      setName("");
      setDescription("");
      setRedirectUris("");
      setServerOnly(false);
      await load();
      setMsg("OAuthアプリを登録しました。Client Secretはこの画面を離れると再表示できません。");
    } catch (error) {
      console.error("Failed to create OAuth app:", error);
      setMsg("OAuthアプリの登録に失敗しました。入力内容と権限を確認してください。");
    } finally {
      setSaving(false);
    }
  };

  const beginEdit = (app: OAuthApp) => {
    setEditingClientId(app.clientId);
    setEditName(app.name);
    setEditDescription(app.description);
    setEditRedirectUris(app.redirectUris.join("\n"));
  };

  const update = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingClientId) return;
    const uris = editRedirectUris.split("\n").map(uri => uri.trim()).filter(Boolean);
    if (!editName.trim() || uris.length === 0) {
      setMsg("アプリ名とリダイレクトURIを入力してください。");
      return;
    }
    setUpdating(true);
    try {
      const data = await apiJson<{ success?: boolean }>("/v1/oauth/apps/update", {
        method: "POST",
        body: JSON.stringify({
          clientId: editingClientId,
          name: editName.trim(),
          description: editDescription.trim(),
          redirectUris: uris,
        }),
      });
      if (!data.success) throw new Error("update failed");
      setEditingClientId(null);
      await load();
      setMsg("OAuthアプリを更新しました。");
    } catch (error) {
      console.error("Failed to update OAuth app:", error);
      setMsg("OAuthアプリの更新に失敗しました。URIがHTTPSであることと、重複がないことを確認してください。");
    } finally {
      setUpdating(false);
    }
  };

  const disable = async (app: OAuthApp) => {
    if (!window.confirm(`「${app.name}」を無効化しますか？\nこのアプリの連携済みトークンもすべて失効します。`)) return;
    try {
      const data = await apiJson<{ success?: boolean }>("/v1/oauth/apps/disable", {
        method: "POST",
        body: JSON.stringify({ clientId: app.clientId }),
      });
      if (!data.success) throw new Error("disable failed");
      setIssuedSecret(null);
      await load();
      setMsg(`「${app.name}」を無効化しました。`);
    } catch (error) {
      console.error("Failed to disable OAuth app:", error);
      setMsg("OAuthアプリの無効化に失敗しました。");
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setMsg("クリップボードにコピーしました。");
    } catch {
      setMsg("コピーできませんでした。値を選択して手動でコピーしてください。");
    }
  };

  return (
    <section style={{ marginTop: "2rem" }}>
      <h2>OAuthアプリ管理</h2>
      <p className={styles.description}>
        外部アプリがweb-apiを利用するためのOAuthクライアントを登録・管理します。登録には部員管理権限が必要です。
      </p>

      <form onSubmit={create} style={{ display: "grid", gap: "0.7rem", maxWidth: "42rem" }}>
        <label>
          アプリ名
          <input className={portalStyles.portal} value={name} onChange={e => setName(e.target.value)} maxLength={100} required />
        </label>
        <label>
          説明
          <input className={portalStyles.portal} value={description} onChange={e => setDescription(e.target.value)} maxLength={500} />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input type="checkbox" checked={serverOnly} onChange={e => setServerOnly(e.target.checked)} />
          サーバー専用アプリ（Client Secretをサーバーで保管）
        </label>
        <label>
          リダイレクトURI（1行に1つ、HTTPS必須）
          <textarea className={portalStyles.portal} value={redirectUris} onChange={e => setRedirectUris(e.target.value)} rows={4}
            placeholder="https://example.com/oauth/callback" />
        </label>
        <div>
          <button className={portalStyles.portal} type="submit" disabled={saving}>
            {saving ? "登録中…" : "OAuthアプリを登録"}
          </button>
        </div>
      </form>

      {issuedSecret && (
        <div style={{ marginTop: "1rem", padding: "1rem", border: "1px solid #b58b35", borderRadius: "8px" }}>
          <strong>Client Secret（今回のみ表示）</strong>
          <p className={styles.description}>この値は再表示できません。必ずアプリの安全なサーバー側に保存してください。</p>
          <p><code>Client ID: {issuedSecret.clientId}</code></p>
          <p><code style={{ overflowWrap: "anywhere" }}>{issuedSecret.clientSecret}</code></p>
          <button className={portalStyles.portal} type="button" onClick={() => void copy(issuedSecret.clientId)}>Client IDをコピー</button>{" "}
          <button className={portalStyles.portal} type="button" onClick={() => void copy(issuedSecret.clientSecret)}>Client Secretをコピー</button>
          <button className={portalStyles.portal} type="button" onClick={() => setIssuedSecret(null)}>表示を閉じる</button>
        </div>
      )}

      <h3 style={{ marginTop: "1.5rem" }}>登録済みアプリ</h3>
      {loading ? <p className={styles.description}>読み込み中…</p> : apps.length === 0 ? (
        <p className={styles.description}>OAuthアプリはまだ登録されていません。</p>
      ) : apps.map(app => (
        <div key={app.clientId} style={{ border: "1px solid var(--border-color, #8886)", borderRadius: "8px", padding: "0.9rem", marginBottom: "0.7rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <strong>{app.name}</strong>
            <span>{app.status === "active" ? "有効" : "無効"} · {app.serverOnly ? "サーバー専用" : "ブラウザOAuth"}</span>
          </div>
          {app.description && <p className={styles.description}>{app.description}</p>}
          <p className={styles.description}>Client ID: <code>{app.clientId}</code></p>
          <ul>{app.redirectUris.map(uri => <li key={uri}><code>{uri}</code></li>)}</ul>
          {editingClientId === app.clientId ? (
            <form onSubmit={update} style={{ display: "grid", gap: "0.7rem", marginTop: "0.8rem" }}>
              <label>アプリ名
                <input className={portalStyles.portal} value={editName} onChange={e => setEditName(e.target.value)} maxLength={100} required />
              </label>
              <label>説明
                <input className={portalStyles.portal} value={editDescription} onChange={e => setEditDescription(e.target.value)} maxLength={500} />
              </label>
              <label>リダイレクトURI（1行に1つ、HTTPS必須）
                <textarea className={portalStyles.portal} value={editRedirectUris} onChange={e => setEditRedirectUris(e.target.value)} rows={4} required />
              </label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button className={portalStyles.portal} type="submit" disabled={updating}>{updating ? "保存中…" : "変更を保存"}</button>
                <button className={portalStyles.portal} type="button" onClick={() => setEditingClientId(null)} disabled={updating}>キャンセル</button>
              </div>
            </form>
          ) : (
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.6rem" }}>
              <button className={portalStyles.portal} type="button" onClick={() => beginEdit(app)}>編集</button>
              {app.status === "active" && (
                <button className={portalStyles.portal} type="button" onClick={() => void disable(app)}>無効化</button>
              )}
            </div>
          )}
        </div>
      ))}
      <button className={portalStyles.portal} type="button" onClick={() => void load()} disabled={loading}>一覧を再読み込み</button>
    </section>
  );
};
