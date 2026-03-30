"use client";

import { useEffect, useState, use } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Phone,
  Globe,
  Star,
  Clock,
  ExternalLink,
  ChevronDown,
  Loader2,
  CheckCircle,
  Image as ImageIcon,
  Building2,
  Shield,
} from "lucide-react";

interface Agent {
  id: number;
  name: string;
  tp: string;
  branch: string;
  agentCode: string;
}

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
  Business: "bg-slate-500/15 text-slate-500 border-slate-500/25"
};

const typeBadgeColor = (t: string) => TYPE_COLORS[t] || "bg-slate-100 text-slate-600 border-slate-200";

// Google maps API key for photos - must be public for client side rendering or proxy through api
const NEXT_PUBLIC_GOOGLE_PLACES_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY || "";

export default function LeadProfilePage(props: { params: Promise<{ placeId: string }> }) {
  const params = use(props.params);
  const router = useRouter();
  const placeId = params.placeId;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [data, setData] = useState<any>(null); // Google Places raw data
  const [dbData, setDbData] = useState<any>(null); // Local DB tracking data
  
  const [agents, setAgents] = useState<Agent[]>([]);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        // 1. Fetch Agents
        const agentsRes = await fetch("/api/agents");
        const agentsJson = await agentsRes.json();
        if (agentsJson.agents) setAgents(agentsJson.agents);

        // 2. Fetch Detailed Lead Info
        const detailsRes = await fetch(`/api/lead/details?placeId=${placeId}`);
        const detailsJson = await detailsRes.json();
        
        if (!detailsRes.ok) throw new Error(detailsJson.error || "Failed to load lead details");
        
        setData(detailsJson.googleData);
        setDbData(detailsJson.dbData);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    
    if (placeId) init();
  }, [placeId]);

  const handleAssign = async (agentIdStr: string) => {
    const assignedAgentId = agentIdStr ? parseInt(agentIdStr) : null;
    setAssigning(true);

    // We reconstruct a basic lead object that /api/assign expects
    const basicLead = {
      placeId: data.place_id,
      name: data.name,
      types: data.types || [],
      address: data.formatted_address,
      phone: data.formatted_phone_number,
      rating: data.rating ? String(data.rating) : "",
      mapsUrl: data.url,
      lat: data.geometry?.location?.lat,
      lng: data.geometry?.location?.lng,
    };

    try {
      const res = await fetch("/api/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // the assign endpoint also runs internal enrich if passed placeId, 
        // which will overwrite 'raw' properly in the DB.
        body: JSON.stringify({ lead: basicLead, assignedAgentId }),
      });
      const result = await res.json();
      
      if (result.success && result.dbLead) {
        setDbData({
           ...dbData,
           id: result.dbLead.id,
           assignedAgentId: result.dbLead.assignedAgentId
        });
      } else {
        alert("Failed to assign lead");
      }
    } catch (err) {
      console.error("Assign failed", err);
      alert("Error assigning lead");
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
         <div className="flex flex-col items-center">
            <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-4" />
            <p className="text-slate-600 font-medium">Loading comprehensive business data...</p>
         </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-red-100 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
             <span className="text-2xl font-bold">!</span>
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Error Loading Profile</h2>
          <p className="text-slate-600 mb-6">{error || "Business not found."}</p>
          <button 
             onClick={() => router.back()}
             className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-6 py-2.5 rounded-xl transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const isAssigned = dbData && !!dbData.assignedAgentId;

  // Format the business types
  const mainType = data.types && data.types.length > 0 
      ? data.types[0].replace(/_/g, ' ') 
      : "Business";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-20">
      
      {/* Top Header Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <button 
            onClick={() => router.back()}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-medium border border-transparent hover:border-slate-200 hover:bg-slate-50 px-3 py-1.5 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Search
          </button>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded flex items-center justify-center shrink-0">
              <Image src="/azLogo.png" alt="Allianz Logo" width={36} height={36} className="object-contain" />
            </div>
            <span className="font-bold text-blue-900 tracking-tight">Allianz Lanka</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 mt-8">
        
        {/* Header Hero Section */}
        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-200 mb-6 relative overflow-hidden">
           {/* Decorative background accent */}
           <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-bl-full -z-10 opacity-60"></div>

           <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              
              <div className="flex-1">
                 <div className="flex flex-wrap items-center gap-3 mb-3">
                   <span className={`text-xs px-2.5 py-1 rounded-full border font-bold uppercase tracking-wide ${typeBadgeColor(mainType)}`}>
                     {mainType}
                   </span>
                   {data.opening_hours && (
                     <span className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${data.opening_hours.open_now
                        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                        : "text-slate-600 bg-slate-100 border-slate-200"
                        }`}>
                        <Clock className="w-3.5 h-3.5" />
                        {data.opening_hours.open_now ? "OPEN NOW" : "CLOSED"}
                     </span>
                   )}
                 </div>
                 
                 <h1 className="text-3xl md:text-5xl font-bold text-slate-900 mb-3 tracking-tight">
                   {data.name}
                 </h1>
                 
                 <div className="flex flex-wrap items-center gap-4 text-slate-600 mt-4">
                    {data.rating && (
                      <div className="flex items-center gap-1.5 bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full border border-yellow-200 font-medium">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        {data.rating} <span className="opacity-70 font-normal">({data.user_ratings_total} reviews)</span>
                      </div>
                    )}
                    {data.price_level !== undefined && (
                      <span className="text-slate-500 font-medium bg-slate-100 px-3 py-1 rounded-full text-sm">
                        {Array(data.price_level + 1).join("$")}
                      </span>
                    )}
                 </div>
              </div>

              {/* Assignment Box */}
              <div className={`p-5 rounded-xl border min-w-[300px] shadow-sm flex flex-col ${isAssigned ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-300'}`}>
                 <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Agent Allocation</h3>
                 
                 <div className="relative">
                    {assigning ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-blue-600 bg-blue-50 px-4 py-3 rounded-lg border border-blue-200 h-12 w-full">
                        <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                      </div>
                    ) : (
                      <>
                        <select
                          className={`h-12 w-full text-sm font-medium rounded-lg border outline-none transition-colors cursor-pointer appearance-none pl-4 pr-10 focus:ring-2 focus:ring-blue-500 disabled:opacity-50 ${isAssigned 
                              ? "bg-white border-emerald-300 text-emerald-800 shadow-sm" 
                              : "bg-white border-slate-300 text-slate-800 hover:border-slate-400"
                          }`}
                          value={dbData?.assignedAgentId || ""}
                          onChange={(e) => handleAssign(e.target.value)}
                        >
                          <option value="">
                            {isAssigned ? "Unassign Agent" : "Select an Agent to Assign..."}
                          </option>
                          {agents.map((ag) => (
                            <option key={ag.id} value={ag.id}>
                              {ag.name} • {ag.branch} (ID: {ag.agentCode})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3.5 top-3.5 w-5 h-5 text-slate-400 pointer-events-none" />
                      </>
                    )}
                 </div>
                 {isAssigned && (
                   <div className="flex items-center gap-1.5 mt-3 text-sm text-emerald-600 font-medium px-1">
                      <CheckCircle className="w-4 h-4" /> Actively Managed
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-8">
           {data.formatted_phone_number && (
             <a href={`tel:${data.formatted_phone_number.replace(/\s+/g, '')}`} className="flex flex-col items-center justify-center p-6 bg-white border border-slate-200 rounded-2xl hover:border-blue-400 hover:shadow-md transition-all group">
               <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                 <Phone className="w-5 h-5 text-blue-600" />
               </div>
               <span className="font-bold text-slate-800">{data.formatted_phone_number}</span>
               <span className="text-xs text-slate-500 mt-1">Call Business</span>
             </a>
           )}
           {data.website && (
             <a href={data.website} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center p-6 bg-white border border-slate-200 rounded-2xl hover:border-indigo-400 hover:shadow-md transition-all group">
               <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                 <Globe className="w-5 h-5 text-indigo-600" />
               </div>
               <span className="font-bold text-slate-800 truncate w-full text-center px-4">{data.website.replace(/^https?:\/\/(www\.)?/, '')}</span>
               <span className="text-xs text-slate-500 mt-1">Visit Website</span>
             </a>
           )}
           {data.url && (
             <a href={data.url} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center p-6 bg-white border border-slate-200 rounded-2xl hover:border-emerald-400 hover:shadow-md transition-all group">
               <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                 <MapPin className="w-5 h-5 text-emerald-600" />
               </div>
               <span className="font-bold text-slate-800">Google Maps</span>
               <span className="text-xs text-slate-500 mt-1">Get Directions</span>
             </a>
           )}
           {/* Info Block instead of action if we need filler */}
           <div className="flex flex-col items-center justify-center p-6 bg-slate-800 rounded-2xl text-white shadow-lg">
               <div className="text-3xl font-black mb-1 text-blue-400">
                 {data.user_ratings_total ? data.user_ratings_total.toLocaleString() : "0"}
               </div>
               <span className="text-sm text-slate-300 font-medium">Total Online Reviews</span>
           </div>
        </div>

        {/* Detailed 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
           
           {/* Left Sidebar (Info & Hours) */}
           <div className="lg:col-span-1 space-y-6">
              
              {/* Address Component */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                 <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-4 border-b border-slate-100 pb-3">
                   <MapPin className="w-5 h-5 text-rose-500" /> Complete Address
                 </h3>
                 <p className="text-slate-600 leading-relaxed mb-4">
                   {data.formatted_address}
                 </p>
                 
                 {data.address_components && (
                   <div className="bg-slate-50 rounded-xl p-3 grid grid-cols-1 gap-2 text-sm">
                     {data.address_components.map((c: any, i: number) => (
                       <div key={i} className="flex justify-between border-b border-slate-200/60 pb-1 last:border-0 last:pb-0">
                         <span className="text-slate-500 capitalize">{c.types?.length ? c.types[0].replace(/_/g, ' ') : 'Area'}</span>
                         <span className="font-medium text-slate-800 text-right">{c.long_name}</span>
                       </div>
                     ))}
                   </div>
                 )}
                 {data.geometry?.location && (
                   <div className="mt-4 flex items-center justify-between text-xs font-mono text-slate-400 bg-slate-100 p-2 rounded">
                     <span>Lat: {data.geometry.location.lat.toFixed(6)}</span>
                     <span>Lng: {data.geometry.location.lng.toFixed(6)}</span>
                   </div>
                 )}
              </div>

              {/* Hours Component */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                 <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-4 border-b border-slate-100 pb-3">
                   <Clock className="w-5 h-5 text-emerald-500" /> Operation Hours
                 </h3>
                 
                 {data.opening_hours?.weekday_text ? (
                   <ul className="space-y-2">
                     {data.opening_hours.weekday_text.map((dayLine: string, i: number) => {
                       const [day, hours] = dayLine.split(": ");
                       const isToday = new Date().toLocaleDateString('en-US', { weekday: 'long' }) === day;
                       
                       return (
                         <li key={i} className={`flex justify-between text-sm py-1 border-b border-slate-100 last:border-0 ${isToday ? 'font-bold text-blue-600 bg-blue-50 -mx-2 px-2 rounded' : 'text-slate-600'}`}>
                           <span>{day}</span>
                           <span className={isToday ? 'text-blue-700' : 'text-slate-800 font-medium'}>{hours}</span>
                         </li>
                       );
                     })}
                   </ul>
                 ) : (
                   <p className="text-slate-500 italic text-sm">No specific operating hours provided by business.</p>
                 )}
              </div>

           </div>

           {/* Right Main Content (Photos & Reviews) */}
           <div className="lg:col-span-2 space-y-6">
             
              {/* Photo Gallery (Using Place Photos if API key is public, else placeholders/info) */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                 <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-4 pb-3">
                   <ImageIcon className="w-5 h-5 text-blue-500" /> Photo Gallery
                 </h3>
                 
                 {data.photos && data.photos.length > 0 ? (
                   <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {data.photos.slice(0, 6).map((photo: any, i: number) => (
                         // If we don't have NEXT_PUBLIC_..., we just display a placeholder UI block
                         NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ? (
                           <img 
                             key={i}
                             src={`https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photo_reference=${photo.photo_reference}&key=${NEXT_PUBLIC_GOOGLE_PLACES_API_KEY}`}
                             alt={`Photo of ${data.name}`}
                             className="w-full h-32 md:h-40 object-cover rounded-xl shadow-sm hover:shadow-md transition-shadow"
                             loading="lazy"
                           />
                         ) : (
                           <div key={i} className="w-full h-32 md:h-40 bg-slate-100 rounded-xl border border-slate-200 flex flex-col items-center justify-center text-slate-400">
                              <ImageIcon className="w-6 h-6 mb-2 opacity-50" />
                              <span className="text-[10px] uppercase font-semibold">Photo Ref</span>
                           </div>
                         )
                      ))}
                   </div>
                 ) : (
                   <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 text-center text-slate-500">
                      No photos uploaded for this location.
                   </div>
                 )}
                 {data.photos && !NEXT_PUBLIC_GOOGLE_PLACES_API_KEY && (
                    <p className="text-xs text-amber-600 mt-3 flex items-center gap-1">
                      * Add NEXT_PUBLIC_GOOGLE_PLACES_API_KEY to .env to render live photos securely on the client.
                    </p>
                 )}
              </div>

              {/* Reviews Section */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                 <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-6 border-b border-slate-100 pb-3">
                   <Star className="w-5 h-5 text-yellow-500" /> Featured Google Reviews
                 </h3>
                 
                 {data.reviews && data.reviews.length > 0 ? (
                   <div className="space-y-5">
                      {data.reviews.map((rev: any, i: number) => (
                        <div key={i} className="flex gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-white transition-colors">
                           <img src={rev.profile_photo_url} alt={rev.author_name} className="w-10 h-10 rounded-full bg-slate-200 flex-shrink-0" />
                           <div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mb-1">
                                 <a href={rev.author_url} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-800 hover:text-blue-600 hover:underline">
                                   {rev.author_name}
                                 </a>
                                 <div className="flex gap-0.5">
                                    {[...Array(5)].map((_, idx) => (
                                      <Star key={idx} className={`w-3.5 h-3.5 ${idx < rev.rating ? 'fill-yellow-400 text-yellow-400' : 'fill-slate-200 text-slate-200'}`} />
                                    ))}
                                 </div>
                                 <span className="text-xs text-slate-400">{rev.relative_time_description}</span>
                              </div>
                              <p className="text-slate-600 text-sm leading-relaxed mt-2 italic">
                                "{rev.text}"
                              </p>
                           </div>
                        </div>
                      ))}
                   </div>
                 ) : (
                   <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 text-center text-slate-500">
                      No reviews found for this location.
                   </div>
                 )}
              </div>

           </div>

        </div>

      </main>
    </div>
  );
}
