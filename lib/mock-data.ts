/* ─── User ─────────────────────────────────────────────── */
export const currentUser = {
  id: "user_1",
  name: "A. Matthews",
  firstName: "A.",
  displayName: "A. Matthews",
  email: "a.matthews@bunq.me",
  phone: "+31 6 12 34 56 78",
  avatarInitials: "AM",
  plan: "bunq Pro",
};

/* ─── Accounts ─────────────────────────────────────────── */
export type Account = {
  id: string;
  name: string;
  iban: string;
  bic: string;
  balance: number;
  currency: string;
  color: string;
  cardLastFour: string;
  expiry: string;
  type: string;
};

export const accounts: Account[] = [
  {
    id: "acc_1",
    name: "Bank Account",
    iban: "NL74 BUNQ 2106 2365 57",
    bic: "BUNQNL20",
    balance: 500.0,
    currency: "EUR",
    color: "#E07800",
    cardLastFour: "6557",
    expiry: "09/28",
    type: "Mastercard",
  },
  {
    id: "acc_2",
    name: "Savings",
    iban: "NL42 BUNQ 2025 7721 33",
    bic: "BUNQNL2A",
    balance: 12450.0,
    currency: "EUR",
    color: "#FFB800",
    cardLastFour: "7733",
    expiry: "12/27",
    type: "Mastercard",
  },
];

/* ─── Transactions ─────────────────────────────────────── */
export type Transaction = {
  id: string;
  merchant: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  dateGroup: string;
  type: "bunq" | "merchant";
  emoji?: string;
  iconBg?: string;
  pending?: boolean;
};

export const transactions: Transaction[] = [
  {
    id: "txn_1",
    merchant: "Sugar Daddy",
    category: "Request accepted",
    amount: 500.0,
    currency: "EUR",
    date: "Yesterday, 09:15",
    dateGroup: "Yesterday",
    type: "bunq",
  },
  {
    id: "txn_2",
    merchant: "Albert Heijn",
    category: "Groceries",
    amount: -12.34,
    currency: "EUR",
    date: "Mon, 2 Jun, 14:32",
    dateGroup: "Mon, 2 Jun",
    type: "merchant",
    emoji: "🛒",
    iconBg: "#1A2A1A",
  },
  {
    id: "txn_3",
    merchant: "Employer NL B.V.",
    category: "Salary",
    amount: 2800.0,
    currency: "EUR",
    date: "Mon, 2 Jun, 08:00",
    dateGroup: "Mon, 2 Jun",
    type: "merchant",
    emoji: "💼",
    iconBg: "#1A1A2A",
  },
  {
    id: "txn_4",
    merchant: "NS Reizen",
    category: "Transport",
    amount: -22.5,
    currency: "EUR",
    date: "Sun, 1 Jun, 11:20",
    dateGroup: "Sun, 1 Jun",
    type: "merchant",
    emoji: "🚆",
    iconBg: "#20152A",
  },
  {
    id: "txn_5",
    merchant: "Spotify",
    category: "Subscriptions",
    amount: -9.99,
    currency: "EUR",
    date: "Sat, 31 May",
    dateGroup: "Sat, 31 May",
    type: "merchant",
    emoji: "🎵",
    iconBg: "#1A2A1A",
  },
];

/* ─── Payment ──────────────────────────────────────────── */
export const paymentRecipient = {
  id: "user_2",
  name: "Sarah Johnson",
  email: "sarah@bunq.me",
  iban: "NL42 BUNQ 2025 5544 11",
  avatarInitials: "SJ",
  avatarBg: "#E91E63",
  description: "Dinner split 🍽️",
  amount: 25.0,
  currency: "EUR",
};

/* ─── Add Money methods ─────────────────────────────────── */
export type AddMoneyMethod = {
  id: string;
  name: string;
  description: string;
  fee: "Free" | "Fees Vary";
  iconBg: string;
  emoji: string;
};

