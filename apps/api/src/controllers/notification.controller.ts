import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/index.js';
import { notificationService } from '../services/notification.service.js';
import * as reminderService from '../jobs/reminder.service.js';
import { HTTP_STATUS, type DeliveryStatus } from '@personal-ai-assistant/shared';

export class NotificationController {
  async listDevices(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const devices = await notificationService.listDevices(userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: devices,
    });
  }

  async registerDevice(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const device = await notificationService.registerDevice(userId, req.body);
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      data: device,
    });
  }

  async unregisterDevice(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const token = req.params.token as string;
    await notificationService.unregisterDevice(userId, token);
    res.status(HTTP_STATUS.NO_CONTENT).send();
  }

  async getPreferences(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const preferences = await notificationService.getPreferences(userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: preferences,
    });
  }

  async updatePreferences(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const preferences = await notificationService.updatePreferences(userId, req.body);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: preferences,
    });
  }

  async sendTestPush(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const result = await notificationService.sendTestPush(userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: result,
    });
  }

  async listReminders(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const status = req.query.status as DeliveryStatus | undefined;
    const reminders = await reminderService.listUserReminders(userId, status);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: reminders,
    });
  }

  async createReminder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const reminder = await reminderService.createReminder(userId, req.body);
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      data: reminder,
    });
  }

  async snoozeReminder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const reminderId = req.params.id as string;
    const reminder = await reminderService.snoozeReminder(userId, reminderId, req.body);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: reminder,
    });
  }

  async dismissReminder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const reminderId = req.params.id as string;
    const reminder = await reminderService.dismissReminder(userId, reminderId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: reminder,
    });
  }

  async deleteReminder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const reminderId = req.params.id as string;
    await reminderService.deleteReminder(userId, reminderId);
    res.status(HTTP_STATUS.NO_CONTENT).send();
  }
}

export const notificationController = new NotificationController();
