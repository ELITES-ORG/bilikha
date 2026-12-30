import { Router } from 'express';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireVerifiedId } from '../../middleware/require-verified-id.js';
import { messageLimiter } from '../../middleware/rate-limit.js';
import { issueAgreementSchema } from '../agreements/agreements.schema.js';
import { issueAgreement } from '../agreements/agreements.service.js';
import {
  attachmentIdSchema,
  attachmentUrlSchema,
  conversationIdSchema,
  ensureConversationSchema,
  listHistorySchema,
  listMessagesSchema,
  listThreadsSchema,
  reportSchema,
  sendMessageSchema,
  startConversationSchema,
} from './conversations.schema.js';
import {
  attachmentUrl,
  ensureConversation,
  getThread,
  listHistory,
  listThreads,
  markRead,
  reportConversation,
  sendMessage,
  startOrContinue,
  unreadCount,
} from './conversations.service.js';

export const conversationsRouter: Router = Router();

conversationsRouter.use(requireAuth);

conversationsRouter.post('/', messageLimiter, async (req, res) => {
  const input = startConversationSchema.parse(req.body);
  const data = await startOrContinue(req.session.userId!, input);
  res.status(data.continued ? 200 : 201).json({ data });
});

conversationsRouter.post('/ensure', messageLimiter, async (req, res) => {
  const input = ensureConversationSchema.parse(req.body);
  const data = await ensureConversation(req.session.userId!, input);
  res.json({ data });
});

conversationsRouter.get('/', async (req, res) => {
  const options = listThreadsSchema.parse(req.query);
  const result = await listThreads(req.session.userId!, options);
  res.json(result);
});

conversationsRouter.get('/unread-count', async (req, res) => {
  const data = await unreadCount(req.session.userId!);
  res.json({ data });
});

// Before /:id so "history" is not parsed as a conversation uuid.
conversationsRouter.get('/history', async (req, res) => {
  const options = listHistorySchema.parse(req.query);
  const result = await listHistory(req.session.userId!, options);
  res.json(result);
});

conversationsRouter.get('/:id', async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const options = listMessagesSchema.parse(req.query);
  const data = await getThread(id, req.session.userId!, options);
  res.json({ data });
});

conversationsRouter.post('/:id/messages', messageLimiter, async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const input = sendMessageSchema.parse(req.body);
  const data = await sendMessage(id, req.session.userId!, input);
  res.status(201).json({ data });
});

/**
 * A file is read one at a time, when it is about to be shown or played: the
 * thread itself carries no URL (ADR 0060).
 */
conversationsRouter.get('/:id/attachments/:attachmentId/url', async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const attachmentId = attachmentIdSchema.parse(req.params.attachmentId);
  const input = attachmentUrlSchema.parse(req.query);
  const data = await attachmentUrl(id, attachmentId, req.session.userId!, input);
  res.json({ data });
});

/**
 * Issuing lives here because an agreement is issued *into* a thread. Everything
 * else about an agreement hangs off /agreements/:id.
 */
conversationsRouter.post('/:id/agreements', requireVerifiedId, messageLimiter, async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const input = issueAgreementSchema.parse(req.body);
  const data = await issueAgreement(req.session.userId!, id, input);
  res.status(201).json({ data });
});

conversationsRouter.post('/:id/read', async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const data = await markRead(id, req.session.userId!);
  res.json({ data });
});

conversationsRouter.post('/:id/report', async (req, res) => {
  const id = conversationIdSchema.parse(req.params.id);
  const input = reportSchema.parse(req.body);
  const data = await reportConversation(id, req.session.userId!, input);
  res.status(201).json({ data });
});
