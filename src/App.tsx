import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Hammer, 
  HardHat, 
  Home, 
  ArrowRight, 
  CheckCircle2, 
  Users, 
  BarChart3, 
  LayoutDashboard,
  LogOut,
  ChevronRight,
  Phone,
  Mail,
  Clock,
  Plus,
  Search
} from 'lucide-react';
import { db, auth } from './firebase';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp, 
  getDocFromServer,
  doc
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { cn } from './lib/utils';
import { Lead } from './types';

import { generateAdCopy } from './services/geminiService';

// --- Validation Schema ---
const leadSchema = z.object({
  name: z.string().min(2, "Name is too short"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  projectType: z.enum(['Renovation', 'New Build', 'Repair', 'Other']),
  budgetRange: z.enum(['Under $50k', '$50k - $100k', '$100k+', 'Custom']),
  message: z.string().optional(),
});

type LeadFormData = z.infer<typeof leadSchema>;

// --- Components ---

const AdPreview = ({ platform, onAction }: { platform: 'FB' | 'IG' | 'TikTok', onAction: () => void }) => {
  const configs = {
    FB: { bg: 'bg-blue-600', label: 'Facebook Reels', icon: 'FB' },
    IG: { bg: 'bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500', label: 'Instagram', icon: 'IG' },
    TikTok: { bg: 'bg-black', label: 'TikTok', icon: 'TT' }
  };

  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className={cn("relative w-full aspect-[9/16] rounded-3xl overflow-hidden shadow-2xl border-4 border-white/10", configs[platform].bg)}
    >
      <div className="absolute inset-0 bg-black/20" />
      
      {/* Dynamic Content */}
      <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-brand-accent flex items-center justify-center text-black">
              <HardHat size={20} />
            </div>
            <div>
              <p className="font-bold text-sm">Elite Builders Co.</p>
              <p className="text-xs opacity-70">Sponsored</p>
            </div>
          </div>
          
          <h3 className="text-2xl font-black leading-tight uppercase italic">
            Dream Home? <br />
            <span className="text-brand-accent">We Build It.</span>
          </h3>
          
          <p className="text-sm opacity-90 line-clamp-2">
            Professional contractors for your next big project. Quality guaranteed.
          </p>
          
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={onAction}
            className="w-full py-4 bg-brand-primary text-white font-black uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 group"
          >
            Get Free Quote
            <ArrowRight className="group-hover:translate-x-1 transition-transform" />
          </motion.button>
        </motion.div>
      </div>

      {/* Floating Elements */}
      <motion.div 
        animate={{ 
          y: [0, -10, 0],
          rotate: [0, 5, 0]
        }}
        transition={{ duration: 4, repeat: Infinity }}
        className="absolute top-10 right-6 p-3 bg-brand-accent text-black rounded-full shadow-lg"
      >
        <Hammer size={24} />
      </motion.div>
    </motion.div>
  );
};