export const addMoneyMethods: AddMoneyMethod[] = [
  { id: "ideal",       name: "iDEAL | Wero",        description: "Add money in real time via iDEAL | Wero",                        fee: "Free",       iconBg: "#E8C317", emoji: "🏦" },
  { id: "googlepay1",  name: "Google Pay",           description: "Add money securely via Google Pay",                              fee: "Fees Vary",  iconBg: "#FFFFFF", emoji: "G"  },
  { id: "card",        name: "Credit or bank card",  description: "Use your Credit or Debit card – arrives instantly",              fee: "Fees Vary",  iconBg: "#9C27B0", emoji: "💳" },
  { id: "googlepay2",  name: "Google Pay",           description: "Add money securely via Google Pay",                              fee: "Fees Vary",  iconBg: "#FFFFFF", emoji: "G"  },
  { id: "instant",     name: "Instant Bank Transfer",description: "Easily top up your account via another bank account",           fee: "Free",       iconBg: "#2E7D32", emoji: "⚡" },
  { id: "bank",        name: "Bank Transfer",        description: "Classic regular bank transfer, can take up to 2 business days", fee: "Free",       iconBg: "#1565C0", emoji: "🏛" },
  { id: "cash",        name: "Cash Deposit",         description: "Deposit cash with a barcode at the nearest payment point",      fee: "Fees Vary",  iconBg: "#E65100", emoji: "💰" },
];

/* ─── Crypto ────────────────────────────────────────────── */
export const cryptoAssets = [
  { symbol: "BTC", name: "Bitcoin",  price: 66088.00, change: -1.40, iconBg: "#F7931A", letter: "₿" },
  { symbol: "ETH", name: "Ethereum", price: 1974.73,  change: -1.04, iconBg: "#627EEA", letter: "Ξ" },
  { symbol: "SOL", name: "Solana",   price: 73.53,    change: -0.28, iconBg: "#9945FF", letter: "◎" },
];

/* ─── Stocks ────────────────────────────────────────────── */
export const popularStocks = [
  { symbol: "AAPL",  name: "Apple", price: 231.05, change: -0.06, emoji: "🍎" },
  { symbol: "ADYEN", name: "Adyen", price: 980.00, change: -0.51, emoji: "💳" },
];

/* ─── Settings ─────────────────────────────────────────── */
export type SettingsItem = {
  id: string;
  label: string;
  description: string;
  icon: string;
  toggle?: boolean;
  toggleDefault?: boolean;
  value?: string;
};
export type SettingsGroup = { title: string; items: SettingsItem[] };

export const settingsGroups: SettingsGroup[] = [
  {
    title: "Account",
    items: [
      { id: "personal",      label: "Personal info",    description: "Name, email, phone",  icon: "User"                                       },
      { id: "privacy",       label: "Privacy & Safety", description: "Data & sharing",       icon: "Shield"                                     },
      { id: "notifications", label: "Notifications",    description: "Push, email alerts",   icon: "Bell",  toggle: true, toggleDefault: true   },
      { id: "linked",        label: "Linked accounts",  description: "Connect other banks",  icon: "Link"                                       },
    ],
  },
  {
    title: "Security",
    items: [
      { id: "pin",     label: "PIN & Biometrics", description: "Login methods",    icon: "Fingerprint"                              },
      { id: "twofa",   label: "Two-factor auth",  description: "Extra protection", icon: "Lock",   toggle: true, toggleDefault: false },
      { id: "devices", label: "Trusted devices",  description: "Manage sessions",  icon: "Smartphone"                               },
    ],
  },
  {
    title: "App",
    items: [
      { id: "darkmode", label: "Dark mode",  description: "Switch appearance", icon: "Moon",  toggle: true, toggleDefault: false },
      { id: "language", label: "Language",   description: "English (UK)",       icon: "Globe", value: "EN"                        },
      { id: "about",    label: "About bunq", description: "Version 29.4.1",    icon: "Info"                                       },
    ],
  },
];

/* ─── Cards (visual) ────────────────────────────────────── */
export const cards = [
  {
    id: "card_1",
    name: "bunq Travel Card",
    lastFour: "6557",
    type: "Mastercard",
    balance: 500.0,
    currency: "EUR",
    status: "active",
    gradient: ["#1A1A2E", "#16213E"],
    expiry: "09/28",
    limit: 5000,
  },
];
