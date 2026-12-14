import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  ShoppingBag,
  Smartphone,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import type {
  DirectPayment,
  DirectPaymentMethod,
  MenuItem,
  PaymentMethod,
  Restaurant,
  TableOrder,
  TableOrderPaymentMethod,
  TableReservation,
  WaiterCall,
} from '../types';
import {
  createDirectPayment,
  createTableOrder,
  createWaiterCall,
} from '../lib/firestoreService';
import {
  downloadDataUrl,
  formatCurrency,
  generateQrDataUrl,
  getContrastTextColor,
  isValidImageSrc,
  normalizeCurrencySymbol,
} from '../lib/validation';

const QUICK_TABLES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const WAITER_REASONS = [
  'Need Assistance',
  'Water & Cutlery',
  'Ready to Order',
  'Request Bill',
];

const PAYMENT_METHOD_OPTIONS: {
  id: DirectPaymentMethod;
  label: string;
  icon: typeof Smartphone;
}[] = [
  { id: 'upi_app', label: 'UPI App', icon: Smartphone },
  { id: 'upi_qr', label: 'UPI QR', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface TablePromptModalProps {
  open: boolean;
  initialTable: string;
  restaurantName: string;
  primaryColor: string;
  isDark?: boolean;
  navigatingToMenu: boolean;
  onConfirm: (tableNumber: string) => void;
  onClose: () => void;
}

export function TablePromptModal({
  open,
  initialTable,
  restaurantName,
  primaryColor,
  isDark = false,
  navigatingToMenu,
  onConfirm,
  onClose,
}: TablePromptModalProps) {
  const [value, setValue] = useState(initialTable || '');
  const [error, setError] = useState('');
  const primaryTextColor = getContrastTextColor(primaryColor);

  useEffect(() => {
    if (open) {
      setValue(initialTable || '');
      setError('');
    }
  }, [open, initialTable]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim().slice(0, 20);
    if (!trimmed) {
      setError('Please select or enter your table number.');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div
      className={`fixed inset-0 z-[72] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${
        isDark ? 'bg-black/75' : 'bg-[#142B24]/45'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="table-prompt-title"
      onClick={onClose}
    >
      <div
        className={`border w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#18181B] text-[#FAFAFA] border-zinc-800'
            : 'bg-[#F4F0E6] text-[#26312C] border-[#E6E1D5]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-10 h-1 rounded-full mx-auto mb-4 sm:hidden ${isDark ? 'bg-zinc-700' : 'bg-[#26312C]/20'}`} />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 id="table-prompt-title" className="text-lg font-semibold">
              What is your table number?
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
              {navigatingToMenu
                ? `Enter your table at ${restaurantName} to order dishes or call a waiter.`
                : `Update your current table at ${restaurantName}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer ${
              isDark
                ? 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-800'
                : 'text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
            }`}
            aria-label="Close table prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className={`text-xs font-medium mb-2 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
              Quick select table
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {QUICK_TABLES.map((num) => {
                const selected = value.trim() === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setValue(num);
                      setError('');
                    }}
                    style={
                      selected
                        ? { backgroundColor: primaryColor, borderColor: primaryColor, color: primaryTextColor }
                        : undefined
                    }
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? ''
                        : isDark
                        ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] hover:bg-zinc-900'
                        : 'border-[#E6E1D5] bg-white text-[#26312C] hover:bg-[#EBE6D9]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-table-input"
              className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
            >
              Or enter table / booth name
            </label>
            <input
              id="custom-table-input"
              type="text"
              maxLength={20}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError('');
              }}
              placeholder="e.g. 14, Patio 2, Counter"
              className={`w-full min-h-[44px] px-3.5 text-sm rounded-xl border focus:outline-none ${
                isDark
                  ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                  : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
              }`}
            />
            {error && <p className={`text-xs mt-1.5 ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</p>}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="submit"
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="flex-1 min-h-[46px] px-4 rounded-xl text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer"
            >
              {navigatingToMenu ? 'Confirm & Open Menu' : 'Save Table Number'}
            </button>
            {navigatingToMenu && (
              <button
                type="button"
                onClick={onClose}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium cursor-pointer ${
                  isDark
                    ? 'border-zinc-700 bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-900'
                    : 'border-[#E6E1D5] bg-white text-[#26312C] hover:bg-[#EBE6D9]'
                }`}
              >
                Browse only
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

interface CallWaiterModalProps {
  open: boolean;
  restaurant: Restaurant;
  initialTable: string;
  onClose: () => void;
  onSubmitted: (call: WaiterCall, confirmedTable: string) => void;
}

export function CallWaiterModal({
  open,
  restaurant,
  initialTable,
  onClose,
  onSubmitted,
}: CallWaiterModalProps) {
  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [reason, setReason] = useState('Need Assistance');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentCall, setSentCall] = useState<WaiterCall | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setReason('Need Assistance');
      setNote('');
      setSentCall(null);
      setError('');
    }
  }, [open, initialTable]);

  if (!open) return null;

  const primaryColor = restaurant.theme.primaryColor;
  const primaryTextColor = getContrastTextColor(primaryColor);
  const isDark = restaurant.theme.mode === 'dark';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number so staff know where to come.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await createWaiterCall(restaurant.id, {
        tableNumber: cleanTable,
        reason,
        note: note.trim(),
      });
      setSentCall(created);
      onSubmitted(created, cleanTable);
    } catch {
      setError('Could not send waiter request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[74] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${
        isDark ? 'bg-black/75' : 'bg-[#142B24]/45'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-waiter-title"
      onClick={onClose}
    >
      <div
        className={`border w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#18181B] text-[#FAFAFA] border-zinc-800'
            : 'bg-[#F4F0E6] text-[#26312C] border-[#E6E1D5]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-10 h-1 rounded-full mx-auto mb-4 sm:hidden ${isDark ? 'bg-zinc-700' : 'bg-[#26312C]/20'}`} />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
            >
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 id="call-waiter-title" className="text-lg font-semibold">
                Call Waiter to Table
              </h3>
              <p className={`text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                Notify {restaurant.name} staff immediately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer ${
              isDark
                ? 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-800'
                : 'text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
            }`}
            aria-label="Close call waiter modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sentCall ? (
          <div className="py-4 text-center space-y-4">
            <div
              className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
              style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
            >
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h4 className={`text-base font-semibold ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                Waiter notified for Table #{sentCall.tableNumber}
              </h4>
              <p className={`text-xs mt-1 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                Request:{' '}
                <span className={`font-medium ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                  {sentCall.reason}
                </span>
                {sentCall.note ? ` · "${sentCall.note}"` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="waiter-table-input"
                className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
              >
                Your Table Number
              </label>
              <div className="flex items-center gap-2 mb-2 overflow-x-auto no-scrollbar pb-0.5">
                {QUICK_TABLES.slice(0, 8).map((num) => {
                  const active = tableNumber.trim() === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setTableNumber(num);
                        setError('');
                      }}
                      style={
                        active
                          ? { backgroundColor: primaryColor, borderColor: primaryColor, color: primaryTextColor }
                          : undefined
                      }
                      className={`min-w-[40px] min-h-[40px] rounded-xl border text-xs font-semibold tabular-nums shrink-0 cursor-pointer ${
                        active
                          ? ''
                          : isDark
                          ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] hover:bg-zinc-900'
                          : 'border-[#E6E1D5] bg-white text-[#26312C] hover:bg-[#EBE6D9]'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <input
                id="waiter-table-input"
                type="text"
                maxLength={20}
                value={tableNumber}
                onChange={(e) => {
                  setTableNumber(e.target.value);
                  setError('');
                }}
                placeholder="Enter table number (e.g. 4)"
                className={`w-full min-h-[44px] px-3.5 text-sm rounded-xl border focus:outline-none ${
                  isDark
                    ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                    : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                }`}
              />
            </div>

            <div>
              <p className={`text-xs font-medium mb-2 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                What do you need?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {WAITER_REASONS.map((r) => {
                  const active = reason === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r)}
                      style={
                        active
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: `${primaryColor}18`,
                              color: primaryColor,
                            }
                          : undefined
                      }
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                        active
                          ? ''
                          : isDark
                          ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] hover:bg-zinc-900'
                          : 'border-[#E6E1D5] bg-white text-[#26312C] hover:bg-[#EBE6D9]'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="waiter-note-input"
                className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
              >
                Quick note (optional)
              </label>
              <input
                id="waiter-note-input"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Extra glasses, child chair, sauce..."
                className={`w-full min-h-[44px] px-3.5 text-sm rounded-xl border focus:outline-none ${
                  isDark
                    ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                    : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                }`}
              />
            </div>

            {error && <p className={`text-xs ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting ? 'Alerting waiter...' : 'Send Waiter Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface DirectPayModalProps {
  open: boolean;
  restaurant: Restaurant;
  paymentMethod: PaymentMethod | null;
  initialTable: string;
  prefillAmount?: number;
  linkedOrderId?: string;
  onClose: () => void;
  onPaymentSent: (payment: DirectPayment, confirmedTable: string) => void;
}

export function DirectPayModal({
  open,
  restaurant,
  paymentMethod,
  initialTable,
  prefillAmount,
  linkedOrderId,
  onClose,
  onPaymentSent,
}: DirectPayModalProps) {
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const primaryColor = restaurant.theme.primaryColor;
  const primaryTextColor = getContrastTextColor(primaryColor);
  const isDark = restaurant.theme.mode === 'dark';

  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [amountInput, setAmountInput] = useState(
    prefillAmount && prefillAmount > 0 ? String(prefillAmount) : ''
  );
  const [method, setMethod] = useState<DirectPaymentMethod>('upi_app');
  const [referenceId, setReferenceId] = useState('');
  const [note, setNote] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [dynamicQr, setDynamicQr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<DirectPayment | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setAmountInput(prefillAmount && prefillAmount > 0 ? String(prefillAmount) : '');
      setMethod('upi_app');
      setReferenceId('');
      setNote('');
      setReceipt(null);
      setError('');
    }
  }, [open, initialTable, prefillAmount]);

  const parsedAmount = useMemo(() => {
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100) / 100;
  }, [amountInput]);

  const upiDeepLink = useMemo(() => {
    if (!paymentMethod?.upiId) return '';
    const params = new URLSearchParams({
      pa: paymentMethod.upiId,
      pn: paymentMethod.merchantName || restaurant.name,
      cu: 'INR',
      tn: `Table ${tableNumber.trim() || 'Guest'} - ${restaurant.name}`.slice(0, 60),
    });
    if (parsedAmount > 0) {
      params.set('am', String(parsedAmount));
    }
    return `upi://pay?${params.toString()}`;
  }, [paymentMethod?.upiId, paymentMethod?.merchantName, restaurant.name, tableNumber, parsedAmount]);

  useEffect(() => {
    let active = true;
    async function buildQr() {
      if (!open || !upiDeepLink || isValidImageSrc(paymentMethod?.qrImageUrl)) {
        setDynamicQr('');
        return;
      }
      try {
        const url = await generateQrDataUrl(upiDeepLink, { width: 440 });
        if (active) setDynamicQr(url);
      } catch {
        if (active) setDynamicQr('');
      }
    }
    void buildQr();
    return () => {
      active = false;
    };
  }, [open, upiDeepLink, paymentMethod?.qrImageUrl]);

  if (!open) return null;

  const effectiveQr = isValidImageSrc(paymentMethod?.qrImageUrl)
    ? paymentMethod!.qrImageUrl!
    : dynamicQr;

  const handleCopyUpi = async () => {
    if (!paymentMethod?.upiId) return;
    try {
      await navigator.clipboard.writeText(paymentMethod.upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSendPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number.');
      return;
    }
    if (parsedAmount <= 0 || parsedAmount > 1000000) {
      setError('Please enter a valid payment amount.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await createDirectPayment(restaurant.id, {
        tableNumber: cleanTable,
        orderId: linkedOrderId || undefined,
        amount: parsedAmount,
        method,
        referenceId: referenceId.trim() || undefined,
        note: note.trim() || undefined,
      });
      setReceipt(created);
      onPaymentSent(created, cleanTable);
    } catch {
      setError('Failed to submit payment confirmation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[74] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${
        isDark ? 'bg-black/75' : 'bg-[#142B24]/45'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-pay-title"
      onClick={onClose}
    >
      <div
        className={`border w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#18181B] text-[#FAFAFA] border-zinc-800'
            : 'bg-[#F4F0E6] text-[#26312C] border-[#E6E1D5]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-10 h-1 rounded-full mx-auto mb-4 sm:hidden ${isDark ? 'bg-zinc-700' : 'bg-[#26312C]/20'}`} />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 id="direct-pay-title" className="text-lg font-semibold">
              Pay {paymentMethod?.merchantName || restaurant.name}
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
              Send your table bill amount directly through the app
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer ${
              isDark
                ? 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-800'
                : 'text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
            }`}
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receipt ? (
          <div className="py-3 space-y-4">
            <div className="text-center">
              <div
                className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-lg font-semibold tabular-nums">
                {formatCurrency(receipt.amount, currency)} Sent
              </h4>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                Recorded for Table #{receipt.tableNumber} · Awaiting staff verification
              </p>
            </div>

            <div
              className={`border rounded-2xl p-4 space-y-2 text-xs ${
                isDark ? 'bg-[#09090B] border-zinc-800' : 'bg-white border-[#E6E1D5]'
              }`}
            >
              <div className="flex justify-between">
                <span className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>Receipt ID</span>
                <span className="font-mono">{receipt.id.slice(0, 12)}</span>
              </div>
              <div className="flex justify-between">
                <span className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>Table</span>
                <span className="font-medium">#{receipt.tableNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>Amount</span>
                <span className={`font-mono font-semibold tabular-nums ${isDark ? 'text-[#D4AF37]' : 'text-[#142B24]'}`}>
                  {formatCurrency(receipt.amount, currency)}
                </span>
              </div>
              {receipt.referenceId && (
                <div className="flex justify-between">
                  <span className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>Ref / UTR</span>
                  <span className="font-mono">{receipt.referenceId}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendPayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pay-table-input"
                  className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
                >
                  Table Number
                </label>
                <input
                  id="pay-table-input"
                  type="text"
                  maxLength={20}
                  value={tableNumber}
                  onChange={(e) => {
                    setTableNumber(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 4"
                  className={`w-full min-h-[44px] px-3 text-sm rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
              <div>
                <label
                  htmlFor="pay-amount-input"
                  className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
                >
                  Amount ({currency})
                </label>
                <input
                  id="pay-amount-input"
                  type="number"
                  step="0.01"
                  min={1}
                  max={1000000}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setError('');
                  }}
                  placeholder="250"
                  className={`w-full min-h-[44px] px-3 text-sm font-mono tabular-nums rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
            </div>

            {!prefillAmount && (
              <div className="grid grid-cols-4 gap-2">
                {[100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(preset));
                      setError('');
                    }}
                    className={`min-h-[38px] px-1.5 rounded-lg border text-[11px] sm:text-xs font-mono font-medium tabular-nums whitespace-nowrap cursor-pointer ${
                      isDark
                        ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] hover:bg-zinc-900'
                        : 'border-[#E6E1D5] bg-white text-[#26312C] hover:bg-[#EBE6D9]'
                    }`}
                  >
                    {currency}{preset}
                  </button>
                ))}
              </div>
            )}

            <div>
              <p className={`text-xs font-medium mb-2 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                Payment Method
              </p>
              <div className="grid grid-cols-4 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMethod(opt.id)}
                      style={
                        active
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: `${primaryColor}18`,
                              color: primaryColor,
                            }
                          : undefined
                      }
                      className={`min-h-[54px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? ''
                          : isDark
                          ? 'border-zinc-800 bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-900'
                          : 'border-[#E6E1D5] bg-white text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {effectiveQr && (
              <div
                className={`border rounded-2xl p-3.5 flex items-center gap-3.5 ${
                  isDark ? 'bg-[#09090B] border-zinc-800' : 'bg-white border-[#E6E1D5]'
                }`}
              >
                <img
                  src={effectiveQr}
                  alt="UPI payment QR code"
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 object-contain rounded-lg bg-white p-1 border border-[#E6E1D5] shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  {paymentMethod?.upiId && (
                    <div>
                      <p className={`text-[11px] ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>UPI ID</p>
                      <p className="text-xs font-mono font-medium truncate">{paymentMethod.upiId}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {upiDeepLink && (
                      <a
                        href={upiDeepLink}
                        style={{ backgroundColor: primaryColor, color: primaryTextColor }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold hover:opacity-95"
                      >
                        <span>Open UPI App</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {paymentMethod?.upiId && (
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          isDark
                            ? 'bg-[#18181B] border-zinc-700 text-[#FAFAFA] hover:bg-zinc-800'
                            : 'bg-[#F4F0E6] border-[#E6E1D5] text-[#26312C] hover:bg-[#EBE6D9]'
                        }`}
                      >
                        {copiedUpi ? (
                          <Check className="w-3 h-3" style={{ color: primaryColor }} />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(effectiveQr, `${restaurant.slug}-upi-qr.png`)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                        isDark
                          ? 'bg-[#18181B] border-zinc-700 text-[#FAFAFA] hover:bg-zinc-800'
                          : 'bg-[#F4F0E6] border-[#E6E1D5] text-[#26312C] hover:bg-[#EBE6D9]'
                      }`}
                    >
                      <Download className="w-3 h-3" />
                      <span>QR</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="pay-ref-input"
                  className={`block text-xs font-medium mb-1 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
                >
                  UTR / Transaction Ref (optional)
                </label>
                <input
                  id="pay-ref-input"
                  type="text"
                  maxLength={100}
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  placeholder="e.g. 429812349012"
                  className={`w-full min-h-[40px] px-3 text-xs font-mono rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
              <div>
                <label
                  htmlFor="pay-note-input"
                  className={`block text-xs font-medium mb-1 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}
                >
                  Note (optional)
                </label>
                <input
                  id="pay-note-input"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Split bill / tip"
                  className={`w-full min-h-[40px] px-3 text-xs rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
            </div>

            {paymentMethod?.instructions && (
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                {paymentMethod.instructions}
              </p>
            )}

            {error && <p className={`text-xs ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting
                ? 'Sending payment...'
                : parsedAmount > 0
                ? `Send ${formatCurrency(parsedAmount, currency)} to Restaurant`
                : 'Send Payment to Restaurant'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface OrderCheckoutSheetProps {
  open: boolean;
  restaurant: Restaurant;
  paymentMethod: PaymentMethod | null;
  initialTable: string;
  entries: CartEntry[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onClearCart: () => void;
  onOrderCreated: (order: TableOrder, payment: DirectPayment | null, confirmedTable: string) => void;
  onClose: () => void;
}

export function OrderCheckoutSheet({
  open,
  restaurant,
  paymentMethod,
  initialTable,
  entries,
  onUpdateQty,
  onClearCart,
  onOrderCreated,
  onClose,
}: OrderCheckoutSheetProps) {
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const isDark = restaurant.theme.mode === 'dark';
  const primaryColor = restaurant.theme.primaryColor;
  const primaryTextColor = getContrastTextColor(primaryColor);

  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [payNow, setPayNow] = useState(true);
  const [payChannel, setPayChannel] = useState<DirectPaymentMethod>('upi_app');
  const [paymentRef, setPaymentRef] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<TableOrder | null>(null);

  const totalAmount = useMemo(
    () =>
      Math.round(
        entries.reduce((sum, e) => sum + e.item.price * e.quantity, 0) * 100
      ) / 100,
    [entries]
  );

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setError('');
      setConfirmedOrder(null);
    }
  }, [open, initialTable]);

  const upiLink = useMemo(() => {
    if (!paymentMethod?.upiId || totalAmount <= 0) return '';
    const params = new URLSearchParams({
      pa: paymentMethod.upiId,
      pn: paymentMethod.merchantName || restaurant.name,
      am: String(totalAmount),
      cu: 'INR',
      tn: `Table ${tableNumber.trim() || 'Guest'} Order`.slice(0, 50),
    });
    return `upi://pay?${params.toString()}`;
  }, [paymentMethod?.upiId, paymentMethod?.merchantName, restaurant.name, tableNumber, totalAmount]);

  useEffect(() => {
    let active = true;
    async function loadQr() {
      if (!open || !payNow || !upiLink || isValidImageSrc(paymentMethod?.qrImageUrl)) {
        setUpiQrUrl('');
        return;
      }
      try {
        const data = await generateQrDataUrl(upiLink, { width: 320 });
        if (active) setUpiQrUrl(data);
      } catch {
        if (active) setUpiQrUrl('');
      }
    }
    void loadQr();
    return () => {
      active = false;
    };
  }, [open, payNow, upiLink, paymentMethod?.qrImageUrl]);

  if (!open) return null;

  const effectiveQr = isValidImageSrc(paymentMethod?.qrImageUrl)
    ? paymentMethod!.qrImageUrl!
    : upiQrUrl;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entries.length === 0) return;

    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const orderPaymentMethod: TableOrderPaymentMethod = payNow
        ? payChannel === 'upi_app' || payChannel === 'upi_qr'
          ? 'upi'
          : 'app_direct'
        : 'none';

      const createdOrder = await createTableOrder(restaurant.id, {
        tableNumber: cleanTable,
        guestName: guestName.trim() || undefined,
        items: entries.map((entry) => ({
          itemId: entry.item.id,
          name: entry.item.name,
          price: entry.item.price,
          quantity: entry.quantity,
        })),
        totalAmount,
        notes: notes.trim() || undefined,
        paymentStatus: payNow ? 'payment_sent' : 'unpaid',
        paymentMethod: orderPaymentMethod,
        paymentRef: payNow && paymentRef.trim() ? paymentRef.trim() : undefined,
      });

      let createdPay: DirectPayment | null = null;
      if (payNow && totalAmount > 0) {
        createdPay = await createDirectPayment(restaurant.id, {
          tableNumber: cleanTable,
          orderId: createdOrder.id,
          amount: totalAmount,
          method: payChannel,
          referenceId: paymentRef.trim() || undefined,
          note: `Order #${createdOrder.id.slice(0, 8)}`,
        });
      }

      setConfirmedOrder(createdOrder);
      onOrderCreated(createdOrder, createdPay, cleanTable);
      onClearCart();
    } catch {
      setError('Could not place your order right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[74] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${
        isDark ? 'bg-black/75' : 'bg-[#142B24]/45'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#18181B] border-zinc-800 text-[#FAFAFA]'
            : 'bg-[#F4F0E6] border-[#E6E1D5] text-[#26312C]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-10 h-1 rounded-full mx-auto mb-4 sm:hidden ${
            isDark ? 'bg-zinc-700' : 'bg-[#26312C]/20'
          }`}
        />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
            >
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 id="checkout-title" className="text-lg font-semibold">
                {confirmedOrder ? 'Order Confirmed' : 'Your Table Order'}
              </h3>
              <p className={`text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                {confirmedOrder
                  ? `Sent to ${restaurant.name} kitchen`
                  : `Ordering directly from ${restaurant.name}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer ${
              isDark
                ? 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-800'
                : 'text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
            }`}
            aria-label="Close order drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="py-2 space-y-4">
            <div className="text-center py-2">
              <div
                className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-base font-semibold">
                Order placed for Table #{confirmedOrder.tableNumber}
              </h4>
              <p className={`text-xs mt-1 ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                {confirmedOrder.paymentStatus === 'payment_sent'
                  ? `Payment of ${formatCurrency(confirmedOrder.totalAmount, currency)} submitted to the restaurant.`
                  : `Total ${formatCurrency(confirmedOrder.totalAmount, currency)} · Pay at table or via app anytime.`}
              </p>
            </div>

            <div
              className={`border rounded-2xl p-4 space-y-2 text-xs ${
                isDark
                  ? 'bg-[#09090B] border-zinc-800'
                  : 'bg-white border-[#E6E1D5]'
              }`}
            >
              {confirmedOrder.items.map((it) => (
                <div key={it.itemId} className="flex justify-between gap-3">
                  <span className={isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}>
                    {it.quantity} × {it.name}
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                    }`}
                  >
                    {formatCurrency(it.price * it.quantity, currency)}
                  </span>
                </div>
              ))}
              <div
                className={`pt-2 border-t flex justify-between font-semibold text-sm ${
                  isDark ? 'border-zinc-800' : 'border-[#E6E1D5]'
                }`}
              >
                <span>Total</span>
                <span
                  className="font-mono tabular-nums"
                  style={{ color: primaryColor }}
                >
                  {formatCurrency(confirmedOrder.totalAmount, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Utensils
              className={`w-8 h-8 mx-auto ${isDark ? 'text-zinc-700' : 'text-[#52645A]/60'}`}
            />
            <p
              className={`text-sm font-medium ${
                isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'
              }`}
            >
              Your order is empty
            </p>
            <p className={`text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
              Add dishes from the menu to place an order.
            </p>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="space-y-4">
            {/* Items list */}
            <div
              className={`border rounded-2xl divide-y max-h-56 overflow-y-auto ${
                isDark
                  ? 'border-zinc-800 bg-[#09090B] divide-zinc-800'
                  : 'border-[#E6E1D5] bg-white divide-[#E6E1D5]'
              }`}
            >
              {entries.map(({ item, quantity }) => (
                <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p
                      className={`text-xs font-mono tabular-nums ${
                        isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                      }`}
                    >
                      {formatCurrency(item.price, currency)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`inline-flex items-center border rounded-xl ${
                        isDark
                          ? 'border-zinc-800 bg-[#18181B]'
                          : 'border-[#E6E1D5] bg-[#F4F0E6]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className={`w-8 h-8 flex items-center justify-center rounded-l-xl cursor-pointer ${
                          isDark
                            ? 'text-[#FAFAFA] hover:bg-zinc-800'
                            : 'text-[#26312C] hover:bg-[#EBE6D9]'
                        }`}
                        aria-label={`Remove one ${item.name}`}
                      >
                        {quantity === 1 ? (
                          <Trash2 className={`w-3.5 h-3.5 ${isDark ? 'text-red-400' : 'text-red-700'}`} />
                        ) : (
                          <Minus className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className={`w-8 h-8 flex items-center justify-center rounded-r-xl cursor-pointer ${
                          isDark
                            ? 'text-[#FAFAFA] hover:bg-zinc-800'
                            : 'text-[#26312C] hover:bg-[#EBE6D9]'
                        }`}
                        aria-label={`Add one ${item.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span
                      className="w-16 text-right text-xs font-mono font-semibold tabular-nums"
                      style={{ color: isDark ? primaryColor : '#142B24' }}
                    >
                      {formatCurrency(item.price * quantity, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Table & Guest Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="order-table-input"
                  className={`block text-xs font-medium mb-1 ${
                    isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                  }`}
                >
                  Table Number
                </label>
                <input
                  id="order-table-input"
                  type="text"
                  maxLength={20}
                  value={tableNumber}
                  onChange={(e) => {
                    setTableNumber(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 4"
                  className={`w-full min-h-[42px] px-3 text-sm rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
              <div>
                <label
                  htmlFor="order-guest-input"
                  className={`block text-xs font-medium mb-1 ${
                    isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                  }`}
                >
                  Your Name (optional)
                </label>
                <input
                  id="order-guest-input"
                  type="text"
                  maxLength={80}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Aarav"
                  className={`w-full min-h-[42px] px-3 text-sm rounded-xl border focus:outline-none ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                      : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="order-notes-input"
                className={`block text-xs font-medium mb-1 ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                }`}
              >
                Kitchen Instructions (optional)
              </label>
              <input
                id="order-notes-input"
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Make it mild, serve starters first"
                className={`w-full min-h-[42px] px-3 text-sm rounded-xl border focus:outline-none ${
                  isDark
                    ? 'border-zinc-800 bg-[#09090B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                    : 'border-[#E6E1D5] bg-white text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                }`}
              />
            </div>

            {/* Payment choice */}
            <div
              className={`border rounded-2xl p-3.5 space-y-3 ${
                isDark
                  ? 'border-zinc-800 bg-[#09090B]'
                  : 'border-[#E6E1D5] bg-white'
              }`}
            >
              <div
                className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl ${
                  isDark ? 'bg-[#18181B]' : 'bg-[#F4F0E6] border border-[#E6E1D5]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPayNow(true)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center tabular-nums transition-colors cursor-pointer ${
                    payNow
                      ? isDark
                        ? 'bg-[#09090B] text-[#FAFAFA] border border-zinc-700 shadow-xs'
                        : 'bg-[#142B24] text-[#F4F0E6] shadow-xs'
                      : isDark
                      ? 'text-[#A1A1AA]'
                      : 'text-[#52645A]'
                  }`}
                >
                  Pay {formatCurrency(totalAmount, currency)} Now
                </button>
                <button
                  type="button"
                  onClick={() => setPayNow(false)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors cursor-pointer ${
                    !payNow
                      ? isDark
                        ? 'bg-[#09090B] text-[#FAFAFA] border border-zinc-700 shadow-xs'
                        : 'bg-[#142B24] text-[#F4F0E6] shadow-xs'
                      : isDark
                      ? 'text-[#A1A1AA]'
                      : 'text-[#52645A]'
                  }`}
                >
                  Pay Later at Table
                </button>
              </div>

              {payNow && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAYMENT_METHOD_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = payChannel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPayChannel(opt.id)}
                          style={
                            active
                              ? {
                                  borderColor: primaryColor,
                                  backgroundColor: `${primaryColor}16`,
                                  color: primaryColor,
                                }
                              : undefined
                          }
                          className={`min-h-[46px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                            active
                              ? ''
                              : isDark
                              ? 'border-zinc-800 bg-[#18181B] text-[#A1A1AA] hover:border-zinc-700 hover:text-[#FAFAFA]'
                              : 'border-[#E6E1D5] bg-[#F4F0E6] text-[#52645A] hover:bg-[#EBE6D9] hover:text-[#26312C]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {effectiveQr && (
                    <div
                      className={`border rounded-xl p-2.5 flex items-center gap-3 ${
                        isDark
                          ? 'bg-[#18181B] border-zinc-800'
                          : 'bg-[#F4F0E6] border-[#E6E1D5]'
                      }`}
                    >
                      <img
                        src={effectiveQr}
                        alt="Order UPI QR"
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg bg-white p-1 border border-[#E6E1D5] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {paymentMethod?.upiId && (
                          <p
                            className={`text-[11px] font-mono truncate ${
                              isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                            }`}
                          >
                            {paymentMethod.upiId}
                          </p>
                        )}
                        {upiLink && (
                          <a
                            href={upiLink}
                            style={{ backgroundColor: primaryColor, color: primaryTextColor }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold hover:opacity-90"
                          >
                            <span>Pay {formatCurrency(totalAmount, currency)} in UPI App</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    maxLength={100}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="UTR / Transaction Ref (optional)"
                    className={`w-full min-h-[38px] px-3 text-xs font-mono rounded-xl border focus:outline-none ${
                      isDark
                        ? 'border-zinc-800 bg-[#18181B] text-[#FAFAFA] placeholder:text-zinc-600 focus:border-[#D4AF37]'
                        : 'border-[#E6E1D5] bg-[#F4F0E6] text-[#26312C] placeholder:text-[#52645A]/70 focus:border-[#142B24]'
                    }`}
                  />
                </div>
              )}
            </div>

            {error && (
              <p className={`text-xs ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor, color: primaryTextColor }}
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting
                ? 'Placing order...'
                : payNow
                ? `Place Order & Send ${formatCurrency(totalAmount, currency)}`
                : `Place Order · ${formatCurrency(totalAmount, currency)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface GuestActivityModalProps {
  open: boolean;
  restaurant: Restaurant;
  calls: WaiterCall[];
  orders: TableOrder[];
  payments: DirectPayment[];
  reservations?: TableReservation[];
  onPayOrder: (order: TableOrder) => void;
  onClose: () => void;
}

export function GuestActivityModal({
  open,
  restaurant,
  calls,
  orders,
  payments,
  reservations = [],
  onPayOrder,
  onClose,
}: GuestActivityModalProps) {
  if (!open) return null;
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const isDark = restaurant.theme.mode === 'dark';
  const primaryColor = restaurant.theme.primaryColor;
  const primaryTextColor = getContrastTextColor(primaryColor);

  return (
    <div
      className={`fixed inset-0 z-[73] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${
        isDark ? 'bg-black/75' : 'bg-[#142B24]/45'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-activity-title"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[88dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#18181B] border-zinc-800 text-[#FAFAFA]'
            : 'bg-[#F4F0E6] border-[#E6E1D5] text-[#26312C]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-10 h-1 rounded-full mx-auto mb-4 sm:hidden ${
            isDark ? 'bg-zinc-700' : 'bg-[#26312C]/20'
          }`}
        />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
            >
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <h3 id="guest-activity-title" className="text-base font-semibold">
                Your Table Activity
              </h3>
              <p className={`text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                Orders, waiter calls & payments sent
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer ${
              isDark
                ? 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-zinc-800'
                : 'text-[#52645A] hover:text-[#26312C] hover:bg-[#EBE6D9]'
            }`}
            aria-label="Close table activity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {orders.length > 0 && (
            <div className="space-y-2">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                }`}
              >
                Orders ({orders.length})
              </p>
              {orders.map((order) => (
                <div
                  key={order.id}
                  className={`border rounded-2xl p-3.5 space-y-2 text-xs ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B]'
                      : 'border-[#E6E1D5] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-semibold ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                      Table #{order.tableNumber}
                    </span>
                    <span
                      className="font-mono font-semibold tabular-nums"
                      style={{ color: isDark ? primaryColor : '#142B24' }}
                    >
                      {formatCurrency(order.totalAmount, currency)}
                    </span>
                  </div>
                  <p className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className={`text-[11px] ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                      {order.paymentStatus === 'payment_sent'
                        ? 'Payment sent'
                        : order.paymentStatus === 'paid'
                        ? 'Paid'
                        : 'Unpaid'}
                    </span>
                    {order.paymentStatus === 'unpaid' && (
                      <button
                        type="button"
                        onClick={() => onPayOrder(order)}
                        style={{ backgroundColor: primaryColor, color: primaryTextColor }}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer hover:opacity-95"
                      >
                        Pay {formatCurrency(order.totalAmount, currency)}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {payments.length > 0 && (
            <div className="space-y-2">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                }`}
              >
                Direct Payments ({payments.length})
              </p>
              {payments.map((p) => (
                <div
                  key={p.id}
                  className={`border rounded-2xl p-3 flex items-center justify-between text-xs ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B]'
                      : 'border-[#E6E1D5] bg-white'
                  }`}
                >
                  <div>
                    <p className={`font-semibold ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                      Table #{p.tableNumber} · {p.method.replace('_', ' ').toUpperCase()}
                    </p>
                    {p.referenceId && (
                      <p className={`text-[11px] font-mono ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                        Ref: {p.referenceId}
                      </p>
                    )}
                  </div>
                  <span
                    className="font-mono font-semibold tabular-nums"
                    style={{ color: primaryColor }}
                  >
                    {formatCurrency(p.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {calls.length > 0 && (
            <div className="space-y-2">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                }`}
              >
                Waiter Calls ({calls.length})
              </p>
              {calls.map((c) => (
                <div
                  key={c.id}
                  className={`border rounded-2xl p-3 flex items-center justify-between text-xs ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B]'
                      : 'border-[#E6E1D5] bg-white'
                  }`}
                >
                  <div>
                    <p className={`font-semibold ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                      Table #{c.tableNumber} · {c.reason}
                    </p>
                    {c.note && (
                      <p className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>{c.note}</p>
                    )}
                  </div>
                  <span className={`text-[11px] ${isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}`}>
                    Sent
                  </span>
                </div>
              ))}
            </div>
          )}

          {reservations.length > 0 && (
            <div className="space-y-2">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
                }`}
              >
                Table Reservations ({reservations.length})
              </p>
              {reservations.map((r) => (
                <div
                  key={r.id}
                  className={`border rounded-2xl p-3 flex items-center justify-between gap-2 text-xs ${
                    isDark
                      ? 'border-zinc-800 bg-[#09090B]'
                      : 'border-[#E6E1D5] bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`font-semibold ${isDark ? 'text-[#FAFAFA]' : 'text-[#26312C]'}`}>
                      {r.reservationDate} · {r.timeSlot}
                    </p>
                    <p className={isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'}>
                      {r.partySize} {r.partySize === 1 ? 'guest' : 'guests'} · {r.guestName}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium shrink-0" style={{ color: primaryColor }}>
                    Requested
                  </span>
                </div>
              ))}
            </div>
          )}

          {orders.length === 0 && payments.length === 0 && calls.length === 0 && reservations.length === 0 && (
            <p
              className={`text-xs text-center py-6 ${
                isDark ? 'text-[#A1A1AA]' : 'text-[#52645A]'
              }`}
            >
              No orders, waiter calls, payments, or reservations in this session yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
