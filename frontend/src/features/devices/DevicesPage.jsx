import { useCallback, useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Home,
  Users,
  MessageCircle,
  MapPin,
  Smartphone,
  Bell,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../../core/api/apiClient.js";
import { connectSocket } from "../../core/socket/socketClient.js";
import { LocationMap } from "../location/components/LocationMap.jsx";
import { BrandLogo } from "../../components/ui/BrandLogo.jsx";
import { ThemeToggle } from "../../components/ui/ThemeToggle.jsx";
import "../family/family.css";
import "./devices.css";

const enableNotifications = async () =>
  (await import("./notifications.js")).enableNotifications();
const disableNotifications = async () =>
  (await import("./notifications.js")).disableNotifications();

const base = "/api/v1/devices";
const request = async (path = "", method = "GET", body) =>
  (await apiRequest(base + path, { method, body })).data;
const formatTime = (value) =>
  value ? new Date(value).toLocaleString() : "No location yet";

export function DevicesPage({ theme, onToggleTheme }) {
  const [devices, setDevices] = useState([]);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [pairing, setPairing] = useState(null);
  const [details, setDetails] = useState({
    positions: [],
    geofences: [],
    alerts: [],
  });
  const [fence, setFence] = useState({
    name: "",
    latitude: "",
    longitude: "",
    radiusM: 100,
  });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const refresh = useCallback(async () => {
    const list = await request();
    setDevices(list);
    setSelected((id) =>
      list.some((item) => item.id === id) ? id : list[0]?.id || "",
    );
  }, []);
  const refreshDetails = useCallback(async (id) => {
    const [positions, geofences, alerts] = await Promise.all(
      ["positions", "geofences", "alerts"].map((path) =>
        request(`/${id}/${path}`),
      ),
    );
    return { positions, geofences, alerts };
  }, []);
  useEffect(() => {
    refresh().catch((e) => setStatus(e.message));
  }, [refresh]);
  useEffect(() => {
    let active = true;
    if (!selected) return;
    const reload = () =>
      refreshDetails(selected)
        .then((data) => {
          if (active) setDetails(data);
        })
        .catch((e) => {
          if (active) setStatus(e.message);
        });
    reload();
    const socket = connectSocket();
    const position = (sample) => {
      setDevices((old) =>
        old.map((item) =>
          item.id === sample.device_id
            ? { ...item, paired_at: item.paired_at ?? sample.received_at }
            : item,
        ),
      );
      if (sample.device_id === selected)
        setDetails((old) => ({
          ...old,
          positions: [
            sample,
            ...old.positions.filter(
              (item) =>
                item.device_id === selected &&
                item.sample_id !== sample.sample_id,
            ),
          ]
            .sort(
              (a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at),
            )
            .slice(0, 100),
        }));
    };
    const alert = (event) => {
      if (event.device_id === selected) {
        setDetails((old) => ({
          ...old,
          alerts: [event, ...old.alerts.filter((item) => item.id !== event.id)]
            .sort(
              (a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at),
            )
            .slice(0, 100),
        }));
        reload();
      }
    };
    const connected = () => {
      reload();
      refresh().catch((e) => setStatus(e.message));
    };
    socket?.on("device:position", position);
    socket?.on("device:alert", alert);
    socket?.on("connect", connected);
    return () => {
      active = false;
      socket?.off("device:position", position);
      socket?.off("device:alert", alert);
      socket?.off("connect", connected);
    };
  }, [selected, refreshDetails, refresh]);
  async function action(run, message) {
    setBusy(true);
    setStatus("");
    try {
      await run();
      setStatus(message);
    } catch (e) {
      setStatus(e.message);
    } finally {
      setBusy(false);
    }
  }
  const device = devices.find((item) => item.id === selected);
  const latest = details.positions.find((item) => item.device_id === selected);
  const fences = details.geofences.filter(
    (item) => item.device_id === selected,
  );
  const alerts = details.alerts.filter((item) => item.device_id === selected);
  return (
    <div className="kin-shell">
      <aside className="kin-sidebar">
        <BrandLogo />
        <nav>
          <NavLink to="/dashboard">
            <Home /> Dashboard
          </NavLink>
          <NavLink to="/family">
            <Users /> Families
          </NavLink>
          <NavLink to="/chat">
            <MessageCircle /> Messages
          </NavLink>
          <NavLink to="/devices">
            <Smartphone /> Devices
          </NavLink>
        </nav>
        <div className="kin-sidebar-bottom">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </aside>
      <main className="kin-main device-main">
        <header className="kin-header">
          <div>
            <h1>Devices & tracking</h1>
            <p>
              Pair your trackers, view their locations and manage safe zones.
            </p>
          </div>
          <Link className="kin-primary" to="/tracker">
            Open tracker
          </Link>
        </header>
        {status && (
          <p className="kin-card" role="status">
            {status}
          </p>
        )}
        <section className="kin-card">
          <h2>My devices</h2>
          <form
            className="device-row"
            onSubmit={(e) => {
              e.preventDefault();
              action(async () => {
                const item = await request("", "POST", { name });
                setName("");
                await refresh();
                setSelected(item.id);
                setPairing(null);
              }, "Device registered.");
            }}
          >
            <input
              aria-label="Device name"
              required
              maxLength={100}
              placeholder="e.g. My phone"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="kin-primary" disabled={busy}>
              Add device
            </button>
          </form>
          <div className="device-list">
            {devices.map((item) => (
              <button
                key={item.id}
                className={selected === item.id ? "device-selected" : ""}
                onClick={() => {
                  setSelected(item.id);
                  setPairing(null);
                }}
              >
                <Smartphone size={18} />
                <span>{item.name}</span>
                <small>
                  {!item.enabled
                    ? "Disabled"
                    : item.paired_at
                      ? "Paired"
                      : "Unpaired"}
                </small>
              </button>
            ))}
          </div>
          {!devices.length && <p>Register a device to start tracking.</p>}
        </section>
        {device && (
          <>
            <section className="kin-card">
              <div className="kin-header">
                <h2>{device.name}</h2>
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await refresh();
                      setDetails(await refreshDetails(selected));
                    }, "Updated.")
                  }
                >
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>
              <form
                className="device-row"
                key={device.id}
                onSubmit={(event) => {
                  event.preventDefault();
                  const name = new FormData(event.currentTarget).get(
                    "deviceName",
                  );
                  action(async () => {
                    await request(`/${selected}`, "PATCH", { name });
                    await refresh();
                  }, "Device renamed.");
                }}
              >
                <input
                  aria-label="Rename device"
                  name="deviceName"
                  defaultValue={device.name}
                  required
                  maxLength={100}
                />
                <button disabled={busy}>Rename</button>
              </form>
              <div className="device-row">
                <button
                  className="kin-primary"
                  disabled={busy}
                  onClick={() =>
                    action(
                      async () =>
                        setPairing(
                          await request(`/${selected}/pairing`, "POST"),
                        ),
                      "Pairing code generated.",
                    )
                  }
                >
                  Generate pairing code
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await request(`/${selected}`, "PATCH", {
                        enabled: !device.enabled,
                      });
                      await refresh();
                    }, "Device updated.")
                  }
                >
                  {device.enabled ? "Pause tracking" : "Resume tracking"}
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await request(`/${selected}/revoke`, "POST");
                      setPairing(null);
                      await refresh();
                    }, "Tracker access revoked.")
                  }
                >
                  Unpair
                </button>
              </div>
              {pairing && (
                <div className="device-pair">
                  <p>
                    Enter this single-use code on the tracker device before{" "}
                    {formatTime(pairing.expiresAt)}.
                  </p>
                  <input
                    readOnly
                    value={pairing.code}
                    aria-label="Pairing code"
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    onClick={() =>
                      action(
                        () => navigator.clipboard.writeText(pairing.code),
                        "Code copied.",
                      )
                    }
                  >
                    Copy
                  </button>
                </div>
              )}
            </section>
            <section className="kin-card">
              <h2>
                <MapPin size={20} /> Latest location
              </h2>
              {latest ? (
                <>
                  <LocationMap
                    latitude={latest.latitude}
                    longitude={latest.longitude}
                    accuracy={latest.accuracy}
                    height={340}
                    label={device.name}
                    isLive={now - Date.parse(latest.recorded_at) < 120000}
                    theme={theme}
                    trail={details.positions.filter(
                      (item) => item.device_id === selected,
                    )}
                    geofences={fences}
                  />
                  <p>
                    {formatTime(latest.recorded_at)} ·{" "}
                    {latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)}
                  </p>
                  <button
                    onClick={() =>
                      setFence((old) => ({
                        ...old,
                        latitude: latest.latitude,
                        longitude: latest.longitude,
                      }))
                    }
                  >
                    Use location for new geofence
                  </button>
                </>
              ) : (
                <p>Waiting for the first GPS sample.</p>
              )}
            </section>
            <div className="device-columns">
              <section className="kin-card">
                <h2>Geofences</h2>
                <form
                  className="kin-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    action(async () => {
                      await request(`/${selected}/geofences`, "POST", {
                        name: fence.name,
                        latitude: Number(fence.latitude),
                        longitude: Number(fence.longitude),
                        radiusM: Number(fence.radiusM),
                      });
                      setDetails(await refreshDetails(selected));
                      setFence((old) => ({ ...old, name: "" }));
                    }, "Geofence created.");
                  }}
                >
                  <label>
                    Zone name
                    <input
                      required
                      maxLength={100}
                      placeholder="Home"
                      value={fence.name}
                      onChange={(e) =>
                        setFence({ ...fence, name: e.target.value })
                      }
                    />
                  </label>
                  <div className="device-row">
                    <label>
                      Latitude
                      <input
                        required
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        value={fence.latitude}
                        onChange={(e) =>
                          setFence({ ...fence, latitude: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Longitude
                      <input
                        required
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        value={fence.longitude}
                        onChange={(e) =>
                          setFence({ ...fence, longitude: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Radius in metres
                    <input
                      required
                      type="number"
                      min="25"
                      max="10000"
                      value={fence.radiusM}
                      onChange={(e) =>
                        setFence({ ...fence, radiusM: e.target.value })
                      }
                    />
                  </label>
                  <button className="kin-primary" disabled={busy}>
                    Add geofence
                  </button>
                </form>
                {fences.map((item) => (
                  <div className="device-record" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>
                        {item.radius_m} m ·{" "}
                        {item.inside === null
                          ? "Awaiting location"
                          : item.inside
                            ? "Inside"
                            : "Outside"}
                      </p>
                    </div>
                    <button
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          await request(
                            `/${selected}/geofences/${item.id}`,
                            "DELETE",
                          );
                          setDetails(await refreshDetails(selected));
                        }, "Geofence removed.")
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </section>
              <section className="kin-card">
                <h2>
                  <Bell size={20} /> Geofence alerts
                </h2>
                <div className="device-row">
                  <button
                    disabled={busy}
                    onClick={() =>
                      action(enableNotifications, "Push notifications enabled.")
                    }
                  >
                    Enable push
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      action(
                        disableNotifications,
                        "Push notifications disabled.",
                      )
                    }
                  >
                    Disable
                  </button>
                </div>
                {alerts.map((item) => (
                  <div className="device-record" key={item.id}>
                    <div>
                      <strong>
                        {item.event === "entered" ? "Entered" : "Exited"}{" "}
                        {item.fence_name}
                      </strong>
                      <p>{formatTime(item.recorded_at)}</p>
                    </div>
                  </div>
                ))}
                {!alerts.length && <p>No geofence transitions yet.</p>}
              </section>
            </div>
            <section className="kin-card">
              <h2>Recent location history</h2>
              <div className="device-history">
                {details.positions
                  .filter((item) => item.device_id === selected)
                  .map((item) => (
                    <div className="device-record" key={item.sample_id}>
                      <span>{formatTime(item.recorded_at)}</span>
                      <small>
                        {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                      </small>
                    </div>
                  ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
