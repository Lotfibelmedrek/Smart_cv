"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PageTransition } from "@/components/layout/PageTransition";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadInterviewSummaryPdf } from "@/lib/pdf-export";
import { cn } from "@/lib/utils";

type QuestionKind = "intro" | "technical" | "behavioral";

type InterviewQuestion = {
  id: number;
  kind: QuestionKind;
  text: string;
  expectedKeywords: string[];
};

type Evaluation = {
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
};

type AnswerRecord = {
  question: InterviewQuestion;
  answer: string;
  evaluation: Evaluation;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

const KIND_LABELS: Record<QuestionKind, string> = {
  intro: "Présentation",
  technical: "Technique",
  behavioral: "Comportemental",
};

const KIND_STYLES: Record<QuestionKind, string> = {
  intro: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  technical: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  behavioral: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

function scoreTone(score: number) {
  if (score >= 8) {
    return "text-emerald-600 dark:text-emerald-400";
  }

  if (score >= 6) {
    return "text-blue-600 dark:text-blue-400";
  }

  if (score >= 4) {
    return "text-amber-600 dark:text-amber-400";
  }

  return "text-red-600 dark:text-red-400";
}

function summarize(records: AnswerRecord[]) {
  if (records.length === 0) {
    return { average: 0, label: "À démarrer", feedback: "Aucune réponse enregistrée." };
  }

  const average =
    Math.round((records.reduce((sum, record) => sum + record.evaluation.score, 0) / records.length) * 10) /
    10;

  let label = "À retravailler";
  if (average >= 8) {
    label = "Excellent";
  } else if (average >= 6.5) {
    label = "Bon niveau";
  } else if (average >= 5) {
    label = "Correct";
  }

  const feedback =
    average >= 8
      ? "Très bon entretien ! Continuez à illustrer vos réponses avec des résultats chiffrés."
      : average >= 6.5
      ? "Bon entretien. Travaillez encore la structure STAR et les exemples concrets."
      : "Entretien à retravailler : préparez des exemples précis et détaillés pour chaque compétence.";

  return { average, label, feedback };
}

async function loadCandidateSkills(): Promise<string[]> {
  try {
    const raw = sessionStorage.getItem("cv_result");
    if (raw) {
      const parsed = JSON.parse(raw) as { candidate?: { skills?: unknown } };
      if (Array.isArray(parsed.candidate?.skills)) {
        return parsed.candidate.skills.filter((skill): skill is string => typeof skill === "string");
      }
    }
  } catch {
    // Ignore malformed session storage.
  }

  try {
    const response = await fetch("/api/history?limit=1", { cache: "no-store" });
    if (!response.ok) {
      return [];
    }

    const entries = (await response.json()) as Array<{
      result?: { candidate?: { skills?: unknown } };
    }>;
    const skills = Array.isArray(entries) ? entries[0]?.result?.candidate?.skills : null;

    return Array.isArray(skills)
      ? skills.filter((skill): skill is string => typeof skill === "string")
      : [];
  } catch {
    return [];
  }
}

function InterviewContent() {
  const searchParams = useSearchParams();

  const [targetRole, setTargetRole] = useState(searchParams.get("role") ?? "");
  const [company, setCompany] = useState(searchParams.get("company") ?? "");
  const [skillsInput, setSkillsInput] = useState("");

  const [phase, setPhase] = useState<"setup" | "running" | "summary">("setup");
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [currentEvaluation, setCurrentEvaluation] = useState<Evaluation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    let cancelled = false;

    void loadCandidateSkills().then((skills) => {
      if (!cancelled && skills.length > 0) {
        setSkillsInput((current) => (current.trim() ? current : skills.join(", ")));
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
      } catch {
        // Ignore cleanup errors.
      }
    };
  }, []);

  const currentQuestion = questions[currentIndex] ?? null;
  const summary = useMemo(() => summarize(records), [records]);

  const speak = useCallback((text: string) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) {
        return;
      }
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "fr-FR";
      utterance.rate = 1;
      synth.speak(utterance);
    } catch {
      // Speech synthesis is optional.
    }
  }, []);

  const toggleDictation = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    type SpeechWindow = Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };

    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setError(
        "La dictée vocale n'est pas disponible sur ce navigateur. Vous pouvez écrire votre réponse."
      );
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.lang = "fr-FR";
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        let transcript = "";
        for (let index = 0; index < event.results.length; index += 1) {
          const result = event.results[index];
          transcript += result?.[0]?.transcript ?? "";
        }
        if (transcript.trim()) {
          setAnswer((current) => `${current}${current.trim() ? " " : ""}${transcript.trim()}`);
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      setError(null);
    } catch {
      setError("Impossible de démarrer la dictée vocale sur ce navigateur.");
      setIsListening(false);
    }
  }, [isListening]);

  async function startInterview() {
    const role = targetRole.trim();

    if (!role) {
      setError("Indiquez le poste visé pour démarrer l'entretien.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const skills = skillsInput
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean);

      const response = await fetch("/api/interview/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetRole: role, company: company.trim(), skills }),
      });

      const payload = (await response.json()) as {
        questions?: InterviewQuestion[];
        error?: string;
      };

      if (!response.ok || !payload.questions || payload.questions.length === 0) {
        throw new Error(payload.error ?? "Impossible de générer les questions.");
      }

      setQuestions(payload.questions);
      setCurrentIndex(0);
      setAnswer("");
      setRecords([]);
      setCurrentEvaluation(null);
      setPhase("running");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setIsLoading(false);
    }
  }

  async function submitAnswer() {
    if (!currentQuestion || currentEvaluation) {
      return;
    }

    if (!answer.trim()) {
      setError("Écrivez ou dictez votre réponse avant de valider.");
      return;
    }

    setIsLoading(true);
    setError(null);
    recognitionRef.current?.stop();
    setIsListening(false);

    try {
      const response = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion, answer }),
      });

      const payload = (await response.json()) as { evaluation?: Evaluation; error?: string };

      if (!response.ok || !payload.evaluation) {
        throw new Error(payload.error ?? "L'évaluation a échoué.");
      }

      setCurrentEvaluation(payload.evaluation);
      setRecords((current) => [
        ...current,
        { question: currentQuestion, answer, evaluation: payload.evaluation as Evaluation },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setIsLoading(false);
    }
  }

  function goNext() {
    if (currentIndex + 1 >= questions.length) {
      setPhase("summary");
      return;
    }

    setCurrentIndex((index) => index + 1);
    setAnswer("");
    setCurrentEvaluation(null);
    setError(null);
  }

  function restart() {
    setPhase("setup");
    setQuestions([]);
    setCurrentIndex(0);
    setAnswer("");
    setRecords([]);
    setCurrentEvaluation(null);
    setError(null);
  }

  const progressPercent =
    questions.length > 0 ? Math.round(((currentIndex + (currentEvaluation ? 1 : 0)) / questions.length) * 100) : 0;

  return (
    <PageTransition className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Simulateur d&apos;entretien IA</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Générez des questions à partir de votre CV et du poste visé, répondez à l&apos;écrit ou
            à la voix, et recevez un feedback structuré (méthode STAR, mots-clés, résultats
            chiffrés) avec un score.
          </p>
        </div>

        <Link
          href="/interview"
          className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
        >
          <RotateCcw className="mr-2 size-4" />
          Recommencer
        </Link>
      </section>

      {phase === "setup" ? (
        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Préparer votre entretien</CardTitle>
            <CardDescription>
              Ces informations servent à personnaliser les questions. Les compétences sont
              pré-remplies depuis votre dernier CV analysé.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Poste visé *</span>
                <input
                  value={targetRole}
                  onChange={(event) => setTargetRole(event.target.value)}
                  placeholder="Ex : Développeur Backend Python"
                  className="h-10 w-full rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </label>

              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Entreprise (optionnel)</span>
                <input
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                  placeholder="Ex : Yassir"
                  className="h-10 w-full rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Compétences à cibler (séparées par des virgules)</span>
              <input
                value={skillsInput}
                onChange={(event) => setSkillsInput(event.target.value)}
                placeholder="Python, FastAPI, PostgreSQL, Docker"
                className="h-10 w-full rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
              />
              <span className="block text-xs text-muted-foreground">
                Laissez vide pour que l&apos;outil déduise les compétences clés du poste.
              </span>
            </label>

            {error ? (
              <p className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => void startInterview()}
              disabled={isLoading}
              className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}
            >
              {isLoading ? "Génération des questions…" : "Démarrer l'entretien"}
              <ArrowRight className="ml-2 size-4" />
            </button>
          </CardContent>
        </Card>
      ) : null}

      {phase === "running" && currentQuestion ? (
        <div className="space-y-6">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">
                  Question {currentIndex + 1} / {questions.length}
                </span>
                <span className="text-muted-foreground">{progressPercent}% complété</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold",
                    KIND_STYLES[currentQuestion.kind]
                  )}
                >
                  {KIND_LABELS[currentQuestion.kind]}
                </span>

                <button
                  type="button"
                  onClick={() => speak(currentQuestion.text)}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl")}
                >
                  <Volume2 className="mr-1.5 size-3.5" />
                  Écouter
                </button>
              </div>
              <CardTitle className="pt-2 text-xl leading-snug">{currentQuestion.text}</CardTitle>
              <CardDescription>
                Répondez en 1 à 2 minutes. Structurez avec la méthode STAR : Situation, Tâche,
                Action, Résultat.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                disabled={Boolean(currentEvaluation)}
                rows={7}
                placeholder="Écrivez votre réponse ici…"
                className="w-full resize-y rounded-xl border border-border/70 bg-background p-3 text-sm outline-none focus:border-primary disabled:opacity-80"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleDictation}
                    disabled={Boolean(currentEvaluation)}
                    className={cn(
                      buttonVariants({ variant: isListening ? "destructive" : "outline" }),
                      "rounded-xl"
                    )}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="mr-2 size-4" /> Arrêter la dictée
                      </>
                    ) : (
                      <>
                        <Mic className="mr-2 size-4" /> Dicter ma réponse
                      </>
                    )}
                  </button>
                  <span className="text-xs text-muted-foreground">
                    {answer.trim().split(/\s+/).filter(Boolean).length} mot(s)
                  </span>
                </div>

                {!currentEvaluation ? (
                  <button
                    type="button"
                    onClick={() => void submitAnswer()}
                    disabled={isLoading || !answer.trim()}
                    className={cn(buttonVariants(), "rounded-xl")}
                  >
                    <Send className="mr-2 size-4" />
                    {isLoading ? "Évaluation…" : "Valider ma réponse"}
                  </button>
                ) : null}
              </div>

              {error ? (
                <p className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300">
                  {error}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {currentEvaluation ? (
            <Card className="rounded-xl border-primary/30 bg-card/80 shadow-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="text-lg">Feedback de l&apos;IA</CardTitle>
                  <span className={cn("text-2xl font-bold", scoreTone(currentEvaluation.score))}>
                    {currentEvaluation.score.toFixed(1)}/10
                  </span>
                </div>
                <CardDescription>{currentEvaluation.feedback}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-emerald-500/5 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" /> Points forts
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {currentEvaluation.strengths.length > 0 ? (
                      currentEvaluation.strengths.map((item) => <li key={item}>{item}</li>)
                    ) : (
                      <li>Aucun point fort détecté automatiquement.</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl bg-amber-500/5 p-4">
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                    À améliorer
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {currentEvaluation.improvements.length > 0 ? (
                      currentEvaluation.improvements.map((item) => <li key={item}>{item}</li>)
                    ) : (
                      <li>Continuez sur cette lancée !</li>
                    )}
                  </ul>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={goNext}
                    className={cn(buttonVariants({ size: "lg" }), "w-full rounded-xl sm:w-auto")}
                  >
                    {currentIndex + 1 >= questions.length
                      ? "Voir mon bilan"
                      : "Question suivante"}
                    <ArrowRight className="ml-2 size-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {phase === "summary" ? (
        <div className="space-y-6">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl">Bilan de votre entretien</CardTitle>
              <CardDescription>
                Poste : {targetRole}
                {company ? ` · ${company}` : ""} · {records.length} question(s) traitée(s)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-muted/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Score moyen
                  </p>
                  <p className={cn("mt-1 text-4xl font-bold", scoreTone(summary.average))}>
                    {summary.average.toFixed(1)}
                    <span className="text-lg font-medium text-muted-foreground">/10</span>
                  </p>
                </div>
                <div className="rounded-xl bg-muted/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Niveau global
                  </p>
                  <p className="mt-2 text-2xl font-bold">{summary.label}</p>
                </div>
                <div className="rounded-xl bg-muted/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Recommandation
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{summary.feedback}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadInterviewSummaryPdf({
                      targetRole,
                      company,
                      average: summary.average,
                      label: summary.label,
                      feedback: summary.feedback,
                      answers: records.map((record) => ({
                        question: record.question.text,
                        answer: record.answer,
                        score: record.evaluation.score,
                        feedback: record.evaluation.feedback,
                        strengths: record.evaluation.strengths,
                        improvements: record.evaluation.improvements,
                      })),
                    })
                  }
                  className={cn(buttonVariants(), "rounded-xl")}
                >
                  <Download className="mr-2 size-4" />
                  Télécharger le rapport PDF
                </button>
                <button
                  type="button"
                  onClick={restart}
                  className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
                >
                  <RotateCcw className="mr-2 size-4" />
                  Refaire un entretien
                </button>
                <Link
                  href="/jobs"
                  className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
                >
                  <ArrowLeft className="mr-2 size-4" />
                  Retour aux offres
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {records.map((record, index) => (
              <Card key={record.question.id} className="rounded-xl border-border/70 bg-card/80 shadow-sm">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Question {index + 1} · {KIND_LABELS[record.question.kind]}
                      </p>
                      <CardTitle className="mt-1 text-base leading-snug">
                        {record.question.text}
                      </CardTitle>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-xl font-bold",
                        scoreTone(record.evaluation.score)
                      )}
                    >
                      {record.evaluation.score.toFixed(1)}/10
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="rounded-xl bg-muted/50 p-3 text-muted-foreground">
                    <p className="font-medium text-foreground">Votre réponse</p>
                    <p className="mt-1 whitespace-pre-wrap">{record.answer}</p>
                  </div>
                  <p className="text-muted-foreground">{record.evaluation.feedback}</p>
                  {record.evaluation.improvements.length > 0 ? (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      À améliorer : {record.evaluation.improvements.join(" · ")}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </PageTransition>
  );
}

export default function InterviewPage() {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/60" aria-hidden="true" />}
    >
      <InterviewContent />
    </Suspense>
  );
}
