require('dotenv').config();
const express = require('express');
const path = require('path');
const { OpenAI } = require('openai');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Store conversation threads for each session
const conversationThreads = new Map();

// Session management
function getOrCreateSession(sessionId) {
  if (!conversationThreads.has(sessionId)) {
    conversationThreads.set(sessionId, {
      threadId: null,
      history: [],
      createdAt: new Date(),
      lastActivity: new Date()
    });
  }
  return conversationThreads.get(sessionId);
}

async function askAssistant(question, sessionId = 'default') {
  const assistantId = process.env.ASSISTANT_ID;

  try {
    // Get or create session
    const session = getOrCreateSession(sessionId);
    let threadId = session.threadId;

    // Create a new thread only if one doesn't exist
    if (!threadId) {
      const thread = await openai.beta.threads.create();
      threadId = thread.id;
      session.threadId = threadId;
      console.log(`🆕 Created new conversation thread: ${threadId}`);
    } else {
      console.log(`🔄 Using existing conversation thread: ${threadId}`);
    }

    // Add user message to the existing thread
    await openai.beta.threads.messages.create(threadId, {
      role: "user",
      content: question
    });

    // Store user message in history
    session.history.push({
      role: "user",
      content: question,
      timestamp: new Date()
    });

    // Run the assistant
    const run = await openai.beta.threads.runs.create(threadId, {
      assistant_id: assistantId
    });

    // Wait for run to complete with better status handling
    let runStatus;
    let attempts = 0;
    const maxAttempts = 30; // 1 minute timeout
    
    do {
      await new Promise((r) => setTimeout(r, 2000));
      runStatus = await openai.beta.threads.runs.retrieve(threadId, run.id);
      attempts++;
      
      if (attempts >= maxAttempts) {
        throw new Error('Assistant response timeout');
      }
      
      // Handle different run statuses
      if (runStatus.status === 'failed') {
        throw new Error('Assistant run failed: ' + runStatus.last_error?.message);
      }
      
    } while (runStatus.status !== 'completed');

    // Retrieve the response
    const messages = await openai.beta.threads.messages.list(threadId);

    const reply = messages.data
      .filter(m => m.role === 'assistant')
      .sort((a, b) => b.created_at - a.created_at) // Get latest assistant message
      .slice(0, 1) // Take only the most recent
      .map(m => m.content[0].text.value)
      .join("\n");

    // Store assistant response in history
    session.history.push({
      role: "assistant",
      content: reply,
      timestamp: new Date()
    });

    // Update last activity
    session.lastActivity = new Date();

    return reply;
  } catch (error) {
    throw new Error(`Assistant error: ${error.message}`);
  }
}

// Function to enhance bot responses with better formatting
function enhanceResponse(response) {
  let enhanced = response;
  
  // Add emphasis to important cooking terms
  const emphasisWords = [
    'preheat', 'knead', 'rise', 'proof', 'stretch', 'fold',
    'crispy', 'golden', 'bubbly', 'melted', 'caramelized'
  ];
  
  emphasisWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    enhanced = enhanced.replace(regex, `**${word}**`);
  });
  
  // Format ingredient lists better
  enhanced = enhanced.replace(/^(\s*)-\s+(.+)/gm, '• $2');
  
  // Format step numbers
  enhanced = enhanced.replace(/^(\d+)\.\s+/gm, '**$1.** ');
  
  // Add proper line breaks for better readability
  enhanced = enhanced.replace(/\. ([A-Z])/g, '.\n\n$1');
  
  return enhanced;
}

// API endpoint for chat
app.post('/api/chat', async (req, res) => {
  try {
    const { question, sessionId } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    // Use sessionId from request or generate one based on IP for basic session management
    const userSessionId = sessionId || req.ip || 'default';    console.log(`🍕 User (${userSessionId}) asked: ${question}`);
    const response = await askAssistant(question, userSessionId);
    
    // Enhance the response with formatting hints
    const enhancedResponse = enhanceResponse(response);
    console.log(`📨 Assistant replied: ${enhancedResponse.substring(0, 100)}...`);
    
    res.json({ response: enhancedResponse, sessionId: userSessionId });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Failed to get response from assistant' });
  }
});

// API endpoint to get chat history
app.get('/api/history/:sessionId', (req, res) => {
  try {
    const sessionId = req.params.sessionId || 'default';
    const session = conversationThreads.get(sessionId);
    
    if (!session) {
      return res.json({ history: [], message: 'No conversation history found' });
    }
    
    res.json({ 
      history: session.history,
      threadId: session.threadId,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity 
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch conversation history' });
  }
});

app.get('/api/history', (req, res) => {
  try {
    const sessionId = 'default';
    const session = conversationThreads.get(sessionId);
    
    if (!session) {
      return res.json({ history: [], message: 'No conversation history found' });
    }
    
    res.json({ 
      history: session.history,
      threadId: session.threadId,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity 
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch conversation history' });
  }
});

// API endpoint to clear chat history
app.delete('/api/history/:sessionId', (req, res) => {
  try {
    const sessionId = req.params.sessionId || 'default';
    
    if (conversationThreads.has(sessionId)) {
      conversationThreads.delete(sessionId);
      console.log(`🗑️ Cleared conversation history for session: ${sessionId}`);
      res.json({ message: 'Conversation history cleared successfully' });
    } else {
      res.json({ message: 'No conversation history found to clear' });
    }
  } catch (error) {
    console.error('Error clearing history:', error);
    res.status(500).json({ error: 'Failed to clear conversation history' });
  }
});

app.delete('/api/history', (req, res) => {
  try {
    const sessionId = 'default';
    
    if (conversationThreads.has(sessionId)) {
      conversationThreads.delete(sessionId);
      console.log(`🗑️ Cleared conversation history for session: ${sessionId}`);
      res.json({ message: 'Conversation history cleared successfully' });
    } else {
      res.json({ message: 'No conversation history found to clear' });
    }
  } catch (error) {
    console.error('Error clearing history:', error);
    res.status(500).json({ error: 'Failed to clear conversation history' });
  }
});

// API endpoint to get all active sessions
app.get('/api/sessions', (req, res) => {
  try {
    const sessions = Array.from(conversationThreads.entries()).map(([sessionId, session]) => ({
      sessionId,
      messageCount: session.history.length,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity
    }));
    
    res.json({ sessions, totalSessions: sessions.length });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

app.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
  console.log(`🍕 Pizza Assistant Web UI is ready!`);
});
