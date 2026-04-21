import fs from "fs";
import path from "path";
import process from "process";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const apiKey = process.env.OPENAI_API_KEY;
const transcriptionModel = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe";
const summaryModel = process.env.OPENAI_SUMMARY_MODEL || "gpt-5.4-mini";

if (!apiKey) {
  console.error("Missing OPENAI_API_KEY in .env");
  process.exit(1);
}

const cwd = process.cwd();
const inputArg = process.argv[2] || "Zebranie.m4a";
const sourcePath = path.resolve(cwd, inputArg);
const sourceMeta = path.parse(sourcePath);
const isTranscriptInput = sourceMeta.ext.toLowerCase() === ".txt";
const inputPath = isTranscriptInput ? null : sourcePath;
const transcriptPath = isTranscriptInput
  ? sourcePath
  : path.join(sourceMeta.dir, `${sourceMeta.name}.txt`);
const summaryPath = path.join(sourceMeta.dir, `${sourceMeta.name}.summary.md`);

const summaryPrompt = `
Przeanalizuj poniższy transkrypt spotkania w języku polskim i przygotuj zwięzłe, uporządkowane podsumowanie w formacie Markdown.

Wymagania:
- Skup się wyłącznie na faktach, ustaleniach, decyzjach, ryzykach, terminach i zadaniach do wykonania.
- Pomijaj żarty, luźne dygresje, small talk i wątki poboczne, jeśli nie wpływają na ustalenia.
- Nie używaj imion ani nazwisk, ponieważ transkrypt nie jest rozdzielony per osoba.
- Jeśli zadanie, decyzja lub wypowiedź ewidentnie dotyczy konkretnej osoby, oznacz ją jako [Nieznany uzytkownik].
- Jeśli informacja jest niepewna lub niejednoznaczna, zaznacz to wyraźnie.
- Nie dopowiadaj faktów, których nie ma w transkrypcie.

Struktura odpowiedzi:
- Tytuł: "## Podsumowanie zebrania"
- Sekcja "### Najważniejsze ustalenia"
- Sekcja "### Decyzje"
- Sekcja "### Zadania i kolejne kroki"
- Sekcja "### Ryzyka i otwarte kwestie"

Dodatkowe zasady formatowania:
- Używaj krótkich punktów.
- Przy zadaniach zapisuj w miarę możliwości: co, przez kogo ([Nieznany uzytkownik] jeśli trzeba), na kiedy (jeśli padł termin).
- Całość ma być po polsku.
`.trim();

if (!fs.existsSync(sourcePath) && !fs.existsSync(transcriptPath)) {
  console.error(`Missing input source and transcript for: ${sourcePath}`);
  process.exit(1);
}

const openai = new OpenAI({ apiKey });

async function transcribeAudio() {
  if (!inputPath || !fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }

  console.log(`Transcribing ${path.basename(inputPath)} with model ${transcriptionModel}...`);

  const transcript = await openai.audio.transcriptions.create({
    file: fs.createReadStream(inputPath),
    model: transcriptionModel,
    response_format: "text",
    language: "pl"
  });

  const text = typeof transcript === "string" ? transcript : (transcript.text || "");

  if (!text.trim()) {
    throw new Error("Empty transcription received from API.");
  }

  fs.writeFileSync(transcriptPath, text, "utf8");
  console.log(`Saved transcript to ${transcriptPath}`);

  return text;
}

async function loadOrCreateTranscript() {
  if (fs.existsSync(transcriptPath)) {
    const existingTranscript = fs.readFileSync(transcriptPath, "utf8").trim();

    if (existingTranscript) {
      console.log(`Using existing transcript from ${transcriptPath}`);
      return existingTranscript;
    }
  }

  if (isTranscriptInput) {
    throw new Error(`Transcript file is empty: ${transcriptPath}`);
  }

  return transcribeAudio();
}

async function summarizeTranscript(transcriptText) {
  console.log(`Summarizing transcript with model ${summaryModel}...`);

  const response = await openai.responses.create({
    model: summaryModel,
    input: [
      {
        role: "system",
        content: [
          {
            type: "input_text",
            text: summaryPrompt
          }
        ]
      },
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: `Transkrypt spotkania:\n\n${transcriptText}`
          }
        ]
      }
    ]
  });

  const summary = response.output_text?.trim();

  if (!summary) {
    throw new Error("Empty summary received from API.");
  }

  fs.writeFileSync(summaryPath, `${summary}\n`, "utf8");
  console.log(`Saved summary to ${summaryPath}`);
}

try {
  const transcriptText = await loadOrCreateTranscript();
  await summarizeTranscript(transcriptText);
} catch (error) {
  console.error("Processing failed.");
  console.error(error?.message || error);
  process.exit(1);
}
