"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { TOOL_CATEGORIES } from "@/lib/categories";

type Profile = {
  _id: Id<"users">;
  displayName?: string;
  role: "user" | "admin";
  isTrustedLender: boolean;
};

type PublicTool = { _id: Id<"tools">; name: string; category: string };

type Listing = {
  _id: Id<"tools">;
  name: string;
  category: string;
  description?: string;
  condition?: string;
  isAvailable: boolean;
  status: "active" | "removed";
  createdAt: number;
};

type BorrowRequest = {
  _id: Id<"borrowRequests">;
  toolId: Id<"tools">;
  borrowerId: Id<"users">;
  ownerId: Id<"users">;
  startDate: string;
  endDate: string;
  message?: string;
  status: "pending" | "approved" | "declined" | "cancelled";
  toolName: string;
  toolCategory: string;
  borrowerDisplayName?: string;
  borrowerIsTrustedLender?: boolean;
  ownerIsTrustedLender?: boolean;
};

type Loan = {
  _id: Id<"loans">;
  toolId: Id<"tools">;
  borrowerId: Id<"users">;
  ownerId: Id<"users">;
  startDate: string;
  endDate: string;
  dueDate: string;
  status: "active" | "returned";
  isOverdue: boolean;
  toolName: string;
  toolCategory: string;
  borrowerDisplayName: string;
  ownerDisplayName: string;
  viewerIsBorrower?: boolean;
};

type AdminUser = {
  _id: Id<"users">;
  displayName?: string;
  role: "user" | "admin";
  isTrustedLender: boolean;
};

