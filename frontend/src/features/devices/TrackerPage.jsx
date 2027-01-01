import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { publicRequest } from "../../core/api/apiClient.js";
import "../family/family.css";
import "./devices.css";

export function TrackerPage() {
  const [code, setCode] = useState("");
  const [device, setDevice] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("kinora-tracker-device"));
    } catch {
      return null;
    }
  });
  const [tracking, setTracking] = useState(false);
  const [status, setStatus] = useState(
    "Pair a device or start sharing if already paired.",
  );
  const [busy, setBusy] = useState(false);
  const watcher = useRef(null);
  const last = useRef(0);
  const inFlight = useRef(false);
  const generation = useRef(0);
  function stop() {
    generation.current++;
    if (watcher.current !== null)
      navigator.geolocation.clearWatch(watcher.current);
    watcher.current = null;
    setTracking(false);
  }
  useEffect(
    () => () => {
      generation.current++;
      if (watcher.current !== null)
        navigator.geolocation.clearWatch(watcher.current);
    },
    [],
  );
  async function pair(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await publicRequest("/api/v1/devices/pair", {
        method: "POST",
        body: { code: code.trim() },
      });
      setDevice(result.data);
      sessionStorage.setItem(
        "kinora-tracker-device",
        JSON.stringify(result.data),
      );
      setCode("");
      setStatus("Paired. Choose Start sharing to send your GPS location.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }
  function start() {
    if (!navigator.geolocation) {
      setStatus("Location is unavailable in this browser.");
      return;
    }
    if (watcher.current !== null) return;
    const run = ++generation.current;
    last.current = 0;
    setTracking(true);
    setStatus("Waiting for GPS permission and location...");
    watcher.current = navigator.geolocation.watchPosition(
      async (position) => {
        if (
          run !== generation.current ||
          inFlight.current ||
          Date.now() - last.current < 10000
        )
          return;
        inFlight.current = true;
        last.current = Date.now();
        try {
          await publicRequest(`/api/v1/devices/${device.id}/positions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${device.credential}` },
            body: {
              sampleId: crypto.randomUUID(),
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              recordedAt: new Date(position.timestamp).toISOString(),
            },
          });
          if (run === generation.current)
            setStatus(`Location sent at ${new Date().toLocaleTimeString()}`);
        } catch (error) {
          if (run === generation.current) {
            setStatus(error.message);
            if (error.status === 401) stop();
          }
        } finally {
          inFlight.current = false;
        }
      },
      (error) => {
        if (run === generation.current) {
          setStatus(error.message);
          if (error.code === 1) stop();
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }
  return (
    <main className="kin-main tracker-main">
      <Link to="/devices">Back to device dashboard</Link>
      <section className="kin-card">
        <h1>Kinora GPS tracker</h1>
        <p>
          Share this device's location with the account that generated your
          pairing code. Keep this page open while tracking.
        </p>
        {!device ? (
          <form className="kin-form" onSubmit={pair}>
            <label>
              Pairing code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                pattern="[0-9]{8}|[A-Za-z0-9_\-]{43}"
              />
            </label>
            <button className="kin-primary" disabled={busy}>
              Pair device
            </button>
          </form>
        ) : (
          <>
            <h2>{device.name}</h2>
            <div className="device-row">
              <button
                className="kin-primary"
                disabled={tracking}
                onClick={start}
              >
                Start sharing
              </button>
              <button
                disabled={!tracking}
                onClick={() => {
                  stop();
                  setStatus("Location sharing stopped.");
                }}
              >
                Stop sharing
              </button>
              <button
                onClick={() => {
                  stop();
                  sessionStorage.removeItem("kinora-tracker-device");
                  setDevice(null);
                  setStatus("Device disconnected from this page.");
                }}
              >
                Disconnect
              </button>
            </div>
          </>
        )}
        <p role="status">{status}</p>
      </section>
    </main>
  );
}

