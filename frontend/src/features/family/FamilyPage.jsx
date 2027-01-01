import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Home,
  Users,
  MessageCircle,
  ShieldCheck,
  Plus,
  LogOut,
  Heart,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import QRCode from "qrcode";
import { apiRequest } from "../../core/api/apiClient.js";
import { useAuth } from "../../core/auth/AuthContext.jsx";
import { connectSocket } from "../../core/socket/socketClient.js";
import { BrandLogo } from "../../components/ui/BrandLogo.jsx";
import { ThemeToggle } from "../../components/ui/ThemeToggle.jsx";
import { fetchUnreadCount } from "../chat/api/chatApi.js";
import "./family.css";

const request = async (path = "", method = "GET", body) =>
  (await apiRequest("/api/v1/families" + path, { method, body })).data;
const relationships = [
  "Other",
  "Father",
  "Mother",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Spouse",
  "Grandfather",
  "Grandmother",
];

function FamilyForm({ family, onSave, busy }) {
  const [name, setName] = useState(family?.name || "");
  const [description, setDescription] = useState(family?.description || "");
  const [photo, setPhoto] = useState(family?.photo || null);
  const [photoError, setPhotoError] = useState("");
  return (
    <form
      className="kin-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, description, photo });
      }}
    >
      <label>
        Family name
        <input
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Description
        <textarea
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        Family photo (PNG, JPG or WebP, up to 55 KB)
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > 55000) {
              setPhotoError("Choose a smaller photo.");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setPhoto(reader.result);
              setPhotoError("");
            };
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {photoError && <p role="alert">{photoError}</p>}
      {photo && (
        <div>
          <img className="kin-photo" src={photo} alt="Family" />
          <button type="button" onClick={() => setPhoto(null)}>
            Remove photo
          </button>
        </div>
      )}
      <button className="kin-primary" disabled={busy}>
        {family ? "Save family" : "Create family"}
      </button>
    </form>
  );
}

