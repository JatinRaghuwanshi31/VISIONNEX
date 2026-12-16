import React, { useState, useEffect } from 'react';
import {
  Shield,
  Video,
  MapPin,
  AlertTriangle,
  Search,
  Activity,
  Radio,
  CheckCircle,
  Clock,
  FileText,
  X,
  Eye,
  Siren,
  Navigation,
  Cpu,
  Layers,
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

const INITIAL_CAMERAS = [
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

const INITIAL_ALERTS = [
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
  },
];

const REID_PATH = [
  [22.7186, 75.8555],
  [22.7244, 75.8839],
  [22.7533, 75.8937],
];

export default function App() {
  const [cameras, setCameras] = useState(INITIAL_CAMERAS);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [selectedCamera, setSelectedCamera] = useState(INITIAL_CAMERAS[0]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [activeTab, setActiveTab] = useState('command');
  const [dispatchedIds, setDispatchedIds] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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
    };

    setAlerts((prev) => [newAlert, ...prev]);
    setCameras((prev) =>
      prev.map((cam) => (cam.id === randomCam.id ? { ...cam, status: 'ALERT' } : cam))
    );
    setSelectedCamera({ ...randomCam, status: 'ALERT' });
  };

  const handleDispatch = (alertId) => {
    if (!dispatchedIds.includes(alertId)) {
      setDispatchedIds((prev) => [...prev, alertId]);
    }
  };

  const filteredAlerts = alerts.filter(
    (a) =>
      a.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.camera.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                AI COMMAND ONLINE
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
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              activeTab === 'command'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Command Grid
          </button>
          <button
            onClick={() => setActiveTab('pipeline')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              activeTab === 'pipeline'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            AI Model Pipeline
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
            Simulate Live Incident
          </button>
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'command' ? (
        <main className="flex-1 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: 2x2 Live YOLO + ByteTrack CCTV Grid (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Telemetry KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Active Nodes</p>
                <p className="text-xl font-bold text-white mt-0.5">04 / 04</p>
                <p className="text-[10px] text-emerald-400 mt-0.5">100% Stream Health</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Tracked Entities</p>
                <p className="text-xl font-bold text-sky-400 mt-0.5">66</p>
                <p className="text-[10px] text-slate-400 mt-0.5">ByteTrack Multi-ID</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Active Alerts</p>
                <p className="text-xl font-bold text-red-400 mt-0.5">{alerts.length}</p>
                <p className="text-[10px] text-red-300 mt-0.5">Priority Triage</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <p className="text-[11px] text-slate-400">Inference Latency</p>
                <p className="text-xl font-bold text-amber-400 mt-0.5">28 ms</p>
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
                    attribution='&copy; OpenStreetMap'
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
                  <Search
                    size={13}
                    className="absolute left-2.5 top-2 text-slate-400"
                  />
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
      ) : (
        /* AI Model Pipeline & Backend Architecture View */
        <main className="flex-1 p-6 max-w-5xl mx-auto w-full space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Cpu size={18} className="text-sky-400" />
              VISIONNEX Hybrid Dual-Stream Inference Architecture
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Synchronized with FastAPI backend endpoints (/api/v1/videos, /api/v1/models, /ws/jobs/&#123;job_id&#125;)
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