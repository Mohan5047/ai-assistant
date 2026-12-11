import { Router } from 'express';
import { goalController } from '../controllers/index.js';
import { authenticate, validate } from '../middleware/index.js';
import {
  createGoalSchema,
  updateGoalSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
  goalFilterSchema,
} from '@personal-ai-assistant/shared';
import { asyncHandler } from '../utils/index.js';

const router = Router();

router.use(asyncHandler(authenticate as never));

router.get('/', validate(goalFilterSchema, 'query'), asyncHandler(goalController.listGoals));
router.post('/', validate(createGoalSchema), asyncHandler(goalController.createGoal));
router.get('/:id', asyncHandler(goalController.getGoal));
router.patch('/:id', validate(updateGoalSchema), asyncHandler(goalController.updateGoal));
router.delete('/:id', asyncHandler(goalController.deleteGoal));

router.post(
  '/:id/milestones',
  validate(createMilestoneSchema),
  asyncHandler(goalController.addMilestone)
);
router.patch(
  '/:id/milestones/:milestoneId',
  validate(updateMilestoneSchema),
  asyncHandler(goalController.updateMilestone)
);
router.delete(
  '/:id/milestones/:milestoneId',
  asyncHandler(goalController.deleteMilestone)
);

export default router;
