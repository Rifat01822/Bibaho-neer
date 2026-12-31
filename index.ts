import { generateText } from 'ai';

async function main() {
  const { text } = await generateText({
    model: 'google/gemini-2.5-flash-lite',
    prompt:
      'Invent a new holiday. Give it a name, the date or season it is celebrated, ' +
      'its origin story, and describe its traditions (food, rituals, and activities).',
  });

  console.log(text);
}

main().catch((error) => {
  console.error('AI Gateway request failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
