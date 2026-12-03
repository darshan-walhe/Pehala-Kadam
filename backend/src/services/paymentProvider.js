import crypto from 'node:crypto';
import { CONFIG } from '../config/constants.js';

/**
 * Clean PaymentProvider interface so a real UPI/payment gateway can replace MockPaymentProvider later.
 */
export class PaymentProvider {
  // eslint-disable-next-line no-unused-vars
  async initiateTransfer({ fromUserId, payee, amountPaise, note, demoFailureMode, randomFn }) {
    throw new Error('PaymentProvider.initiateTransfer must be implemented');
  }
}

export class MockPaymentProvider extends PaymentProvider {
  async initiateTransfer({
    fromUserId,
    payee,
    amountPaise,
    note = '',
    demoFailureMode = false,
    randomFn = Math.random,
  }) {
    const referenceId = `SIMUPI${Date.now().toString().slice(-6)}${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    // ~5% random failure ONLY when demoFailureMode toggle is enabled
    if (demoFailureMode && randomFn() < CONFIG.DEMO_FAILURE_RATE) {
      return {
        status: 'failed',
        provider: 'mock-upi',
        referenceId,
        failureReason: 'Simulated bank network timeout (demo mode). Please retry.',
        fromUserId,
        payee,
        amountPaise,
        note,
        processedAt: new Date().toISOString(),
      };
    }

    return {
      status: 'success',
      provider: 'mock-upi',
      referenceId,
      fromUserId,
      payee,
      amountPaise,
      note,
      processedAt: new Date().toISOString(),
    };
  }
}

export const defaultPaymentProvider = new MockPaymentProvider();
