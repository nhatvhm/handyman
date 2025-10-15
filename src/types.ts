export interface WindowWithEnv extends Window {
  __ENV?: {
    backendURL: string;
    sandbox: 'true' | 'false';
  };
  Pi?: {
    init: (config: { version: string; sandbox: boolean }) => Promise<void>;
    authenticate: (scopes: string[], onIncompletePaymentFound?: any) => Promise<any>;
    createPayment: (paymentData: any, callbacks: any) => Promise<any>;
  }; // Pi SDK
}

const withEnv: WindowWithEnv = window as WindowWithEnv;

// attach __ENV 
withEnv.__ENV = {
  backendURL: process.env.REACT_APP_BACKEND_URL || '',
  sandbox: process.env.REACT_APP_SANDBOX_SDK === 'true' ? 'true' : 'false',
};

export const _window = withEnv;

// User
export type User = {
  app_id: string;
  uid: string;
  username: string;
  role: string | null;
  location: { lat: number; lng: number } | null;
  professions?: string[];
  experience?: Record<string, number>;
  searchRadius?: number | null;
  scopes?: string[]; 
} | null;

export type Payment = {
  // Payment data:
  identifier: string, // The payment identifier
  pioneer_uid: string, // The Pioneer's app-specific ID
  amount: number, // The payment amount
  memo: string, // A string provided by the developer, shown to the Pioneer
  metadata: Object, // An object provided by the developer for their own usage
  to_address: string, // The recipient address of the blockchain transaction
  created_at: string, // The payment's creation timestamp
 
  // Status flags representing the current state of this payment
  status: {
    developer_approved: boolean, // Server-Side Approval
    transaction_verified: boolean, // Blockchain transaction verified
    developer_completed: boolean, // Server-Side Completion
    canceled: boolean, // Canceled by the developer or by Pi Network
    pioneer_cancelled: boolean, // Canceled by the Pioneer
  },
 
  // Blockchain transaction data:
  transaction: { // This is null if no transaction has been made yet
    txid: string, // The id of the blockchain transaction
    verified: boolean, // True if the transaction matches the payment, false otherwise
    _link: string, // A link to the operation on the Blockchain API
  } | null,
};

// Message
export interface Message {
  id: string;          // bigint -> string
  channelId: string;   // bigint -> string
  fromUID: string;
  toUID?: string;      // optional
  content: string;     // map from 'message'
  type: string;        // 'text', 'image', ...
  mediaUrl?: string;   // optional
  createdAt: string;   // ISO string
  unread: boolean;
}

// AuthResult
export type AuthResult = {
  accessToken: string;
  user: User;
};

export interface OnlineEntry {
  lat: number;
  lng: number;
  device?: string;
  accuracy?: number;
}
