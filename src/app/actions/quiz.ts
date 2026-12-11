"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { QuizResult } from "@/lib/types";

/**
 * Sends answers to submit_quiz(), which grades them in the database, enforces station locks and
 * records the result. The browser never sees the correct answers before submitting.
 * `answers` are option indexes in the stored order; position null means the final exam.
 */
export async function submitQuiz(
  courseId: string,
  position: number | null,
  answers: number[],
): Promise<{ result: QuizResult } | { error: string }> {
  if (typeof courseId !== "string" || !courseId || courseId.length > 64) return { error: "Unknown course." };
  if (position !== null && (!Number.isInteger(position) || position < 0 || position > 100))
    return { error: "Unknown lesson." };
  if (!Array.isArray(answers) || answers.length > 50 || !answers.every((a) => Number.isInteger(a) && a >= 0 && a < 10))
    return { error: "Answer every question." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_quiz", {
    p_course: courseId,
    p_position: position,
    p_answers: answers,
  });
  if (error) {
    // Messages raised by submit_quiz() are written for learners; anything else gets a generic line.
    const known: [string, string][] = [
      ["Not signed in", "Not signed in"],
      ["Course not available", "Course not available"],
      ["This station is locked", "This lesson is locked"],
      ["Pass every station test to unlock the final exam", "Pass every lesson test to unlock the final exam"],
      ["This test is not ready yet", "This test is not ready yet"],
      ["Answer every question", "Answer every question"],
    ];
    return { error: known.find(([k]) => error.message.includes(k))?.[1] ?? "Your answers couldn’t be checked. Try again." };
  }
  // Progress changed: drop cached prefetches of the dashboard, library and course pages.
  revalidatePath("/", "layout");
  return { result: data as QuizResult };
}
