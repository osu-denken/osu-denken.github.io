import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import styles from "@styles/Page.module.css";
import portalStyles from "@styles/Portal.module.css";
import type { CreateMemberInput } from "@lib/portal/member-management";

interface Props {
  busy: boolean;
  onSubmit: (input: CreateMemberInput) => Promise<boolean>;
  onCancel: () => void;
}

export const MemberCreateForm = ({ busy, onSubmit, onCancel }: Props) => {
  const [studentId, setStudentId] = useState("");
  const [name, setName] = useState("");
  const [furigana, setFurigana] = useState("");
  const [joinDate, setJoinDate] = useState("");

  // 静的HTMLとの hydration mismatch を避けるため、ローカル日付はマウント後に設定する。
  useEffect(() => {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
      .toISOString().slice(0, 10);
    setJoinDate(localDate);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const saved = await onSubmit({ studentId: studentId.trim(), name: name.trim(), furigana: furigana.trim(), joinDate });
    if (!saved) return;
    setStudentId("");
    setName("");
    setFurigana("");
    setJoinDate("");
  };

  return (
    <section className={portalStyles.memberEditor}>
      <h2>新規部員の追加</h2>
      <p className={styles.description}>
        学籍番号から大学メールアドレスを決定し、在籍中の一般部員として登録します。
        ポータルアカウントは本人が初回ログインしたときに連携されます。
      </p>
      <form onSubmit={submit}>
        <div className={portalStyles.fieldGrid}>
          <div className={portalStyles.field}>
            <label htmlFor="new-member-student-id">学籍番号</label>
            <input id="new-member-student-id" className={portalStyles.portal} value={studentId}
              onChange={event => setStudentId(event.target.value)} placeholder="s99x999"
              pattern="[sS]?\\d{2}[a-zA-Z]\\d{3}" maxLength={7} autoComplete="off" spellCheck={false}
              title="例：s25h033 または 25h033" required />
          </div>
          <div className={portalStyles.field}>
            <label htmlFor="new-member-name">氏名</label>
            <input id="new-member-name" className={portalStyles.portal} value={name}
              onChange={event => setName(event.target.value)} maxLength={100} required />
          </div>
          <div className={portalStyles.field}>
            <label htmlFor="new-member-furigana">ふりがな</label>
            <input id="new-member-furigana" className={portalStyles.portal} value={furigana}
              onChange={event => setFurigana(event.target.value)} maxLength={100} />
          </div>
          <div className={portalStyles.field}>
            <label htmlFor="new-member-join-date">入部日</label>
            <input id="new-member-join-date" type="date" className={portalStyles.portal}
              value={joinDate} onChange={event => setJoinDate(event.target.value)} />
          </div>
        </div>
        <div className={portalStyles.editorActions}>
          <button type="submit" className={portalStyles.portal} disabled={busy}>
            {busy ? "追加中…" : "部員を追加"}
          </button>
          <button type="button" className={portalStyles.portal} disabled={busy} onClick={onCancel}>キャンセル</button>
        </div>
      </form>
    </section>
  );
};
