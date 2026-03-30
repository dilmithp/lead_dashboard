"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Shield,
  MapPin,
  Phone,
  Star,
  Clock,
  Globe,
  ExternalLink,
  Search,
  Download,
  Copy,
  CheckCircle,
  Building2,
  Tag,
  Users,
  ChevronDown,
  ChevronUp,
  Loader2,
  Briefcase,
  ChevronRight,
} from "lucide-react";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

const MapComponent = dynamic(() => import("@/components/MapComponent"), { ssr: false });

interface Lead {
  id: number;
  placeId: string;
  name: string;
  types: string[];
  rawTypes: string[];
  address: string;
  phone: string;
  rating: string;
  reviewCount: number;
  hours: string;
  website: string;
  mapsUrl: string;
  priceLevel: number | null;
  enriched: boolean;
  // filled after enrich
  fullHours?: string;
  rawData?: any;
  lat?: string;
  lng?: string;
  dbId?: number;
  assignedAgentId?: number | null;
}

interface Agent {
  id: number;
  name: string;
  tp: string;
  branch: string;
  agentCode: string;
}

interface GridData {
  gridPoints: { lat: number; lng: number }[];
  viewport: { northeast: { lat: number; lng: number }; southwest: { lat: number; lng: number } };
  searchRadius: number;
}

const PRICE_LABELS = ["", "Budget", "Moderate", "Upscale", "Premium"];

const TYPE_COLORS: Record<string, string> = {
  Restaurant: "bg-orange-500/15 text-orange-400 border-orange-500/25",
  Food: "bg-orange-500/15 text-orange-400 border-orange-500/25",
  Café: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  Bar: "bg-purple-500/15 text-purple-400 border-purple-500/25",
  Hotel: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  "Retail Store": "bg-pink-500/15 text-pink-400 border-pink-500/25",
  Spa: "bg-rose-500/15 text-rose-400 border-rose-500/25",
  Gym: "bg-green-500/15 text-green-400 border-green-500/25",
  Hospital: "bg-red-500/15 text-red-400 border-red-500/25",
  Pharmacy: "bg-teal-500/15 text-teal-400 border-teal-500/25",
  Doctor: "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  School: "bg-indigo-500/15 text-indigo-400 border-indigo-500/25",
  Bank: "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
};

const typeBadgeColor = (t: string) =>
  TYPE_COLORS[t] || "bg-slate-700/50 text-slate-300 border-slate-600/40";

