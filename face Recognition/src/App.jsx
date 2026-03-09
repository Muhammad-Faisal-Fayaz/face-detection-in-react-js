import { useEffect, useRef, useState, useCallback } from "react";
import Webcam from "react-webcam";
import * as faceapi from "face-api.js";

const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/";

// ─── HOME PAGE ───────────────────────────────────────────────────────────────
function HomePage() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const cards = [
    { icon: "◈", label: "Dashboard", color: "#00ffe7" },
    { icon: "◎", label: "Profile", color: "#a78bfa" },
    { icon: "⬡", label: "Settings", color: "#34d399" },
    { icon: "◇", label: "Analytics", color: "#f59e0b" },
    { icon: "⊕", label: "Messages", color: "#f472b6" },
    { icon: "⊞", label: "Files", color: "#60a5fa" },
  ];

  return (
    <div style={home.root}>
      <div style={home.gridBg} />

      <header style={home.header}>
        <div style={home.headerLeft}>
          <div style={home.logo}>◈ FACESCAN</div>
          <div style={home.verified}>
            <span style={home.verifiedDot} />
            IDENTITY VERIFIED
          </div>
        </div>
        <div style={home.clock}>
          {time.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </div>
      </header>

      <main style={home.main}>
        <div style={home.welcome}>
          <p style={home.welcomeSub}>WELCOME BACK</p>
          <h1 style={home.welcomeTitle}>Good {getGreeting()}, User</h1>
          <p style={home.welcomeDesc}>
            Your identity has been confirmed via facial recognition.
          </p>
        </div>

        <div style={home.grid}>
          {cards.map((c) => (
            <div
              key={c.label}
              style={{ ...home.card, "--accent": c.color }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = c.color;
                e.currentTarget.style.boxShadow = `0 0 24px ${c.color}33`;
                e.currentTarget.style.transform = "translateY(-4px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <div style={{ ...home.cardIcon, color: c.color }}>{c.icon}</div>
              <div style={home.cardLabel}>{c.label}</div>
            </div>
          ))}
        </div>

        <div style={home.statusBar}>
          <div style={home.statusItem}>
            <span style={home.statusLabel}>SESSION</span>
            <span style={{ ...home.statusValue, color: "#00ff96" }}>
              ACTIVE
            </span>
          </div>
          <div style={home.statusDivider} />
          <div style={home.statusItem}>
            <span style={home.statusLabel}>AUTH METHOD</span>
            <span style={home.statusValue}>FACE ID</span>
          </div>
          <div style={home.statusDivider} />
          <div style={home.statusItem}>
            <span style={home.statusLabel}>DATE</span>
            <span style={home.statusValue}>{time.toLocaleDateString()}</span>
          </div>
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Orbitron:wght@400;700;900&display=swap');
        @keyframes gridFade { from{opacity:0} to{opacity:1} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  return "Evening";
}

// ─── CONFIRM DIALOG ──────────────────────────────────────────────────────────
function ConfirmDialog({ onYes, onNo }) {
  return (
    <div style={dialog.overlay}>
      <div style={dialog.box}>
        <div style={dialog.icon}>◉</div>
        <h2 style={dialog.title}>Face Detected!</h2>
        <p style={dialog.msg}>
          Your face has been successfully recognized.
          <br />
          Do you want to continue?
        </p>
        <div style={dialog.buttons}>
          <button
            style={dialog.btnYes}
            onClick={onYes}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#00ffe7")}
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "transparent")
            }
          >
            YES, CONTINUE
          </button>
          <button
            style={dialog.btnNo}
            onClick={onNo}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "rgba(255,80,80,0.15)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "transparent")
            }
          >
            NO, CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [camReady, setCamReady] = useState(false);
  const [faceCount, setFaceCount] = useState(0);
  const [showDialog, setShowDialog] = useState(false);
  const [page, setPage] = useState("scan"); // "scan" | "home"
  const dialogShownRef = useRef(false);

  useEffect(() => {
    const loadModels = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        ]);
        setModelsLoaded(true);
        setLoading(false);
      } catch {
        setLoading(false);
      }
    };
    loadModels();
    return () => clearInterval(intervalRef.current);
  }, []);

  const detect = useCallback(async () => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video || video.readyState !== 4 || !canvas) return;

    const { videoWidth, videoHeight } = video;
    canvas.width = videoWidth;
    canvas.height = videoHeight;

    const detections = await faceapi
      .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks();

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, videoWidth, videoHeight);

    const detected = detections.length > 0;
    setFaceDetected(detected);
    setFaceCount(detections.length);

    // Show dialog once when face first appears
    if (detected && !dialogShownRef.current) {
      dialogShownRef.current = true;
      setShowDialog(true);
      clearInterval(intervalRef.current);
    }

    detections.forEach(({ detection }) => {
      const { x, y, width, height } = detection.box;
      ctx.shadowColor = "#00ffe7";
      ctx.shadowBlur = 18;
      ctx.strokeStyle = "#00ffe7";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      const cs = 14;
      [
        [x, y, cs, 0, 0, cs],
        [x + width, y, -cs, 0, 0, cs],
        [x, y + height, cs, 0, 0, -cs],
        [x + width, y + height, -cs, 0, 0, -cs],
      ].forEach(([cx, cy, dx1, dy1, dx2, dy2]) => {
        ctx.beginPath();
        ctx.moveTo(cx + dx1, cy + dy1);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx2, cy + dy2);
        ctx.stroke();
      });
    });
  }, []);

  useEffect(() => {
    if (modelsLoaded && camReady) {
      intervalRef.current = setInterval(detect, 150);
    }
    return () => clearInterval(intervalRef.current);
  }, [modelsLoaded, camReady, detect]);

  const handleYes = () => {
    setShowDialog(false);
    setPage("home");
  };

  const handleNo = () => {
    setShowDialog(false);
    dialogShownRef.current = false;
    // Resume scanning
    intervalRef.current = setInterval(detect, 150);
  };

  if (page === "home") return <HomePage />;

  return (
    <div style={styles.root}>
      <div style={styles.gridBg} />

      <header style={styles.header}>
        <div style={styles.logoMark}>◈</div>
        <h1 style={styles.title}>
          FACE<span style={styles.titleAccent}>SCAN</span>
        </h1>
        <p style={styles.subtitle}>Look at the camera to authenticate</p>
      </header>

      <main style={styles.main}>
        <div style={styles.statusRow}>
          <div
            style={{
              ...styles.statusBadge,
              background: loading
                ? "rgba(255,200,0,0.1)"
                : modelsLoaded
                  ? "rgba(0,255,150,0.08)"
                  : "rgba(255,80,80,0.1)",
              borderColor: loading
                ? "#ffc800"
                : modelsLoaded
                  ? "#00ff96"
                  : "#ff5050",
              color: loading ? "#ffc800" : modelsLoaded ? "#00ff96" : "#ff5050",
            }}
          >
            <span
              style={{
                ...styles.dot,
                background: loading
                  ? "#ffc800"
                  : modelsLoaded
                    ? "#00ff96"
                    : "#ff5050",
                boxShadow: `0 0 8px ${loading ? "#ffc800" : modelsLoaded ? "#00ff96" : "#ff5050"}`,
                animation: loading ? "pulse 1s infinite" : "none",
              }}
            />
            {loading
              ? "LOADING MODELS…"
              : modelsLoaded
                ? "MODELS READY"
                : "MODEL ERROR"}
          </div>
        </div>

        <div style={styles.cameraWrap}>
          <Webcam
            ref={webcamRef}
            muted
            onUserMedia={() => setCamReady(true)}
            onUserMediaError={() => {}}
            style={styles.webcam}
            videoConstraints={{ facingMode: "user", width: 640, height: 480 }}
          />
          <canvas ref={canvasRef} style={styles.canvas} />

          {camReady && modelsLoaded && (
            <div
              style={{
                ...styles.detectionLabel,
                background: faceDetected
                  ? "rgba(0,255,150,0.12)"
                  : "rgba(255,80,80,0.10)",
                borderColor: faceDetected ? "#00ff96" : "#ff5050",
                color: faceDetected ? "#00ff96" : "#ff5050",
                boxShadow: faceDetected
                  ? "0 0 24px rgba(0,255,150,0.25)"
                  : "0 0 24px rgba(255,80,80,0.2)",
              }}
            >
              <span style={{ fontSize: "1.1em", marginRight: 8 }}>
                {faceDetected ? "◉" : "◎"}
              </span>
              {faceDetected
                ? `FACE DETECTED${faceCount > 1 ? ` (${faceCount})` : ""}`
                : "NO FACE DETECTED"}
            </div>
          )}

          {camReady && <div style={styles.scanLine} />}
        </div>

        <div style={styles.statsBar}>
          <div style={styles.statItem}>
            <span style={styles.statLabel}>STATUS</span>
            <span
              style={{
                ...styles.statValue,
                color: camReady ? "#00ffe7" : "#888",
              }}
            >
              {camReady ? "SCANNING" : "INIT"}
            </span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statItem}>
            <span style={styles.statLabel}>FACES</span>
            <span
              style={{
                ...styles.statValue,
                color: faceCount > 0 ? "#00ff96" : "#555",
              }}
            >
              {faceCount.toString().padStart(2, "0")}
            </span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statItem}>
            <span style={styles.statLabel}>INTERVAL</span>
            <span style={styles.statValue}>150ms</span>
          </div>
        </div>
      </main>

      {showDialog && <ConfirmDialog onYes={handleYes} onNo={handleNo} />}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Orbitron:wght@400;700;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #080c10; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes scanMove {
          0%{top:0%;opacity:0.7} 49%{opacity:0.7} 50%{top:100%;opacity:0}
          51%{top:0%;opacity:0} 52%{opacity:0.7} 100%{top:100%;opacity:0.7}
        }
        @keyframes gridFade { from{opacity:0} to{opacity:1} }
        @keyframes dialogPop { from{opacity:0;transform:translate(-50%,-50%) scale(0.85)} to{opacity:1;transform:translate(-50%,-50%) scale(1)} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
    </div>
  );
}

