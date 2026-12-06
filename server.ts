import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  bootstrapOrCreateGoogleUser,
  checkLookupRateLimit,
  createContactRequest,
  createGroupConversation,
  deleteSavedItem,
  editOrDeleteMessage,
  exportUserData,
  getBootstrapData,
  lookupByKntsCode,
  markConversationRead,
  respondToContactRequest,
  saveGeneratedMusicToSpace,
  sendMessage,
  setTypingState,
  submitReport,
  toggleBlockUser,
  updateConversationMeta,
  updateUserProfile,
  validateKntsCode,
} from './server/store.ts';
import type { AttachmentPayload, MessageType } from './src/types/chat.ts';

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '15mb' }));

// Connected SSE clients
const sseClients = new Set<{ uid: string; res: Response }>();

function broadcastEvent(event: string, payload: Record<string, unknown> = {}): void {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function getUid(req: Request): string {
  const headerUid = req.header('x-knts-uid');
  if (headerUid && headerUid.trim()) return headerUid.trim();
  const queryUid = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
  return queryUid || 'user-primary';
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'knts-chat' });
});

app.get('/api/events', (req: Request, res: Response) => {
  const uid = getUid(req);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const client = { uid, res };
  sseClients.add(client);
  res.write(`event: connected\ndata: ${JSON.stringify({ uid })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

app.get('/api/bootstrap', (req: Request, res: Response) => {
  const uid = getUid(req);
  const payload = getBootstrapData(uid);
  res.json(payload);
});

app.post('/api/auth/google', (req: Request, res: Response) => {
  const { email, displayName } = req.body as { email?: string; displayName?: string };
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'A valid Google account email is required.' });
    return;
  }
  const result = bootstrapOrCreateGoogleUser({
    email,
    displayName: displayName ?? '',
  });
  broadcastEvent('refresh', { uid: result.user.uid });
  res.json(result);
});

app.patch('/api/profile', (req: Request, res: Response) => {
  const uid = getUid(req);
  const updated = updateUserProfile(uid, req.body);
  if (!updated) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }
  broadcastEvent('refresh', { uid });
  res.json({ user: updated });
});

app.get('/api/contacts/lookup', (req: Request, res: Response) => {
  const uid = getUid(req);
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const rate = checkLookupRateLimit(`${uid}:${req.ip ?? 'local'}`);
  if (!rate.allowed) {
    res.status(429).json({
      error: `Too many KNTS lookups. Please wait ${rate.retryAfterSec}s before trying again.`,
    });
    return;
  }

  const check = validateKntsCode(code);
  if (!check.valid) {
    res.status(400).json({
      error: 'Enter a valid 10-character KNTS code (KNTS followed by 6 digits, e.g. KNTS482910).',
    });
    return;
  }

  const result = lookupByKntsCode(uid, check.normalized);
  res.json(result);
});

app.post('/api/contacts/request', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { targetUid } = req.body as { targetUid?: string };
  if (!targetUid) {
    res.status(400).json({ error: 'targetUid is required.' });
    return;
  }
  const result = createContactRequest(uid, targetUid);
  if (result.error) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  broadcastEvent('refresh', { targetUid });
  res.json({ request: result.request });
});

app.post('/api/contacts/respond', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { requestId, decision } = req.body as {
    requestId?: string;
    decision?: 'accept' | 'decline' | 'block';
  };
  if (!requestId || !decision) {
    res.status(400).json({ error: 'requestId and decision are required.' });
    return;
  }
  const result = respondToContactRequest(uid, requestId, decision);
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent('refresh', { conversationId: result.conversationId });
  res.json(result);
});

app.post('/api/conversations/group', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { title, memberUids } = req.body as { title?: string; memberUids?: string[] };
  const result = createGroupConversation({
    creatorUid: uid,
    title: title ?? '',
    memberUids: Array.isArray(memberUids) ? memberUids : [],
  });
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent('refresh', { conversationId: result.conversationId });
  res.json(result);
});

app.post('/api/conversations/:id/read', (req: Request, res: Response) => {
  const uid = getUid(req);
  const conversationId = String(req.params.id);
  markConversationRead(uid, conversationId);
  broadcastEvent('refresh', { conversationId });
  res.json({ ok: true });
});

app.patch('/api/conversations/:id/meta', (req: Request, res: Response) => {
  const uid = getUid(req);
  const conversationId = String(req.params.id);
  const meta = updateConversationMeta(uid, conversationId, req.body);
  if (!meta) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  broadcastEvent('refresh', { conversationId });
  res.json({ meta });
});

app.post('/api/conversations/:id/typing', (req: Request, res: Response) => {
  const uid = getUid(req);
  const conversationId = String(req.params.id);
  const { isTyping } = req.body as { isTyping?: boolean };
  setTypingState(conversationId, uid, Boolean(isTyping));
  broadcastEvent('typing', { conversationId, uid, isTyping: Boolean(isTyping) });
  res.json({ ok: true });
});

app.post('/api/messages', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { conversationId, clientMessageId, type, text, attachment, replyToId } = req.body as {
    conversationId?: string;
    clientMessageId?: string;
    type?: MessageType;
    text?: string;
    attachment?: AttachmentPayload;
    replyToId?: string;
  };
  if (!conversationId || !clientMessageId) {
    res.status(400).json({ error: 'conversationId and clientMessageId are required.' });
    return;
  }
  const result = sendMessage({
    uid,
    conversationId,
    clientMessageId,
    type: type ?? 'text',
    text: text ?? '',
    attachment,
    replyToId,
  });
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastEvent('message', { conversationId, message: result.message });
  res.json(result);
});

app.patch('/api/messages/:conversationId/:messageId', (req: Request, res: Response) => {
  const uid = getUid(req);
  const conversationId = String(req.params.conversationId);
  const messageId = String(req.params.messageId);
  const { action, text, emoji } = req.body as {
    action?: 'edit' | 'delete' | 'react' | 'pin';
    text?: string;
    emoji?: string;
  };
  if (!action) {
    res.status(400).json({ error: 'action is required.' });
    return;
  }
  const msg = editOrDeleteMessage({
    uid,
    conversationId,
    messageId,
    action,
    text,
    emoji,
  });
  if (!msg) {
    res.status(404).json({ error: 'Message not found or action not permitted.' });
    return;
  }
  broadcastEvent('refresh', { conversationId });
  res.json({ message: msg });
});

app.post('/api/users/block', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { targetUid, block } = req.body as { targetUid?: string; block?: boolean };
  if (!targetUid) {
    res.status(400).json({ error: 'targetUid is required.' });
    return;
  }
  const user = toggleBlockUser(uid, targetUid, Boolean(block));
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  broadcastEvent('refresh', { uid });
  res.json({ user });
});

app.post('/api/reports', (req: Request, res: Response) => {
  const uid = getUid(req);
  const { reportedUid, conversationId, messageId, category, description } = req.body as {
    reportedUid?: string;
    conversationId?: string;
    messageId?: string;
    category?: string;
    description?: string;
  };
  const report = submitReport({
    reporterUid: uid,
    reportedUid,
    conversationId,
    messageId,
    category: category ?? 'other',
    description: description ?? '',
  });
  res.json({ report });
});

app.delete('/api/saved-items/:itemId', (req: Request, res: Response) => {
  const uid = getUid(req);
  deleteSavedItem(uid, String(req.params.itemId));
  broadcastEvent('refresh', { uid });
  res.json({ ok: true });
});

app.get('/api/export', (req: Request, res: Response) => {
  const uid = getUid(req);
  const data = exportUserData(uid);
  res.json(data);
});

app.post('/api/music/generate', async (req: Request, res: Response) => {
  const uid = getUid(req);
  const { prompt, model, title, referenceImageBase64, referenceImageMime, saveToSpace } = req.body as {
    prompt?: string;
    model?: 'lyria-3-clip-preview' | 'lyria-3-pro-preview';
    title?: string;
    referenceImageBase64?: string;
    referenceImageMime?: string;
    saveToSpace?: boolean;
  };

  const selectedModel =
    model === 'lyria-3-pro-preview' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

  if (!prompt || !prompt.trim()) {
    res.status(400).json({ error: 'Please describe the music mood, genre, or instrumentation.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(400).json({
      error:
        'A billing-enabled GEMINI_API_KEY is required in Settings > Secrets to run Lyria music generation models.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contents =
      referenceImageBase64 && referenceImageMime
        ? {
            parts: [
              { text: prompt.trim() },
              {
                inlineData: {
                  data: referenceImageBase64,
                  mimeType: referenceImageMime,
                },
              },
            ],
          }
        : prompt.trim();

    const response = await ai.models.generateContentStream({
      model: selectedModel,
      contents,
    });

    const audioChunks: Buffer[] = [];
    let lyrics = '';
    let mimeType = 'audio/mpeg';

    for await (const chunk of response) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
        if (part.text) {
          lyrics += part.text;
        }
      }
    }

    if (audioChunks.length === 0) {
      res.status(502).json({
        error: 'Lyria returned no audio stream for this prompt. Please refine your prompt and try again.',
      });
      return;
    }

    const audioBuffer = Buffer.concat(audioChunks);
    const audioBase64 = audioBuffer.toString('base64');
    const audioDataUrl = `data:${mimeType};base64,${audioBase64}`;

    const attachment: AttachmentPayload = {
      id: `lyria-${crypto.randomUUID().slice(0, 8)}`,
      name: (title && title.trim()) || `Lyria ${selectedModel === 'lyria-3-pro-preview' ? 'Track' : 'Clip'}`,
      mimeType,
      sizeBytes: audioBuffer.byteLength,
      dataUrl: audioDataUrl,
      durationSec: selectedModel === 'lyria-3-pro-preview' ? 90 : 30,
      lyrics: lyrics.trim() || undefined,
      modelUsed: selectedModel,
      prompt: prompt.trim(),
    };

    if (saveToSpace) {
      saveGeneratedMusicToSpace(uid, attachment);
      broadcastEvent('refresh', { uid });
    }

    res.json({ attachment });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lyria music generation failed.';
    let friendly = rawMsg;
    if (rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED')) {
      friendly =
        'Lyria music generation requires a billing-enabled Gemini API key. Check your key in Settings > Secrets.';
    } else if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      friendly =
        'Rate limit or free-tier quota exceeded for Lyria. Please attach a billing-enabled API key in Settings > Secrets.';
    }
    res.status(500).json({ error: friendly });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KNTS Chat server listening on http://localhost:${PORT}`);
  });
}

startServer();