export default function App() {
  const [view, setView] = useState<'ad' | 'landing' | 'crm'>('ad');
  const [user, setUser] = useState<any>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [aiCopy, setAiCopy] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [aiPlatform, setAiPlatform] = useState<'Facebook' | 'Instagram' | 'TikTok'>('Instagram');

  const { register, handleSubmit, formState: { errors }, reset } = useForm<LeadFormData>({
    resolver: zodResolver(leadSchema)
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user && view === 'crm') {
      const q = query(collection(db, 'leads'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Lead));
        setLeads(data);
      }, (error) => {
        console.error("Firestore Error:", error);
      });
      return () => unsubscribe();
    }
  }, [user, view]);

  const testConnection = async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error: any) {
      if (error.message?.includes('the client is offline')) {
        console.error("Firebase connection failed. Check config.");
      }
    }
  };

  useEffect(() => {
    testConnection();
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      setView('crm');
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleGenerateCopy = async () => {
    setIsGenerating(true);
    try {
      const copy = await generateAdCopy(aiPlatform);
      setAiCopy(copy);
    } catch (error) {
      console.error("AI Generation failed:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const onSubmitLead = async (data: LeadFormData) => {
    try {
      await addDoc(collection(db, 'leads'), {
        ...data,
        status: 'New',
        createdAt: serverTimestamp(),
        source: 'Web Demo'
      });
      setSubmitted(true);
      reset();
      setTimeout(() => setSubmitted(false), 5000);
    } catch (error) {
      console.error("Error adding lead:", error);
    }
  };

  const filteredLeads = leads.filter(lead => 
    lead.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    lead.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="p-6 border-b border-white/10 flex justify-between items-center bg-zinc-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('ad')}>
          <div className="w-8 h-8 bg-brand-primary rounded flex items-center justify-center">
            <Hammer size={18} />
          </div>
          <span className="font-display font-black text-xl tracking-tighter uppercase">BuildFlow <span className="text-brand-primary">AI</span></span>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setView('ad')}
            className={cn("text-sm font-medium transition-colors", view === 'ad' ? "text-brand-primary" : "text-zinc-400 hover:text-white")}
          >
            Ads
          </button>
          <button 
            onClick={() => setView('landing')}
            className={cn("text-sm font-medium transition-colors", view === 'landing' ? "text-brand-primary" : "text-zinc-400 hover:text-white")}
          >
            Landing
          </button>
          {user ? (
            <button 
              onClick={() => setView('crm')}
              className={cn("text-sm font-medium transition-colors", view === 'crm' ? "text-brand-primary" : "text-zinc-400 hover:text-white")}
            >
              CRM
            </button>
          ) : (
            <button 
              onClick={handleLogin}
              className="px-4 py-2 bg-white text-black text-sm font-bold rounded-lg hover:bg-zinc-200 transition-colors"
            >
              Admin Login
            </button>
          )}
        </div>
      </nav>

      <main className="flex-1 overflow-x-hidden">
        <AnimatePresence mode="wait">
          {view === 'ad' && (
            <motion.section 
              key="ad-view"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="max-w-6xl mx-auto p-8 py-12"
            >
              <div className="text-center mb-16">
                <h1 className="text-5xl md:text-7xl mb-6">High-Impact <span className="text-brand-primary">Social Ads</span></h1>
                <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
                  Interactive, modern ad formats designed for maximum conversion on Reels, Stories, and TikTok.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <AdPreview platform="FB" onAction={() => setView('landing')} />
                <AdPreview platform="IG" onAction={() => setView('landing')} />
                <AdPreview platform="TikTok" onAction={() => setView('landing')} />
              </div>
            </motion.section>
          )}

          {view === 'landing' && (
            <motion.section 
              key="landing-view"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto p-8 py-20"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
                <div className="space-y-8">
                  <div className="inline-block px-4 py-1 bg-brand-primary/20 text-brand-primary rounded-full text-xs font-bold uppercase tracking-widest">
                    Free Consultation
                  </div>
                  <h2 className="text-6xl leading-tight">Build Your <span className="text-brand-accent italic">Legacy.</span></h2>
                  <p className="text-zinc-400 text-lg">
                    From custom renovations to new builds, we bring your vision to life with precision and passion.
                  </p>
                  <div className="space-y-4">
                    {[
                      "Licensed & Insured Professionals",
                      "Transparent Pricing & Timelines",
                      "Premium Quality Materials",
                      "5-Year Workmanship Warranty"
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <CheckCircle2 className="text-brand-accent" size={20} />
                        <span className="font-medium">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-zinc-900 p-8 rounded-3xl border border-white/10 shadow-2xl">
                  <h3 className="text-2xl mb-6">Get Started</h3>
                  {submitted ? (
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center py-12 space-y-4"
                    >
                      <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle2 size={32} />
                      </div>
                      <h4 className="text-xl font-bold">Request Received!</h4>
                      <p className="text-zinc-400">Our team will contact you within 24 hours.</p>
                      <button 
                        onClick={() => setSubmitted(false)}
                        className="text-brand-primary font-bold text-sm underline"
                      >
                        Send another request
                      </button>
                    </motion.div>
                  ) : (
                    <form onSubmit={handleSubmit(onSubmitLead)} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold uppercase text-zinc-500 mb-1">Full Name</label>
                        <input 
                          {...register('name')}
                          className="w-full bg-zinc-800 border-none rounded-xl p-4 focus:ring-2 focus:ring-brand-primary outline-none transition-all"
                          placeholder="John Doe"
                        />
                        {errors.name && <p className="text-brand-primary text-xs mt-1">{errors.name.message}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase text-zinc-500 mb-1">Email Address</label>
                        <input 
                          {...register('email')}
                          className="w-full bg-zinc-800 border-none rounded-xl p-4 focus:ring-2 focus:ring-brand-primary outline-none transition-all"
                          placeholder="john@example.com"
                        />
                        {errors.email && <p className="text-brand-primary text-xs mt-1">{errors.email.message}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase text-zinc-500 mb-1">Project Type</label>
                        <select 
                          {...register('projectType')}
                          className="w-full bg-zinc-800 border-none rounded-xl p-4 focus:ring-2 focus:ring-brand-primary outline-none transition-all appearance-none"
                        >
                          <option value="Renovation">Renovation</option>
                          <option value="New Build">New Build</option>
                          <option value="Repair">Repair</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase text-zinc-500 mb-1">Budget Range</label>
                        <select 
                          {...register('budgetRange')}
                          className="w-full bg-zinc-800 border-none rounded-xl p-4 focus:ring-2 focus:ring-brand-primary outline-none transition-all appearance-none"
                        >
                          <option value="Under $50k">Under $50k</option>
                          <option value="$50k - $100k">$50k - $100k</option>
                          <option value="$100k+">$100k+</option>
                          <option value="Custom">Custom</option>
                        </select>
                        {errors.budgetRange && <p className="text-brand-primary text-xs mt-1">{errors.budgetRange.message}</p>}
                      </div>
                      <button 
                        type="submit"
                        className="w-full py-4 bg-brand-primary text-white font-black uppercase tracking-widest rounded-xl hover:bg-red-600 transition-colors shadow-lg shadow-brand-primary/20"
                      >
                        Claim Free Quote
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </motion.section>
          )}

          {view === 'crm' && user && (
            <motion.section 
              key="crm-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8 space-y-12"
            >
              <div className="max-w-7xl mx-auto">
                {/* AI Copy Generator Section */}
                <div className="mb-12 bg-gradient-to-r from-brand-primary/10 to-brand-secondary/10 p-8 rounded-3xl border border-white/10">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h3 className="text-2xl flex items-center gap-2">
                        <span className="text-brand-primary">AI</span> Copy Lab
                      </h3>
                      <p className="text-zinc-400 text-sm">Generate high-converting ad copy for your next campaign.</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <select 
                        value={aiPlatform}
                        onChange={(e) => setAiPlatform(e.target.value as any)}
                        className="bg-zinc-900 border border-white/10 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-brand-primary outline-none text-white appearance-none cursor-pointer"
                      >
                        <option value="Facebook">Facebook</option>
                        <option value="Instagram">Instagram</option>
                        <option value="TikTok">TikTok</option>
                      </select>
                      <button 
                        onClick={handleGenerateCopy}
                        disabled={isGenerating}
                        className="px-6 py-3 bg-white text-black font-bold rounded-xl flex items-center gap-2 hover:bg-zinc-200 transition-all disabled:opacity-50"
                      >
                        {isGenerating ? "Generating..." : "Generate New Copy"}
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {aiCopy.length > 0 ? aiCopy.map((item, i) => (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        key={i} 
                        className="bg-zinc-900/50 p-6 rounded-2xl border border-white/5 space-y-4"
                      >
                        <div className="text-[10px] font-black uppercase tracking-widest text-brand-accent">{item.angle}</div>
                        <h4 className="font-display font-bold text-lg leading-tight">{item.headline}</h4>
                        <p className="text-sm text-zinc-400 leading-relaxed">{item.body}</p>
                        <div className="pt-4 border-t border-white/5">
                          <p className="text-[10px] uppercase text-zinc-500 font-bold mb-2">CTA</p>
                          <p className="text-sm font-bold text-brand-primary">{item.cta}</p>
                        </div>
                      </motion.div>
                    )) : (
                      <div className="col-span-3 py-12 text-center text-zinc-500 border-2 border-dashed border-white/5 rounded-2xl">
                        Click "Generate New Copy" to start your AI campaign.
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-end mb-8">
                  <div>
                    <h2 className="text-4xl mb-2">Lead <span className="text-brand-secondary">Dashboard</span></h2>
                    <p className="text-zinc-400">Manage your construction pipeline and grow your business.</p>
                  </div>
                  <div className="flex gap-4">
                    <div className="bg-zinc-900 p-4 rounded-2xl border border-white/5 flex items-center gap-4">
                      <div className="p-3 bg-brand-secondary/20 text-brand-secondary rounded-xl">
                        <Users size={24} />
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 uppercase font-bold">Total Leads</p>
                        <p className="text-2xl font-black">{leads.length}</p>
                      </div>
                    </div>
                    <div className="bg-zinc-900 p-4 rounded-2xl border border-white/5 flex items-center gap-4">
                      <div className="p-3 bg-brand-accent/20 text-brand-accent rounded-xl">
                        <BarChart3 size={24} />
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 uppercase font-bold">Conversion</p>
                        <p className="text-2xl font-black">12%</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mb-6 relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={20} />
                  <input 
                    type="text"
                    placeholder="Search leads by name or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-brand-primary outline-none transition-all text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="bg-zinc-900 rounded-3xl border border-white/10 overflow-hidden">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5">
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Name</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Project</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Budget</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Contact</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Status</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Date</th>
                        <th className="p-6 text-xs font-bold uppercase text-zinc-500">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeads.map((lead) => (
                        <tr key={lead.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                          <td className="p-6">
                            <p className="font-bold">{lead.name}</p>
                            <p className="text-xs text-zinc-500">{lead.source}</p>
                          </td>
                          <td className="p-6">
                            <span className="px-3 py-1 bg-zinc-800 rounded-full text-xs font-medium block w-max mb-2">
                              {lead.projectType}
                            </span>
                          </td>
                          <td className="p-6">
                            <span className="text-sm font-medium text-zinc-300">
                              {lead.budgetRange}
                            </span>
                          </td>
                          <td className="p-6">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2 text-xs text-zinc-400">
                                <Mail size={12} /> {lead.email}
                              </div>
                              {lead.phone && (
                                <div className="flex items-center gap-2 text-xs text-zinc-400">
                                  <Phone size={12} /> {lead.phone}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-6">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                              lead.status === 'New' ? "bg-brand-primary/20 text-brand-primary" :
                              lead.status === 'Contacted' ? "bg-brand-secondary/20 text-brand-secondary" :
                              "bg-green-500/20 text-green-500"
                            )}>
                              {lead.status}
                            </span>
                          </td>
                          <td className="p-6 text-sm text-zinc-500">
                            {lead.createdAt?.toDate ? lead.createdAt.toDate().toLocaleDateString() : 'Just now'}
                          </td>
                          <td className="p-6">
                            <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                              <ChevronRight size={20} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredLeads.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-20 text-center text-zinc-500">
                            {leads.length === 0 ? "No leads found. Start your campaign to see results!" : "No leads match your search."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="p-12 border-t border-white/10 bg-zinc-950">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="col-span-2 space-y-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-brand-primary rounded flex items-center justify-center">
                <Hammer size={18} />
              </div>
              <span className="font-display font-black text-xl tracking-tighter uppercase">BuildFlow <span className="text-brand-primary">AI</span></span>
            </div>
            <p className="text-zinc-500 max-w-sm">
              The ultimate marketing and sales platform for construction contractors. 
              Automate your lead generation and focus on what you do best—building.
            </p>
          </div>
          <div>
            <h4 className="font-bold mb-4 uppercase text-xs tracking-widest text-zinc-400">Platform</h4>
            <ul className="space-y-2 text-sm text-zinc-500">
              <li className="hover:text-white cursor-pointer">Ad Generator</li>
              <li className="hover:text-white cursor-pointer">Landing Pages</li>
              <li className="hover:text-white cursor-pointer">CRM Dashboard</li>
              <li className="hover:text-white cursor-pointer">AI Analytics</li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-4 uppercase text-xs tracking-widest text-zinc-400">Company</h4>
            <ul className="space-y-2 text-sm text-zinc-500">
              <li className="hover:text-white cursor-pointer">About Us</li>
              <li className="hover:text-white cursor-pointer">Success Stories</li>
              <li className="hover:text-white cursor-pointer">Privacy Policy</li>
              <li className="hover:text-white cursor-pointer">Terms of Service</li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-12 border-t border-white/5 flex justify-between items-center text-xs text-zinc-600">
          <p>© 2024 BuildFlow AI. All rights reserved.</p>
          <div className="flex gap-6">
            <span>Twitter</span>
            <span>Instagram</span>
            <span>LinkedIn</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
