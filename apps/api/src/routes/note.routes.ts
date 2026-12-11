import { Router } from 'express';
import { noteController } from '../controllers/index.js';
import { authenticate, validate } from '../middleware/index.js';
import {
  createNoteSchema,
  updateNoteSchema,
  noteFilterSchema,
} from '@personal-ai-assistant/shared';
import { asyncHandler } from '../utils/index.js';

const router = Router();

router.use(asyncHandler(authenticate as never));

router.get('/', validate(noteFilterSchema, 'query'), asyncHandler(noteController.listNotes));
router.post('/', validate(createNoteSchema), asyncHandler(noteController.createNote));
router.get('/:id', asyncHandler(noteController.getNote));
router.patch('/:id', validate(updateNoteSchema), asyncHandler(noteController.updateNote));
router.delete('/:id', asyncHandler(noteController.deleteNote));
router.post('/:id/extract-tasks', asyncHandler(noteController.extractTasks));

export default router;
