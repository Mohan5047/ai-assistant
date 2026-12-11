import type { AiProvider, ChatMessage, AiCompletionResult, GeneratedToolCall } from './ai-provider.interface.js';
import crypto from 'node:crypto';

/**
 * Intelligent natural-language parser that computes real dates in the user's timezone,
 * identifies tool intents, detects ambiguities, and crafts helpful responses.
 */
export class DefaultAiProvider implements AiProvider {
  name = 'default-assistant';

  async generateResponse(
    messages: ChatMessage[],
    userContext: {
      userId: string;
      timezone: string;
      currentDate: string;
    }
  ): Promise<AiCompletionResult> {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    const input = lastUserMsg?.content.trim() || '';

    const lower = input.toLowerCase();

    // 1. Clarification checks for ambiguous inputs
    if (lower === 'schedule a meeting' || lower === 'create event' || lower === 'add event') {
      return {
        reply: "I'd be happy to schedule that for you! Could you please specify the event title, date, and start/end time?",
      };
    }
    if (lower === 'create a task' || lower === 'add task' || lower === 'new task') {
      return {
        reply: "Sure! What should the task title be, and when is it due?",
      };
    }
    if (lower.startsWith('delete event') && lower.split(' ').length <= 2) {
      return {
        reply: "Which event would you like to delete? Please provide the title or choose from your event list.",
      };
    }

    // 2. Relative date calculation relative to userContext.currentDate
    const userNow = new Date(userContext.currentDate);
    const tomorrow = new Date(userNow);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const friday = new Date(userNow);
    const dayOfWeek = userNow.getDay();
    const daysUntilFriday = (5 - dayOfWeek + 7) % 7 || 7;
    friday.setDate(friday.getDate() + daysUntilFriday);

    const nextMonday = new Date(userNow);
    const daysUntilNextMon = (1 - dayOfWeek + 7) % 7 || 7;
    nextMonday.setDate(nextMonday.getDate() + daysUntilNextMon);

    const toolCalls: GeneratedToolCall[] = [];

    // 3. Match: "Schedule a [title] tomorrow at [time]"
    const scheduleMatch = input.match(/schedule (?:a |an )?(.+?) (?:for )?tomorrow at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (scheduleMatch) {
      const title = scheduleMatch[1]!.trim();
      let hour = parseInt(scheduleMatch[2]!, 10);
      const min = parseInt(scheduleMatch[3] || '0', 10);
      const meridiem = (scheduleMatch[4] || '').toLowerCase();

      if (meridiem === 'pm' && hour < 12) hour += 12;
      if (meridiem === 'am' && hour === 12) hour = 0;

      const start = new Date(tomorrow);
      start.setHours(hour, min, 0, 0);
      const end = new Date(start);
      end.setHours(start.getHours() + 1);

      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_event',
        arguments: {
          title,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          timezone: userContext.timezone,
        },
      });

      return {
        reply: `I have scheduled "${title}" for tomorrow at ${hour % 12 || 12}:${min.toString().padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}.`,
        toolCalls,
      };
    }