// ─── SCAN PAGE STYLES ────────────────────────────────────────────────────────
const styles = {
  root: {
    minHeight: "100vh",
    background: "#080c10",
    fontFamily: "'Share Tech Mono',monospace",
    color: "#c0cfe0",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "32px 16px 48px",
    position: "relative",
    overflow: "hidden",
  },
  gridBg: {
    position: "fixed",
    inset: 0,
    backgroundImage:
      "linear-gradient(rgba(0,255,231,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,255,231,0.04) 1px,transparent 1px)",
    backgroundSize: "40px 40px",
    pointerEvents: "none",
    animation: "gridFade 1.5s ease forwards",
  },
  header: {
    textAlign: "center",
    marginBottom: 32,
    position: "relative",
    zIndex: 1,
  },
  logoMark: {
    fontSize: 28,
    color: "#00ffe7",
    letterSpacing: 4,
    marginBottom: 6,
    filter: "drop-shadow(0 0 10px #00ffe7)",
  },
  title: {
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "clamp(2rem,6vw,3.2rem)",
    fontWeight: 900,
    letterSpacing: "0.12em",
    color: "#e8f4ff",
    lineHeight: 1,
  },
  titleAccent: { color: "#00ffe7", textShadow: "0 0 20px rgba(0,255,231,0.6)" },
  subtitle: {
    marginTop: 8,
    fontSize: "0.72rem",
    letterSpacing: "0.3em",
    color: "#4a6070",
    textTransform: "uppercase",
  },
  main: {
    width: "100%",
    maxWidth: 680,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 16,
    position: "relative",
    zIndex: 1,
  },
  statusRow: { width: "100%", display: "flex", justifyContent: "flex-end" },
  statusBadge: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "5px 14px",
    borderRadius: 4,
    border: "1px solid",
    fontSize: "0.68rem",
    letterSpacing: "0.18em",
    fontWeight: 600,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    display: "inline-block",
    flexShrink: 0,
  },
  cameraWrap: {
    position: "relative",
    width: "100%",
    borderRadius: 6,
    overflow: "hidden",
    border: "1px solid rgba(0,255,231,0.15)",
    boxShadow: "0 0 40px rgba(0,255,231,0.07)",
    background: "#050810",
    aspectRatio: "4/3",
  },
  webcam: {
    width: "100%",
    height: "100%",
    display: "block",
    objectFit: "cover",
    transform: "scaleX(-1)",
  },
  canvas: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    transform: "scaleX(-1)",
    pointerEvents: "none",
  },
  detectionLabel: {
    position: "absolute",
    bottom: 16,
    left: "50%",
    transform: "translateX(-50%)",
    padding: "8px 20px",
    borderRadius: 4,
    border: "1px solid",
    fontSize: "0.78rem",
    letterSpacing: "0.2em",
    fontWeight: 700,
    fontFamily: "'Orbitron',sans-serif",
    whiteSpace: "nowrap",
    backdropFilter: "blur(8px)",
    transition: "all 0.3s ease",
    display: "flex",
    alignItems: "center",
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    background:
      "linear-gradient(90deg,transparent,rgba(0,255,231,0.5),transparent)",
    animation: "scanMove 3s linear infinite",
    pointerEvents: "none",
  },
  statsBar: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(0,255,231,0.03)",
    border: "1px solid rgba(0,255,231,0.1)",
    borderRadius: 4,
    padding: "10px 0",
  },
  statItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 3,
    flex: 1,
  },
  statDivider: { width: 1, height: 32, background: "rgba(0,255,231,0.1)" },
  statLabel: {
    fontSize: "0.6rem",
    letterSpacing: "0.22em",
    color: "#3a5060",
    textTransform: "uppercase",
  },
  statValue: {
    fontSize: "0.85rem",
    letterSpacing: "0.1em",
    color: "#00ffe7",
    fontFamily: "'Orbitron',sans-serif",
    fontWeight: 700,
  },
};

