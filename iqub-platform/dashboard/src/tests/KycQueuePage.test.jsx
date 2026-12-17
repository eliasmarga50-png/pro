import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as client from '../api/client';
import { resetKycMockOverrides } from '../api/kyc';
import KycQueuePage from '../features/kyc/KycQueuePage';

describe('KycQueuePage approve and reject actions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(client, 'isMocksEnabled').mockReturnValue(true);
    resetKycMockOverrides();
  });

  it('approves a pending KYC submission', async () => {
    render(<KycQueuePage />);

    expect(await screen.findByText('Tigist Haile')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Inspect' })[0]);

    expect(await screen.findByText('KYC Detail: Tigist Haile')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve KYC' }));

    expect(
      await screen.findByText('KYC submission approved.')
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText('Tigist Haile')).not.toBeInTheDocument();
    });
  });

  it('requires a reason and rejects a pending KYC submission', async () => {
    render(<KycQueuePage />);

    expect(await screen.findByText('Dawit Bekele')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Inspect' })[1]);

    expect(await screen.findByText('KYC Detail: Dawit Bekele')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject KYC' }));

    expect(
      await screen.findByRole('dialog')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Rejection' }));
    expect(
      await screen.findByText(
        'Please provide a reason for rejecting this KYC submission.'
      )
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Rejection reason'), {
      target: { value: 'Expired passport image' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Rejection' }));

    expect(
      await screen.findByText('KYC submission rejected.')
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText('Dawit Bekele')).not.toBeInTheDocument();
    });
  });
});
