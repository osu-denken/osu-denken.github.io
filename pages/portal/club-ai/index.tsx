import type { NextPage } from "next";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { readIdToken } from "@lib/api";

const INTERNAL_URL = "https://central.osu-denken.net/";
const EXTERNAL_URL = "https://central-web.osu-denken.net/";

type Connection = "checking" | "internal" | "external" | "unknown";

const ClubAiPage: NextPage = () => {
  const [connection, setConnection] = useState<Connection>("checking");
  const [selectedUrl, setSelectedUrl] = useState(EXTERNAL_URL);

  useEffect(() => {
    if (!readIdToken()) {
      window.location.href = "/?i=portal/club-ai/#login";
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);

    // no-cors の疎通確認。レスポンス本文は読まず、到達できたかだけを判定する。
    fetch(INTERNAL_URL, {
      method: "GET",
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(() => {
        if (cancelled) return;
        setConnection("internal");
        setSelectedUrl(INTERNAL_URL);
      })
      .catch(() => {
        if (cancelled) return;
        setConnection("external");
        setSelectedUrl(EXTERNAL_URL);
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  const useInternal = () => {
    setConnection("internal");
    setSelectedUrl(INTERNAL_URL);
  };

  const useExternal = () => {
    setConnection("external");
    setSelectedUrl(EXTERNAL_URL);
  };

  const statusText =
    connection === "checking" ? "接続先を確認しています…" :
    connection === "internal" ? "部室ネットワークを検出しました" :
    connection === "external" ? "外部ネットワークとして接続します" :
    "接続先を選択してください";

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={portalStyles.pageHeader}>
          <h1>セントラルカンスケ</h1>
          <Link className={portalStyles.portal} href="/portal/?tab=main">ポータルに戻る</Link>
        </div>

        <p className={styles.description}>
          接続先を自動で判定します。必要に応じて手動で切り替えることもできます。
        </p>

        <section style={{ marginTop: "2rem", padding: "1rem 0", borderTop: "1px solid #ffffff1f", borderBottom: "1px solid #ffffff1f" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
            <Icon icon={connection === "internal" ? "fa6-solid:building" : connection === "checking" ? "fa6-solid:spinner" : "fa6-solid:globe"} />
            <strong>{statusText}</strong>
          </div>
          <p style={{ color: "#ffffff99", fontSize: "0.85rem", margin: "0.6rem 0 1rem" }}>
            {connection === "internal"
              ? "部室内のClub-AIを優先して利用します。"
              : connection === "checking"
                ? "部室ネットワークへの接続を確認しています。"
                : "部室ネットワークに接続できないため、外部向けClub-AIを利用します。"}
          </p>
          <a className={portalStyles.portal} href={selectedUrl} target="_blank" rel="noopener noreferrer">
            Club-AIを開く <Icon icon="fa6-solid:arrow-up-right-from-square" />
          </a>
        </section>

        <h2 className={portalStyles.sectionTitle}>接続先を手動で選択</h2>
        <div className={portalStyles.menuList}>
          <button
            type="button"
            className={portalStyles.menuItem}
            onClick={useExternal}
            style={{ width: "100%", background: connection === "external" ? "#ffffff0b" : "transparent", color: "inherit", textAlign: "left", cursor: "pointer" }}
          >
            <Icon icon="fa6-solid:globe" className={portalStyles.menuIcon} />
            <span className={portalStyles.menuText}>
              <span className={portalStyles.menuLabel}>外部ネットワーク</span>
              <span className={portalStyles.menuDesc}>central-web.osu-denken.net</span>
            </span>
            {connection === "external" && <Icon icon="fa6-solid:check" />}
          </button>
          <button
            type="button"
            className={portalStyles.menuItem}
            onClick={useInternal}
            style={{ width: "100%", background: connection === "internal" ? "#ffffff0b" : "transparent", color: "inherit", textAlign: "left", cursor: "pointer" }}
          >
            <Icon icon="fa6-solid:building" className={portalStyles.menuIcon} />
            <span className={portalStyles.menuText}>
              <span className={portalStyles.menuLabel}>部室ネットワーク</span>
              <span className={portalStyles.menuDesc}>central.osu-denken.net</span>
            </span>
            {connection === "internal" && <Icon icon="fa6-solid:check" />}
          </button>
        </div>
        <p style={{ color: "#ffffff70", fontSize: "0.8rem", marginTop: "1rem" }}>
          自動判定はブラウザから部室向けURLに到達できるかで確認します。判定が合わない場合は上から接続先を切り替えてください。
        </p>
      </main>
    </div>
  );
};

export default ClubAiPage;
