# Transcript App

This project uploads an audio file to OpenAI's speech-to-text API, saves the plain Polish transcript to a `.txt` file, and then creates a structured summary in a `.summary.md` file.

## Setup

1. Put your API key into `.env`.
2. Install dependencies:

```powershell
npm install
```

3. Run the processing pipeline:

```powershell
npm run transcribe
```

Or provide a specific input file:

```powershell
npm run transcribe -- .\Zebranie.m4a
```

You can also summarize an existing transcript directly:

```powershell
npm run transcribe -- .\Zebranie.txt
```

You can run the script directly with Node as well:

```powershell
node .\transcribe.mjs
node .\transcribe.mjs .\Zebranie.m4a
node .\transcribe.mjs .\Zebranie.txt
```

## Models

Default transcription model:

- `gpt-4o-mini-transcribe`

Default summary model:

- `gpt-5.4-mini`

To switch models, edit `OPENAI_TRANSCRIBE_MODEL` or `OPENAI_SUMMARY_MODEL` in `.env`.

## Output

- Audio input: `meeting.m4a`
- Transcript output: `meeting.txt`
- Summary output: `meeting.summary.md`