    // 3b. Match: "Schedule a weekly/daily/monthly [title] ..."
    const recurringEventMatch = input.match(
      /schedule (?:a |an )?(daily|weekly|monthly) (.+?)(?: for (\d+) times)?$/i
    );
    if (recurringEventMatch) {
      const freq = recurringEventMatch[1]!.toUpperCase() as 'DAILY' | 'WEEKLY' | 'MONTHLY';
      const title = recurringEventMatch[2]!.trim();
      const count = recurringEventMatch[3] ? Math.min(30, parseInt(recurringEventMatch[3], 10)) : undefined;

      const start = new Date(tomorrow);
      start.setHours(9, 0, 0, 0);
      const end = new Date(start);
      end.setHours(10, 0, 0, 0);

      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_event',
        arguments: {
          title,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          timezone: userContext.timezone,
          recurrenceFrequency: freq,
          ...(count ? { recurrenceCount: count } : {}),
        },
      });

      return {
        reply: `Scheduled recurring ${freq.toLowerCase()} event "${title}" starting tomorrow at 9:00 AM.`,
        toolCalls,
      };
    }

    // 4. Match: "Create a task to [title] by [day]"
    const taskMatch = input.match(/create (?:a )?task (?:to )?(.+?)(?: by (friday|tomorrow|next monday))?$/i);
    if (taskMatch) {
      const title = taskMatch[1]!.trim();
      const by = (taskMatch[2] || '').toLowerCase();
      let dueDate: Date | undefined;

      if (by === 'tomorrow') {
        dueDate = tomorrow;
        dueDate.setHours(17, 0, 0, 0);
      } else if (by === 'friday') {
        dueDate = friday;
        dueDate.setHours(17, 0, 0, 0);
      } else if (by === 'next monday') {
        dueDate = nextMonday;
        dueDate.setHours(17, 0, 0, 0);
      }

      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_task',
        arguments: {
          title,
          dueDate: dueDate ? dueDate.toISOString() : undefined,
          priority: 'MEDIUM',
          timezone: userContext.timezone,
        },
      });

      return {
        reply: `I've created the task "${title}"${dueDate ? ` with a due date of ${dueDate.toLocaleDateString()}` : ''}.`,
        toolCalls,
      };
    }

    // 5. Match: Schedule summary / "What does my afternoon look like?" / "What does my day look like?"
    if (
      lower.includes('afternoon') ||
      lower.includes('schedule') ||
      lower.includes('today') ||
      lower.includes('plan my day')
    ) {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'get_daily_summary',
        arguments: {},
      });

      return {
        reply: "Here is your current daily summary based on your scheduled events and active tasks:",
        toolCalls,
      };
    }

    // 6. Match: "Find a free time" / "find free time" / "study session"
    if (lower.includes('free time') || lower.includes('available slot') || lower.includes('study session')) {
      const targetDateStr = tomorrow.toISOString().split('T')[0]!;
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'find_available_slots',
        arguments: {
          date: targetDateStr,
          durationMinutes: 60,
        },
      });

      return {
        reply: `I searched your calendar for available 1-hour slots on ${targetDateStr}:`,
        toolCalls,
      };
    }

    // 7. Match: "What tasks are overdue?" / "overdue tasks"
    if (lower.includes('overdue')) {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'list_tasks',
        arguments: {
          status: 'TODO',
        },
      });

      return {
        reply: "Checking your overdue and open tasks right now...",
        toolCalls,
      };
    }

    // 7b. Match: Start focus / pomodoro session
    const focusMatch = input.match(
      /start (?:a )?(?:(\d+)[\s-]*min(?:ute)?s? )?(pomodoro|deep work|focus)(?:\s+focus)?(?:\s+session)?(?:\s+(?:on|for)\s+(.+))?$/i
    );
    if (focusMatch || lower.includes('start pomodoro') || lower.includes('start focus')) {
      const minutes = focusMatch?.[1] ? parseInt(focusMatch[1], 10) : lower.includes('deep work') ? 50 : 25;
      const mode = lower.includes('deep work') ? 'DEEP_WORK' : 'POMODORO';
      const label = focusMatch?.[3]?.trim();

      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'start_focus_session',
        arguments: {
          mode,
          plannedMinutes: minutes,
          ...(label ? { label } : {}),
        },
      });

      return {
        reply: `Started a ${minutes}-minute ${mode === 'DEEP_WORK' ? 'Deep Work' : 'Pomodoro'} focus session${label ? ` for "${label}"` : ''}. Stay focused!`,
        toolCalls,
      };
    }

    // 7c. Match: Productivity / focus analytics
    if (
      lower.includes('productivity') ||
      lower.includes('focus stats') ||
      lower.includes('focus analytics') ||
      lower.includes('focus streak')
    ) {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'get_productivity_analytics',
        arguments: { days: 7 },
      });

      return {
        reply: 'Here is your 7-day focus and productivity analytics summary:',
        toolCalls,
      };
    }

    // 7d. Match: Create habit or list habits
    const habitCreateMatch = input.match(/^(?:create|add|start tracking) (?:a )?(daily|weekly)?\s*habit(?:\s+to|\s*:)?\s+(.+)$/i);
    if (habitCreateMatch) {
      const freq = habitCreateMatch[1]?.toUpperCase() === 'WEEKLY' ? 'WEEKLY' : 'DAILY';
      const title = habitCreateMatch[2]!.trim();
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_habit',
        arguments: {
          title,
          frequency: freq,
          targetPerPeriod: 1,
        },
      });
      return {
        reply: `Created your ${freq.toLowerCase()} habit "${title}". You can check in each ${freq === 'WEEKLY' ? 'week' : 'day'} to build your streak!`,
        toolCalls,
      };
    }

    if (lower.includes('my habits') || lower.includes('habit streak') || lower === 'list habits') {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'list_habits',
        arguments: {},
      });
      return {
        reply: 'Here are your active habits and current streaks:',
        toolCalls,
      };
    }

    // 7e. Match: Save note or journal entry
    const noteMatch = input.match(/^(?:save|create|add|write) (?:a )?(journal entry|note)(?:\s*:\s*|\s+about\s+)(.+)$/i);
    if (noteMatch) {
      const isJournal = noteMatch[1]!.toLowerCase().includes('journal');
      const content = noteMatch[2]!.trim();
      const title = isJournal
        ? `Journal (${userNow.toISOString().slice(0, 10)})`
        : content.slice(0, 48);

      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_note',
        arguments: {
          title,
          content,
          category: isJournal ? 'JOURNAL' : 'GENERAL',
          tags: isJournal ? ['journal'] : [],
        },
      });
      return {
        reply: `Saved your ${isJournal ? 'journal entry' : 'note'}: "${title}".`,
        toolCalls,
      };
    }

    if (lower.includes('my notes') || lower === 'list notes' || lower.includes('journal entries')) {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'list_notes',
        arguments: lower.includes('journal') ? { category: 'JOURNAL' } : {},
      });
      return {
        reply: 'Here are your saved notes and journal entries:',
        toolCalls,
      };
    }

    // 7f. Match: Create or list goals
    const goalMatch = input.match(/^(?:set|create|add) (?:a )?goal(?:\s+to|\s*:)?\s+(.+)$/i);
    if (goalMatch) {
      const title = goalMatch[1]!.trim();
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'create_goal',
        arguments: { title, category: 'Personal' },
      });
      return {
        reply: `Created your goal "${title}". Add milestones to track progress toward it!`,
        toolCalls,
      };
    }

    if (lower.includes('my goals') || lower === 'list goals') {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'list_goals',
        arguments: {},
      });
      return {
        reply: 'Here are your active goals and milestone progress:',
        toolCalls,
      };
    }

    // 8. Match: Delete request -> Destructive action triggering confirmation
    const deleteMatch = input.match(/delete (?:the )?event (?:with id )?([a-f0-9-]+)/i);
    if (deleteMatch) {
      const eventId = deleteMatch[1]!;
      toolCalls.push({
        id: crypto.randomUUID(),
        name: 'delete_event',
        arguments: { eventId },
      });

      return {
        reply: `Are you sure you want to delete event ${eventId}?`,
        toolCalls,
      };
    }

    // Default conversational response
    return {
      reply: `I'm your Personal AI Life Assistant. I can help you schedule events, organize tasks, find free time slots, set reminders, and plan your day. Try asking me "Schedule a team sync tomorrow at 3 PM" or "Create a task to finish report by Friday".`,
    };
  }
}
