import { Router } from 'express';
import { habitController } from '../controllers/index.js';
import { authenticate, validate } from '../middleware/index.js';
import {
  createHabitSchema,
  updateHabitSchema,
  checkInHabitSchema,
  habitFilterSchema,
} from '@personal-ai-assistant/shared';
import { asyncHandler } from '../utils/index.js';

const router = Router();

router.use(asyncHandler(authenticate as never));

router.get('/', validate(habitFilterSchema, 'query'), asyncHandler(habitController.listHabits));
router.post('/', validate(createHabitSchema), asyncHandler(habitController.createHabit));
router.get('/:id', asyncHandler(habitController.getHabit));
router.patch('/:id', validate(updateHabitSchema), asyncHandler(habitController.updateHabit));
router.delete('/:id', asyncHandler(habitController.deleteHabit));
router.post('/:id/check-in', validate(checkInHabitSchema), asyncHandler(habitController.checkInHabit));
router.delete('/:id/check-in', asyncHandler(habitController.undoCheckInHabit));

export default router;