export function FamilyPage({ theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const management = location.pathname === "/family";
  const [families, setFamilies] = useState([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [invite, setInvite] = useState(null);
  const [qr, setQr] = useState("");
  const [token, setToken] = useState(() => location.hash.slice(1));
  const [relationship, setRelationship] = useState("Other");
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(location.pathname === "/onboarding");
  const family = families.find((f) => f.id === selected);
  const manager = ["OWNER", "ADMIN"].includes(family?.role);
  const refresh = useCallback(async () => {
    try {
      const list = await request();
      setFamilies(list);
      setSelected((previous) =>
        list.some((f) => f.id === previous) ? previous : list[0]?.id || "",
      );
      setError("");
    } catch (e) {
      setFamilies([]);
      setSelected("");
      setError(e.message);
    } finally {
      setLoading(false);
    }
    fetchUnreadCount()
      .then(setUnread)
      .catch(() => setUnread(null));
  }, []);
  useEffect(() => {
    refresh();
    const socket = connectSocket();
    socket?.on("family:changed", refresh);
    socket?.on("connect", refresh);
    return () => {
      socket?.off("family:changed", refresh);
      socket?.off("connect", refresh);
    };
  }, [refresh]);
  const loadDetail = useCallback(async () => {
    if (!selected) return;
    try {
      const data = await request("/" + selected);
      return {
        data,
        invitations: manager
          ? await request("/" + selected + "/invitations")
          : [],
      };
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, [selected, manager]);
  useEffect(() => {
    let active = true;
    setDetail(null);
    setHistory([]);
    loadDetail().then((result) => {
      if (active && result) {
        setDetail(result.data);
        setHistory(result.invitations);
      }
    });
    return () => {
      active = false;
    };
  }, [loadDetail, families]);
  const act = async (work) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const inviteLink =
    invite?.family_id === selected &&
    history.some((i) => i.id === invite.id && i.status === "PENDING")
      ? new URL("/onboarding#" + invite.token, window.location.origin).href
      : "";
  useEffect(() => {
    let active = true;
    if (inviteLink)
      QRCode.toDataURL(inviteLink, { width: 200, margin: 2 })
        .then((value) => {
          if (active) setQr(value);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [inviteLink]);
  const respond = (accept) =>
    act(async () => {
      await request("/invitations/respond", "POST", {
        token: token.trim(),
        accept,
        relationship,
      });
      setToken("");
      window.history.replaceState(window.history.state, "", location.pathname);
      setCreateOpen(false);
      setJoinOpen(false);
    });
  const memberAction = (member, method, body) =>
    act(() =>
      request("/" + selected + "/members/" + member.user_id, method, body),
    );
  return (
    <div className="kin-shell">
      <aside className="kin-sidebar">
        <Link to="/dashboard">
          <BrandLogo size={40} />
        </Link>
        <p>Connect. Care. Protect.</p>
        <nav>
          <NavLink to="/dashboard">
            <Home /> Overview
          </NavLink>
          <NavLink to="/family">
            <Users /> My families
          </NavLink>
          <NavLink to="/devices"><Smartphone/> Devices</NavLink>
          <NavLink to="/chat">
            <MessageCircle /> Messages {unread > 0 && <span>{unread}</span>}
          </NavLink>
        </nav>
        <div className="kin-sidebar-bottom">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button onClick={logout}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <main className="kin-main">
        <header className="kin-header">
          <div>
            <p className="kin-kicker">YOUR FAMILY NETWORK</p>
            <h1>
              {management ? "My families" : `Hello, ${user?.name || "there"}`}
            </h1>
            <p>Always close. Always cared for.</p>
          </div>
          <button onClick={refresh} aria-label="Refresh">
            <RefreshCw size={18} />
          </button>
        </header>
        {error && (
          <p className="kin-error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <p role="status">Loading your families…</p>
        ) : (
          <>
            <div className="kin-toolbar">
              <label>
                Family circle
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  <option value="" disabled>
                    Select a family
                  </option>
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={() => setCreateOpen(!createOpen)}>
                <Plus size={18} /> Create family
              </button>
              <button onClick={() => setJoinOpen(!joinOpen)}>
                Join family
              </button>
            </div>
            {(createOpen || !families.length) && (
              <section className="kin-card">
                <h2>Start your family circle</h2>
                <FamilyForm
                  busy={busy}
                  onSave={(input) =>
                    act(async () => {
                      const created = await request("", "POST", input);
                      setSelected(created.id);
                      setCreateOpen(false);
                    })
                  }
                />
              </section>
            )}
            {(joinOpen || !families.length) && (
              <section className="kin-card">
                <h2>Join a family</h2>
                <p>Enter the private invitation code shared with you.</p>
                <form
                  className="kin-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    respond(true);
                  }}
                >
                  <label>
                    Invitation code
                    <input
                      required
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                    />
                  </label>
                  <label>
                    Relationship
                    <select
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                    >
                      {relationships.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <div className="kin-actions">
                    <button className="kin-primary" disabled={busy || !token}>
                      Accept invitation
                    </button>
                    <button
                      type="button"
                      disabled={busy || !token}
                      onClick={() => respond(false)}
                    >
                      Decline
                    </button>
                  </div>
                </form>
              </section>
            )}
            {family && (
              <>
                <section className="kin-banner">
                  {family.photo ? (
                    <img
                      className="kin-photo"
                      src={family.photo}
                      alt="Family"
                    />
                  ) : (
                    <Heart size={42} />
                  )}
                  <div>
                    <h2>{family.name}</h2>
                    <p>{family.description || "Your private family circle"}</p>
                    <p>
                      {family.member_count} member
                      {family.member_count !== 1 ? "s" : ""} · {family.role}
                    </p>
                  </div>
                  <Link to="/chat">Send a message →</Link>
                </section>
                <div className="kin-grid">
                  <section className="kin-card">
                    <Users />
                    <h2>{family.member_count}</h2>
                    <p>Family members</p>
                  </section>
                  <section className="kin-card">
                    <MessageCircle />
                    <h2>{unread ?? "—"}</h2>
                    <p>Unread private messages</p>
                  </section>
                  <section className="kin-card">
                    <ShieldCheck />
                    <h2>Private circle</h2>
                    <p>Location access requires separate consent.</p>
                  </section>
                </div>
                <section className="kin-card">
                  <h2>Family members</h2>
                  {!detail ? (
                    <p>Loading members…</p>
                  ) : (
                    detail.members.map((m) => (
                      <article className="kin-member" key={m.user_id}>
                        <div className="kin-avatar">
                          {m.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="kin-member-info">
                          <strong>
                            {m.name}
                            {m.user_id === user.id ? " (you)" : ""}
                          </strong>
                          <p>
                            {m.role} · {m.relationship}
                          </p>
                          <small>
                            Safety status unknown · Location not shared with
                            this dashboard
                          </small>
                        </div>
                        {management && (
                          <div className="kin-actions">
                            {(manager || m.user_id === user.id) && (
                              <select
                                aria-label={m.name + " relationship"}
                                value={m.relationship}
                                disabled={busy}
                                onChange={(e) =>
                                  memberAction(m, "PATCH", {
                                    relationship: e.target.value,
                                  })
                                }
                              >
                                {relationships.map((r) => (
                                  <option key={r}>{r}</option>
                                ))}
                              </select>
                            )}
                            {family.role === "OWNER" && m.role !== "OWNER" && (
                              <>
                                <select
                                  aria-label={m.name + " role"}
                                  value={m.role}
                                  disabled={busy}
                                  onChange={(e) =>
                                    memberAction(m, "PATCH", {
                                      role: e.target.value,
                                    })
                                  }
                                >
                                  {["ADMIN", "MEMBER", "GUARDIAN", "CHILD"].map(
                                    (r) => (
                                      <option key={r}>{r}</option>
                                    ),
                                  )}
                                </select>
                                <button
                                  disabled={busy}
                                  onClick={() => {
                                    if (
                                      confirm(
                                        "Transfer ownership to " + m.name + "?",
                                      )
                                    )
                                      act(() =>
                                        request(
                                          "/" +
                                            selected +
                                            "/ownership/" +
                                            m.user_id,
                                          "POST",
                                        ),
                                      );
                                  }}
                                >
                                  Transfer ownership
                                </button>
                              </>
                            )}
                            {(m.role !== "OWNER" || family.member_count === 1) &&
                              (m.user_id === user.id ||
                                family.role === "OWNER" ||
                                (family.role === "ADMIN" &&
                                  m.role !== "ADMIN")) && (
                                <button
                                  className="kin-danger"
                                  disabled={busy}
                                  onClick={() => {
                                    if (confirm("Remove this membership?"))
                                      memberAction(m, "DELETE");
                                  }}
                                >
                                  {m.user_id === user.id ? "Leave" : "Remove"}
                                </button>
                              )}
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </section>
                {manager && (
                  <section className="kin-card">
                    <h2>Invite a family member</h2>
                    <p>
                      Single-use private invitation. Share only with someone you
                      trust.
                    </p>
                    <div className="kin-actions">
                      <label>
                        Expires in (hours)
                        <input
                          type="number"
                          min="1"
                          max="168"
                          value={hours}
                          onChange={(e) => setHours(Number(e.target.value))}
                        />
                      </label>
                      <button
                        disabled={busy || hours < 1 || hours > 168}
                        onClick={async () => {
                          setBusy(true);
                          setError("");
                          try {
                            const created = await request(
                              "/" + selected + "/invitations",
                              "POST",
                              { hours },
                            );
                            setHistory(
                              await request("/" + selected + "/invitations"),
                            );
                            setInvite(created);
                          } catch (e) {
                            setError(e.message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Generate invitation
                      </button>
                    </div>
                    {inviteLink && (
                      <div className="kin-invite">
                        <label>
                          Invitation code
                          <input readOnly value={invite.token} />
                        </label>
                        <label>
                          Invitation link
                          <input readOnly value={inviteLink} />
                        </label>
                        {qr && <img src={qr} alt="Invitation QR code" />}
                        <button
                          onClick={() =>
                            navigator.clipboard
                              .writeText(inviteLink)
                              .catch(() => setError("Copy the link manually."))
                          }
                        >
                          Copy link
                        </button>
                      </div>
                    )}
                    <h3>Invitation history</h3>
                    {history.length === 0 && <p>No invitations yet.</p>}
                    {history.map((i) => (
                      <div key={i.id} className="kin-member">
                        <div className="kin-member-info">
                          <strong>
                            {i.status === "PENDING" &&
                            new Date(i.expires_at) <= new Date()
                              ? "EXPIRED"
                              : i.status}
                          </strong>
                          <p>
                            Expires {new Date(i.expires_at).toLocaleString()}
                          </p>
                        </div>
                        {i.status === "PENDING" && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              act(() =>
                                request(
                                  "/" + selected + "/invitations/" + i.id,
                                  "DELETE",
                                ),
                              )
                            }
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </section>
                )}
                {management && manager && (
                  <section className="kin-card">
                    <h2>Edit family</h2>
                    <FamilyForm
                      key={family.id + family.name + family.description}
                      family={family}
                      busy={busy}
                      onSave={(input) =>
                        act(() => request("/" + selected, "PUT", input))
                      }
                    />
                  </section>
                )}
                <section className="kin-card">
                  <h2>Recent family activity</h2>
                  {detail?.activity.map((a, index) => (
                    <div className="kin-activity" key={index}>
                      <span>{a.action.toLowerCase().replaceAll("_", " ")}</span>
                      <time>{new Date(a.created_at).toLocaleString()}</time>
                    </div>
                  ))}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
