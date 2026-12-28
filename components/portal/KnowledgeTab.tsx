import { useCallback, useEffect, useMemo, useState } from "react";
import type { ComponentProps } from "react";
import { Icon } from "@iconify/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import breaks from "remark-breaks";
import { apiFetch } from "@lib/api";
import { hasPermission } from "@lib/member";
import portalStyles from "@styles/Portal.module.css";
import pageContentStyles from "@styles/PageContent.module.css";
import styles from "@styles/Knowledge.module.css";

const KNOWLEDGE_EDIT = 1 << 17;

type Entry = { name: string; path: string; type: "file" | "dir"; sha: string; size: number };
type Document = { path: string; name: string; sha: string; content: string };

interface Props {
  permissions: number;
  setMsg: (message: string) => void;
}

export const KnowledgeTab = ({ permissions, setMsg }: Props) => {
  const [directory, setDirectory] = useState("wiki");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [document, setDocument] = useState<Document | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Entry[] | null>(null);
  const canEdit = hasPermission(permissions, KNOWLEDGE_EDIT);

  const loadDirectory = useCallback(async (path: string) => {
    setLoading(true);
    setDocument(null);
    setEditing(false);
    setSearchResults(null);
    try {
      const response = await apiFetch(`/v1/knowledge/list?path=${encodeURIComponent(path)}`, { method: "GET" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const files = data.files ?? [];
      setEntries(path === "wiki"
        ? [
            { name: "ナレッジトップ", path: "README.md", type: "file", sha: "", size: 0 },
            { name: "ルール", path: "rule", type: "dir", sha: "", size: 0 },
            ...files
          ]
        : files);
      setDirectory(path);
    } catch (error) {
      console.error("Failed to load knowledge directory:", error);
      setMsg("ナレッジ一覧を取得できませんでした。");
    } finally {
      setLoading(false);
    }
  }, [setMsg]);

  const openDocument = async (path: string) => {
    setLoading(true);
    try {
      const response = await apiFetch(`/v1/knowledge/get?path=${encodeURIComponent(path)}`, { method: "GET" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setDocument(data);
      setDraft(data.content);
      setEditing(false);
    } catch (error) {
      console.error("Failed to load knowledge document:", error);
      setMsg("ナレッジを開けませんでした。");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadDirectory("wiki"); }, [loadDirectory]);

  const visibleEntries = useMemo(() => searchResults ?? entries.filter(entry =>
    entry.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())
  ), [entries, query, searchResults]);

  const runSearch = async () => {
    if (query.trim().length < 2) {
      setMsg("全文検索は2文字以上で入力してください。");
      return;
    }
    setLoading(true);
    setDocument(null);
    try {
      const response = await apiFetch(`/v1/knowledge/search?q=${encodeURIComponent(query.trim())}`, { method: "GET" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setSearchResults((data.results ?? []).map((item: any) => ({ ...item, type: "file", size: 0 })));
    } catch (error) {
      console.error("Failed to search knowledge:", error);
      setMsg("ナレッジの全文検索に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  const createDocument = async () => {
    if (!canEdit) return;
    const requested = window.prompt("新しいMarkdownファイル名（.md）");
    if (!requested?.trim()) return;
    const filename = requested.trim().endsWith(".md") ? requested.trim() : `${requested.trim()}.md`;
    const path = `${directory}/${filename}`;
    const content = `# ${filename.replace(/\.md$/i, "")}\n\n`;
    setLoading(true);
    try {
      const response = await apiFetch("/v1/knowledge/create", {
        method: "POST",
        body: JSON.stringify({ path, content })
      });
      if (response.status === 409) {
        setMsg("同じ名前のファイルが既にあります。");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await loadDirectory(directory);
      await openDocument(path);
      setMsg("ナレッジを作成しました。");
    } catch (error) {
      console.error("Failed to create knowledge:", error);
      setMsg("新規作成に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!document || !canEdit) return;
    setLoading(true);
    try {
      const response = await apiFetch("/v1/knowledge/update", {
        method: "POST",
        body: JSON.stringify({ path: document.path, sha: document.sha, content: draft })
      });
      if (response.status === 409) {
        setMsg("ほかの人が先に更新しています。最新版を開き直してから編集してください。");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      setDocument({ ...document, content: draft, sha: result.sha });
      setEditing(false);
      setMsg("ナレッジを保存しました。");
    } catch (error) {
      console.error("Failed to save knowledge:", error);
      setMsg("保存に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  const parent = directory.includes("/") ? directory.slice(0, directory.lastIndexOf("/")) : "wiki";

  const openInternalLink = async (href: string) => {
    const rawPath = decodeURIComponent(href.split(/[?#]/, 1)[0]);
    if (!rawPath) return;
    let path: string;
    if (rawPath.startsWith("/portal/wiki/")) {
      path = rawPath.slice("/portal/".length);
    } else if (rawPath.startsWith("/wiki/")) {
      path = rawPath.slice(1);
    } else {
      const segments = rawPath.startsWith("/") ? [] : (document?.path ?? "wiki/").split("/").slice(0, -1);
      for (const segment of rawPath.split("/")) {
        if (!segment || segment === ".") continue;
        if (segment === "..") segments.pop();
        else segments.push(segment);
      }
      path = segments.join("/");
    }
    if (!path || path.startsWith("../") || path.includes("/../")) return;
    if (path !== "README.md" && !path.startsWith("wiki/") && !path.startsWith("rule/")) return;
    const parentPath = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "wiki";
    await loadDirectory(parentPath || "wiki");
    await openDocument(path);
  };

  const MarkdownLink = ({ href, children, ...props }: ComponentProps<"a">) => {
    const external = Boolean(href && /^(https?:|mailto:|tel:|\/\/)/i.test(href));
    const anchor = Boolean(href?.startsWith("#"));
    return (
      <a
        {...props}
        href={href}
        onClick={event => {
          props.onClick?.(event);
          if (event.defaultPrevented || !href || external || anchor) return;
          event.preventDefault();
          void openInternalLink(href);
        }}
      >
        {children}
      </a>
    );
  };

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <div>
          <h2>ナレッジベース</h2>
          <p>電子計算研究部の資料・手順・引継ぎを閲覧できます。</p>
        </div>
        <div className={styles.actions}>
          {canEdit && <button className={portalStyles.portal} onClick={() => void createDocument()} disabled={loading}>新規作成</button>}
          {canEdit && document && !editing && (
            <button className={portalStyles.portal} onClick={() => setEditing(true)}>編集</button>
          )}
        </div>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <strong>ドキュメント</strong>
            <input value={query} onChange={event => { setQuery(event.target.value); setSearchResults(null); }} placeholder="ファイル名・全文検索" />
            <div className={styles.actions}>
              <button className={portalStyles.portal} onClick={() => void runSearch()}>全文検索</button>
              {searchResults && <button className={portalStyles.portal} onClick={() => { setSearchResults(null); setQuery(""); }}>解除</button>}
            </div>
          </div>
          {directory !== "wiki" && (
            <button className={styles.entry} onClick={() => void loadDirectory(parent)}>← 上の階層へ</button>
          )}
          {visibleEntries.map(entry => (
            <button key={entry.path}
              className={`${styles.entry} ${document?.path === entry.path ? styles.selected : ""}`}
              onClick={() => entry.type === "dir" ? void loadDirectory(entry.path) : void openDocument(entry.path)}>
              <Icon icon={entry.type === "dir" ? "fa6-solid:folder" : "fa6-regular:file-lines"} />
              <span>{entry.name}</span>
            </button>
          ))}
          {!loading && visibleEntries.length === 0 && <p className={styles.empty}>ファイルがありません。</p>}
        </aside>

        <main className={styles.document}>
          {loading && <p className={styles.empty}>読み込み中…</p>}
          {!document && !loading && (
            <div className={styles.placeholder}>
              <h3>ドキュメントを選択</h3>
              <p>左側から読みたい資料を選んでください。</p>
            </div>
          )}
          {document && (
            <>
              <div className={styles.documentHeader}>
                <div>
                  <p className={styles.path}>{document.path}</p>
                  <h3>{document.name.replace(/\.md$/i, "")}</h3>
                </div>
                {editing && (
                  <div className={styles.actions}>
                    <button className={portalStyles.portal} onClick={() => { setDraft(document.content); setEditing(false); }}>キャンセル</button>
                    <button className={portalStyles.portal} onClick={() => void save()} disabled={loading}>保存</button>
                  </div>
                )}
              </div>
              {editing ? (
                <textarea className={styles.editor} value={draft} onChange={event => setDraft(event.target.value)} spellCheck={false} />
              ) : (
                <article className={pageContentStyles.pageContent}>
                  <ReactMarkdown remarkPlugins={[remarkGfm, breaks]} components={{ a: MarkdownLink }}>{document.content}</ReactMarkdown>
                </article>
              )}
            </>
          )}
        </main>
      </div>
    </section>
  );
};
