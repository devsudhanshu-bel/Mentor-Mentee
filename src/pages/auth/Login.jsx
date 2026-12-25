import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { login, requestPasswordReset } from "../../api/auth.api";
import { messageOf, useStudentLook } from "../../student/helpers";
import { Logos, SpeechBubbles } from "../../student/ui";
import "@fontsource-variable/gabarito";
import "../../student/student.css";
import "./login.css";

const HOME = { ADMIN: "/admin/dashboard", SYSTEM_ADMIN: "/admin/dashboard", MENTOR: "/mentor/dashboard", STUDENT: "/student/dashboard", DEAN: "/nfa", ASSISTANT_DIRECTOR: "/nfa", DIRECTOR: "/nfa" };

/** Sign-in for everyone, with the first-time and forgotten-password step built in. */
const Login = () => {
  useStudentLook();
  const navigate = useNavigate();
  const [mode, setMode] = useState("signin"); // or "link"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showing, setShowing] = useState(false);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const signin = mode === "signin";
  const ended = new URLSearchParams(window.location.search).has("ended");

  const swap = () => {
    setMode(signin ? "link" : "signin");
    setErrors({});
    setSent("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const found = {
      ...(!/^\S+@\S+\.\S+$/.test(email.trim()) && { email: email.trim() ? "Enter your full email, like name@btech.christuniversity.in." : "Enter your email." }),
      ...(signin && !password && { password: "Enter your password." }),
    };
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (signin) {
        const { user } = (await login(email.trim(), password, remember)).data;
        const mustChange = user.mustChangePassword && !["ADMIN", "SYSTEM_ADMIN"].includes(user.role);
        navigate(mustChange ? "/change-password" : HOME[user.role] ?? "/", { replace: true });
      } else {
        const answer = await requestPasswordReset(email.trim());
        setSent(answer?.message || "If this email has an account, a link to set your password is on its way.");
      }
    } catch (error) {
      setErrors({ form: messageOf(error, signin ? "You could not be signed in. Please check your details and try again." : "The link could not be sent. Please try again.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <section className="login-art">
        <div className="login-logos"><Logos /></div>
        <SpeechBubbles />
        <p className="login-line">Your marks, meetings and mentor in one place</p>
      </section>
      <section className="login-side">
        <div>
          <h1>{signin ? "Sign in" : "Set your password"}</h1>
          {!signin && !sent && <p style={{ marginBottom: 18 }}>We will email you a link. It works for your first password and for a forgotten one.</p>}
          {signin && ended && <p role="status" className="s-note butter" style={{ marginBottom: 18 }}>You were signed out. Please sign in again.</p>}
          {sent && <p role="status" className="s-note sage s-pop" style={{ marginBottom: 18 }}>{sent}</p>}
          <form onSubmit={submit} noValidate>
            <label className="s-field">
              <span>College email</span>
              <input className="s-input" type="email" name="username" autoComplete="username" value={email} onChange={(event) => { setEmail(event.target.value); setErrors({}); }} aria-invalid={Boolean(errors.email)} aria-describedby="email-problem" />
            </label>
            <p id="email-problem" role="alert" className="s-error login-gap">{errors.email}</p>
            {signin && (
              <>
                <label className="s-field" htmlFor="password"><span>Password</span></label>
                <div style={{ position: "relative" }}>
                  <input id="password" className="s-input" style={{ paddingRight: 84 }} type={showing ? "text" : "password"} name="password" autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setErrors({}); }} aria-invalid={Boolean(errors.password)} aria-describedby="password-problem" />
                  <button type="button" className="login-show" aria-label={showing ? "Hide password" : "Show password"} onClick={() => setShowing(!showing)}>{showing ? "Hide" : "Show"}</button>
                </div>
                <p id="password-problem" role="alert" className="s-error login-gap">{errors.password}</p>
                <label className="login-keep"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />Keep me signed in</label>
              </>
            )}
            {errors.form && <p role="alert" className="s-note peach">{errors.form}</p>}
            <button type="submit" className="s-btn login-wide" disabled={busy}>{busy ? (signin ? "Signing in…" : "Sending…") : signin ? "Sign in" : "Send me a link"}</button>
          </form>
          <button type="button" className="s-ghost login-wide" onClick={swap}>{signin ? "First time, or forgot password?" : "Back to sign in"}</button>
          <p className="s-muted" style={{ marginTop: 20, textAlign: "center" }}><Link className="underline" to="/about">About the portal</Link> and <Link className="underline" to="/privacy">privacy policy</Link></p>
        </div>
      </section>
    </main>
  );
};

export default Login;