export default function Home() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [enrichingId, setEnrichingId] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportingDb, setExportingDb] = useState(false);
  
  const [agents, setAgents] = useState<Agent[]>([]);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Initial load for agents and persisted state
  useEffect(() => {
    fetch("/api/agents")
      .then(res => res.json())
      .then(data => {
        if(data.agents) setAgents(data.agents);
      }).catch(err => console.error("Failed to fetch agents", err));

    // Restore search state from session storage
    if (typeof window !== "undefined") {
      const savedLeads = sessionStorage.getItem("insureLeads_lastResults");
      const savedLocation = sessionStorage.getItem("insureLeads_lastLocation");
      
      if (savedLeads) {
        try {
          const parsed = JSON.parse(savedLeads);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setLeads(parsed);
          }
        } catch(e) { /* ignore */ }
      }
      
      if (savedLocation) {
        setLocation(savedLocation);
      }
    }
  }, []);

  // Save current leads to session storage whenever they change meaningfully
  useEffect(() => {
    if (typeof window !== "undefined" && leads.length > 0) {
      sessionStorage.setItem("insureLeads_lastResults", JSON.stringify(leads));
      sessionStorage.setItem("insureLeads_lastLocation", location);
    }
  }, [leads, location]);

  // Search/Grid tracking
  const [searchProgress, setSearchProgress] = useState<{ current: number; total: number } | null>(null);
  const [gridData, setGridData] = useState<GridData | null>(null);
  const [showGridModal, setShowGridModal] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) return;
    setLoading(true);
    setLeads([]);
    setSelectedIds(new Set());
    setGridData(null);
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("insureLeads_lastResults");
    }

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location }),
      });
      
      if (!res.ok) {
        throw new Error("Failed to fetch leads");
      }

      if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let done = false;
        let buf = "";

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) {
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            // keep the last incomplete chunk in buf
            buf = lines.pop() || "";
            
            for (const line of lines) {
              if (!line.trim()) continue;
              const data = JSON.parse(line);
              
              if (data.type === "grid") {
                setGridData({
                  gridPoints: data.gridPoints || [],
                  viewport: data.viewport,
                  searchRadius: data.searchRadius || 1000,
                });
                setSearchProgress({ current: 0, total: data.gridCount });
              } else if (data.type === "progress") {
                setSearchProgress({ current: data.current, total: data.total });
              } else if (data.type === "done") {
                const newLeads = data.data.leads || [];
                setLeads(newLeads);
                // By default, select all leads on a brand new search to preserve previous behavior
                setSelectedIds(new Set(newLeads.map((l: Lead) => l.placeId)));
              } else if (data.type === "error") {
                alert("Error: " + data.message);
              }
            }
          }
        }
      }
    } catch {
      alert("Failed to fetch leads. Please try again.");
    } finally {
      setLoading(false);
      setSearchProgress(null);
    }
  };

  const handleEnrich = async (lead: Lead) => {
    if (lead.enriched || !lead.placeId) return;
    setEnrichingId(lead.id);

    try {
      const res = await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, placeId: lead.placeId }),
      });
      const data = await res.json();
      if (data.success && data.details) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? {
                ...l,
                phone: data.details.phone || l.phone,
                website: data.details.website || l.website,
                fullHours: data.details.hours || "",
                rating: data.details.rating || l.rating,
                address: data.details.address || l.address,
                mapsUrl: data.details.mapsUrl || l.mapsUrl,
                enriched: true,
              }
              : l
          )
        );
      }
    } catch {
      console.error("Enrichment failed");
    } finally {
      setEnrichingId(null);
    }
  };

  const handleAssign = async (lead: Lead, agentIdStr: string) => {
    const assignedAgentId = agentIdStr ? parseInt(agentIdStr) : null;
    setAssigningId(lead.id);

    try {
      const res = await fetch("/api/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead, assignedAgentId }),
      });
      const data = await res.json();
      
      if (data.success && data.dbLead) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? {
                ...l,
                assignedAgentId,
                dbId: data.dbLead.id,
                enriched: true,
                phone: data.details?.phone || l.phone,
                website: data.details?.website || l.website,
                fullHours: data.details?.hours ? data.details.hours : (l.fullHours || l.hours),
                rating: data.details?.rating || l.rating,
                address: data.details?.address || l.address,
                mapsUrl: data.details?.mapsUrl || l.mapsUrl,
              }
              : l
          )
        );
      } else {
        alert("Failed to assign lead");
      }
    } catch (err) {
      console.error("Assign failed", err);
      alert("Error assigning lead");
    } finally {
      setAssigningId(null);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleFetchAllAndExportCSV = async () => {
    const leadsToProcess = leads.filter(l => selectedIds.has(l.placeId));
    if (leadsToProcess.length === 0) {
      alert("Please select at least one lead to export.");
      return;
    }
    
    setExportingCsv(true);
    setExportProgress(10); // Initial progress

    // We only process the selected subset, but we need to update the main leads array correctly.
    // Instead of mutating currentLeads by index (which would be the filtered array), we will iterate over standard leads and mutate where matched.
    let currentLeads = [...leads];

    // 1. Fetch full details for all selected & unenriched leads sequentially
    let processedCount = 0;
    for (let i = 0; i < currentLeads.length; i++) {
      const lead = currentLeads[i];
      if (selectedIds.has(lead.placeId) && !lead.enriched && lead.placeId) {
        try {
          const res = await fetch("/api/enrich", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: lead.id, placeId: lead.placeId }),
          });
          const data = await res.json();
          if (data.success && data.details) {
            currentLeads[i] = {
              ...lead,
              phone: data.details.phone || lead.phone,
              website: data.details.website || lead.website,
              fullHours: data.details.hours || "",
              rating: data.details.rating || lead.rating,
              address: data.details.address || lead.address,
              mapsUrl: data.details.mapsUrl || lead.mapsUrl,
              rawData: data.details.rawData, // preserve the entire google payload here
              enriched: true,
            };
            // Update UI incrementally so user sees progress
            setLeads([...currentLeads]);
            
            // Increment progress slightly per enrichment
            processedCount++;
            setExportProgress(10 + (40 * (processedCount / leadsToProcess.length)));
          }
        } catch {
          console.error("Enrichment failed for", lead.id);
        }
      }
    }

    // Update leads array to process strictly the selected ones to save to DB / CSV
    const finalLeadsToExport = currentLeads.filter(l => selectedIds.has(l.placeId));

    // 2. Save all fully enriched selected leads to the Database
    try {
      await fetch("/api/export-db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leads: finalLeadsToExport,
          location
        }),
      });
      setExportProgress(75); // DB saved
      console.log("Successfully saved fully enriched leads to Database");
    } catch {
      console.error("Failed to export to database.");
    }

    // 3. Build and download CSV with fully enriched data
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const headers = ["Name", "Types", "Address", "Phone", "Rating", "Reviews", "Hours", "Website", "Maps URL"];
    const rows = finalLeadsToExport.map((l) => [
      esc(l.name), esc(l.types.join(", ")), esc(l.address), esc(l.phone),
      esc(l.rating), esc(String(l.reviewCount)), esc(l.fullHours || l.hours),
      esc(l.website), esc(l.mapsUrl),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeLocation = location.replace(/[^a-zA-Z0-9]/g, "-");
    a.download = `all-businesses-${safeLocation}-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportProgress(100); // Done
    setTimeout(() => {
      setExportingCsv(false);
      setExportProgress(0);
      alert("Process Complete: Details fetched, Database updated, and CSV downloaded.");
    }, 500);
  };



  const withPhone = leads.filter((l) => l.phone).length;
  const withWebsite = leads.filter((l) => l.website).length;
  const withRating = leads.filter((l) => l.rating).length;

  const renderStars = (rating: string) => {
    const num = parseFloat(rating);
    if (isNaN(num)) return null;
    return (
      <div className="flex items-center gap-1">
        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
        <span className="text-yellow-300 font-semibold text-sm">{rating}</span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">

      {/* Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-12 h-12 rounded flex items-center justify-center shrink-0">
              <Image src="/azLogo.png" alt="Allianz Logo" width={48} height={48} className="object-contain" />
            </div>
            <span className="font-bold text-xl text-blue-900 tracking-tight">Allianz Lanka</span>
            <span className="hidden sm:inline text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 ml-1">
              Business Finder
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 justify-end">
            <a
              href="/dashboard"
              className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors mr-2 font-medium"
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Lead Dashboard</span>
            </a>
            {gridData && (
              <button
                onClick={() => setShowGridModal(true)}
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-all font-medium"
              >
                <MapPin className="w-4 h-4" />
                <span className="hidden sm:inline">Grid Analysis</span>
              </button>
            )}
            {leads.length > 0 && (
              <button
                onClick={handleFetchAllAndExportCSV}
                disabled={exportingCsv || selectedIds.size === 0}
                className="flex items-center gap-2 text-sm text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-200 px-3 py-1.5 rounded-lg transition-all font-medium whitespace-nowrap"
              >
                {exportingCsv ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span className="hidden sm:inline">{exportingCsv ? "Processing..." : `Export ${selectedIds.size} Selected`}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">

        {/* Hero */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-4 py-1.5 text-sm mb-5 font-semibold">
            <Briefcase className="w-3.5 h-3.5" />
            Allianz Network · B2B Lead Engine
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-blue-900">
            Find Business Leads Near You
          </h1>
          <p className="text-slate-500 text-lg max-w-xl mx-auto mb-8">
            Discover all local businesses in any city — restaurants, shops, hotels, clinics and more — as potential insurance clients.
          </p>

          {/* Search */}
          <form
            onSubmit={handleSearch}
            className="flex flex-col md:flex-row gap-2 p-2 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/50 max-w-2xl mx-auto"
          >
            <div className="flex-1 relative group">
              <MapPin className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
              <input
                type="text"
                placeholder="Location (e.g. Colombo, New York)"
                className="w-full bg-transparent h-12 pl-12 pr-4 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-slate-50 transition-all"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading || !location}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold h-12 px-8 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Search className="w-4 h-4" /> Find Leads</>}
            </button>
          </form>
        </div>

        {/* Stats */}
        {leads.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {[
              { label: "Leads Found", value: leads.length, color: "text-blue-600" },
              { label: "With Phone", value: withPhone, color: "text-violet-600" },
              { label: "With Website", value: withWebsite, color: "text-emerald-600" },
              { label: "With Rating", value: withRating, color: "text-yellow-500" },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-sm">
                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                <div className="text-slate-500 text-xs mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        {leads.length > 0 ? (
          <div className="space-y-3">
            {/* Export bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-500 px-1 mb-2 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
              <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={selectedIds.size === leads.length && leads.length > 0} 
                  onChange={(e) => {
                    if (e.target.checked) setSelectedIds(new Set(leads.map(l => l.placeId)));
                    else setSelectedIds(new Set());
                  }}
                  className="w-4.5 h-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-colors"
                />
                <span>
                  <span className="text-slate-900 font-semibold">{leads.length}</span> businesses found in{" "}
                  <span className="text-slate-900 font-semibold">{location}</span>
                  {selectedIds.size > 0 && <span className="text-blue-600 ml-2 font-semibold">({selectedIds.size} selected)</span>}
                </span>
              </label>
              <button
                onClick={handleFetchAllAndExportCSV}
                disabled={exportingCsv || selectedIds.size === 0}
                className="flex items-center justify-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 hover:text-emerald-800 px-4 py-1.5 rounded-lg disabled:opacity-50 transition-colors font-semibold"
              >
                {exportingCsv ? <Loader2 className="w-4 h-4 animate-spin text-emerald-700" /> : <Download className="w-4 h-4" />}
                {exportingCsv ? "Exporting..." : `Export ${selectedIds.size} Selected Lead${selectedIds.size !== 1 ? 's' : ''}`}
              </button>
            </div>

            {/* Progress Bar Container */}
            {exportingCsv && (
               <div className="w-full bg-slate-200 rounded-full h-2.5 mb-6 overflow-hidden shadow-inner">
                 <div 
                   className="bg-emerald-500 h-2.5 rounded-full transition-all duration-300 ease-out" 
                   style={{ width: `${exportProgress}%` }}
                 ></div>
                 <p className="text-xs text-center text-slate-500 mt-2 font-medium">Gathering Data & Exporting: {Math.round(exportProgress)}%</p>
               </div>
            )}

            {leads.map((lead) => {
              const isEnriching = enrichingId === lead.id;

              return (
                <div
                  key={lead.id}
                  className="border border-slate-200 bg-white hover:border-slate-300 hover:shadow-md rounded-2xl transition-all duration-200 overflow-hidden"
                >
                  {/* Card Header — always visible */}
                  <div className="flex items-start cursor-pointer group hover:bg-slate-50 transition-colors">
                    {/* Checkbox Target Area */}
                    <div className="p-5 pr-1" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        checked={selectedIds.has(lead.placeId)}
                        onChange={(e) => {
                          const newSet = new Set(selectedIds);
                          if (e.target.checked) newSet.add(lead.placeId);
                          else newSet.delete(lead.placeId);
                          setSelectedIds(newSet);
                        }}
                        className="w-4.5 h-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 mt-1 cursor-pointer"
                      />
                    </div>
                    
                    {/* Main Navigable Card Area */}
                    <div
                      className="p-5 pl-3 flex-1"
                      onClick={() => router.push(`/lead/${lead.placeId}`)}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                        {/* Name + types */}
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="font-bold text-slate-900 text-lg leading-tight">{lead.name}</h3>
                          {lead.types.map((t) => (
                            <span
                              key={t}
                              className={`text-xs px-2 py-0.5 rounded-full border font-medium ${typeBadgeColor(t)}`}
                            >
                              {t}
                            </span>
                          ))}
                        </div>

                        {/* Quick info row */}
                        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                          {lead.address && (
                            <span className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                              <span className="truncate max-w-[280px]">{lead.address}</span>
                            </span>
                          )}
                          {lead.rating && (
                            <span className="flex items-center gap-1">
                              {renderStars(lead.rating)}
                              {lead.reviewCount > 0 && (
                                <span className="text-slate-500 text-xs ml-1">({lead.reviewCount})</span>
                              )}
                            </span>
                          )}
                          {lead.hours && (
                            <span className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${lead.hours === "Open now"
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                              : "text-slate-600 bg-slate-100 border-slate-200"
                              }`}>
                              <Clock className="w-3 h-3" />{lead.hours}
                            </span>
                          )}
                          {lead.priceLevel && (
                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              {"$".repeat(lead.priceLevel)} · {PRICE_LABELS[lead.priceLevel]}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right side: actions + expand toggle */}
                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 flex-shrink-0 ml-4">
                        <div onClick={(e) => e.stopPropagation()} className="relative">
                           {assigningId === lead.id ? (
                             <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200 h-9">
                               <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                             </div>
                           ) : (
                             <select
                               className={`h-9 text-xs font-medium rounded-lg border appearance-none pr-8 pl-3 outline-none transition-colors cursor-pointer disabled:opacity-50 ${lead.assignedAgentId 
                                   ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                                   : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                               }`}
                               value={lead.assignedAgentId || ""}
                               onChange={(e) => handleAssign(lead, e.target.value)}
                               disabled={exportingCsv}
                             >
                               <option value="">
                                 {lead.assignedAgentId ? "Unassign" : "Assign Agent"}
                               </option>
                               {agents.map((ag) => (
                                 <option key={ag.id} value={ag.id}>
                                   ✓ {String(ag.agentCode).padStart(4, "0")} - {ag.name} ({ag.branch})
                                 </option>
                               ))}
                             </select>
                           )}
                           <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                        <div className="flex items-center gap-2 mt-2 sm:mt-0">
                          {lead.mapsUrl && (
                            <a
                              href={lead.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1.5 rounded-lg transition-all h-9"
                            >
                              <ExternalLink className="w-3 h-3" /> Map
                            </a>
                          )}
                          <div className="text-slate-400 transition-transform duration-200 p-2 group-hover:translate-x-1 group-hover:text-blue-500">
                            <ChevronRight className="w-5 h-5" />
                          </div>
                        </div>
                      </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[360px] text-slate-500 w-full max-w-md mx-auto">
            {loading ? (
              <div className="text-center w-full">
                <div className="w-14 h-14 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-5" />
                <p className="text-slate-700 font-medium animate-pulse mb-1">Searching Google Places…</p>
                {searchProgress ? (
                  <div className="w-full mt-4">
                     <p className="text-slate-600 font-medium text-sm mb-2">
                       Processing Grid Point {searchProgress.current} of {searchProgress.total}
                     </p>
                     <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden shadow-inner">
                       <div 
                         className="bg-blue-600 h-2.5 rounded-full transition-all duration-300 ease-out" 
                         style={{ width: `${(searchProgress.current / searchProgress.total) * 100}%` }}
                       ></div>
                     </div>
                  </div>
                ) : (
                  <p className="text-slate-500 text-sm mt-1">Generating search grid for area...</p>
                )}
              </div>
            ) : (
              <div className="text-center">
                <div className="w-16 h-16 bg-white border border-slate-200 shadow-sm rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="w-8 h-8 text-slate-400" />
                </div>
                <p className="font-medium text-slate-700">No results yet</p>
                <p className="text-sm mt-1 text-slate-500 max-w-sm">
                  Enter a city name (e.g. Colombo) to find all local businesses as potential insurance leads.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Grid Analysis Modal */}
      {
        showGridModal && gridData && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="text-blue-500" /> Grid Coverage Analysis
                  </h2>
                  <p className="text-slate-500 text-sm mt-1">
                    Visual representation of the coordinate bounding box for {location}.
                  </p>
                </div>
                <button
                  onClick={() => setShowGridModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 sm:p-6 flex-1 bg-slate-50 flex flex-col justify-center items-center">
                {/* React Leaflet Map */}
                <div className="w-full h-full relative border border-slate-200 rounded-xl overflow-hidden shadow-inner bg-white">
                  <MapComponent gridPoints={gridData.gridPoints} searchRadius={gridData.searchRadius} />

                  {/* Overlay info box to maintain the sleek aesthetic, placed above Leaflet controls */}
                  <div className="absolute top-4 right-4 z-[400] bg-white/95 backdrop-blur border border-slate-200 p-3 rounded-lg text-xs text-slate-600 shadow-xl pointer-events-none">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-4 h-4 bg-blue-100 border border-blue-200 rounded-full flex items-center justify-center"><div className="w-1.5 h-1.5 bg-blue-600 rounded-full" /></div>
                      <span className="font-medium text-slate-800">{gridData.gridPoints.length} Search Points</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <div className="w-4 h-4 flex items-center justify-center border border-dashed border-blue-300 bg-blue-50 rounded-sm" />
                      <span>Radius: {gridData.searchRadius}m / point</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-200 text-sm text-slate-600 rounded-b-2xl">
                <p>Geocoding bounding box successfully separated the area into <strong className="text-slate-900">{gridData.gridPoints.length}</strong> intersecting squares for Google Places extraction.</p>
              </div>
            </div>
          </div>
        )
      }

    </div >
  );
}

// ─── Reusable detail card ─────────────────────────────────
function DetailCard({
  icon, label, value, copyKey, copied, onCopy, empty, multiline,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  copyKey?: string;
  copied?: string | null;
  onCopy?: (text: string, key: string) => void;
  empty: string;
  multiline?: boolean;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 group/card shadow-sm">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-xs text-slate-500 uppercase tracking-wider font-medium">{label}</span>
        </div>
        {value && onCopy && copyKey && (
          <button
            onClick={() => onCopy(value, copyKey)}
            className="opacity-0 group-hover/card:opacity-100 transition-opacity"
          >
            {copied === copyKey ? (
              <CheckCircle className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600" />
            )}
          </button>
        )}
      </div>
      {value ? (
        <p className={`text-slate-800 text-sm ${multiline ? "whitespace-pre-line" : "truncate"} font-medium`}>{value}</p>
      ) : (
        <p className="text-slate-500 text-sm italic">{empty}</p>
      )}
    </div>
  );
}
