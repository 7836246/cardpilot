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
  status: 'succeeded' | 'failed';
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
