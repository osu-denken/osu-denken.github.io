import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { dateLabel } from "@lib/member";
import { accountPermissionLabel } from "@lib/portal/member-management";
import type { PendingInvite } from "@lib/portal/member-management";

interface Props {
  invites: PendingInvite[];
  busy: boolean;
  onCancel: (invite: PendingInvite) => void;
}

export const PendingInvitesTable = ({ invites, busy, onCancel }: Props) => (
  <section style={{ marginTop: "2rem" }}>
    <h3>招待中</h3>
    <div className={portalStyles.tableScroll}>
      <table>
        <thead><tr><th>表示名</th><th>メールアドレス</th><th>付与権限</th><th>有効期限</th><th>操作</th></tr></thead>
        <tbody>{invites.map(invite => (
          <tr key={invite.id}>
            <td>{invite.name}</td>
            <td>{invite.email}</td>
            <td>{accountPermissionLabel(invite.permBits)}</td>
            <td>{dateLabel(invite.expiresAt)}</td>
            <td><button type="button" className={portalStyles.portal} disabled={busy}
              onClick={() => onCancel(invite)}>招待を取り消す</button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
    {invites.length === 0 && <p className={styles.description}>有効な招待はありません。</p>}
  </section>
);
