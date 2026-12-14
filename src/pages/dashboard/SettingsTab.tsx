import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Restaurant,
  RestaurantMember,
  StaffAssignment,
  Subscription,
  SubscriptionPlan,
} from '../../types';
import { PLAN_CATALOG } from '../../lib/demoData';
import {
  addWaiterAssignment,
  deleteRestaurant,
  removeWaiterAssignment,
  requestSubscriptionPlan,
  updateRestaurant,
} from '../../lib/firestoreService';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface SettingsTabProps {
  restaurant: Restaurant;
  subscription: Subscription | null;
  members: RestaurantMember[];
  staffAssignments: StaffAssignment[];
  onStaffAssignmentsChange: (next: StaffAssignment[]) => void;
  onSubscriptionChange: (next: Subscription) => void;
  onRestaurantChange: (next: Restaurant) => void;
  onRestaurantDeleted: (deletedId: string) => void;
}

export function SettingsTab({
  restaurant,
  subscription,
  members,
  staffAssignments,
  onStaffAssignmentsChange,
  onSubscriptionChange,
  onRestaurantChange,
  onRestaurantDeleted,
}: SettingsTabProps) {
  const toast = useToast();
  const [toggling, setToggling] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [waiterName, setWaiterName] = useState('');
  const [waiterEmail, setWaiterEmail] = useState('');
  const [addingWaiter, setAddingWaiter] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [copiedWaiterLink, setCopiedWaiterLink] = useState(false);
  const [requestedPlanInput, setRequestedPlanInput] = useState<SubscriptionPlan>(
    subscription?.requestedPlan ?? (subscription?.plan === 'starter' ? 'pro' : 'starter')
  );
  const [requestNoteInput, setRequestNoteInput] = useState(subscription?.requestNote ?? '');
  const [planConsent, setPlanConsent] = useState(false);
  const [submittingPlanRequest, setSubmittingPlanRequest] = useState(false);

  const plan =
    PLAN_CATALOG[
      subscription?.plan === 'enterprise'
        ? 'enterprise'
        : subscription?.plan === 'pro'
        ? 'pro'
        : 'starter'
    ];
  const isPendingApproval = subscription?.status === 'pending_approval';
  const waiterLoginUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/login?role=waiter`
      : '/login?role=waiter';

  const handleCopyWaiterPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(waiterLoginUrl);
      setCopiedWaiterLink(true);
      window.setTimeout(() => setCopiedWaiterLink(false), 1800);
      toast.success('Waiter login link copied.');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const handleAddWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingWaiter(true);
    try {
      const created = await addWaiterAssignment({
        restaurant,
        ownerId: restaurant.ownerId,
        staffName: waiterName,
        staffEmail: waiterEmail,
      });
      onStaffAssignmentsChange([created, ...staffAssignments]);
      setWaiterName('');
      setWaiterEmail('');
      toast.success(`Added ${created.staffName} (${created.staffEmail}) to Waiter Console.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not add waiter.';
      toast.error(msg);
    } finally {
      setAddingWaiter(false);
    }
  };

  const handleRemoveWaiter = async (assignment: StaffAssignment) => {
    setRemovingId(assignment.id);
    try {
      const matchedMember = members.find(
        (m) =>
          m.role === 'staff' &&
          (m.assignmentId === assignment.id ||
            m.email.toLowerCase() === assignment.staffEmail.toLowerCase())
      );
      await removeWaiterAssignment(assignment, matchedMember?.uid);
      onStaffAssignmentsChange(staffAssignments.filter((a) => a.id !== assignment.id));
      toast.success(`Removed waiter access for ${assignment.staffName}.`);
    } catch {
      toast.error('Could not remove waiter access.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleToggleActive = async () => {
    const nextActive = !restaurant.isActive;
    if (nextActive && isPendingApproval) {
      toast.error('Your plan must be approved by the Super Admin before going live.');
      return;
    }
    setToggling(true);
    try {
      await updateRestaurant(
        restaurant.id,
        { isActive: nextActive },
        restaurant.slug,
        restaurant.ownerId
      );
      onRestaurantChange({ ...restaurant, isActive: nextActive });
      toast.success(nextActive ? 'Restaurant page is now live.' : 'Restaurant page paused.');
    } catch {
      toast.error('Could not update page status.');
    } finally {
      setToggling(false);
    }
  };

  const handleRequestPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscription) return;
    if (!planConsent) {
      toast.error('Please accept the Terms & Conditions and Refund Policy before submitting a plan request.');
      return;
    }
    setSubmittingPlanRequest(true);
    try {
      await requestSubscriptionPlan(restaurant.id, requestedPlanInput, requestNoteInput);
      onSubscriptionChange({
        ...subscription,
        requestedPlan: requestedPlanInput,
        requestNote: requestNoteInput.trim() || undefined,
        requestedAt: new Date(),
      });
      setPlanConsent(false);
      toast.success(
        `Submitted ${PLAN_CATALOG[requestedPlanInput].name} plan request for Super Admin approval.`
      );
    } catch {
      toast.error('Could not submit plan request.');
    } finally {
      setSubmittingPlanRequest(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteRestaurant(restaurant.id, restaurant.slug);
      toast.success(`Deleted "${restaurant.name}".`);
      setConfirmDelete(false);
      onRestaurantDeleted(restaurant.id);
    } catch {
      toast.error('Failed to delete restaurant.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Settings &amp; Waiter Access
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Manage floor waiter accounts, page visibility, subscription plan, and venue lifecycle.
        </p>
      </div>

      {/* Waiters & Floor Staff Console Access */}
      <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                Waiters &amp; Floor Staff
              </h2>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Waiters get a focused floor console (/waiter) for calls, kitchen orders, table status,
              and payment verification—without access to owner billing, menu edits, or settings.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyWaiterPortalLink()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer whitespace-nowrap"
            >
              {copiedWaiterLink ? (
                <Check className="w-3.5 h-3.5 text-accent" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-muted" />
              )}
              <span>{copiedWaiterLink ? 'Copied Login Link' : 'Copy Waiter Link'}</span>
            </button>
            <Link
              to="/waiter"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover whitespace-nowrap"
            >
              <span>Open Waiter View</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Invite Form */}
        <form
          onSubmit={handleAddWaiter}
          className="p-5 bg-canvas/60 border-b border-line grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-ink mb-1">Waiter name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={waiterName}
              onChange={(e) => setWaiterName(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/65 focus:outline-none focus:border-accent"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-ink mb-1">
              Waiter Google email
            </label>
            <input
              type="email"
              required
              maxLength={254}
              value={waiterEmail}
              onChange={(e) => setWaiterEmail(e.target.value)}
              placeholder="waiter@gmail.com"
              className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/65 focus:outline-none focus:border-accent"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={addingWaiter}
              className="w-full py-2 px-4 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{addingWaiter ? 'Adding...' : 'Add Waiter'}</span>
            </button>
          </div>
        </form>

        {/* Assigned Waiters List */}
        <div className="divide-y divide-line">
          {staffAssignments.length === 0 ? (
            <div className="px-6 py-7 text-center text-xs text-muted">
              No waiters added yet. Add a waiter&rsquo;s Google email above and share the Waiter
              Link so they can sign in straight to their floor console.
            </div>
          ) : (
            staffAssignments.map((staff) => (
              <div
                key={staff.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-ink truncate">{staff.staffName}</p>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                        staff.staffUid
                          ? 'bg-accent/15 text-accent border-accent/35'
                          : 'bg-canvas text-muted border-line'
                      }`}
                    >
                      {staff.staffUid ? 'Active on Waiter Console' : 'Invited · Awaiting Sign-In'}
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">{staff.staffEmail}</p>
                </div>

                <button
                  type="button"
                  disabled={removingId === staff.id}
                  onClick={() => void handleRemoveWaiter(staff)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-button)] border border-red-700/30 dark:border-red-400/35 bg-red-700/12 dark:bg-red-500/15 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-700/20 dark:hover:bg-red-500/25 disabled:opacity-50 self-start sm:self-auto cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{removingId === staff.id ? 'Removing...' : 'Revoke'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Subscription Plan & Approval Request */}
      <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">Current subscription</p>
            <h2 className="text-lg font-semibold text-ink mt-0.5">
              {plan.name} ·{' '}
              <span className="font-mono tabular-nums text-accent">
                ₹{(subscription?.monthlyPrice ?? plan.price).toLocaleString('en-IN')}/mo
              </span>
            </h2>
            <p className="text-xs text-muted mt-1">
              Status:{' '}
              <span className="capitalize font-semibold text-ink">
                {(subscription?.status ?? 'pending_approval').replace('_', ' ')}
              </span>{' '}
              · Up to{' '}
              <span className="font-mono tabular-nums text-ink">
                {subscription?.nfcCardLimit ?? plan.nfcCardLimit}
              </span>{' '}
              tracked NFC/QR card slots ·{' '}
              <span className="text-muted">Physical NFC cards billed separately</span>
            </p>
          </div>
          {subscription?.requestedPlan && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-input)] border border-accent/40 bg-accent/10 text-xs font-semibold text-accent self-start sm:self-center">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                Requested: {PLAN_CATALOG[subscription.requestedPlan].name} (Awaiting Approval)
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleRequestPlan}
          className="pt-4 border-t border-line space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-ink mb-1">
                Request plan / upgrade
              </label>
              <select
                value={requestedPlanInput}
                onChange={(e) => setRequestedPlanInput(e.target.value as SubscriptionPlan)}
                className="w-full min-h-[40px] px-3 py-2 text-xs rounded-[var(--radius-input)] border border-line bg-canvas text-ink"
              >
                <option value="starter">
                  Starter (₹{PLAN_CATALOG.starter.price.toLocaleString('en-IN')}/mo)
                </option>
                <option value="pro">
                  Pro (₹{PLAN_CATALOG.pro.price.toLocaleString('en-IN')}/mo)
                </option>
                <option value="enterprise">
                  Enterprise (₹{PLAN_CATALOG.enterprise.price.toLocaleString('en-IN')}/mo)
                </option>
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-ink mb-1">
                Payment / verification note (optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={requestNoteInput}
                onChange={(e) => setRequestNoteInput(e.target.value)}
                placeholder="UPI ref or number of outlets..."
                className="w-full min-h-[40px] px-3 py-2 text-xs rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={submittingPlanRequest || !subscription}
                className="w-full min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover disabled:opacity-55 cursor-pointer whitespace-nowrap"
              >
                {submittingPlanRequest ? 'Submitting...' : 'Submit Plan Request'}
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={planConsent}
              onChange={(e) => setPlanConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line accent-accent shrink-0"
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="text-accent font-semibold hover:underline">
                Terms &amp; Conditions
              </Link>{' '}
              and{' '}
              <Link to="/refund-policy" className="text-accent font-semibold hover:underline">
                Refund &amp; Cancellation Policy
              </Link>{' '}
              (no hidden fees; activates only after Super Admin approval).
            </span>
          </label>
        </form>
        <p className="text-[11px] text-muted">
          Plans only become active and unlock quotas after approval by the Super Admin.
        </p>
      </section>

      {/* Owner & Team Members */}
      <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <h2 className="text-base font-semibold text-ink">
            Venue Owner &amp; Active Records
          </h2>
          <p className="text-xs text-muted">Authorized accounts for {restaurant.name}</p>
        </div>
        <div className="divide-y divide-line">
          {members.length === 0 ? (
            <div className="px-6 py-4 text-sm text-muted">
              Owner: {restaurant.ownerEmail || 'Current authenticated user'}
            </div>
          ) : (
            members.map((m) => (
              <div key={m.id} className="px-6 py-3.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-ink">{m.name}</p>
                  <p className="text-xs text-muted">{m.email}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-md border border-line bg-canvas text-xs font-medium capitalize text-ink">
                  {m.role === 'staff' ? 'Waiter' : m.role}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Page Status */}
      <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Public page visibility</h2>
          <p className="text-xs text-muted mt-0.5">
            {restaurant.isActive
              ? 'Your NFC hub is currently live and accessible to guests.'
              : isPendingApproval
              ? 'Public hub activation unlocks automatically once your plan is approved by the Super Admin.'
              : 'Your NFC hub is paused. Guests tapping cards will see a maintenance notice.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleActive}
          disabled={toggling || (!restaurant.isActive && isPendingApproval)}
          className="px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-sm font-medium text-ink hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          {toggling
            ? 'Updating...'
            : restaurant.isActive
            ? 'Pause public page'
            : isPendingApproval
            ? 'Awaiting Approval'
            : 'Activate public page'}
        </button>
      </section>

      {/* Danger Zone */}
      <section className="bg-surface border border-red-700/35 dark:border-red-400/35 rounded-[var(--radius-card)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-red-700 dark:text-red-300">Delete restaurant hub</h2>
          <p className="text-xs text-red-700/85 dark:text-red-300/85 mt-0.5">
            Permanently remove this restaurant profile and release the{' '}
            <span className="font-mono">/r/{restaurant.slug}</span> slug.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-button)] bg-red-700 text-white text-sm font-semibold hover:bg-red-800 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete restaurant</span>
        </button>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete restaurant permanently?"
        description={`This will remove "${restaurant.name}" and stop "/r/${restaurant.slug}" from serving your links and menu. This action cannot be undone.`}
        confirmLabel="Yes, delete restaurant"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
