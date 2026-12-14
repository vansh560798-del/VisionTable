import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';

export function ContactFormBlock() {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactVenue, setContactVenue] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedPhone = contactPhone.trim();
    const phoneDigits = trimmedPhone.replace(/[^0-9]/g, '');
    const trimmedMsg = contactMessage.trim();

    if (!trimmedName) {
      setContactError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15 || !/^[+\d\s()-]+$/.test(trimmedPhone)) {
      setContactError('Please enter a valid phone number.');
      return;
    }
    if (trimmedMsg.length < 10) {
      setContactError('Please include a brief note (at least 10 characters).');
      return;
    }
    if (!contactConsent) {
      setContactError('Please accept the Privacy Policy and Terms & Conditions to submit your inquiry.');
      return;
    }

    setContactError(null);
    setContactSubmitted(true);
  };

  if (contactSubmitted) {
    return (
      <div className="mt-6 p-5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-3">
        <div className="flex items-center gap-2 text-ink font-semibold text-sm">
          <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
          <span>Inquiry received</span>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          Thank you, {contactName.trim()}. Your message for{' '}
          <span className="font-medium text-ink">
            {contactVenue.trim() || 'your business'}
          </span>{' '}
          has been recorded for <span className="font-medium text-ink">{contactEmail.trim()}</span> ({contactPhone.trim()}).
        </p>
        <button
          type="button"
          onClick={() => {
            setContactSubmitted(false);
            setContactMessage('');
            setContactConsent(false);
          }}
          className="text-xs font-semibold text-accent hover:underline cursor-pointer"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-name" className="block text-xs font-medium text-ink mb-1.5">
            Your name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            maxLength={80}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Alex Verma"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="block text-xs font-medium text-ink mb-1.5">
            Work email
          </label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={120}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="alex@restaurant.com"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-phone" className="block text-xs font-medium text-ink mb-1.5">
            Phone number
          </label>
          <input
            id="contact-phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={24}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label htmlFor="contact-venue" className="block text-xs font-medium text-ink mb-1.5">
            Business or restaurant name (optional)
          </label>
          <input
            id="contact-venue"
            type="text"
            maxLength={100}
            value={contactVenue}
            onChange={(e) => setContactVenue(e.target.value)}
            placeholder="The Grand Cafe"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-xs font-medium text-ink mb-1.5">
          How can we help?
        </label>
        <textarea
          id="contact-message"
          rows={3}
          required
          maxLength={600}
          value={contactMessage}
          onChange={(e) => setContactMessage(e.target.value)}
          placeholder="Tell us about your number of tables, locations, or NFC stand needs..."
          className="w-full px-3.5 py-2.5 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-muted leading-relaxed cursor-pointer">
        <input
          type="checkbox"
          checked={contactConsent}
          onChange={(e) => setContactConsent(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-line accent-accent shrink-0"
        />
        <span>
          I agree to the{' '}
          <Link to="/privacy" className="text-accent font-semibold hover:underline">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/terms" className="text-accent font-semibold hover:underline">
            Terms &amp; Conditions
          </Link>
          , and consent to VisionStack contacting me regarding my inquiry (DPDP Act, 2023).
        </span>
      </label>

      {contactError && (
        <p className="text-xs font-medium text-red-700 dark:text-red-300">
          {contactError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="submit"
          className="min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          Send Message
        </button>
        <span className="text-[11px] text-muted">
          Only essential inquiry fields are collected.
        </span>
      </div>
    </form>
  );
}
