import React from "react";
import Button from "@mui/material/Button";
import { createPayment } from "../services/PiPayment";
import apiClient from "../services/ApiClient";

type PiPaymentButtonProps = {
  amount: number; // Number of Pi
  memo: string; // Description service
  metadata: Record<string, any>; // Others input (orderId, userId,...)
  label?: string; // Text on button
  onSuccess?: (paymentId: string, txid: string) => void;
  onError?: (error: any) => void;
};

export default function PiPaymentButton({
  amount,
  memo,
  metadata,
  label,
  onSuccess,
  onError,
}: PiPaymentButtonProps) {
  const handleClick = async () => {
    try {
      const payment = await createPayment(amount, memo, metadata, {
        onReadyForServerApproval: async (paymentId) => {
          console.log("Approve:", paymentId);
          try {
            await apiClient.post("/api/payments/approve", { paymentId }, 
              { 
                headers: {
                  Authorization: `Bearer ${localStorage.getItem("token")}`,
                }
              });
            console.log("Server approved payment:", paymentId);
          } catch (err) {
            console.error("Error approving payment:", err);
            if (onError) onError(err);
          }
        },
        onReadyForServerCompletion: async (paymentId, txid) => {
          console.log("Complete:", paymentId, txid);
          try {
            await apiClient.post("/api/payments/complete", { paymentId, txid }, {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
            });
            console.log("Server completed payment:", paymentId, txid);
            if (onSuccess) onSuccess(paymentId, txid);
          } catch (err) {
            console.error("Error completing payment:", err);
            if (onError) onError(err);
          }
        },
        onCancel: (paymentId) => {
          console.log("Cancelled:", paymentId);
        },
        onError: (error) => {
          console.error("Payment error:", error);
          if (onError) onError(error);
        },
      });

      console.log("Payment object:", payment);
    } catch (err) {
      console.error("Payment failed:", err);
      if (onError) onError(err);
    }
  };

  return (
    <Button variant="contained" color="primary" onClick={handleClick}>
      {label || `Pay ${amount}π`}
    </Button>
  );
}