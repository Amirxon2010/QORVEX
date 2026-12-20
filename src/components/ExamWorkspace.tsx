import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, Clock3, RefreshCw } from "lucide-react";
import { listAvailableExams, saveExamProgress, startExam, toAnswerMap, type AttemptRecord, type ExamRecord } from "../lib/exams";

type Props = { client: SupabaseClient | null; onRequireLogin: () => void };

export default function ExamWorkspace({ client, onRequireLogin }: Props) {
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [selected, setSelected] = useState<ExamRecord | null>(null);
  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    if (!client) { setLoading(false); return () => { active = false; }; }
    void listAvailableExams(client).then((rows) => {
      if (active) setExams(rows);
    }).catch((error: unknown) => {
      if (active) setNotice(error instanceof Error ? error.message : "Imtihonlar yuklanmadi.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [client]);

  async function begin(exam: ExamRecord) {
    if (!client) return;
    setSaving(true); setNotice("");
    try {
      const current = await startExam(client, exam.id);
      setSelected(exam); setAttempt(current); setAnswers(toAnswerMap(current.answers));
      setIndex(0); setFinished(current.score !== null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Imtihonni boshlash amalga oshmadi.");
    } finally { setSaving(false); }
  }

  async function moveNext() {
    if (!client || !selected || !attempt) return;
    setSaving(true); setNotice("");
    try {
      const updated = await saveExamProgress(client, selected.id, Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v])), attempt.revision, false);
      setAttempt(updated); setIndex((value) => Math.min(value + 1, selected.questions.length - 1));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Javoblarni saqlash amalga oshmadi. Qayta urinib ko‘ring.");
    } finally { setSaving(false); }
  }

  async function finish() {
    if (!client || !selected || !attempt) return;
    setSaving(true); setNotice("");
    try {
      const updated = await saveExamProgress(client, selected.id, Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v])), attempt.revision, true);
      setAttempt(updated); setFinished(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Imtihonni yakunlash amalga oshmadi.");
    } finally { setSaving(false); }
  }

  if (!client) return <section className="panel account-panel">
    <BookOpenCheck size={26}/><h2>Haqiqiy imtihonlar uchun tizimga kiring</h2>
    <p>Imtihonlar shaxsiy hisob va tashkilot a’zoligi orqali ko‘rsatiladi.</p>
    <button className="primary-button" onClick={onRequireLogin}>Kabinetga kirish <ArrowRight size={16}/></button>
  </section>;

  if (selected && attempt) {
    if (finished || attempt.score !== null) return <section className="panel result">
      <CheckCircle2 size={32}/><small>IMTIHON YAKUNLANDI</small>
      <h2>{attempt.score ?? 0} / {selected.questions.length}</h2>
      <p>{selected.title}</p><p className="muted">Natija serverda qayd etildi.</p>
      <button className="primary-button" onClick={() => { setSelected(null); setAttempt(null); setFinished(false); }}>Imtihonlar ro‘yxatiga qaytish <ArrowLeft size={16}/></button>
    </section>;
    const question = selected.questions[index];
    return <section className="panel quiz-panel">
      <div className="panel-top"><div><small>{question.stage === 1 ? "ASOSIY BILIM" : question.stage === 2 ? "AMALIY TOPSHIRIQ" : "MANTIQIY TAHLIL"}</small><h2>{selected.title}</h2></div><span className="counter">{index + 1} / {selected.questions.length}</span></div>
      <div className="progress"><span style={{ width: `${((index + 1) / selected.questions.length) * 100}%` }}/></div>
      <div className="deadline"><Clock3 size={14}/> Yakunlash muddati: {new Date(attempt.deadline).toLocaleString()}</div>
      <h3 className="question">{question.prompt}</h3>
      <div className="answers">{question.options.map((option, optionIndex) => <button key={`${index}-${optionIndex}`} className={answers[index] === optionIndex ? "answer selected" : "answer"} disabled={saving} onClick={() => setAnswers((old) => ({ ...old, [index]: optionIndex }))}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div>
      {notice && <p role="alert" className="notice">{notice}</p>}
      <div className="quiz-footer"><button className="secondary-button" disabled={index === 0 || saving} onClick={() => setIndex((value) => value - 1)}>Oldingi</button>
        {index < selected.questions.length - 1 ? <button className="primary-button" disabled={saving || answers[index] === undefined} onClick={() => void moveNext()}>{saving ? "Saqlanmoqda…" : "Saqlash va keyingi"} <ArrowRight size={16}/></button> : <button className="primary-button" disabled={saving || answers[index] === undefined} onClick={() => void finish()}>{saving ? "Yakunlanmoqda…" : "Imtihonni yakunlash"} <CheckCircle2 size={16}/></button>}</div>
    </section>;
  }

  return <section className="panel exam-list">
    <div className="panel-top"><div><small>QORVEX / ASSESSMENT</small><h2>Mavjud imtihonlar</h2></div><BookOpenCheck size={25}/></div>
    <p className="muted">Tashkilotingiz tomonidan e’lon qilingan imtihonlar shu yerda ko‘rinadi. Boshlaganingizda urinish serverda yaratiladi.</p>
    {loading ? <p className="muted">Imtihonlar yuklanmoqda…</p> : exams.length === 0 ? <div className="empty-state"><BookOpenCheck size={25}/><p>Hozircha sizga ochiq imtihon mavjud emas.</p><small>O‘qituvchi yoki tashkilot administratori imtihon e’lon qilgach, shu yerda paydo bo‘ladi.</small></div> : <div className="exam-list-items">{exams.map((exam) => <article className="exam-item" key={exam.id}><div><h3>{exam.title}</h3><p><Clock3 size={13}/> {exam.minutes} daqiqa <span>·</span> {exam.questions.length} ta savol</p></div><button className="primary-button" disabled={saving} onClick={() => void begin(exam)}>{saving ? "Kuting…" : "Boshlash"} <ArrowRight size={15}/></button></article>)}</div>}
    {notice && <p role="alert" className="notice">{notice}</p>}
    <button className="text-button" onClick={() => { setLoading(true); setNotice(""); void listAvailableExams(client).then(setExams).catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Yuklash xatosi")).finally(() => setLoading(false)); }}><RefreshCw size={14}/> Yangilash</button>
  </section>;
}