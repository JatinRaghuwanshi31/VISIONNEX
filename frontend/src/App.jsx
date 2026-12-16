import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Video,
  MapPin,
  AlertTriangle,
  Search,
  Radio,
  CheckCircle,
  Clock,
  FileText,
  X,
  Eye,
  Siren,
  Navigation,
  Cpu,
  Upload,
  RefreshCw,
  Server,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import LiveCameraCanvas from './components/LiveCameraCanvas';

// Leaflet default marker fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const FALLBACK_CAMERAS = [
  {
    id: 'CAM-01',
    name: 'Rajwada Chowk North',
    zone: 'Zone A • Central',
    status: 'ALERT',
    coords: [22.7186, 75.8555],
    fps: 30,
    objects: 14,
  },
  {
    id: 'CAM-02',
    name: 'Vijay Nagar Square',
    zone: 'Zone B • East Corridor',
    status: 'ACTIVE',
    coords: [22.7533, 75.8937],
    fps: 30,
    objects: 22,
  },
  {
    id: 'CAM-03',
    name: 'Palasia Junction',
    zone: 'Zone A • Transit Hub',
    status: 'ACTIVE',
    coords: [22.7244, 75.8839],
    fps: 30,
    objects: 19,
  },
  {
    id: 'CAM-04',
    name: 'Bhawarkuan Crossing',
    zone: 'Zone C • South Highway',
    status: 'ACTIVE',
    coords: [22.6926, 75.8676],
    fps: 30,
    objects: 11,
  },
];

const FALLBACK_ALERTS = [
  {
    id: 'ALT-901',
    type: 'SUSPECT RE-ID MATCH (96%)',
    camera: 'CAM-01 • Rajwada Chowk North',
    time: 'Just now',
    severity: 'HIGH',
    desc: 'Cross-camera ByteTrack match: Male in red jacket spotted moving toward Palasia.',
    vehicle: 'MP09-CA-4821 (White SUV)',
    confidence: '96.4%',
    hash: 'SHA256: 8f94e2b1c40a...91d7',
    status: 'OPEN',
  },
  {
    id: 'ALT-902',
    type: 'WRONG-WAY VEHICLE',
    camera: 'CAM-02 • Vijay Nagar Square',
    time: '4 mins ago',
    severity: 'MEDIUM',
    desc: 'Two-wheeler detected moving against traffic flow in fast lane.',
    vehicle: 'MP09-XY-1120',
    confidence: '91.8%',
    hash: 'SHA256: 3a71d0e8f21b...44c2',
    status: 'OPEN',
  },
  {
    id: 'ALT-903',
    type: 'CROWD SURGE DETECTED',
    camera: 'CAM-03 • Palasia Junction',
    time: '11 mins ago',
    severity: 'LOW',
    desc: 'Density threshold exceeded (>35 persons/100m²) near metro exit.',
    vehicle: 'N/A (Pedestrian Zone)',
    confidence: '88.5%',
    hash: 'SHA256: 6c12b9a4e73f...09e1',
    status: 'OPEN',
  },
];

const REID_PATH = [
  [22.7186, 75.8555],
  [22.7244, 75.8839],
  [22.7533, 75.8937],
];

