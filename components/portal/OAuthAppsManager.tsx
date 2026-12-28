import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiJson } from "@lib/api";
import styles from "@styles/OAuthApps.module.css";

interface OAuthApp {
  clientId: string;
  name: string;
  description: string;
  redirectUris: string[];
  status: string;
  serverOnly: boolean;
  createdAt: string;
}

export const OAuthAppsManager = ({ setMsg }: { setMsg: (message: string) => void }) => {
  const [apps, setApps] = useState<OAuthApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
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
      setMsg("OAuthアプリ一覧を取得できませんでした。");
    } finally {
      setLoading(false);
    }
  }, [setMsg]);

  useEffect(() => { void load(); }, [load]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const uris = redirectUris.split("\n").map(uri => uri.trim()).filter(Boolean);
    if (!name.trim() || uris.length === 0) {
      setMsg("アプリ名とリダイレクトURIを入力してください。");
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
      setName(""); setDescription(""); setRedirectUris(""); setServerOnly(false); setCreating(false);
      await load();
      setMsg("アプリを登録しました。Client Secretは必ず安全な場所に保存してください。");
    } catch (error) {
      console.error("Failed to create OAuth app:", error);
      setMsg("OAuthアプリを登録できませんでした。入力内容を確認してください。");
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
        body: JSON.stringify({ clientId: editingClientId, name: editName.trim(), description: editDescription.trim(), redirectUris: uris }),
      });
      if (!data.success) throw new Error("update failed");
      setEditingClientId(null);
      await load();
      setMsg("OAuthアプリを更新しました。");
    } catch (error) {
      console.error("Failed to update OAuth app:", error);
      setMsg("OAuthアプリを更新できませんでした。URIがHTTPSであることと、重複がないことを確認してください。");
    } finally {
      setUpdating(false);
    }
  };

  const disable = async (app: OAuthApp) => {
    if (!window.confirm(`「${app.name}」を無効化しますか？\nこのアプリの連携済みトークンもすべて失効します。`)) return;
    try {
      const data = await apiJson<{ success?: boolean }>("/v1/oauth/apps/disable", {
        method: "POST", body: JSON.stringify({ clientId: app.clientId }),
      });
      if (!data.success) throw new Error("disable failed");
      setIssuedSecret(null);
      await load();
      setMsg(`「${app.name}」を無効化しました。`);
    } catch (error) {
      console.error("Failed to disable OAuth app:", error);
      setMsg("OAuthアプリを無効化できませんでした。");
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setMsg(`${label}をコピーしました。`);
    } catch {
      setMsg("コピーできませんでした。値を選択して手動でコピーしてください。");
    }
  };

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>登録済みアプリ</h2>
          <p>web-apiへの接続を許可するアプリを管理します。</p>
        </div>
        <button type="button" className={styles.primaryButton} onClick={() => setCreating(value => !value)}>
          {creating ? "登録フォームを閉じる" : "＋ アプリを登録"}
        </button>
      </div>

      {creating && (
        <form onSubmit={create} className={styles.formCard}>
          <h3>新しいOAuthアプリ</h3>
          <div className={styles.fieldGrid}>
            <label className={styles.field}>アプリ名
              <input value={name} onChange={e => setName(e.target.value)} maxLength={100} required placeholder="例：central-kansuke" />
            </label>
            <label className={styles.field}>説明
              <input value={description} onChange={e => setDescription(e.target.value)} maxLength={500} placeholder="アプリの用途" />
            </label>
          </div>
          <label className={styles.field}>リダイレクトURI
            <textarea value={redirectUris} onChange={e => setRedirectUris(e.target.value)} rows={3} required placeholder={"https://example.com/api/oauth/callback\n1行に1つ入力"} />
            <span className={styles.hint}>認証後に戻るURL。登録後は、認証リクエストのredirect_uriと完全一致させる必要があります。</span>
          </label>
          <label className={styles.checkboxField}>
            <input type="checkbox" checked={serverOnly} onChange={e => setServerOnly(e.target.checked)} />
            <span><strong>サーバー専用アプリ</strong><small>Client Secretを安全なサーバー環境で保管するアプリ向け</small></span>
          </label>
          <div className={styles.formActions}>
            <button className={styles.primaryButton} type="submit" disabled={saving}>{saving ? "登録中…" : "アプリを登録"}</button>
            <button className={styles.secondaryButton} type="button" onClick={() => setCreating(false)} disabled={saving}>キャンセル</button>
          </div>
        </form>
      )}

      {issuedSecret && (
        <div className={styles.secretNotice}>
          <div className={styles.noticeHeading}>登録が完了しました — Client Secretを保存してください</div>
          <p>このSecretは今回しか表示されません。ブラウザ側のコードや公開リポジトリには保存しないでください。</p>
          <div className={styles.secretRow}><span>Client ID</span><code>{issuedSecret.clientId}</code><button type="button" onClick={() => void copy(issuedSecret.clientId, "Client ID")}>コピー</button></div>
          <div className={styles.secretRow}><span>Client Secret</span><code>{issuedSecret.clientSecret}</code><button type="button" onClick={() => void copy(issuedSecret.clientSecret, "Client Secret")}>コピー</button></div>
          <button className={styles.textButton} type="button" onClick={() => setIssuedSecret(null)}>保存したので閉じる</button>
        </div>
      )}

      {loading ? <p className={styles.emptyState}>アプリを読み込んでいます…</p> : apps.length === 0 ? (
        <div className={styles.emptyState}>登録済みのアプリはありません。</div>
      ) : (
        <div className={styles.appList}>
          {apps.map(app => (
            <article key={app.clientId} className={styles.appCard}>
              <div className={styles.appTop}>
                <div className={styles.appIdentity}>
                  <h3>{app.name}</h3>
                  {app.description && <p>{app.description}</p>}
                </div>
                <div className={styles.badges}>
                  <span className={app.status === "active" ? styles.statusActive : styles.statusDisabled}>{app.status === "active" ? "有効" : "無効"}</span>
                  <span className={styles.typeBadge}>{app.serverOnly ? "サーバー専用" : "ブラウザOAuth"}</span>
                </div>
              </div>
              <div className={styles.appDetails}>
                <div className={styles.detailLabel}>Client ID</div>
                <div className={styles.copyValue}><code>{app.clientId}</code><button type="button" onClick={() => void copy(app.clientId, "Client ID")}>コピー</button></div>
                <div className={styles.detailLabel}>リダイレクトURI</div>
                <ul className={styles.uriList}>{app.redirectUris.map(uri => <li key={uri}><code>{uri}</code><button type="button" onClick={() => void copy(uri, "URI")}>コピー</button></li>)}</ul>
              </div>

              {editingClientId === app.clientId ? (
                <form onSubmit={update} className={styles.editForm}>
                  <label className={styles.field}>アプリ名<input value={editName} onChange={e => setEditName(e.target.value)} maxLength={100} required /></label>
                  <label className={styles.field}>説明<input value={editDescription} onChange={e => setEditDescription(e.target.value)} maxLength={500} /></label>
                  <label className={styles.field}>リダイレクトURI<textarea value={editRedirectUris} onChange={e => setEditRedirectUris(e.target.value)} rows={3} required /></label>
                  <div className={styles.formActions}>
                    <button className={styles.primaryButton} type="submit" disabled={updating}>{updating ? "保存中…" : "変更を保存"}</button>
                    <button className={styles.secondaryButton} type="button" onClick={() => setEditingClientId(null)} disabled={updating}>キャンセル</button>
                  </div>
                </form>
              ) : (
                <div className={styles.cardActions}>
                  <button className={styles.secondaryButton} type="button" onClick={() => beginEdit(app)}>設定を編集</button>
                  {app.status === "active" && <button className={styles.dangerButton} type="button" onClick={() => void disable(app)}>アプリを無効化</button>}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      <div className={styles.listFooter}><span>{apps.length} 件のアプリ</span><button className={styles.textButton} type="button" onClick={() => void load()} disabled={loading}>一覧を再読み込み</button></div>
    </section>
  );
};
