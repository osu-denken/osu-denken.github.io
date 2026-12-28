import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import { dateLabel, roleLabel, statusLabel } from "@lib/member";
import type { AdminMember } from "@lib/member";

interface Props {
  members: AdminMember[];
  canManage: boolean;
  onSelect: (member: AdminMember) => void;
}

export const MembersTable = ({ members, canManage, onSelect }: Props) => (
  <section>
    <h2 className={portalStyles.sectionTitle}>部員名簿</h2>
    <div className={portalStyles.tableScroll}>
      <table>
        <thead><tr>
          <th>学籍番号</th><th>氏名</th><th>役職</th><th>在籍</th>
          {canManage && <th>アカウント</th>}<th>入部日</th>{canManage && <th>操作</th>}
        </tr></thead>
        <tbody>{members.map(member => (
          <tr key={member.id}>
            <td>{member.studentId}</td>
            <td><ruby>{member.name}<rp>（</rp><rt>{member.furigana}</rt><rp>）</rp></ruby></td>
            <td>{roleLabel(member.roleBits)}</td>
            <td>{statusLabel(member.status)}</td>
            {canManage && <td>{member.hasAccount ? "連携済み" : "未連携"}</td>}
            <td>{dateLabel(member.joinDate)}</td>
            {canManage && <td><button type="button" className={portalStyles.portal}
              onClick={() => onSelect(member)}>詳細・編集</button></td>}
          </tr>
        ))}</tbody>
      </table>
    </div>
    {members.length === 0 && <p className={styles.description}>該当する部員はいません。</p>}
  </section>
);
