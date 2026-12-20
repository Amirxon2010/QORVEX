import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type Session } from "@supabase/supabase-js";
import { ArrowRight, ArrowUpRight, BookOpenCheck, CheckCircle2, LogOut, Moon, Sun } from "lucide-react";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const demoQuestions = [
  { stage: "ASOSIY BILIM", prompt: "√144 nechaga teng?", options: ["10", "12", "14", "16"], answer: 1 },
  { stage: "AMALIY TOPSHIRIQ", prompt: "80 000 so‘mlik kitobga 15% chegirma berildi. Yangi narx qancha?", options: ["68 000", "65 000", "72 000", "70 000"], answer: 0 },
  { stage: "MANTIQIY TAHLIL", prompt: "Ketma-ketlikni davom ettiring: 2, 6, 12, 20, …", options: ["24", "28", "30", "32"], answer: 2 },
];

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [page, setPage] = useState<"home" | "practice" | "account">("home");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [notice, setNotice] = useState("");
  const [profileName, setProfileName] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let live = true;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (live) setSession(next);
    });
    void supabase.auth.getSession().then(({ data: initial, error }) => {
      if (live) setSession(error ? null : initial.session);
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);

  const score = useMemo(() => demoQuestions.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0), [answers]);
  const choose = (value: number) => setAnswers((old) => ({ ...old, [step]: value }));

  async function authenticate(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setNotice("");
    const result = register
      ? await supabase.auth.signUp({ email: email.trim(), password })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setNotice(result.error ? "Kirish amalga oshmadi. Ma’lumotlarni tekshiring." : register ? "Tasdiqlash xati yuborildi. Pochtangizni tekshiring." : "Muvaffaqiyatli kirdingiz.");
  }

  function startPractice() {
    setAnswers({});
    setStep(0);
    setFinished(false);
    setPage("practice");
  }

  return <div className="app-shell" data-theme={theme}>
    <header className="topbar">
      <button className="brand" onClick={() => setPage("home")} aria-label="QORVEX bosh sahifa"><span className="brand-mark">Q</span> QORVEX</button>
      <nav aria-label="Asosiy navigatsiya">
        <button onClick={() => setPage("home")}>Bosh sahifa</button>
        <button onClick={startPractice}>Sinov imtihoni</button>
        <button onClick={() => setPage("account")}>Kabinet</button>
      </nav>
      <div className="top-actions">
        <button className="icon-button" aria-label="Mavzuni almashtirish" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>
        {session ? <button className="outline-button" onClick={() => void supabase?.auth.signOut()}><LogOut size={16}/> Chiqish</button> : <button className="outline-button" onClick={() => setPage("account")}>Kirish <ArrowUpRight size={16}/></button>}
      </div>
    </header>

    <main>
      {page === "home" && <><section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span/> INTELLIGENCE. WITHOUT LIMITS.</div>
          <h1>Bilimingizni<br/><em>sinab ko‘ring.</em></h1>
          <p>Uch bosqichli sinovda bilim, amaliy fikrlash va mantiqiy tahlil ko‘nikmalaringizni tekshiring.</p>
          <div className="hero-actions"><button className="primary-button" onClick={startPractice}>Sinovni boshlash <ArrowRight size={17}/></button><button className="secondary-button" onClick={() => setPage("account")}>Shaxsiy kabinet</button></div>
        </div>
        <div className="orbit-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit orbit-three"/><div className="planet"><BookOpenCheck size={58}/></div><span className="satellite sat-a"/><span className="satellite sat-b"/></div>
      </section>
      <section className="stage-grid"><article><small>01 / 03</small><h2>Asosiy bilim</h2><p>Asosiy tushunchalar va bilimlarni esga oling.</p></article><article><small>02 / 03</small><h2>Amaliy topshiriq</h2><p>Bilimingizni real masalalarda qo‘llang.</p></article><article><small>03 / 03</small><h2>Mantiqiy tahlil</h2><p>Qonuniyatni toping va xulosa chiqaring.</p></article></section></>}

      {page === "practice" && <section className="panel quiz-panel">
        {!finished ? <><div className="panel-top"><div><small>{demoQuestions[step].stage}</small><h2>Sinov imtihoni</h2></div><span className="counter">{step + 1} / {demoQuestions.length}</span></div>
          <div className="progress"><span style={{width: ((step + 1) / demoQuestions.length * 100) + "%"}}/></div>
          <h3 className="question">{demoQuestions[step].prompt}</h3>
          <div className="answers">{demoQuestions[step].options.map((option, i) => <button key={option} className={answers[step] === i ? "answer selected" : "answer"} onClick={() => choose(i)}><span>{String.fromCharCode(65 + i)}</span>{option}</button>)}</div>
          <div className="quiz-footer"><button className="secondary-button" disabled={step === 0} onClick={() => setStep((n) => n - 1)}>Oldingi</button>{step < demoQuestions.length - 1 ? <button className="primary-button" disabled={answers[step] === undefined} onClick={() => setStep((n) => n + 1)}>Keyingi <ArrowRight size={16}/></button> : <button className="primary-button" disabled={answers[step] === undefined} onClick={() => setFinished(true)}>Yakunlash <CheckCircle2 size={16}/></button>}</div>
        </> : <div className="result"><small>NATIJA</small><h2>{score} / {demoQuestions.length}</h2><p>Sinov yakunlandi. Bu lokal mashq natijasi, rasmiy baholash emas.</p><button className="primary-button" onClick={startPractice}>Qayta boshlash <ArrowRight size={16}/></button></div>}
      </section>}

      {page === "account" && <section className="panel account-panel">
        {session ? <><small>QORVEX ID</small><h2>Shaxsiy kabinet</h2><p className="muted">{session.user.email}</p><p>Auth ulanishi faol. Tashkilotga biriktirish va rollar Supabase administrator tomonidan boshqariladi.</p><button className="primary-button" onClick={() => void supabase?.auth.signOut()}>Chiqish <LogOut size={16}/></button></> :
        <><small>QORVEX ID</small><h2>{register ? "Hisob ochish" : "Kabinetga kirish"}</h2>{!supabase && <p className="notice">Supabase environment sozlamalari hali kiritilmagan.</p>}
          <form onSubmit={(e) => void authenticate(e)}><label>Elektron pochta<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)}/></label><label>Parol<input type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 12 : 1} required value={password} onChange={(e) => setPassword(e.target.value)}/></label><button className="primary-button" disabled={!supabase}>{register ? "Ro‘yxatdan o‘tish" : "Kirish"} <ArrowRight size={16}/></button></form>
          <p role="status" className="notice">{notice}</p><button className="text-button" onClick={() => {setRegister(!register);setNotice("");}}>{register ? "Hisobim bor" : "Hisob ochish"}</button>
        </>}
      </section>}
    </main>
    <footer>© QORVEX · BILIM VA TAHLIL PLATFORMASI · 2026</footer>
  </div>;
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);
