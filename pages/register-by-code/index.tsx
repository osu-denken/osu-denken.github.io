import type { NextPage } from "next";
import styles from "@styles/Page.module.css";
import { useEffect } from "react";
import { apiJson, readIdToken } from "@lib/api";

const RegisterByCodePage : NextPage = () => {
    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const email = form.get("email") as string;
        const password = form.get("password") as string;
        const passphrase = form.get("passphrase") as string;

        apiJson("/user/register", {
            method: "POST",
            auth: false,
            body: JSON.stringify({ email, password, passphrase })
        }).then((data: any) => {
            if (data.error) {
                if (data.error.message === "EMAIL_EXISTS") {
                    alert("そのメールアドレスは既に登録されています。既存アカウントでログインしてから、この招待リンクをもう一度開いてください。");
                    return;
                }

            
                if (data.message === "Invalid passphrase or invite code") {
                    alert("招待コードが間違っています。");
                    return;
                }

                console.error("error:", data);
                return;
            }

            if (data.success) {
                alert(data.verificationRequired ? "登録しました。確認メールを開いてメールアドレスを確認してからログインしてください。" : "ユーザー登録が完了しました。ログインページに移動します。");
                window.location.href = "/?i=portal/#login";
            } else {
                console.error("Registration failed:", data);
                alert("ユーザー登録に失敗しました。");
            }
        })
        .catch(err => {
            console.error("通信エラー or 想定外:", err);
            alert("サーバーと通信できませんでした。");
        });
    }

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        if (readIdToken()) {
            if (code) {
                apiJson("/accounts/accept-invite", {
                    method: "POST",
                    body: JSON.stringify({ token: code })
                }).then((data: any) => {
                    if (data.success) {
                        alert("招待を受け取りました。ポータルへ移動します。");
                        window.location.href = "/portal/";
                    } else {
                        alert(data.message || "招待を受け取れませんでした。招待先のメールアドレスでログインしているか確認してください。");
                    }
                }).catch(error => {
                    console.error("Failed to accept account invitation:", error);
                    alert("招待を受け取れませんでした。");
                });
                return;
            }
            alert("すでにログインしているため、ポータルページに移動します。");
            window.location.href = "/portal";
            return;
        }

        // 招待コード ?code=... があるときは合言葉は非表示にする。
        const code = params.get("code");
        if (code) {
            apiJson("/invite/validate", {
                method: "POST",
                auth: false,
                body: JSON.stringify({ code })
            }).then((data: any) => {
                if (!data.valid) {
                    alert("この招待コードは無効か期限切れです。");
                    window.location.href = "/register-by-code/";
                }
            }).catch(e => console.error("Failed to validate invite code:", e));

            const passphraseInput = document.querySelector('input[name="passphrase"]') as HTMLInputElement;
            if (passphraseInput) {
                passphraseInput.value = code;
                passphraseInput.style.display = "none";
                const passphraseLabel = document.getElementById("passphrase-label");
                if (passphraseLabel) {
                    passphraseLabel.style.display = "none";
                }
            }
        }
    }, []);

    return (
        <div className={styles.container}>
            <main className={styles.main}>
                <h1>新規ユーザー登録</h1>
                <p className={styles.description}>
                    招待された方のアカウントを作成します。<br />
                    部員名簿への登録は必要ありません。
                    <br />
                    <br />
                    招待時に指定されたメールアドレスを入力してください。
                </p>
                <form onSubmit={handleSubmit}>
                    <label>
                        招待されたメールアドレス
                        <input type="text" name="email" />
                    </label>
                    <label>
                        パスワード
                        <input type="password" name="password" />
                    </label>
                    <label id="passphrase-label">
                        招待コード{/* 合言葉 */}
                        <input type="text" name="passphrase" />
                    </label>
                    <br />
                    <input type="submit" value="作成する" />
                </form>

            </main>
        </div>
    );
};

export default RegisterByCodePage;