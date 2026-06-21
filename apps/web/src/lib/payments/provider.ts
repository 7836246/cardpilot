export interface CreatePaymentInput {
  orderId: string;
  amountCents: number;
  currency: string;
}

export interface CreatePaymentResult {
  providerRef: string;
  /** Where to send the buyer to complete payment. */
  payUrl: string;
}

export interface WebhookResult {
  ok: boolean;
  eventId: string;
  orderId: string;
  // 'ignored' = a valid event we acknowledge but don't act on (e.g. a Stripe
  // event type other than checkout.session.completed).
  status: 'succeeded' | 'failed' | 'ignored';
  reason?: string;
}

/**
 * A payment provider integration. Implementations translate between CardPilot
 * orders and a gateway (mock, 易支付, Stripe, …). The core never talks to a
 * gateway directly — only through this interface.
 */
export interface PaymentProvider {
  name: string;
  createPayment(input: CreatePaymentInput, paymentId: string): Promise<CreatePaymentResult>;
  parseWebhook(rawBody: string, signature: string | null): WebhookResult;
}
