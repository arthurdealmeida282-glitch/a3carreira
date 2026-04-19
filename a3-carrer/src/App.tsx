import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trophy, Users, ArrowLeftRight, History, Target, LayoutDashboard, 
  Settings, LogOut, Plus, Search, Filter, TrendingUp,
  ChevronRight, Save as SaveIcon, Trash2, Download, Upload, AlertCircle,
  X, Star, Calendar, DollarSign
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, query, where, onSnapshot, addDoc, 
  deleteDoc, doc, orderBy 
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db, signIn, logout } from './lib/firebase';
import { Save, Player, Transfer, Season } from './types';
import { generateObjectives } from './services/geminiService';

// --- Components ---

const Navbar = ({ user, onLogout }: { user: User | null, onLogout: () => void }) => (
  <nav className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#050505] fixed top-0 w-full z-50">
    <div className="flex items-center gap-2">
      <div className="w-8 h-8 bg-[#ff4e00] rounded-lg flex items-center justify-center font-bold italic">A3</div>
      <span className="text-xl font-bold tracking-tight">Carrer</span>
    </div>
    
    <div className="flex items-center gap-4">
      {user ? (
        <div className="flex items-center gap-3">
          <img src={user.photoURL || ''} alt="" className="w-8 h-8 rounded-full border border-white/20" />
          <span className="hidden sm:inline text-sm font-medium">{user.displayName}</span>
          <button onClick={onLogout} className="p-2 hover:bg-white/5 rounded-lg text-white/60 hover:text-white transition-colors">
            <LogOut size={18} />
          </button>
        </div>
      ) : (
        <button onClick={signIn} className="px-4 py-2 bg-[#ff4e00] hover:bg-orange-600 rounded-lg font-medium transition-all flex items-center gap-2">
          Entrar com Google
        </button>
      )}
    </div>
  </nav>
);

