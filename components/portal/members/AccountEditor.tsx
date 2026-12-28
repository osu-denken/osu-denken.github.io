import { useEffect, useState } from "react";
import portalStyles from "@styles/Portal.module.css";
import { ACCOUNT_PERMISSION_OPTIONS, togglePermission } from "@lib/portal/member-management";
import type { ManagedAccount } from "@lib/portal/member-management";

interface Props {
  account: ManagedAccount;
  busy: boolean;
  onSave: (input: { id: number; name: string; permBits: number }) => Promise<void>;
  onCancel: () => void;
}

export const AccountEditor = ({ account, busy, onSave, onCancel }: Props) => {
  const [name, setName] = useState(account.name);
  const [permBits, setPermBits] = useState(account.permBits);

  useEffect(() => {
    setName(account.name);
    setPermBits(account.permBits);
  }, [account.id, account.name, account.permBits]);

  const changed = name.trim() !== account.name || permBits !== account.permBits;

  return (
    <section className={portalStyles.memberEditor} aria-label="外部アカウントの編集">
      <h3>外部アカウントの編集</h3>
      <p>{account.email}</p>
      <div className={portalStyles.field}>
        <label htmlFor="edit-account-name">氏名・表示名</label>
        <input id="edit-account-name" className={portalStyles.portal} value={name}
          onChange={event => setName(event.target.value)} maxLength={100} />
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
        <button type="button" className={portalStyles.portal} disabled={!changed || busy || !name.trim()}
          onClick={() => void onSave({ id: account.id, name: name.trim(), permBits })}>
          {busy ? "保存中…" : "変更を保存"}
        </button>
        <button type="button" className={portalStyles.portal} disabled={busy} onClick={onCancel}>キャンセル</button>
      </div>
    </section>
  );
};
