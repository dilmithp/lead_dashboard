"use client";

import { useState, useEffect, useMemo } from "react";
import { Shield, Building2, Users, MapPin, Loader2, Search, CheckCircle, Filter, BarChart3, Database, Phone, Globe, Star } from "lucide-react";

interface Agent {
    id: number;
    name: string;
    tp: string;
    branch: string;
    agentCode: string;
}

interface Lead {
    id: number;
    name: string;
    company: string;
    location: string;
    phone: string | null;
    website: string | null;
    rating: string | null;
    assignedAgentId: number | null;
    raw: string | null;
    parsedRaw?: any;
}

export default function Dashboard() {
    const [leads, setLeads] = useState<Lead[]>([]);
    const [agents, setAgents] = useState<Agent[]>([]);
    const [loading, setLoading] = useState(true);

    // Filtering states
    const [locationFilter, setLocationFilter] = useState<string>("All");
    const [statusFilter, setStatusFilter] = useState<string>("All");
    const [searchQuery, setSearchQuery] = useState("");

    // Available unique locations
    const [locations, setLocations] = useState<string[]>([]);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            const res = await fetch("/api/dashboard");
            const data = await res.json();
            if (data.success) {
                const parsedLeads = data.leads.map((l: any) => {
                    let parsed = {};
                    try { if (l.raw) parsed = JSON.parse(l.raw); } catch (e) {}
                    return { ...l, parsedRaw: parsed };
                });
                
                setLeads(parsedLeads);
                setAgents(data.agents);

                const uniqueLocs = Array.from(new Set(parsedLeads.map((l: Lead) => l.location))) as string[];
                setLocations(uniqueLocs);
            }
        } catch (e) {
            console.error("Failed to fetch dashboard data:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleAssign = async (leadId: number, agentId: number | null) => {
        setLeads(prev => prev.map(l => l.id === leadId ? { ...l, assignedAgentId: agentId } : l));

        try {
            await fetch("/api/dashboard", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ leadId, agentId })
            });
        } catch {
            fetchDashboardData();
        }
    };

    // Derived State
    const filteredLeads = useMemo(() => {
        return leads.filter(l => {
            const matchLoc = locationFilter === "All" || l.location === locationFilter;
            const matchStatus = statusFilter === "All" 
                ? true 
                : statusFilter === "Assigned" 
                    ? !!l.assignedAgentId 
                    : !l.assignedAgentId;
            const matchSearch = l.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                (l.phone && l.phone.includes(searchQuery));
            return matchLoc && matchStatus && matchSearch;
        });
    }, [leads, locationFilter, statusFilter, searchQuery]);

    // KPI Metrics
    const totalLeads = leads.length;
    const assignedCount = leads.filter(l => l.assignedAgentId).length;
    const unassignedCount = totalLeads - assignedCount;

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
            <header className="border-b border-slate-200 bg-white sticky top-0 z-50">
                <div className="max-w-[1600px] mx-auto px-6 h-14 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-7 h-7 bg-blue-600 rounded flex items-center justify-center shadow-sm">
                            <BarChart3 className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-semibold text-slate-800 tracking-tight text-lg">Lead Intelligence HQ</span>
                        <div className="h-4 w-[1px] bg-slate-300 mx-2"></div>
                        <a href="/" className="text-xs font-medium text-slate-500 hover:text-blue-600 transition">← Exit Dashboard</a>
                    </div>
                </div>
            </header>

            <div className="max-w-[1600px] mx-auto px-6 py-6 flex flex-col gap-6">
                
                {/* Tableau-style KPI Header */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center justify-between shadow-sm">
                       <div>
                         <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Leads</p>
                         <h3 className="text-2xl font-bold text-slate-800">{totalLeads}</h3>
                       </div>
                       <Database className="w-8 h-8 text-blue-500/80" />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center justify-between shadow-sm">
                       <div>
                         <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Assigned</p>
                         <h3 className="text-2xl font-bold text-emerald-600">{assignedCount}</h3>
                       </div>
                       <Users className="w-8 h-8 text-emerald-500/80" />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center justify-between shadow-sm">
                       <div>
                         <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Action Required</p>
                         <h3 className="text-2xl font-bold text-orange-600">{unassignedCount}</h3>
                       </div>
                       <Building2 className="w-8 h-8 text-orange-500/80" />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center justify-between shadow-sm">
                       <div>
                         <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Geographies</p>
                         <h3 className="text-2xl font-bold text-purple-600">{locations.length}</h3>
                       </div>
                       <MapPin className="w-8 h-8 text-purple-500/80" />
                    </div>
                </div>

                {/* Main Data Panel */}
                <div className="bg-white border border-slate-200 rounded-lg flex flex-col min-h-[600px] overflow-hidden shadow-sm">
                    
                    {/* Toolbar */}
                    <div className="border-b border-slate-200 p-4 bg-slate-50 flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <div className="relative w-full md:w-64">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input 
                                    type="text" 
                                    placeholder="Search business or phone..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="w-full bg-white border border-slate-300 text-sm text-slate-800 rounded px-9 py-1.5 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <select 
                                className="bg-white border border-slate-300 text-slate-700 text-sm rounded px-3 py-1.5 outline-none w-full md:w-40 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                value={locationFilter}
                                onChange={e => setLocationFilter(e.target.value)}
                            >
                                <option value="All">All Locations</option>
                                {locations.map(loc => <option key={loc} value={loc}>{loc}</option>)}
                            </select>

                            <select 
                                className="bg-white border border-slate-300 text-slate-700 text-sm rounded px-3 py-1.5 outline-none w-full md:w-40 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                value={statusFilter}
                                onChange={e => setStatusFilter(e.target.value)}
                            >
                                <option value="All">All Statuses</option>
                                <option value="Assigned">Assigned Only</option>
                                <option value="Unassigned">Unassigned Only</option>
                            </select>
                        </div>
                    </div>

                    {/* Data Table */}
                    <div className="flex-1 overflow-x-auto">
                        {loading ? (
                            <div className="flex items-center justify-center h-full min-h-[400px]">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                            </div>
                        ) : filteredLeads.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-slate-500">
                                <Database className="w-10 h-10 mb-3 opacity-20" />
                                <p>No data matching current filters.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
                                <thead className="bg-slate-100 text-slate-600 sticky top-0 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider border-r border-slate-200/60 w-[300px]">Company Profile</th>
                                        <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider border-r border-slate-200/60">Contact Insights</th>
                                        <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider border-r border-slate-200/60">Location</th>
                                        <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider w-[240px]">Agent Allocation</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {filteredLeads.map(lead => {
                                        const isAssigned = !!lead.assignedAgentId;
                                        
                                        // Smart matching agents
                                        const availableAgents = agents.filter(a => 
                                            !a.branch || !lead.location || 
                                            lead.location.toLowerCase().includes(a.branch.toLowerCase()) || 
                                            a.branch.toLowerCase().includes(lead.location.toLowerCase())
                                        );
                                        const agentsList = availableAgents.length > 0 ? availableAgents : agents;

                                        // Extract Google Data
                                        const types = lead.parsedRaw?.types || [];
                                        const typeLabel = types.length > 0 ? types[0].replace(/_/g, ' ') : lead.company;
                                        const googleData = lead.parsedRaw?.fullGoogleData;
                                        const reviews = googleData?.user_ratings_total || 0;

                                        return (
                                            <tr key={lead.id} className={`hover:bg-slate-50 transition-colors ${isAssigned ? 'bg-slate-100/50' : 'bg-white'}`}>
                                                {/* Profile Col */}
                                                <td className="px-4 py-3 border-r border-slate-200/60">
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-slate-800 text-[13px] truncate" title={lead.name}>{lead.name}</span>
                                                        <div className="flex items-center gap-2 mt-1.5">
                                                            <span className="text-[10px] uppercase font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">{typeLabel}</span>
                                                            {lead.rating && (
                                                                <div className="flex items-center gap-1 text-[11px] text-amber-400 font-medium">
                                                                    <Star className="w-3 h-3 fill-amber-400" />
                                                                    <span>{lead.rating} ({reviews})</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Contact Col */}
                                                <td className="px-4 py-3 border-r border-slate-200/60">
                                                    <div className="flex flex-col gap-1.5">
                                                        {lead.phone ? (
                                                            <div className="flex items-center gap-1.5 text-slate-700 text-xs">
                                                                <Phone className="w-3 h-3 text-emerald-600" />
                                                                <span className="font-mono">{lead.phone}</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-400 text-xs italic">No phone</span>
                                                        )}
                                                        {lead.website || googleData?.website ? (
                                                            <div className="flex items-center gap-1.5 text-slate-700 text-xs max-w-[180px]">
                                                                <Globe className="w-3 h-3 text-blue-600" />
                                                                <a href={lead.website || googleData?.website} target="_blank" className="truncate hover:text-blue-600 hover:underline">{lead.website || googleData?.website}</a>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </td>

                                                {/* Location Col */}
                                                <td className="px-4 py-3 border-r border-slate-200/60">
                                                    <div className="flex flex-col gap-1">
                                                        <span className="text-slate-800 text-xs font-medium">{lead.location}</span>
                                                        <span className="text-slate-500 text-[11px] truncate max-w-[200px]" title={googleData?.formatted_address || lead.location}>{googleData?.formatted_address || lead.location}</span>
                                                    </div>
                                                </td>

                                                {/* Agent Allocation Col */}
                                                <td className="px-4 py-2.5">
                                                    <div className={`flex items-center bg-white border rounded py-1 px-2 ${isAssigned ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300'}`}>
                                                        {isAssigned ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600 mr-2 flex-shrink-0" /> : <div className="w-3.5 h-3.5 mr-2 rounded-full border border-dashed border-slate-400" />}
                                                        <select 
                                                            className={`bg-transparent text-xs w-full py-1 outline-none cursor-pointer appearance-none ${isAssigned ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}
                                                            value={lead.assignedAgentId || ""}
                                                            onChange={e => handleAssign(lead.id, e.target.value ? Number(e.target.value) : null)}
                                                        >
                                                            <option value="" className="text-slate-500">Unassigned</option>
                                                            {agentsList.map(agent => (
                                                                <option key={agent.id} value={agent.id} className="text-slate-800">
                                                                    {agent.name} ({agent.branch})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
