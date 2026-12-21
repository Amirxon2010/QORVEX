import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, Clock3, Plus, RefreshCw, Building2, Home, LogOut } from "lucide-react";
import { saveExamProgress, startExam, toAnswerMap, type AttemptRecord, type ExamRecord } from "../lib/exams";

type Props = { client: SupabaseClient | null; userId: string | null; onRequireLogin: () => void };
type Membership = { org: string; role: "admin" | "teacher" | "student" };
type DraftQuestion = { prompt: string; options: string[]; key: number };
const blankQuestion = (): DraftQuestion => ({ prompt: "", options: ["", "", "", ""], key: 0 });

export default function ExamWorkspace({ client, userId, onRequireLogin }: Props) {
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeOrg, setActiveOrg] = useState("");
  const [selected, setSelected] = useState<ExamRecord | null>(null);
  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const autoFinishRef = useRef(false);
  const [notice, setNotice] = useState("");
  const [orgName, setOrgName] = useState("");
  const [examFormOpen, setExamFormOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"student" | "teacher">("student");
  const [examTitle, setExamTitle] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [drafts, setDrafts] = useState<DraftQuestion[]>([blankQuestion(), blankQuestion(), blankQuestion()]);

  async function refreshWorkspace() {
    if (!client) return;
    setLoading(true); setNotice("");
    try {
      const { data: memberRows, error: memberError } = await client.from("memberships").select("org,role").order("role");
      if (memberError) throw memberError;
      const rows = (memberRows ?? []) as Membership[];
      setMemberships(rows);
      const targetOrg = activeOrg && rows.some((row) => row.org === activeOrg) ? activeOrg : rows[0]?.org ?? "";
      if (targetOrg !== activeOrg) setActiveOrg(targetOrg);
      if (!targetOrg) { setExams([]); return; }
      const { data, error } = await client.from("exams").select("id,title,minutes,questions").eq("org", targetOrg).order("title", { ascending: true });
      if (error) throw error;
      setExams((data ?? []) as ExamRecord[]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Ma’lumotlarni yuklash amalga oshmadi.");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    // Auth state can change while this workspace remains mounted. Reset any
    // user-scoped state first so a previous account's data is never displayed.
    setSelected(null);
    setAttempt(null);
    setAnswers({});
    setIndex(0);
    setFinished(false);
    setSecondsLeft(0);
    autoFinishRef.current = false;
    setMemberships([]);
    setExams([]);
    setActiveOrg("");
    setNotice("");

    if (!client || !userId) {
      setLoading(false);
      return;
    }
    void refreshWorkspace();
  }, [client, userId]);

  async function createOrganization(event: FormEvent) {
    event.preventDefault();
    if (!client) return;
    setSaving(true); setNotice("");
    try {
      const { error } = await client.rpc("create_organization", { label: orgName.trim() });
      if (error) throw error;
      setOrgName("");
      await refreshWorkspace();
      setNotice("Tashkilot yaratildi. Siz administrator sifatida qo‘shildingiz.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Tashkilot yaratilmadi."); }
    finally { setSaving(false); }
  }

  async function publishExam(event: FormEvent) {
    event.preventDefault();
    if (!client || !activeOrg) return;
    setSaving(true); setNotice("");
    try {
      const items = drafts.map((question, i) => ({ stage: i + 1, prompt: question.prompt.trim(), options: question.options.map((option) => option.trim()), key: question.key }));
      const { error } = await client.rpc("publish_exam", { tenant: activeOrg, label: examTitle.trim(), duration: minutes, items });
      if (error) throw error;
      setExamTitle(""); setDrafts([blankQuestion(), blankQuestion(), blankQuestion()]); setExamFormOpen(false);
      await refreshWorkspace();
      setNotice("Imtihon e’lon qilindi.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Imtihon e’lon qilinmadi."); }
    finally { setSaving(false); }
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    if (!client || !activeOrg) return;
    setSaving(true); setNotice("");
    try {
      const { error } = await client.rpc("add_member", { tenant: activeOrg, member_email: memberEmail.trim(), assigned_role: memberRole });
      if (error) throw error;
      setMemberEmail("");
      setNotice(`A’zo ${memberRole === "student" ? "o‘quvchi" : "o‘qituvchi"} sifatida tashkilotga qo‘shildi.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "A’zoni qo‘shib bo‘lmadi."); }
    finally { setSaving(false); }
  }
  async function begin(exam: ExamRecord) {
    if (!client) return;
    setSaving(true); setNotice("");
    try {
      const current = await startExam(client, exam.id);
      const restoredAnswers = toAnswerMap(current.answers);
      const firstUnanswered = exam.questions.findIndex((_, questionIndex) => restoredAnswers[questionIndex] === undefined);
      setSelected(exam); setAttempt(current); setAnswers(restoredAnswers);
      setIndex(firstUnanswered === -1 ? exam.questions.length - 1 : firstUnanswered);
      setFinished(current.score !== null);
      setSecondsLeft(Math.max(0, Math.ceil((Date.parse(current.deadline) - Date.now()) / 1000)));
      autoFinishRef.current = false;
    } catch (error) { setNotice(error instanceof Error ? error.message : "Imtihonni boshlash amalga oshmadi."); }
    finally { setSaving(false); }
  }

  async function chooseAnswer(optionIndex: number) {
    if (!client || !selected || !attempt || saving || finished) return;
    const nextAnswers = { ...answers, [index]: optionIndex };
    setAnswers(nextAnswers);
    setSaving(true);
    setNotice("");
    try {
      const updated = await saveExamProgress(
        client,
        selected.id,
        Object.fromEntries(Object.entries(nextAnswers).map(([key, value]) => [key, value])),
        attempt.revision,
        false,
      );
      setAttempt(updated);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Javobni avtomatik saqlash amalga oshmadi. Keyingi bosqichdan oldin qayta urinib ko‘ring.");
    } finally {
      setSaving(false);
    }
  }

  async function moveNext() {
    if (!client || !selected || !attempt) return;
    setSaving(true); setNotice("");
    try {
      const updated = await saveExamProgress(client, selected.id, Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v])), attempt.revision, false);
      setAttempt(updated); setIndex((value) => Math.min(value + 1, selected.questions.length - 1));
    } catch (error) { setNotice(error instanceof Error ? error.message : "Javoblarni saqlash amalga oshmadi."); }
    finally { setSaving(false); }
  }

  async function finish() {
    if (!client || !selected || !attempt) return;
    setSaving(true); setNotice("");
    try {
      const updated = await saveExamProgress(client, selected.id, Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v])), attempt.revision, true);
      setAttempt(updated); setFinished(true);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Imtihonni yakunlash amalga oshmadi."); }
    finally { setSaving(false); }
  }

  useEffect(() => {
    if (!client || !selected || !attempt || finished || attempt.score !== null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((Date.parse(attempt.deadline) - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !saving && !autoFinishRef.current) {
        autoFinishRef.current = true;
        setSaving(true);
        setNotice("Vaqt tugadi. Imtihon serverda yakunlanmoqda…");
        void saveExamProgress(
          client,
          selected.id,
          Object.fromEntries(Object.entries(answers).map(([key, value]) => [key, value])),
          attempt.revision,
          true,
        ).then((updated) => {
          setAttempt(updated);
          setFinished(true);
          setNotice("Vaqt tugadi. Imtihon avtomatik yakunlandi.");
        }).catch((error) => {
          autoFinishRef.current = false;
          setNotice(error instanceof Error ? error.message : "Imtihonni avtomatik yakunlab bo‘lmadi. Qayta urinib ko‘ring.");
        }).finally(() => setSaving(false));
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [client, selected, attempt, answers, finished, saving]);

  const exitActions = <div className="workspace-actions"><button className="secondary-button" onClick={onRequireLogin}><Home size={15}/> Bosh sahifa / kabinet</button>{userId && <button className="secondary-button" onClick={() => void client?.auth.signOut()}><LogOut size={15}/> Hisobdan chiqish</button>}</div>;

  if (!client) return <section className="panel account-panel">{exitActions}<BookOpenCheck size={26}/><h2>Haqiqiy imtihonlar uchun tizimga kiring</h2><p>Imtihonlar shaxsiy hisob va tashkilot a’zoligi orqali ko‘rsatiladi.</p><button className="primary-button" onClick={onRequireLogin}>Kabinetga kirish <ArrowRight size={16}/></button></section>;

  if (selected && attempt) {
    if (finished || attempt.score !== null) return <section className="panel result">{exitActions}<CheckCircle2 size={32}/><small>IMTIHON YAKUNLANDI</small><h2>{attempt.score ?? 0} / {selected.questions.length}</h2><p>{selected.title}</p><p className="muted">Natija serverda qayd etildi.</p><button className="primary-button" onClick={() => { setSelected(null); setAttempt(null); setFinished(false); }}>Imtihonlar ro‘yxatiga qaytish <ArrowLeft size={16}/></button></section>;
    const question = selected.questions[index];
    return <section className="panel quiz-panel">{exitActions}<div className="panel-top"><div><small>{question.stage === 1 ? "ASOSIY BILIM" : question.stage === 2 ? "AMALIY TOPSHIRIQ" : "MANTIQIY TAHLIL"}</small><h2>{selected.title}</h2></div><span className="counter">{index + 1} / {selected.questions.length}</span></div>
      <div className="progress"><span style={{ width: `${((index + 1) / selected.questions.length) * 100}%` }}/></div><div className="deadline"><Clock3 size={14}/> Qolgan vaqt: {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:{String(secondsLeft % 60).padStart(2, "0")} <span aria-live="polite">{saving ? "· Javob saqlanmoqda…" : "· Javoblar avtomatik saqlanadi"}</span></div>
      <h3 className="question">{question.prompt}</h3><div className="answers">{question.options.map((option, optionIndex) => <button key={`${index}-${optionIndex}`} className={answers[index] === optionIndex ? "answer selected" : "answer"} disabled={saving} onClick={() => void chooseAnswer(optionIndex)}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div>
      {notice && <p role="alert" className="notice">{notice}</p>}<div className="quiz-footer"><button className="secondary-button" disabled={index === 0 || saving} onClick={() => setIndex((value) => value - 1)}>Oldingi</button>{index < selected.questions.length - 1 ? <button className="primary-button" disabled={saving || answers[index] === undefined} onClick={() => void moveNext()}>{saving ? "Saqlanmoqda…" : "Saqlash va keyingi"} <ArrowRight size={16}/></button> : <button className="primary-button" disabled={saving || answers[index] === undefined} onClick={() => void finish()}>{saving ? "Yakunlanmoqda…" : "Imtihonni yakunlash"} <CheckCircle2 size={16}/></button>}</div>
    </section>;
  }

  const currentMembership = memberships.find((row) => row.org === activeOrg);
  const canPublish = currentMembership?.role === "admin" || currentMembership?.role === "teacher";
  const canTake = currentMembership?.role === "student";

  return <section className="panel exam-list">
    <div className="panel-top"><div><small>QORVEX / ASSESSMENT</small><h2>Imtihonlar markazi</h2></div><BookOpenCheck size={25}/></div>
    {memberships.length === 0 && !loading ? <div className="onboarding"><Building2 size={26}/><h3>Tashkilotingizni yarating</h3><p className="muted">Yangi tashkilot ochganingizda siz administrator bo‘lasiz va imtihonlar yaratishingiz mumkin.</p><form onSubmit={(event) => void createOrganization(event)}><input required minLength={1} maxLength={100} value={orgName} onChange={(event) => setOrgName(event.target.value)} placeholder="Tashkilot nomi"/><button className="primary-button" disabled={saving || !orgName.trim()}>{saving ? "Yaratilmoqda…" : "Tashkilot yaratish"} <ArrowRight size={15}/></button></form></div> : null}
    {memberships.length > 1 && <label className="org-picker">Tashkilot<select value={activeOrg} onChange={(event) => { const org = event.target.value; setActiveOrg(org); if (client) void client.from("exams").select("id,title,minutes,questions").eq("org", org).order("title", { ascending: true }).then(({ data, error }) => { if (error) setNotice(error.message); else setExams((data ?? []) as ExamRecord[]); }); }}>{memberships.map((row) => <option key={row.org} value={row.org}>{row.org.slice(0, 8)}… · {row.role}</option>)}</select></label>}
    {currentMembership?.role === "admin" && <div className="member-management"><small>ORGANIZATION / MEMBERS</small><h3>A’zo qo‘shish</h3><p className="muted">Foydalanuvchi avval QORVEX’da ro‘yxatdan o‘tgan bo‘lishi kerak. Email orqali o‘qituvchi yoki o‘quvchi sifatida biriktiring.</p><form onSubmit={(event) => void addMember(event)}><input type="email" required maxLength={320} value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="foydalanuvchi@example.com"/><select value={memberRole} onChange={(event) => setMemberRole(event.target.value as "student" | "teacher")}><option value="student">O‘quvchi</option><option value="teacher">O‘qituvchi</option></select><button className="primary-button" disabled={saving || !memberEmail.trim()}>{saving ? "Qo‘shilmoqda…" : "A’zoni qo‘shish"} <Plus size={15}/></button></form></div>}
    {canPublish && <div className="authoring"><div className="authoring-head"><div><small>ADMIN / TEACHER</small><h3>Imtihon yaratish</h3></div><button className="secondary-button" onClick={() => setExamFormOpen((open) => !open)}><Plus size={15}/>{examFormOpen ? "Yopish" : "Yangi imtihon"}</button></div>
      {examFormOpen && <form className="exam-form" onSubmit={(event) => void publishExam(event)}><label>Imtihon nomi<input required minLength={1} maxLength={140} value={examTitle} onChange={(event) => setExamTitle(event.target.value)} placeholder="Masalan: Kirish sinovi"/></label><label>Davomiyligi (daqiqada)<input type="number" min={1} max={240} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}/></label>
        {drafts.map((draft, questionIndex) => <fieldset className="question-editor" key={questionIndex}><legend>{questionIndex + 1}-bosqich · {["Asosiy bilim","Amaliy topshiriq","Mantiqiy tahlil"][questionIndex]}</legend><label>Savol<input required maxLength={1500} value={draft.prompt} onChange={(event) => setDrafts((old) => old.map((q, i) => i === questionIndex ? { ...q, prompt: event.target.value } : q))}/></label><div className="option-editor">{draft.options.map((option, optionIndex) => <label key={optionIndex}>Variant {String.fromCharCode(65 + optionIndex)}<input required maxLength={400} value={option} onChange={(event) => setDrafts((old) => old.map((q, i) => i === questionIndex ? { ...q, options: q.options.map((v, j) => j === optionIndex ? event.target.value : v) } : q))}/></label>)}</div><label>To‘g‘ri javob<select value={draft.key} onChange={(event) => setDrafts((old) => old.map((q, i) => i === questionIndex ? { ...q, key: Number(event.target.value) } : q))}><option value={0}>A</option><option value={1}>B</option><option value={2}>C</option><option value={3}>D</option></select></label></fieldset>)}
        <button className="primary-button" disabled={saving}>{saving ? "E’lon qilinmoqda…" : "Imtihonni e’lon qilish"} <ArrowRight size={16}/></button></form>}</div>}
    {canTake && <><p className="muted">Tashkilotingiz e’lon qilgan imtihonlar. Javoblar serverga saqlanadi va natija serverda hisoblanadi.</p>{loading ? <p className="muted">Imtihonlar yuklanmoqda…</p> : exams.length === 0 ? <div className="empty-state"><BookOpenCheck size={25}/><p>Hozircha sizga ochiq imtihon mavjud emas.</p></div> : <div className="exam-list-items">{exams.map((exam) => <article className="exam-item" key={exam.id}><div><h3>{exam.title}</h3><p><Clock3 size={13}/> {exam.minutes} daqiqa <span>·</span> {exam.questions.length} ta savol</p></div><button className="primary-button" disabled={saving} onClick={() => void begin(exam)}>{saving ? "Kuting…" : "Boshlash / davom ettirish"} <ArrowRight size={15}/></button></article>)}</div>}</>}
    {memberships.length > 0 && !canPublish && !canTake && <p className="muted">Bu tashkilotdagi rolingiz imtihon yaratish yoki topshirishga ruxsat bermaydi.</p>}
    {notice && <p role="alert" className="notice">{notice}</p>}<button className="text-button" onClick={() => void refreshWorkspace()}><RefreshCw size={14}/> Yangilash</button>
  </section>;
}