// ─── DIALOG STYLES ───────────────────────────────────────────────────────────
const dialog = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.75)",
    backdropFilter: "blur(6px)",
    zIndex: 100,
  },
  box: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%,-50%)",
    background: "#0d1520",
    border: "1px solid rgba(0,255,231,0.3)",
    borderRadius: 10,
    padding: "40px 36px",
    textAlign: "center",
    width: "min(90vw,420px)",
    boxShadow: "0 0 60px rgba(0,255,231,0.15)",
    animation: "dialogPop 0.3s ease forwards",
    fontFamily: "'Share Tech Mono',monospace",
  },
  icon: {
    fontSize: 48,
    color: "#00ff96",
    filter: "drop-shadow(0 0 16px #00ff96)",
    marginBottom: 16,
  },
  title: {
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "1.4rem",
    fontWeight: 900,
    color: "#e8f4ff",
    marginBottom: 12,
    letterSpacing: "0.08em",
  },
  msg: {
    fontSize: "0.82rem",
    color: "#7a9ab0",
    lineHeight: 1.7,
    marginBottom: 32,
    letterSpacing: "0.05em",
  },
  buttons: { display: "flex", gap: 12, justifyContent: "center" },
  btnYes: {
    flex: 1,
    padding: "12px 0",
    borderRadius: 4,
    border: "1px solid #00ffe7",
    background: "transparent",
    color: "#00ffe7",
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "0.75rem",
    fontWeight: 700,
    letterSpacing: "0.15em",
    cursor: "pointer",
    transition: "all 0.2s",
  },
  btnNo: {
    flex: 1,
    padding: "12px 0",
    borderRadius: 4,
    border: "1px solid rgba(255,80,80,0.4)",
    background: "transparent",
    color: "#ff5050",
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "0.75rem",
    fontWeight: 700,
    letterSpacing: "0.15em",
    cursor: "pointer",
    transition: "all 0.2s",
  },
};

