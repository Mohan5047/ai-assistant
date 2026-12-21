import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

vi.mock('lucide-react', () => ({
  X: () => React.createElement('span', { 'aria-hidden': 'true' }, 'x'),
}));

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import NotFound from '../pages/NotFound';

describe('Web UI Components', () => {
  it('renders Button variants, disabled, and loading states', () => {
    const primaryHtml = renderToStaticMarkup(
      <Button variant="primary" fullWidth>
        Save Event
      </Button>
    );
    expect(primaryHtml).toContain('Save Event');
    expect(primaryHtml).toContain('width:100%');

    const loadingHtml = renderToStaticMarkup(
      <Button variant="danger" loading>
        Deleting
      </Button>
    );
    expect(loadingHtml).toContain('disabled=""');
    expect(loadingHtml).toContain('Deleting');
  });

  it('renders Card with title, action slot, and body children', () => {
    const html = renderToStaticMarkup(
      <Card title="Upcoming Tasks" action={<button type="button">Add</button>}>
        <p>Write tests</p>
      </Card>
    );
    expect(html).toContain('Upcoming Tasks');
    expect(html).toContain('Add');
    expect(html).toContain('Write tests');
  });

  it('renders Badge variants with expected text', () => {
    const html = renderToStaticMarkup(
      <div>
        <Badge variant="success" size="md">
          Connected
        </Badge>
        <Badge variant="warning">Pending</Badge>
      </div>
    );
    expect(html).toContain('Connected');
    expect(html).toContain('Pending');
  });

  it('renders Input, Textarea, and Select with accessible labels and errors', () => {
    const inputHtml = renderToStaticMarkup(
      <Input id="title" label="Event Title" error="Title is required" />
    );
    expect(inputHtml).toContain('for="title"');
    expect(inputHtml).toContain('Event Title');
    expect(inputHtml).toContain('Title is required');

    const selectHtml = renderToStaticMarkup(
      <Select
        id="tz"
        label="Timezone"
        value="UTC"
        onChange={() => {}}
        options={[
          { value: 'UTC', label: 'UTC' },
          { value: 'America/New_York', label: 'New York' },
        ]}
      />
    );
    expect(selectHtml).toContain('for="tz"');
    expect(selectHtml).toContain('New York');

    const textareaHtml = renderToStaticMarkup(
      <Textarea id="notes" label="Notes" placeholder="Enter notes" />
    );
    expect(textareaHtml).toContain('for="notes"');
    expect(textareaHtml).toContain('Enter notes');
  });

  it('renders Modal only when open with dialog accessibility attributes', () => {
    const closedHtml = renderToStaticMarkup(
      <Modal isOpen={false} onClose={() => {}} title="Hidden Dialog">
        <span>Secret</span>
      </Modal>
    );
    expect(closedHtml).toBe('');

    const openHtml = renderToStaticMarkup(
      <Modal isOpen={true} onClose={() => {}} title="Confirm Action">
        <span>Are you sure?</span>
      </Modal>
    );
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain('Confirm Action');
    expect(openHtml).toContain('Are you sure?');
  });

  it('renders NotFound page with link back home', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>
    );
    expect(html).toContain('404 - Page Not Found');
    expect(html).toContain('href="/"');
  });
});
