import { Router } from 'express';
import { focusController } from '../controllers/index.js';
import { authenticate, validate } from '../middleware/index.js';
import {
  startFocusSessionSchema,
  completeFocusSessionSchema,
  focusFilterSchema,
  analyticsQuerySchema,
} from '@personal-ai-assistant/shared';
import { asyncHandler } from '../utils/index.js';

const router = Router();

router.use(asyncHandler(authenticate as never));

router.get('/active', asyncHandler(focusController.getActiveSession));

router.get(
  '/analytics',
  validate(analyticsQuerySchema, 'query'),
  asyncHandler(focusController.getAnalytics)
);

router.get(
  '/sessions',
  validate(focusFilterSchema, 'query'),
  asyncHandler(focusController.listSessions)
);

router.post(
  '/sessions',
  validate(startFocusSessionSchema),
  asyncHandler(focusController.startSession)
);

router.post(
  '/sessions/:id/complete',
  validate(completeFocusSessionSchema),
  asyncHandler(focusController.completeSession)
);

router.delete('/sessions/:id', asyncHandler(focusController.deleteSession));

export default router;
