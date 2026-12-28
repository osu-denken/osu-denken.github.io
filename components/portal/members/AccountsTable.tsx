import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { accountPermissionLabel } from "@lib/portal/member-management";
import type { ManagedAccount } from "@lib/portal/member-management";

interface Props {
  accounts: ManagedAccount[];
  busy: boolean;
  onEdit: (account: ManagedAccount) => void;
  onToggleStatus: (account: ManagedAccount) => void;
}

export const AccountsTable = ({ accounts, busy, onEdit, onToggleStatus }: Props) => (
  <section>
    <h2 className={portalStyles.sectionTitle}>外部アカウント</h2>
    <div className={portalStyles.tableScroll}>
      <table>
        <thead><tr><th>表示名</th><th>メールアドレス</th><th>状態</th><th>付与権限</th><th>操作</th></tr></thead>
        <tbody>{accounts.map(account => (
          <tr key={account.id}>
            <td>{account.name}</td>
            <td>{account.email}</td>
            <td>{account.status === "active" ? "有効" : "停止中"}</td>
            <td>{accountPermissionLabel(account.permBits)}</td>
            <td>
              <button type="button" className={portalStyles.portal} disabled={busy}
                onClick={() => onEdit(account)}>編集</button>{" "}
              <button type="button" className={portalStyles.portal} disabled={busy}
                onClick={() => onToggleStatus(account)}>
                {account.status === "active" ? "停止" : "再有効化"}
              </button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
    {accounts.length === 0 && <p className={styles.description}>登録済みの外部アカウントはいません。</p>}
  </section>
);
