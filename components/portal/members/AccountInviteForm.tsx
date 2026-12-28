import { useState } from "react";
import type { FormEvent } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { ACCOUNT_PERMISSION_OPTIONS, togglePermission } from "@lib/portal/member-management";
import type { InviteAccountInput } from "@lib/portal/member-management";

interface Props {
  busy: boolean;
  inviteUrl: string;
  onSubmit: (input: InviteAccountInput) => Promise<boolean>;
  onCopyInvite: () => void;
}

export const AccountInviteForm = ({ busy, inviteUrl, onSubmit, onCopyInvite }: Props) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [permBits, setPermBits] = useState(0);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const created = await onSubmit({ name: name.trim(), email: email.trim(), permBits });
    if (!created) return;
    setName("");
    setEmail("");
    setPermBits(0);
  };

  return (
    <section className={portalStyles.memberEditor}>
      <h3>外部アカウントを招待</h3>
      <p className={styles.description}>
        顧問・OB・共用アカウントなど、部員名簿に属さない利用者を招待します。
        招待リンクは発行後7日間有効で、登録するメールアドレスとの一致が必要です。
      </p>
      <form onSubmit={submit}>
        <div className={portalStyles.fieldGrid}>
          <div className={portalStyles.field}>
            <label htmlFor="invite-account-name">氏名・表示名</label>
            <input id="invite-account-name" className={portalStyles.portal} value={name}
              onChange={event => setName(event.target.value)} maxLength={100} required />
          </div>
          <div className={portalStyles.field}>
            <label htmlFor="invite-account-email">メールアドレス</label>
            <input id="invite-account-email" type="email" className={portalStyles.portal} value={email}
              onChange={event => setEmail(event.target.value)} maxLength={254} required />
          </div>
        </div>
        <div className={portalStyles.field}>
          <label>付与する権限</label>
          <div className={portalStyles.inputGroup}>
            {ACCOUNT_PERMISSION_OPTIONS.map(([bit, label]) => (
              <label key={bit}>
                <input type="checkbox" checked={Boolean(permBits & bit)}
                  onChange={() => setPermBits(current => togglePermission(current, bit))} />
                {label}
              </label>
            ))}
          </div>
        </div>
        <div className={portalStyles.editorActions}>
          <button type="submit" className={portalStyles.portal} disabled={busy}>
            {busy ? "発行中…" : "招待リンクを発行"}
          </button>
        </div>
      </form>
      {inviteUrl && <div className={portalStyles.field}>
        <label htmlFor="invite-url">招待リンク（7日間有効）</label>
        <input id="invite-url" className={portalStyles.portal} value={inviteUrl} readOnly />
        <button type="button" className={portalStyles.portal} onClick={onCopyInvite}>リンクをコピー</button>
      </div>}
    </section>
  );
};