type AdminTool = {
  _id: Id<"tools">;
  name: string;
  category: string;
  status: "active" | "removed";
  isAvailable: boolean;
  ownerDisplayName: string;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function StatusPill({ value }: { value: string }) {
  return <span className="pill">{value.replaceAll("_", " ")}</span>;
}

function CreateListingForm() {
  const createListing = useMutation(api.tools.createListing);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(TOOL_CATEGORIES[0]);
  const [condition, setCondition] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await createListing({
        name,
        category,
        condition: condition || undefined,
        description: description || undefined,
      });
      setName("");
      setCondition("");
      setDescription("");
      setMessage("Listing created.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={onSubmit}>
      <h3>List a tool</h3>
      <div className="form-grid">
        <label className="field">
          <span>Tool name</span>
          <input
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Cordless drill"
          />
        </label>
        <label className="field">
          <span>Category</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {TOOL_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Condition</span>
          <input
            maxLength={120}
            value={condition}
            onChange={(event) => setCondition(event.target.value)}
            placeholder="Good, battery included"
          />
        </label>
        <label className="field field-wide">
          <span>Description</span>
          <textarea
            maxLength={1000}
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is it useful for? Any collection notes?"
          />
        </label>
      </div>
      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      <button className="button" disabled={saving} type="submit">
        {saving ? "Saving…" : "Create listing"}
      </button>
    </form>
  );
}

function RequestToolForm() {
  const tools = useQuery(api.tools.listAvailable, { limit: 100 }) as
    | PublicTool[]
    | undefined;
  const createRequest = useMutation(api.borrowRequests.create);
  const [toolId, setToolId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await createRequest({
        toolId: toolId as Id<"tools">,
        startDate,
        endDate,
        message: message || undefined,
      });
      setMessage("");
      setFeedback("Request sent. The owner can approve or decline it.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={onSubmit}>
      <h3>Request a tool</h3>
      <div className="form-grid">
        <label className="field field-wide">
          <span>Tool</span>
          <select
            required
            value={toolId}
            onChange={(event) => setToolId(event.target.value)}
          >
            <option value="" disabled>
              {tools === undefined ? "Loading tools…" : "Choose a tool"}
            </option>
            {(tools ?? []).map((tool) => (
              <option key={tool._id} value={tool._id}>
                {tool.name} — {tool.category}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Start date</span>
          <input
            required
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label className="field">
          <span>End date</span>
          <input
            required
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>
        <label className="field field-wide">
          <span>Message to the owner (optional)</span>
          <textarea
            maxLength={500}
            rows={3}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>
      </div>
      {feedback ? <p className="success">{feedback}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      <button className="button" disabled={saving || !toolId} type="submit">
        {saving ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}

function MyListings() {
  const listings = useQuery(api.tools.myListings) as Listing[] | undefined;
  const setAvailability = useMutation(api.tools.setAvailability);
  const removeListing = useMutation(api.tools.removeMyListing);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="card">
      <h3>My listings</h3>
      {error ? <p className="error-text">{error}</p> : null}
      {listings === undefined ? (
        <p className="muted">Loading…</p>
      ) : listings.length === 0 ? (
        <p className="muted">You have not listed a tool yet.</p>
      ) : (
        <div className="list">
          {listings.map((listing) => (
            <article className="row" key={listing._id}>
              <div>
                <strong>{listing.name}</strong>
                <p className="muted">
                  {listing.category}
                  {listing.condition ? ` · ${listing.condition}` : ""}
                </p>
                {listing.description ? <p>{listing.description}</p> : null}
              </div>
              <div className="row-actions">
                <StatusPill
                  value={
                    listing.status === "removed"
                      ? "removed"
                      : listing.isAvailable
                        ? "available"
                        : "unavailable"
                  }
                />
                {listing.status === "active" ? (
                  <>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() =>
                        void run(() =>
                          setAvailability({
                            toolId: listing._id,
                            isAvailable: !listing.isAvailable,
                          }),
                        )
                      }
                    >
                      {listing.isAvailable ? "Pause" : "Make available"}
                    </button>
                    <button
                      className="button button-danger"
                      type="button"
                      onClick={() =>
                        void run(() => removeListing({ toolId: listing._id }))
                      }
                    >
                      Remove
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function IncomingRequests() {
  const requests = useQuery(api.borrowRequests.incomingRequests) as
    | BorrowRequest[]
    | undefined;
  const approve = useMutation(api.borrowRequests.approve);
  const decline = useMutation(api.borrowRequests.decline);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="card">
      <h3>Incoming requests</h3>
      {error ? <p className="error-text">{error}</p> : null}
      {requests === undefined ? (
        <p className="muted">Loading…</p>
      ) : requests.length === 0 ? (
        <p className="muted">No one has requested your tools yet.</p>
      ) : (
        <div className="list">
          {requests.map((request) => (
            <article className="row" key={request._id}>
              <div>
                <strong>{request.toolName}</strong>
                <p className="muted">
                  {request.startDate} to {request.endDate} · from{" "}
                  {request.borrowerDisplayName ?? "a LendLoop member"}
                  {request.borrowerIsTrustedLender ? " · Trusted Lender" : ""}
                </p>
                {request.message ? <p>{request.message}</p> : null}
              </div>
              <div className="row-actions">
                <StatusPill value={request.status} />
                {request.status === "pending" ? (
                  <>
                    <button
                      className="button"
                      type="button"
                      onClick={() =>
                        void run(() => approve({ requestId: request._id }))
                      }
                    >
                      Approve
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() =>
                        void run(() => decline({ requestId: request._id }))
                      }
                    >
                      Decline
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function MyRequests() {
  const requests = useQuery(api.borrowRequests.myRequests) as
    | BorrowRequest[]
    | undefined;
  const cancel = useMutation(api.borrowRequests.cancel);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="card">
      <h3>My requests</h3>
      {error ? <p className="error-text">{error}</p> : null}
      {requests === undefined ? (
        <p className="muted">Loading…</p>
      ) : requests.length === 0 ? (
        <p className="muted">You have not requested a tool yet.</p>
      ) : (
        <div className="list">
          {requests.map((request) => (
            <article className="row" key={request._id}>
              <div>
                <strong>{request.toolName}</strong>
                <p className="muted">
                  {request.startDate} to {request.endDate} · {request.toolCategory}
                </p>
              </div>
              <div className="row-actions">
                <StatusPill value={request.status} />
                {request.status === "pending" ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => {
                      setError(null);
                      cancel({ requestId: request._id }).catch((caught) =>
                        setError(errorMessage(caught)),
                      );
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function MyLoans() {
  const loans = useQuery(api.loans.listMine) as Loan[] | undefined;
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="card">
      <h3>My loans</h3>
      {error ? <p className="error-text">{error}</p> : null}
      {loans === undefined ? (
        <p className="muted">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="muted">No loans yet.</p>
      ) : (
        <div className="list">
          {loans.map((loan) => (
            <article className="row" key={loan._id}>
              <div>
                <strong>{loan.toolName}</strong>
                <p className="muted">
                  {loan.startDate} to {loan.endDate} ·{" "}
                  {loan.viewerIsBorrower
                    ? `lent by ${loan.ownerDisplayName}`
                    : `borrowed by ${loan.borrowerDisplayName}`}
                </p>
              </div>
              <div className="row-actions">
                <StatusPill
                  value={loan.isOverdue ? "overdue" : loan.status}
                />
                {loan.status === "active" ? (
                  <button
                    className="button"
                    type="button"
                    onClick={() => {
                      setError(null);
                      markReturned({ loanId: loan._id }).catch((caught) =>
                        setError(errorMessage(caught)),
                      );
                    }}
                  >
                    Mark returned
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function AdminPanel() {
  const users = useQuery(api.users.listForAdmin) as AdminUser[] | undefined;
  const tools = useQuery(api.tools.listForAdmin) as AdminTool[] | undefined;
  const loans = useQuery(api.loans.listAllForAdmin) as Loan[] | undefined;
  const setTrustedLender = useMutation(api.users.setTrustedLender);
  const removeListingAsAdmin = useMutation(api.tools.removeListingAsAdmin);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="card admin-card">
      <h3>Admin</h3>
      <p className="muted">
        Admin checks are enforced again inside every Convex function — this
        panel is only a view, not the security boundary.
      </p>
      {error ? <p className="error-text">{error}</p> : null}

      <h4>Trusted Lenders</h4>
      {users === undefined ? (
        <p className="muted">Loading users…</p>
      ) : (
        <div className="list">
          {users.map((user) => (
            <article className="row" key={user._id}>
              <div>
                <strong>{user.displayName ?? "LendLoop member"}</strong>
                <p className="muted">{user.role}</p>
              </div>
              <div className="row-actions">
                <StatusPill
                  value={user.isTrustedLender ? "trusted lender" : "standard"}
                />
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() =>
                    void run(() =>
                      setTrustedLender({
                        userId: user._id,
                        isTrustedLender: !user.isTrustedLender,
                      }),
                    )
                  }
                >
                  {user.isTrustedLender ? "Remove badge" : "Mark trusted"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <h4>All listings</h4>
      {tools === undefined ? (
        <p className="muted">Loading listings…</p>
      ) : (
        <div className="list">
          {tools.map((tool) => (
            <article className="row" key={tool._id}>
              <div>
                <strong>{tool.name}</strong>
                <p className="muted">
                  {tool.category} · owner {tool.ownerDisplayName}
                </p>
              </div>
              <div className="row-actions">
                <StatusPill value={tool.status} />
                {tool.status === "active" ? (
                  <button
                    className="button button-danger"
                    type="button"
                    onClick={() =>
                      void run(() =>
                        removeListingAsAdmin({
                          toolId: tool._id,
                          reason: "Removed by admin from the dashboard",
                        }),
                      )
                    }
                  >
                    Remove listing
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      <h4>All loans</h4>
      <p className="muted">
        {loans === undefined
          ? "Loading loans…"
          : `${loans.length} loan${loans.length === 1 ? "" : "s"} across LendLoop.`}
      </p>
    </section>
  );
}

export default function Dashboard() {
  const ensureProfile = useMutation(api.users.ensureProfile);
  const started = useRef(false);
  const [ready, setReady] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const profile = useQuery(api.users.me, ready ? {} : "skip") as
    | Profile
    | null
    | undefined;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    ensureProfile({})
      .then(() => setReady(true))
      .catch((caught) => setSetupError(errorMessage(caught)));
  }, [ensureProfile]);

  if (setupError) {
    return (
      <div className="notice error-notice">
        <strong>Profile setup needs attention.</strong>
        <p>{setupError}</p>
        <p>
          Check that Clerk and Convex are configured as described in the
          README, then reload.
        </p>
      </div>
    );
  }

  if (!ready || profile === undefined) {
    return <p className="notice">Preparing your LendLoop profile…</p>;
  }

  if (profile === null) {
    return (
      <p className="notice">
        Your profile could not be loaded. Reload the page to try again.
      </p>
    );
  }

  return (
    <div className="dashboard-stack">
      <section className="card profile-card">
        <div>
          <h2>{profile.displayName ?? "Your dashboard"}</h2>
          <p className="muted">
            Role: {profile.role}
            {profile.isTrustedLender ? " · Trusted Lender" : ""}
          </p>
        </div>
        <StatusPill value={profile.role} />
      </section>

      <div className="dashboard-grid">
        <CreateListingForm />
        <RequestToolForm />
      </div>

      <MyListings />
      <div className="dashboard-grid">
        <IncomingRequests />
        <MyRequests />
      </div>
      <MyLoans />
      {profile.role === "admin" ? <AdminPanel /> : null}
    </div>
  );
}