// ─── HOME PAGE STYLES ────────────────────────────────────────────────────────
const home = {
  root: {
    minHeight: "100vh",
    background: "#080c10",
    fontFamily: "'Share Tech Mono',monospace",
    color: "#c0cfe0",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    overflow: "hidden",
  },
  gridBg: {
    position: "fixed",
    inset: 0,
    backgroundImage:
      "linear-gradient(rgba(0,255,231,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,255,231,0.03) 1px,transparent 1px)",
    backgroundSize: "40px 40px",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "20px 32px",
    borderBottom: "1px solid rgba(0,255,231,0.08)",
    position: "relative",
    zIndex: 1,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 20 },
  logo: {
    fontFamily: "'Orbitron',sans-serif",
    fontWeight: 900,
    fontSize: "1rem",
    color: "#00ffe7",
    letterSpacing: "0.15em",
    filter: "drop-shadow(0 0 8px rgba(0,255,231,0.4))",
  },
  verified: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: "0.62rem",
    letterSpacing: "0.2em",
    color: "#00ff96",
    border: "1px solid rgba(0,255,150,0.2)",
    padding: "4px 10px",
    borderRadius: 3,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    background: "#00ff96",
    boxShadow: "0 0 8px #00ff96",
    display: "inline-block",
  },
  clock: {
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "0.85rem",
    color: "#4a6070",
    letterSpacing: "0.1em",
  },
  main: {
    flex: 1,
    padding: "48px 32px",
    position: "relative",
    zIndex: 1,
    maxWidth: 900,
    margin: "0 auto",
    width: "100%",
    animation: "fadeUp 0.5s ease forwards",
  },
  welcome: { marginBottom: 48 },
  welcomeSub: {
    fontSize: "0.65rem",
    letterSpacing: "0.35em",
    color: "#4a6070",
    marginBottom: 8,
  },
  welcomeTitle: {
    fontFamily: "'Orbitron',sans-serif",
    fontSize: "clamp(1.6rem,4vw,2.4rem)",
    fontWeight: 900,
    color: "#e8f4ff",
    marginBottom: 12,
  },
  welcomeDesc: {
    fontSize: "0.78rem",
    color: "#4a6070",
    letterSpacing: "0.08em",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))",
    gap: 16,
    marginBottom: 40,
  },
  card: {
    background: "rgba(255,255,255,0.02)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 8,
    padding: "28px 20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 12,
    cursor: "pointer",
    transition: "all 0.25s ease",
  },
  cardIcon: { fontSize: 28 },
  cardLabel: {
    fontSize: "0.7rem",
    letterSpacing: "0.2em",
    color: "#6a8090",
    textTransform: "uppercase",
  },
  statusBar: {
    display: "flex",
    alignItems: "center",
    background: "rgba(0,255,231,0.03)",
    border: "1px solid rgba(0,255,231,0.08)",
    borderRadius: 4,
    padding: "14px 0",
  },
  statusItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  statusDivider: { width: 1, height: 32, background: "rgba(0,255,231,0.08)" },
  statusLabel: {
    fontSize: "0.58rem",
    letterSpacing: "0.22em",
    color: "#3a5060",
    textTransform: "uppercase",
  },
  statusValue: {
    fontSize: "0.8rem",
    letterSpacing: "0.1em",
    color: "#00ffe7",
    fontFamily: "'Orbitron',sans-serif",
    fontWeight: 700,
  },
};