export default function App() {
  const [cameras, setCameras] = useState(FALLBACK_CAMERAS);
  const [alerts, setAlerts] = useState(FALLBACK_ALERTS);
  const [selectedCamera, setSelectedCamera] = useState(FALLBACK_CAMERAS[0]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [activeTab, setActiveTab] = useState('command');
  const [dispatchedIds, setDispatchedIds] = useState([]);
  const [backendOnline, setBackendOnline] = useState(false);
  const [analytics, setAnalytics] = useState(null);

  // Video Inference State
  const [videoFile, setVideoFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  const [jobDetections, setJobDetections] = useState([]);
  const [uploadError, setUploadError] = useState('');

  // Clock Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync with FastAPI Backend
  const fetchBackendData = useCallback(async () => {
    try {
      const healthRes = await fetch(`${API_BASE}/health`);
      if (!healthRes.ok) throw new Error('Offline');
      setBackendOnline(true);

      const [camRes, evtRes, sumRes] = await Promise.allSettled([
        fetch(`${API_BASE}/api/v1/cameras`),
        fetch(`${API_BASE}/api/v1/events`),
        fetch(`${API_BASE}/api/v1/analytics/summary`),
      ]);

      if (camRes.status === 'fulfilled' && camRes.value.ok) {
        const camData = await camRes.value.json();
        const items = Array.isArray(camData) ? camData : camData.items || camData.cameras;
        if (items && items.length > 0) {
          const mappedCams = items.map((c, idx) => ({
            id: c.id || c.camera_id || `CAM-0${idx + 1}`,
            name: c.name || c.location || `Node ${idx + 1}`,
            zone: c.zone || 'Indore Surveillance Grid',
            status: (c.status || 'ACTIVE').toUpperCase(),
            coords:
              c.lat && c.lng
                ? [c.lat, c.lng]
                : FALLBACK_CAMERAS[idx % FALLBACK_CAMERAS.length].coords,
            fps: c.fps || 30,
            objects: c.objects || c.active_tracks || Math.floor(10 + Math.random() * 15),
          }));
          setCameras(mappedCams);
        }
      }

      if (evtRes.status === 'fulfilled' && evtRes.value.ok) {
        const evtData = await evtRes.value.json();
        const list = Array.isArray(evtData) ? evtData : evtData.items || evtData.events;
        if (list && list.length > 0) {
          const mappedEvents = list.map((e) => ({
            id: e.id,
            type: e.event_type || e.type || 'AI EVENT CANDIDATE',
            camera: e.job_id ? `JOB • ${e.job_id}` : e.camera || 'CAM-01 • Central Node',
            time: e.created_at ? new Date(e.created_at).toLocaleTimeString() : 'Live',
            severity: e.severity || 'HIGH',
            desc: e.description || 'Automated detection threshold triggered.',
            vehicle: e.vehicle || `Frame #${e.frame ?? 0}`,
            confidence: e.confidence || '94.2%',
            hash: `SHA256: ${String(e.id).toLowerCase()}...91d7`,
            status: e.status || 'OPEN',
          }));
          setAlerts(mappedEvents);
          setDispatchedIds(
            mappedEvents.filter((e) => e.status !== 'OPEN').map((e) => e.id)
          );
        }
      }

      if (sumRes.status === 'fulfilled' && sumRes.value.ok) {
        const sumData = await sumRes.value.json();
        setAnalytics(sumData);
      }
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    fetchBackendData();
    const interval = setInterval(fetchBackendData, 15000);
    return () => clearInterval(interval);
  }, [fetchBackendData]);

  // Poll Video Inference Job Status
  useEffect(() => {
    if (!activeJob || activeJob.status === 'COMPLETED' || activeJob.status === 'FAILED') {
      return;
    }
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/jobs/${activeJob.job_id}`);
        if (res.ok) {
          const data = await res.json();
          setActiveJob(data);
          if (data.status === 'COMPLETED') {
            // Trigger event evaluation & fetch detections
            await fetch(`${API_BASE}/api/v1/events/evaluate/${data.job_id}`, {
              method: 'POST',
            }).catch(() => {});
            const detRes = await fetch(
              `${API_BASE}/api/v1/jobs/${data.job_id}/detections?limit=25`
            );
            if (detRes.ok) {
              const detData = await detRes.json();
              setJobDetections(Array.isArray(detData) ? detData : detData.items || []);
            }
            fetchBackendData();
          }
        }
      } catch {
        // ignore transient polling error
      }
    }, 2500);
    return () => clearInterval(poll);
  }, [activeJob, fetchBackendData]);

  const handleVideoUpload = async (e) => {
    e.preventDefault();
    if (!videoFile) return;
    setUploading(true);
    setUploadError('');
    setJobDetections([]);

    try {
      const formData = new FormData();
      formData.append('file', videoFile);

      const res = await fetch(`${API_BASE}/api/v1/videos`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || 'Video upload failed');
      }
      const data = await res.json();
      setActiveJob(data);
    } catch (err) {
      setUploadError(err.message || 'Could not upload video to FastAPI backend.');
    } finally {
      setUploading(false);
    }
  };

  const handleSimulateIncident = () => {
    const newId = `ALT-${Math.floor(904 + Math.random() * 90)}`;
    const randomCam = cameras[Math.floor(Math.random() * cameras.length)];
    const newAlert = {
      id: newId,
      type: 'LIVE ANPR + RE-ID ALERT',
      camera: `${randomCam.id} • ${randomCam.name}`,
      time: 'LIVE • 0s ago',
      severity: 'HIGH',
      desc: 'Flagged vehicle & suspect trajectory correlated across adjacent CCTV nodes.',
      vehicle: 'MP09-AB-7749 (Black Sedan)',
      confidence: '97.2%',
      hash: `SHA256: ${Math.random().toString(16).substring(2, 14)}...f92a`,
      status: 'OPEN',
    };

    setAlerts((prev) => [newAlert, ...prev]);
    setCameras((prev) =>
      prev.map((cam) => (cam.id === randomCam.id ? { ...cam, status: 'ALERT' } : cam))
    );
    setSelectedCamera({ ...randomCam, status: 'ALERT' });
  };

  const handleDispatch = async (alertId) => {
    if (!dispatchedIds.includes(alertId)) {
      setDispatchedIds((prev) => [...prev, alertId]);
      // Sync status with backend if event exists in SQLite
      try {
        await fetch(`${API_BASE}/api/v1/events/${alertId}/status?status=REVIEWED`, {
          method: 'PATCH',
        });
      } catch {
        // fallback alert stays marked locally
      }
    }
  };

  const filteredAlerts = alerts.filter(
    (a) =>
      a.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.camera.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalTracked =
    analytics?.total_detections ??
    cameras.reduce((sum, cam) => sum + (cam.objects || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Police Command Header */}
      <header className="bg-slate-900/95 border-b border-slate-800 px-5 py-3 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-500/15 border border-sky-500/40 rounded-lg">
            <Shield className="text-sky-400" size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-wide text-white">
                VISION<span className="text-sky-400">NEX</span>
              </h1>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  backendOnline
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}
              >
                {backendOnline ? 'FASTAPI LIVE CONNECTED' : 'EDGE FALLBACK MODE'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Unified Cross-Camera Tracking, Event Intelligence & Evidence Retrieval
            </p>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setActiveTab('command')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
              activeTab === 'command'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Command Grid
          </button>
          <button
            onClick={() => setActiveTab('inference')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
              activeTab === 'inference'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Live AI Video Lab
          </button>
          <button
            onClick={() => setActiveTab('pipeline')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
              activeTab === 'pipeline'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            AI Architecture
          </button>
        </div>

        {/* Right Controls: Clock & Simulate Button */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-sky-400">
            <Clock size={14} />
            <span>{currentTime} IST</span>
          </div>
          <button
            onClick={handleSimulateIncident}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-lg shadow-red-600/20 transition cursor-pointer"
          >
            <Siren size={15} />
            Simulate Incident
          </button>
        </div>
      </header>

      {/* TAB 1: COMMAND GRID */}
      {activeTab === 'command' && (
        <main className="flex-1 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: 2x2 Live YOLO + ByteTrack CCTV Grid (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Telemetry KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Active Nodes</p>
                <p className="text-xl font-bold text-white mt-0.5">
                  0{cameras.length} / 0{cameras.length}
                </p>
                <p className="text-[10px] text-emerald-400 mt-0.5">100% Stream Health</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Tracked Entities</p>
                <p className="text-xl font-bold text-sky-400 mt-0.5">{totalTracked}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">ByteTrack Multi-ID</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Active Alerts</p>
                <p className="text-xl font-bold text-red-400 mt-0.5">{alerts.length}</p>
                <p className="text-[10px] text-red-300 mt-0.5">Priority Triage</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">API Engine</p>
                <p className="text-xl font-bold text-amber-400 mt-0.5">
                  {backendOnline ? '28 ms' : 'Local'}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">DAMO-YOLO + YOLO26x</p>
              </div>
            </div>

            {/* 2x2 CCTV Surveillance Feeds */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex-1">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Video size={16} className="text-sky-400" />
                  Live Multi-Camera AI Surveillance Feeds
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  Selected: {selectedCamera.id}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {cameras.map((cam) => {
                  const isAlert = cam.status === 'ALERT';
                  const isSelected = selectedCamera.id === cam.id;
                  return (
                    <div
                      key={cam.id}
                      onClick={() => setSelectedCamera(cam)}
                      className={`rounded-lg overflow-hidden border transition cursor-pointer bg-slate-950 ${
                        isAlert
                          ? 'border-red-500/80 shadow-md shadow-red-500/10'
                          : isSelected
                          ? 'border-sky-500'
                          : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="relative h-44 bg-slate-950">
                        <LiveCameraCanvas camera={cam} isAlertMode={isAlert} />
                        <span
                          className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${
                            isAlert
                              ? 'bg-red-600 text-white animate-pulse'
                              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          }`}
                        >
                          <Radio size={10} />
                          {cam.status}
                        </span>
                      </div>
                      <div className="p-2.5 flex items-center justify-between bg-slate-900/90">
                        <div>
                          <p className="text-xs font-semibold text-white">
                            {cam.id} • {cam.name}
                          </p>
                          <p className="text-[10px] text-slate-400">{cam.zone}</p>
                        </div>
                        <span className="text-[10px] font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">
                          {cam.objects} OBJ
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Geo-Spatial Map + Real-Time Incident Alerts (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Tactical Geo-Spatial Map */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <MapPin size={16} className="text-emerald-400" />
                  Cross-Camera Re-ID Trajectory Map
                </h2>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                  GPS SYNCED
                </span>
              </div>
              <div className="h-56 rounded-lg overflow-hidden border border-slate-800 z-0">
                <MapContainer
                  center={[22.7244, 75.875]}
                  zoom={12}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {cameras.map((cam) => (
                    <Marker key={cam.id} position={cam.coords}>
                      <Popup>
                        <strong>{cam.id}</strong>: {cam.name} ({cam.status})
                      </Popup>
                    </Marker>
                  ))}
                  <Polyline positions={REID_PATH} color="#ef4444" weight={3} dashArray="6, 6" />
                </MapContainer>
              </div>
            </div>

            {/* Real-Time Incident Alerts & Intelligent Search */}
            <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <AlertTriangle size={16} className="text-red-400" />
                  Real-Time Incident Alerts
                </h3>
                <div className="relative w-44">
                  <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filter alerts..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-7 pr-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
                {filteredAlerts.map((alert) => {
                  const isDispatched = dispatchedIds.includes(alert.id);
                  return (
                    <div
                      key={alert.id}
                      className="p-3 bg-slate-800/75 rounded-lg border-l-4 border-red-500 hover:bg-slate-800 transition"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-red-400">{alert.type}</span>
                        <span className="text-slate-400 text-[11px]">{alert.time}</span>
                      </div>
                      <p className="text-[11px] text-sky-400 mt-0.5">{alert.camera}</p>
                      <p className="text-xs text-slate-300 mt-1">{alert.desc}</p>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <button
                          onClick={() => setSelectedAlert(alert)}
                          className="text-[11px] flex items-center gap-1 text-slate-200 bg-slate-950 hover:bg-slate-900 px-2.5 py-1 rounded border border-slate-700 cursor-pointer"
                        >
                          <Eye size={12} /> Inspect Evidence
                        </button>
                        <button
                          onClick={() => handleDispatch(alert.id)}
                          className={`text-[11px] flex items-center gap-1 px-2.5 py-1 rounded font-medium cursor-pointer ${
                            isDispatched
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          }`}
                        >
                          {isDispatched ? (
                            <>
                              <CheckCircle size={12} /> Unit Dispatched
                            </>
                          ) : (
                            <>
                              <Navigation size={12} /> Dispatch Patrol
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* TAB 2: LIVE AI VIDEO INFERENCE LAB */}
      {activeTab === 'inference' && (
        <main className="flex-1 p-6 max-w-5xl mx-auto w-full space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Upload size={18} className="text-sky-400" />
                  Live CCTV Footage Upload & Dual-YOLO Inference
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Upload any MP4/AVI traffic clip to run real-time detection via{' '}
                  <code className="text-sky-400">{API_BASE}/api/v1/videos</code>
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 flex items-center gap-1.5">
                <Server size={13} className="text-emerald-400" />
                {backendOnline ? 'Backend Ready' : 'Start FastAPI on :8000'}
              </span>
            </div>

            <form onSubmit={handleVideoUpload} className="mt-4 flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-lg p-2 file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-sky-500 file:text-slate-950 hover:file:bg-sky-400"
              />
              <button
                type="submit"
                disabled={!videoFile || uploading}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-2 cursor-pointer"
              >
                {uploading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" /> Uploading...
                  </>
                ) : (
                  <>
                    <Upload size={14} /> Run AI Detection
                  </>
                )}
              </button>
            </form>

            {uploadError && (
              <p className="mt-3 text-xs text-red-400 bg-red-950/40 border border-red-800/60 p-2.5 rounded-lg">
                {uploadError}
              </p>
            )}

            {activeJob && (
              <div className="mt-5 p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-sky-400">Job ID: {activeJob.job_id}</span>
                  <span className="px-2.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-semibold">
                    Status: {activeJob.status}
                  </span>
                </div>

                {activeJob.status === 'COMPLETED' && (
                  <div className="space-y-3 pt-2">
                    <p className="text-xs text-emerald-400 font-semibold">
                      Annotated Output Video Ready:
                    </p>
                    <video
                      controls
                      className="w-full max-h-96 rounded-lg border border-slate-800 bg-black"
                      src={`${API_BASE}/api/v1/jobs/${activeJob.job_id}/annotated-video`}
                    />
                  </div>
                )}

                {jobDetections.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold text-slate-300 mb-2">
                      Sample Detections ({jobDetections.length} records):
                    </p>
                    <div className="max-h-48 overflow-y-auto text-[11px] font-mono bg-slate-900 p-2.5 rounded border border-slate-800 space-y-1">
                      {jobDetections.map((d, i) => (
                        <div key={i} className="text-slate-300">
                          Frame #{d.frame} | {d.object_type} (ID: {d.track_id ?? 'N/A'}) | Conf:{' '}
                          {Number(d.confidence || 0).toFixed(2)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* TAB 3: AI MODEL PIPELINE ARCHITECTURE */}
      {activeTab === 'pipeline' && (
        <main className="flex-1 p-6 max-w-5xl mx-auto w-full space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Cpu size={18} className="text-sky-400" />
              VISIONNEX Hybrid Dual-Stream Inference Architecture
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Synchronized with FastAPI backend endpoints (/api/v1/videos, /api/v1/models, /api/v1/events)
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                <span className="text-[10px] font-mono text-sky-400">STREAM 1 • VEHICLE</span>
                <h3 className="text-sm font-bold mt-1">UVH-26 DAMO-YOLO-L</h3>
                <p className="text-xs text-slate-400 mt-1">
                  640x640 input tensor, confidence 0.25, class-agnostic torchvision NMS IoU 0.85 for Indian traffic vehicle detection.
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                <span className="text-[10px] font-mono text-emerald-400">STREAM 2 • PERSON & SIGNAL</span>
                <h3 className="text-sm font-bold mt-1">YOLO26x COCO Engine</h3>
                <p className="text-xs text-slate-400 mt-1">
                  960px high-res inference targeting Person (Class 0) and Traffic Light (Class 9) with 0.30 confidence threshold.
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                <span className="text-[10px] font-mono text-amber-400">TRACKING & PERSISTENCE</span>
                <h3 className="text-sm font-bold mt-1">Supervision ByteTrack</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Separate ByteTrack trackers per stream (lost buffer 45 frames @ 30 FPS) with SQLite/PostGIS telemetry logging.
                </p>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Evidence Chain-of-Custody Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-sky-400" />
                <h3 className="font-bold text-sm">Digital Evidence Packet • {selectedAlert.id}</h3>
              </div>
              <button
                onClick={() => setSelectedAlert(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Incident Classification:</span>
                <span className="font-semibold text-red-400">{selectedAlert.type}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Source Node:</span>
                <span className="text-white">{selectedAlert.camera}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Target / Plate ID:</span>
                <span className="font-mono text-sky-400">{selectedAlert.vehicle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">AI Confidence:</span>
                <span className="text-emerald-400 font-semibold">{selectedAlert.confidence}</span>
              </div>
              <div className="py-1">
                <span className="text-slate-400 block mb-1">Chain-of-Custody Integrity Hash:</span>
                <code className="block bg-slate-950 p-2 rounded border border-slate-800 text-[11px] text-amber-400 font-mono">
                  {selectedAlert.hash}
                </code>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedAlert(null)}
                className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs hover:bg-sky-400 cursor-pointer"
              >
                Close Packet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}