const Sidebar = ({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (t: string) => void }) => {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'squad', label: 'Elenco', icon: Users },
    { id: 'transfers', label: 'Transferências', icon: ArrowLeftRight },
    { id: 'seasons', label: 'Temporadas', icon: History },
    { id: 'objectives', label: 'Objetivos IA', icon: Target },
    { id: 'settings', label: 'Carrer Saves', icon: Settings },
  ];

  return (
    <div className="hidden lg:flex flex-col w-64 border-r border-white/10 h-full fixed top-16 pt-6 left-0 bg-[#050505] overflow-y-auto">
      <div className="px-4 space-y-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
              activeTab === tab.id ? 'bg-[#ff4e00] text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <tab.icon size={20} />
            <span className="font-medium">{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saves, setSaves] = useState<Save[]>([]);
  const [activeSave, setActiveSave] = useState<Save | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [players, setPlayers] = useState<Player[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'saves'), where('userId', '==', user.uid));
    return onSnapshot(q, (snapshot) => {
      const s = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Save));
      setSaves(s);
      if (s.length > 0 && !activeSave) {
        setActiveSave(s[0]);
      }
    });
  }, [user]);

  useEffect(() => {
    if (!activeSave) return;
    const playersQ = query(collection(db, 'saves', activeSave.id, 'players'));
    const transfersQ = query(collection(db, 'saves', activeSave.id, 'transfers'), orderBy('date', 'desc'));
    const seasonsQ = query(collection(db, 'saves', activeSave.id, 'seasons'), orderBy('year', 'desc'));

    const unsubPlayers = onSnapshot(playersQ, (s) => setPlayers(s.docs.map(d => ({ id: d.id, ...d.data() } as Player))));
    const unsubTransfers = onSnapshot(transfersQ, (s) => setTransfers(s.docs.map(d => ({ id: d.id, ...d.data() } as Transfer))));
    const unsubSeasons = onSnapshot(seasonsQ, (s) => setSeasons(s.docs.map(d => ({ id: d.id, ...d.data() } as Season))));

    return () => { unsubPlayers(); unsubTransfers(); unsubSeasons(); };
  }, [activeSave]);

  const handleCreateSave = async (name: string, club: string) => {
    if (!user) return;
    await addDoc(collection(db, 'saves'), {
      name,
      club,
      activeSeason: '2025/26',
      budget: 0,
      userId: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  };

  const handleDeleteSave = async (id: string) => {
    const confirm1 = window.confirm("Você tem certeza que deseja excluir este save? Esta ação é irreversível.");
    if (!confirm1) return;
    const confirm2 = window.confirm("CONFIRMAÇÃO FINAL: Deseja mesmo apagar todos os jogadores e histórico deste save?");
    if (!confirm2) return;
    
    await deleteDoc(doc(db, 'saves', id));
    setActiveSave(null);
    setActiveTab('settings');
  };

  if (loading) return (
    <div className="h-screen bg-[#050505] flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-[#ff4e00] border-t-transparent rounded-full animate-spin"></div>
      <p className="text-white/40 font-mono text-sm uppercase tracking-widest">Iniciando Sistema A3</p>
    </div>
  );

  if (!user) {
    return (
      <div className="h-screen bg-[#050505] flex flex-col items-center justify-center p-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="w-20 h-20 bg-[#ff4e00] rounded-2xl flex items-center justify-center font-bold text-5xl italic mb-8 mx-auto shadow-[0_0_50px_rgba(255,78,0,0.3)]">A3</div>
          <h1 className="text-5xl font-bold mb-4 tracking-tight">Evolução do <span className="text-[#ff4e00]">Modo Carreira</span></h1>
          <p className="text-white/60 mb-10 max-w-lg mx-auto text-lg leading-relaxed">
            O marketplace profissional para gerenciar seu EA FC Career Mode. 
            Registros permanentes, evolução dinâmica e metas geradas por IA.
          </p>
          <button onClick={signIn} className="bg-[#ff4e00] hover:bg-orange-600 px-10 py-4 rounded-xl text-xl font-bold shadow-lg transition-all flex items-center gap-3 mx-auto active:scale-95">
            Entrar com Google <ChevronRight size={24} />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar user={user} onLogout={logout} />
      
      <div className="flex pt-16">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        
        <main className={`flex-1 min-h-[calc(100vh-64px)] p-6 transition-all ${activeTab !== 'settings' ? 'lg:ml-64' : 'lg:ml-64'}`}>
          {!activeSave && activeTab !== 'settings' ? (
            <div className="h-full flex flex-col items-center justify-center py-32">
              <SaveIcon size={80} className="text-white/10 mb-6" />
              <h2 className="text-3xl font-bold mb-3 tracking-tight">Nenhum save ativo</h2>
              <p className="text-white/40 mb-8 font-mono text-center max-w-sm">Você precisa selecionar ou criar um novo gerenciamento de carreira.</p>
              <button 
                onClick={() => setActiveTab('settings')}
                className="bg-[#ff4e00] px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all hover:scale-105 active:scale-95"
              >
                <Plus size={24} /> Criar Novo Ciclo
              </button>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto">
              <AnimatePresence mode="wait">
                {activeTab === 'dashboard' && <DashboardView key="dash" save={activeSave!} players={players} transfers={transfers} seasons={seasons} />}
                {activeTab === 'squad' && <SquadView key="squad" save={activeSave!} players={players} />}
                {activeTab === 'transfers' && <TransfersView key="transfers" save={activeSave!} transfers={transfers} />}
                {activeTab === 'seasons' && <SeasonsView key="seasons" save={activeSave!} seasons={seasons} />}
                {activeTab === 'objectives' && <ObjectivesView key="objs" save={activeSave!} />}
                {activeTab === 'settings' && <SettingsView key="config" saves={saves} activeSave={activeSave} onSelect={setActiveSave} onCreate={handleCreateSave} onDelete={handleDeleteSave} />}
              </AnimatePresence>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// --- Views Implementation ---

function DashboardView({ save, players, transfers, seasons }: { key?: string, save: Save, players: Player[], transfers: Transfer[], seasons: Season[] }) {
  const topPlayer = players.sort((a,b) => b.overall - a.overall)[0];
  
  const stats = [
    { label: 'Jogadores', value: players.length, icon: Users, color: 'text-blue-400' },
    { label: 'Orçamento', value: `€${(save.budget/1000000).toFixed(1)}M`, icon: DollarSign, color: 'text-green-400' },
    { label: 'Troféus', value: seasons.reduce((acc, s) => acc + s.trophies.length, 0), icon: Trophy, color: 'text-yellow-400' },
    { label: 'Temporada', value: save.activeSeason, icon: Calendar, color: 'text-purple-400' },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-8">
      <header>
        <h2 className="text-4xl font-bold tracking-tight mb-1">{save.club}</h2>
        <div className="flex items-center gap-3">
          <span className="bg-white/5 px-3 py-1 rounded text-xs font-mono text-[#ff4e00] font-bold">{save.name}</span>
          <span className="text-white/40 text-sm">{save.activeSeason}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <div key={i} className="bg-[#151619] p-6 rounded-2xl border border-white/5 flex items-center justify-between">
            <div>
              <p className="text-white/40 text-xs uppercase tracking-widest font-bold mb-2">{s.label}</p>
              <p className="text-3xl font-bold">{s.value}</p>
            </div>
            <div className={`w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center ${s.color}`}>
              <s.icon size={28} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-[#151619] p-8 rounded-3xl border border-white/5">
          <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
            <TrendingUp size={24} className="text-[#00FF00]" /> Evolução do Clube
          </h3>
          <div className="h-72 w-full bg-white/5 rounded-2xl flex items-end gap-3 p-6">
             {[65, 68, 70, 72, 75, 78, 82, 85].map((h, i) => (
               <div key={i} className="flex-1 group relative">
                 <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity font-mono text-xs bg-white/10 px-2 py-1 rounded">
                   {h}
                 </div>
                 <div 
                   className="w-full bg-[#ff4e00]/20 group-hover:bg-[#ff4e00]/40 rounded-t-lg transition-all" 
                   style={{ height: `${h}%` }}
                 ></div>
                 <div className="mt-4 text-center text-[10px] uppercase font-bold text-white/20">S0{i+1}</div>
               </div>
             ))}
          </div>
        </div>

        <div className="bg-[#151619] p-8 rounded-3xl border border-white/5 flex flex-col items-center text-center">
            <h3 className="text-xl font-bold mb-8 self-start">Destaque do Time</h3>
            {topPlayer ? (
              <div className="space-y-6">
                <div className="relative">
                  <div className="w-40 h-40 rounded-full border-4 border-dashed border-[#ff4e00]/20 flex items-center justify-center animate-[spin_20s_linear_infinite]"></div>
                  <div className="absolute inset-0 flex items-center justify-center font-bold text-6xl text-[#ff4e00]">{topPlayer.overall}</div>
                </div>
                <div>
                  <h4 className="text-2xl font-bold">{topPlayer.name}</h4>
                  <p className="text-[#00FF00] font-mono text-sm uppercase tracking-widest">{topPlayer.position}</p>
                </div>
                <div className="pt-6 border-t border-white/5 flex justify-center gap-8">
                  <div className="text-center">
                    <p className="text-[10px] uppercase text-white/40 mb-1">Potencial</p>
                    <p className="font-bold">{topPlayer.potential}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[10px] uppercase text-white/40 mb-1">Idade</p>
                    <p className="font-bold">{topPlayer.age}</p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-white/20 italic py-20">Nenhum jogador registrado</p>
            )}
        </div>
      </div>
    </motion.div>
  );
}

function SquadView({ save, players }: { key?: string, save: Save, players: Player[] }) {
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState('');
  
  const filteredPlayers = players.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    await addDoc(collection(db, 'saves', save.id, 'players'), {
      saveId: save.id,
      name: data.get('name'),
      age: parseInt(data.get('age') as string),
      position: data.get('pos'),
      overall: parseInt(data.get('ovr') as string),
      potential: parseInt(data.get('pot') as string),
      marketValue: parseFloat(data.get('val') as string) || 0,
      salary: parseFloat(data.get('sal') as string) || 0,
      nationality: data.get('nat'),
      preferredFoot: data.get('foot'),
      createdAt: new Date().toISOString()
    });
    setIsAdding(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-4xl font-bold tracking-tight">O Plantel</h2>
        <button onClick={() => setIsAdding(true)} className="bg-[#ff4e00] px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:scale-105 transition-transform active:scale-95">
          <Plus size={20} /> Adicionar Atleta
        </button>
      </header>

      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search size={20} className="absolute left-4 top-3.5 text-white/20" />
          <input 
            className="w-full bg-[#151619] border border-white/5 rounded-2xl py-3.5 pl-12 pr-4 outline-none focus:border-[#ff4e00] transition-colors"
            placeholder="Buscar por nome..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button className="bg-[#151619] px-6 py-3 rounded-2xl border border-white/5 hover:bg-white/5 transition-colors flex items-center gap-2">
          <Filter size={20} /> Filtros
        </button>
      </div>

      <div className="bg-[#151619] border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-white/5 uppercase text-[10px] font-bold tracking-widest text-white/30">
              <th className="p-6">Atleta</th>
              <th className="p-6">POS</th>
              <th className="p-6">OVR</th>
              <th className="p-6">POT</th>
              <th className="p-6">Idade</th>
              <th className="p-6">Mercado</th>
              <th className="p-6 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredPlayers.map(p => (
              <tr key={p.id} className="group hover:bg-white/[0.02] transition-colors">
                <td className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center font-mono font-bold text-[#ff4e00] group-hover:scale-110 transition-transform">
                      {p.name.slice(0, 1)}
                    </div>
                    <span className="font-bold text-lg">{p.name}</span>
                  </div>
                </td>
                <td className="p-6"><span className="bg-white/5 px-3 py-1 rounded text-xs font-mono font-bold">{p.position}</span></td>
                <td className="p-6 font-bold text-xl text-[#00FF00]">{p.overall}</td>
                <td className="p-6 text-white/40 font-mono">{p.potential}</td>
                <td className="p-6 text-white/60">{p.age}</td>
                <td className="p-6 font-mono text-white/40 italic">€{(p.marketValue/1000000).toFixed(1)}M</td>
                <td className="p-6 text-right">
                   <button 
                     onClick={async () => { if(window.confirm(`Excluir ${p.name}?`)) await deleteDoc(doc(db, 'saves', save.id, 'players', p.id)) }}
                     className="p-3 text-white/10 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                   >
                     <Trash2 size={20} />
                   </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-[#151619] w-full max-w-xl rounded-3xl border border-white/10 shadow-[0_0_80px_rgba(0,0,0,0.5)]">
              <div className="p-8 border-b border-white/5 flex items-center justify-between">
                <h3 className="text-2xl font-bold uppercase tracking-tight">Novo Contratado</h3>
                <button onClick={() => setIsAdding(false)}><X size={32} /></button>
              </div>
              <form onSubmit={handleCreate} className="p-8 grid grid-cols-2 gap-6">
                <div className="col-span-2">
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-widest block mb-1">Nome</label>
                  <input name="name" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none focus:border-[#ff4e00]" placeholder="Lionel Messi" />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-widest block mb-1">Posição</label>
                  <select name="pos" className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none appearance-none">
                    <option>GK</option><option>CB</option><option>RB</option><option>LB</option><option>CDM</option>
                    <option>CM</option><option>CAM</option><option>RW</option><option>LW</option><option>ST</option>
                  </select>
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-widest block mb-1">OVR</label>
                  <input name="ovr" type="number" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" min="1" max="99" />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-widest block mb-1">POT</label>
                  <input name="pot" type="number" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" min="1" max="99" />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-widest block mb-1">Idade</label>
                  <input name="age" type="number" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" />
                </div>
                <div className="col-span-2 pt-4 flex gap-4">
                   <button type="button" onClick={() => setIsAdding(false)} className="flex-1 py-4 font-bold border border-white/10 rounded-2xl hover:bg-white/5">Cancelar</button>
                   <button type="submit" className="flex-1 py-4 font-bold bg-[#ff4e00] rounded-2xl shadow-lg">Finalizar Cadastro</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function TransfersView({ save, transfers }: { key?: string, save: Save, transfers: Transfer[] }) {
  const [isAdding, setIsAdding] = useState(false);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    await addDoc(collection(db, 'saves', save.id, 'transfers'), {
      saveId: save.id,
      playerName: data.get('name'),
      type: data.get('type'),
      fromClub: data.get('from'),
      toClub: data.get('to'),
      value: parseFloat(data.get('val') as string) || 0,
      date: new Date().toISOString()
    });
    setIsAdding(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex items-center justify-between">
        <h2 className="text-4xl font-bold tracking-tight">Movimentações</h2>
        <button onClick={() => setIsAdding(true)} className="bg-white/10 hover:bg-[#ff4e00] px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all">
          <ArrowLeftRight size={20} /> Novo Registro
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {transfers.map(t => (
          <div key={t.id} className="bg-[#151619] p-8 rounded-3xl border border-white/5 hover:border-[#ff4e00]/30 transition-colors group">
             <div className="flex justify-between items-start mb-6">
                <div>
                  <h4 className="text-2xl font-bold mb-1">{t.playerName}</h4>
                  <span className={`text-[10px] uppercase font-bold tracking-widest px-2 py-1 rounded ${
                    t.type === 'In' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-500'
                  }`}>{t.type}</span>
                </div>
                <div className="text-right">
                   <p className="text-[10px] uppercase text-white/30 mb-1">Preço</p>
                   <p className="text-xl font-bold font-mono">€{(t.value/1000000).toFixed(1)}M</p>
                </div>
             </div>
             
             <div className="bg-white/5 p-4 rounded-2xl flex items-center justify-center gap-4 text-sm font-medium text-white/60 mb-6">
                <span>{t.fromClub}</span>
                <ChevronRight size={16} className="text-[#ff4e00]" />
                <span className="text-white">{t.toClub}</span>
             </div>

             <p className="text-[10px] uppercase text-white/20 font-bold tracking-widest text-right">
                {new Date(t.date).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}
             </p>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-6">
             <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-[#151619] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl">
               <div className="p-8 border-b border-white/5 flex items-center justify-between">
                 <h3 className="text-2xl font-bold uppercase tracking-widest">Registrar Pacto</h3>
                 <button onClick={() => setIsAdding(false)}><X size={32} /></button>
               </div>
               <form onSubmit={handleCreate} className="p-8 space-y-6">
                 <div>
                   <label className="text-[10px] uppercase font-bold font-mono text-white/30 block mb-2">Jogador</label>
                   <input name="name" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" placeholder="Ex: Jude Bellingham" />
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                   <div>
                     <label className="text-[10px] uppercase font-bold font-mono text-white/30 block mb-2">Modalidade</label>
                     <select name="type" className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none">
                       <option value="In">Compra</option><option value="Out">Venda</option><option value="Loan">Loan</option>
                     </select>
                   </div>
                   <div>
                     <label className="text-[10px] uppercase font-bold font-mono text-white/30 block mb-2">Valor (€)</label>
                     <input name="val" type="number" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" />
                   </div>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                   <div>
                     <label className="text-[10px] uppercase font-bold font-mono text-white/30 block mb-2">Vem de</label>
                     <input name="from" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" />
                   </div>
                   <div>
                     <label className="text-[10px] uppercase font-bold font-mono text-white/30 block mb-2">Vai para</label>
                     <input name="to" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" />
                   </div>
                 </div>
                 <button type="submit" className="w-full py-5 bg-[#ff4e00] rounded-2xl font-bold text-xl active:scale-95 transition-all">Arquivar Negócio</button>
               </form>
             </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SeasonsView({ save, seasons }: { key?: string, save: Save, seasons: Season[] }) {
  const [isAdding, setIsAdding] = useState(false);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    await addDoc(collection(db, 'saves', save.id, 'seasons'), {
      saveId: save.id,
      year: data.get('year'),
      league: data.get('league'),
      position: parseInt(data.get('pos') as string),
      trophies: (data.get('trophies') as string).split(',').filter(t => t.trim()),
      topScorer: data.get('scorer'),
      bestPlayer: data.get('mvp'),
      stats: {
        matches: parseInt(data.get('m') as string),
        goals: parseInt(data.get('g') as string),
        assists: parseInt(data.get('a') as string),
        cleanSheets: parseInt(data.get('cs') as string),
      }
    });
    setIsAdding(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex items-center justify-between">
        <h2 className="text-4xl font-bold tracking-tight">Almanaque</h2>
        <button onClick={() => setIsAdding(true)} className="bg-white/10 hover:bg-[#ff4e00] px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all">
          <History size={20} /> Encerrar Temporada
        </button>
      </header>

      <div className="space-y-6">
        {seasons.map(s => (
          <div key={s.id} className="bg-[#151619] p-8 rounded-3xl border border-white/5 flex flex-col xl:flex-row gap-8">
             <div className="xl:w-64 flex flex-col items-center justify-center border-b xl:border-b-0 xl:border-r border-white/5 pb-6 xl:pb-0 xl:pr-8">
                <span className="text-4xl font-bold text-[#ff4e00] font-mono tracking-tighter">{s.year}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/30 mt-2">{s.league}</span>
             </div>
             
             <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-8">
                <div className="space-y-1">
                   <p className="text-[10px] font-bold uppercase text-white/20 tracking-widest">Colocação</p>
                   <p className="text-3xl font-bold">{s.position}º</p>
                </div>
                <div className="space-y-1">
                   <p className="text-[10px] font-bold uppercase text-white/20 tracking-widest">MVP</p>
                   <p className="text-3xl font-bold text-[#00FF00]">{s.bestPlayer}</p>
                </div>
                <div className="col-span-2 space-y-2">
                   <p className="text-[10px] font-bold uppercase text-white/20 tracking-widest">Títulos Conquistados</p>
                   <div className="flex flex-wrap gap-2">
                     {s.trophies.map((t, idx) => (
                       <span key={idx} className="bg-white/5 border border-white/10 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2">
                          <Trophy size={14} className="text-yellow-500" /> {t}
                       </span>
                     ))}
                   </div>
                </div>
             </div>

             <div className="p-6 bg-white/5 rounded-2xl grid grid-cols-4 gap-4 xl:w-96">
                {[
                  { l: 'M', v: s.stats.matches },
                  { l: 'G', v: s.stats.goals },
                  { l: 'A', v: s.stats.assists },
                  { l: 'CS', v: s.stats.cleanSheets }
                ].map((stat, i) => (
                  <div key={i} className="text-center">
                    <p className="text-[8px] font-bold text-white/20 mb-1">{stat.l}</p>
                    <p className="font-mono font-bold text-lg">{stat.v}</p>
                  </div>
                ))}
             </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-6">
             <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-[#151619] w-full max-w-3xl rounded-3xl border border-white/10 shadow-2xl overflow-y-auto max-h-[90vh]">
                <div className="p-8 border-b border-white/5 flex items-center justify-between sticky top-0 bg-[#151619] z-10">
                   <h3 className="text-2xl font-bold uppercase tracking-tight">Livro de História</h3>
                   <button onClick={() => setIsAdding(false)}><X size={32} /></button>
                </div>
                <form onSubmit={handleCreate} className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-4 col-span-2">
                      <div className="grid grid-cols-2 gap-4">
                        <input name="year" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" placeholder="Ano (Ex: 2026/27)" />
                        <input name="league" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" placeholder="Liga (Ex: La Liga)" />
                      </div>
                   </div>
                   <div className="space-y-4">
                      <div><label className="text-[10px] font-bold text-white/20 uppercase tracking-widest block mb-1">Posição Final</label><input name="pos" type="number" required className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" /></div>
                      <div><label className="text-[10px] font-bold text-white/20 uppercase tracking-widest block mb-1">Melhor Jogador</label><input name="mvp" className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" /></div>
                   </div>
                   <div className="space-y-4">
                      <div><label className="text-[10px] font-bold text-white/20 uppercase tracking-widest block mb-1">Artilheiro</label><input name="scorer" className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" /></div>
                      <div><label className="text-[10px] font-bold text-white/20 uppercase tracking-widest block mb-1">Troféus (vírgula)</label><input name="trophies" className="w-full bg-white/5 border border-white/5 rounded-xl p-4 outline-none" placeholder="Liga, Copa..." /></div>
                   </div>
                   <div className="col-span-2 grid grid-cols-4 gap-4 bg-white/5 p-6 rounded-2xl">
                      <div><label className="text-[10px] uppercase text-white/30 text-center block">Jogos</label><input name="m" type="number" className="w-full bg-transparent text-center text-xl font-bold outline-none" /></div>
                      <div><label className="text-[10px] uppercase text-white/30 text-center block">Gols</label><input name="g" type="number" className="w-full bg-transparent text-center text-xl font-bold outline-none" /></div>
                      <div><label className="text-[10px] uppercase text-white/30 text-center block">Assts</label><input name="a" type="number" className="w-full bg-transparent text-center text-xl font-bold outline-none" /></div>
                      <div><label className="text-[10px] uppercase text-white/30 text-center block">CS</label><input name="cs" type="number" className="w-full bg-transparent text-center text-xl font-bold outline-none" /></div>
                   </div>
                   <button type="submit" className="col-span-2 py-5 bg-[#ff4e00] rounded-2xl font-bold text-xl active:scale-95 transition-all">Arquivar Temporada</button>
                </form>
             </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ObjectivesView({ save }: { key?: string, save: Save }) {
  const [objs, setObjs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    const result = await generateObjectives(save.club, 'Modo Carreira', save.activeSeason, save.budget);
    setObjs(result);
    setLoading(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
       <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-4xl font-bold tracking-tight mb-2">Quartel General</h2>
            <p className="text-white/40">Inteligência Artificial traçando o futuro da sua agremiação.</p>
          </div>
          <button 
            onClick={handleGenerate} 
            disabled={loading}
            className="flex items-center gap-3 bg-[#ff4e00] px-8 py-4 rounded-2xl font-bold text-lg hover:scale-105 transition-transform disabled:opacity-50"
          >
            {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <Target size={24} />}
            {loading ? 'Consultando IA...' : 'Gritar Metas'}
          </button>
       </header>

       <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {objs.length > 0 ? objs.map((o, idx) => (
            <div key={idx} className="bg-[#151619] p-8 rounded-3xl border-t-4 border-[#ff4e00] shadow-xl relative group">
               <div className="absolute -top-3 -right-3 w-10 h-10 bg-[#ff4e00] rounded-full flex items-center justify-center font-bold text-xs ring-4 ring-[#050505]">
                  {idx + 1}
               </div>
               <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ff4e00] mb-4 block">{o.type} Prazo</span>
               <h4 className="text-2xl font-bold mb-4 tracking-tight group-hover:text-[#ff4e00] transition-colors">{o.title}</h4>
               <p className="text-white/50 leading-relaxed text-sm">{o.description}</p>
            </div>
          )) : (
            <div className="col-span-full py-40 flex flex-col items-center justify-center border-4 border-dashed border-white/5 rounded-[40px] text-white/10 group">
               <Target size={80} className="mb-6 group-hover:scale-110 transition-transform text-[#ff4e00]/20" />
               <p className="text-2xl font-bold tracking-tight">O futuro ainda não está escrito</p>
               <p className="font-mono text-sm uppercase tracking-widest mt-2">Clique em gerar para obter diretrizes estratégicas</p>
            </div>
          )}
       </div>
    </motion.div>
  );
}

function SettingsView({ saves, activeSave, onSelect, onCreate, onDelete }: { 
  key?: string,
  saves: Save[], 
  activeSave: Save | null, 
  onSelect: (s: Save) => void,
  onCreate: (n: string, c: string) => void,
  onDelete: (id: string) => void
}) {
  const [name, setName] = useState('');
  const [club, setClub] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(name, club);
    setName(''); setClub('');
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-5xl mx-auto space-y-16 py-12">
      <section>
        <h3 className="text-2xl uppercase tracking-[0.3em] font-bold text-white/20 mb-8 border-b border-white/5 pb-4">Gerenciar Arquivos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {saves.map(s => (
            <div key={s.id} className={`group bg-[#151619] p-8 rounded-3xl border-2 transition-all flex items-center justify-between ${
              activeSave?.id === s.id ? 'border-[#ff4e00] shadow-[0_0_40px_rgba(255,78,0,0.1)]' : 'border-white/5 hover:border-white/20'
            }`}>
              <button onClick={() => onSelect(s)} className="text-left flex-1">
                <h4 className="text-2xl font-bold tracking-tighter mb-1">{s.name}</h4>
                <p className="text-white/40 font-mono text-xs uppercase tracking-widest">{s.club}</p>
              </button>
              <button 
                onClick={() => onDelete(s.id)}
                className="p-4 text-white/10 hover:text-red-500 hover:bg-red-500/10 rounded-2xl transition-all opacity-0 group-hover:opacity-100"
              >
                <Trash2 size={24} />
              </button>
            </div>
          ))}
          <div className="border-4 border-dashed border-white/5 rounded-3xl p-8 flex flex-col items-center justify-center text-white/10 grayscale hover:grayscale-0 transition-all">
             <SaveIcon size={40} className="mb-2" />
             <p className="text-sm uppercase font-bold tracking-widest">Slots Infinitos</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
        <section>
          <h3 className="text-2xl font-bold mb-8 flex items-center gap-3">
             <Plus className="text-[#ff4e00]" /> Novo Projeto
          </h3>
          <form onSubmit={submit} className="bg-[#151619] p-10 rounded-[40px] border border-white/5 space-y-8">
             <div className="space-y-4">
               <div>
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] block mb-2 font-mono">Identificador do Save</label>
                  <input value={name} onChange={e => setName(e.target.value)} required className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 px-6 outline-none focus:border-[#ff4e00] transition-colors" placeholder="Ex: Road to Glory" />
               </div>
               <div>
                  <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] block mb-2 font-mono">Nome da Instituição</label>
                  <input value={club} onChange={e => setClub(e.target.value)} required className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 px-6 outline-none focus:border-[#ff4e00] transition-colors" placeholder="Ex: Borussia Dortmund" />
               </div>
             </div>
             <button type="submit" className="w-full bg-[#ff4e00] py-6 rounded-3xl font-bold text-2xl shadow-xl hover:scale-[1.02] active:scale-95 transition-all">Iniciar Jornada</button>
          </form>
        </section>

        <section>
          <h3 className="text-2xl font-bold mb-8 flex items-center gap-3">
             <AlertCircle className="text-orange-500" /> Notas de Segurança
          </h3>
          <div className="bg-[#151619]/50 p-10 rounded-[40px] border border-white/5 space-y-6">
             <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center shrink-0">1</div>
                <p className="text-sm text-white/50 leading-relaxed"><span className="text-white font-bold">Persistência Real:</span> Todos os movimentos são gravados instantaneamente no banco de dados. Nunca use o botão de excluir por acidente.</p>
             </div>
             <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center shrink-0">2</div>
                <p className="text-sm text-white/50 leading-relaxed"><span className="text-white font-bold">Manifold:</span> Você pode alternar entre saves de diferentes clubes sem perda de dados. Cada progresso é isolado.</p>
             </div>
             <div className="flex gap-4 text-orange-400 bg-orange-500/10 p-6 rounded-3xl mt-8">
                <AlertCircle size={40} className="shrink-0" />
                <p className="text-xs italic leading-relaxed">A regra de ouro do sistema A3 Carrer: Nenhuma informação é apagada sozinha. O poder de manter seu legado vivo está em suas mãos.</p>
             </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
