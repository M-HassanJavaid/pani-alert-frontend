import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  Button,
  ChipGroup,
  Input,
  Loaded,
  OfflineBanner,
  PoolBar,
  ProbabilityBar,
  StatusTag,
  Stepper,
  Table,
  Toaster,
} from '@/components/ui/index.js';
import { toast } from '@/lib/toast.js';

describe('base components', () => {
  it('ties errors and help to their input', () => {
    render(<Input label="Mobile number" helper="Like 0300" error="Enter a number" />);
    const input = screen.getByLabelText('Mobile number');
    expect(input).toHaveAccessibleDescription('Like 0300 Enter a number');
    expect(input).toBeInvalid();
  });
  it('picks one chip and keeps number values', async () => {
    const changed = vi.fn();
    function Demo() {
      const [value, set] = useState(500);
      return (
        <ChipGroup
          label="Gallons"
          value={value}
          onChange={(v) => {
            set(v);
            changed(v);
          }}
          options={[500, 1000].map((v) => ({ value: v, label: String(v) }))}
        />
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('radio', { name: '1000' }));
    expect(changed).toHaveBeenCalledWith(1000);
    expect(screen.getByRole('radio', { name: '1000' })).toBeChecked();
  });
  it('always writes the status in words', () => {
    render(<StatusTag status="en_route" />);
    expect(screen.getByText('On the way')).toBeInTheDocument();
  });
  it('describes progress to screen readers', () => {
    render(
      <>
        <PoolBar capacity={3000} members={[{ gallons: 1000, isYou: true }, { gallons: 1500 }]} />
        <Stepper label="Progress" steps={['Requested', 'Assigned']} current={1} />
        <ProbabilityBar percent={83} />
      </>,
    );
    expect(screen.getByRole('img', { name: '2,500 of 3,000 gal filled' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('83%')).toBeInTheDocument();
  });
  it('gives tables a caption, headers and labels for the stacked view', () => {
    render(
      <Table
        caption="Orders"
        columns={[
          { key: 'id', label: 'Order' },
          { key: 'g', label: 'Gallons' },
        ]}
        rows={[{ id: 'A', g: 5 }]}
      />,
    );
    expect(screen.getByRole('table', { name: 'Orders' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '5' })).toHaveAttribute('data-label', 'Gallons');
  });
  it('announces toasts politely and removes them', () => {
    vi.useFakeTimers();
    render(<Toaster />);
    act(() => toast('Address saved'));
    expect(screen.getByText('Address saved').parentElement).toHaveAttribute('aria-live', 'polite');
    act(() => vi.advanceTimersByTime(2600));
    expect(screen.queryByText('Address saved')).toBeNull();
    vi.useRealTimers();
  });
  it('warns when offline and disables submits', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(
      <MemoryRouter>
        <OfflineBanner />
        <Button online>Send</Button>
      </MemoryRouter>,
    );
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    vi.restoreAllMocks();
  });
  it('shows loading, then an error with Retry', async () => {
    const refetch = vi.fn();
    const { rerender } = render(<Loaded query={{}}>{() => null}</Loaded>);
    expect(screen.getByText('Loading')).toBeInTheDocument();
    rerender(
      <Loaded query={{ isError: true, error: new Error('No luck'), refetch }}>{() => null}</Loaded>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });
});
