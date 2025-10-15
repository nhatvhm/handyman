import { _window } from "../types";

export type PaymentCallbacks = {
  onReadyForServerApproval?: (paymentId: string) => void;
  onReadyForServerCompletion?: (paymentId: string, txid: string) => void;
  onCancel?: (paymentId: string) => void;
  onError?: (error: any, payment?: any) => void;
};

export async function createPayment(
  amount: number,
  memo: string,
  metadata: Record<string, any>,
  callbacks: PaymentCallbacks = {}
) {
  if (!_window.Pi) {
    throw new Error("Pi SDK not available. Please use Pi Browser.");
  }

  return await _window.Pi.createPayment(
    {
      amount,
      memo,
      metadata,
    },
    {
      onReadyForServerApproval: callbacks.onReadyForServerApproval,
      onReadyForServerCompletion: callbacks.onReadyForServerCompletion,
      onCancel: callbacks.onCancel,
      onError: callbacks.onError,
    }
  );
}