require('dotenv').config();
const { OpenAI } = require('openai');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function askAssistant(question) {
  const assistantId = process.env.ASSISTANT_ID;

  // 1. Create a thread (conversation)
  const thread = await openai.beta.threads.create();

  // 2. Add a user message
  await openai.beta.threads.messages.create(thread.id, {
    role: "user",
    content: question
  });

  // 3. Run the assistant
  const run = await openai.beta.threads.runs.create(thread.id, {
    assistant_id: assistantId
  });

  // 4. Wait for run to complete
  let runStatus;
  do {
    await new Promise((r) => setTimeout(r, 2000));
    runStatus = await openai.beta.threads.runs.retrieve(thread.id, run.id);
  } while (runStatus.status !== 'completed');

  // 5. Retrieve the response
  const messages = await openai.beta.threads.messages.list(thread.id);

  const reply = messages.data
    .filter(m => m.role === 'assistant')
    .map(m => m.content[0].text.value)
    .join("\n");

  console.log("\n📨 Assistant's Response:");
  console.log(reply);
}

const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question("🍕 Ask the Pizza Assistant anything:\n> ", async (userInput) => {
  await askAssistant(userInput);
  rl.close();
});

