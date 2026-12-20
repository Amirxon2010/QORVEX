import type { SupabaseClient } from "@supabase/supabase-js";

export type ExamQuestion = { stage: number; prompt: string; options: string[] };
export type ExamRecord = { id: string; title: string; minutes: number; questions: ExamQuestion[] };
export type AttemptRecord = { exam: string; student: string; deadline: string; answers: Record<string, number>; score: number | null; revision: number };

function normalizeAttempt(data: unknown): AttemptRecord {
  const row = (Array.isArray(data) ? data[0] : data) as AttemptRecord | null;
  if (!row || typeof row.exam !== "string" || typeof row.revision !== "number") {
    throw new Error("Imtihon urinishidan kutilgan javob olinmadi.");
  }
  return row;
}

export async function listAvailableExams(client: SupabaseClient): Promise<ExamRecord[]> {
  const { data, error } = await client
    .from("exams")
    .select("id,title,minutes,questions")
    .order("title", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ExamRecord[];
}

export async function startExam(client: SupabaseClient, examId: string): Promise<AttemptRecord> {
  const { data, error } = await client.rpc("exam_step", {
    eid: examId, payload: null, expected: null, finish: false,
  });
  if (error) throw error;
  return normalizeAttempt(data);
}

export async function saveExamProgress(
  client: SupabaseClient,
  examId: string,
  answers: Record<string, number>,
  revision: number,
  finish = false,
): Promise<AttemptRecord> {
  const { data, error } = await client.rpc("exam_step", {
    eid: examId, payload: answers, expected: revision, finish,
  });
  if (error) throw error;
  return normalizeAttempt(data);
}

export function toAnswerMap(answers: Record<string, number> | null | undefined): Record<number, number> {
  return Object.fromEntries(Object.entries(answers ?? {}).map(([key, value]) => [Number(key), value]));
}