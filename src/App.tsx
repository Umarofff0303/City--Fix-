import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  MapPin, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  LogOut, 
  Plus, 
  X,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Lightbulb,
  ShieldCheck,
  ChevronRight,
  Info,
  Menu,
  User as UserIcon
} from 'lucide-react';
import { 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  doc, 
  setDoc, 
  getDoc,
  Timestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface Report {
  id: string;
  userId: string;
  userName: string;
  imageUrl: string;
  category: 'pothole' | 'trash' | 'light' | 'other';
  description: string;
  location: { lat: number; lng: number };
  status: 'pending' | 'in-progress' | 'fixed';
  createdAt: any;
}

interface AnalysisResult {
  category: Report['category'];
  description: string;
}

// --- Groq Vision Service ---
const groqApiKey = (import.meta.env.VITE_GROQ_API_KEY as string | undefined)?.trim();
const groqModel = (import.meta.env.VITE_GROQ_VISION_MODEL as string | undefined) || "meta-llama/llama-4-scout-17b-16e-instruct";

// Compress image to max 512px width/height, quality 0.7 JPEG for Groq API
async function compressImage(base64: string, maxSize = 512, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width;
      let h = img.height;
      if (w > maxSize || h > maxSize) {
        if (w > h) { h = Math.round((h * maxSize) / w); w = maxSize; }
        else { w = Math.round((w * maxSize) / h); h = maxSize; }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = base64;
  });
}

async function analyzeImage(base64Image: string): Promise<AnalysisResult> {
  try {
    if (!groqApiKey) {
      return {
        category: 'other',
        description: "VITE_GROQ_API_KEY topilmadi. `.env.local` faylga kalitni qo'shing."
      };
    }

    // Compress image before sending
    const compressed = await compressImage(base64Image);
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqApiKey}`
      },
      body: JSON.stringify({
        model: groqModel,
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_completion_tokens: 250,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Rasmni tahlil qiling va faqat JSON qaytaring: {\"category\":\"pothole|trash|light|other\",\"description\":\"uzbek tilida 1-2 gap aniq tavsif\"}. Agar muammo noaniq bo'lsa category=other."
              },
              {
                type: "image_url",
                image_url: {
                  url: compressed
                }
              }
            ]
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API xatosi: ${response.status}`);
    }

    const data = await response.json() as {
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };

    const rawText = data.choices?.[0]?.message?.content?.trim() || '';
    const jsonText = rawText.match(/\{[\s\S]*\}/)?.[0] || rawText;
    const parsed = JSON.parse(jsonText) as Partial<AnalysisResult>;
    const category = parsed.category === 'pothole' || parsed.category === 'trash' || parsed.category === 'light' || parsed.category === 'other'
      ? parsed.category
      : 'other';

    const description = (parsed.description || '').trim() || "Rasmda muammo aniqlangan, iltimos qo'shimcha tafsilot kiriting.";
    return { category, description };
  } catch (error) {
    console.error("Groq analysis error:", error);
    const msg = error instanceof Error ? error.message : String(error);
    return {
      category: 'other',
      description: `Rasm tahlili xatoligi: ${msg}. Muammoni qo'lda kiriting.`
    };
  }
}

// --- UI Components ---

const Navbar = ({ user, onLogout }: { user: User | null, onLogout: () => void }) => (
  <nav className="fixed top-0 left-0 right-0 bg-white border-b border-slate-200 z-50">
    <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gov-blue rounded-lg flex items-center justify-center text-white shadow-sm">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="hidden sm:block">
          <h1 className="text-lg font-bold text-gov-blue leading-tight uppercase tracking-tight">City-Fix Portal</h1>
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest">O'zbekiston Respublikasi</p>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900">{user.displayName}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Foydalanuvchi</p>
            </div>
            <button 
              onClick={onLogout}
              className="p-2 text-slate-400 hover:text-uz-red hover:bg-red-50 rounded-lg transition-all"
              title="Chiqish"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">Davlat xizmatlari portali</span>
          </div>
        )}
      </div>
    </div>
  </nav>
);

const Hero = ({ onLogin, authPending }: { onLogin: () => void; authPending: boolean }) => (
  <div className="relative pt-32 pb-20 px-4 overflow-hidden">
    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-10 opacity-5">
      <div className="absolute inset-0 bg-[radial-gradient(#003366_1px,transparent_1px)] [background-size:20px_20px]" />
    </div>
    
    <div className="max-w-4xl mx-auto text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-uz-blue/10 text-uz-blue text-xs font-bold uppercase tracking-wider mb-6">
          <Info className="w-3 h-3" />
          Rasmiy platforma
        </span>
        <h2 className="text-4xl sm:text-6xl font-bold text-gov-blue mb-6 tracking-tight">
          Shahrimiz obodonchiligi <br /> <span className="text-uz-blue">sizning qo'lingizda</span>
        </h2>
        <p className="text-lg text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
          Yo'llardagi chuqurlar, chiqindilar va boshqa muammolar haqida xabar bering. 
          Bizning tizim avtomatik ravishda mas'ul tashkilotlarga yo'naltiradi.
        </p>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button 
            onClick={onLogin}
            disabled={authPending}
            className="gov-button-primary w-full sm:w-auto flex items-center justify-center gap-3 shadow-lg shadow-gov-blue/20 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <UserIcon className="w-5 h-5" />
            {authPending ? 'Kirilmoqda...' : 'Tizimga kirish'}
          </button>
          <a href="#how-it-works" className="text-slate-500 font-medium hover:text-gov-blue transition-colors flex items-center gap-1">
            Qanday ishlaydi? <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </motion.div>
    </div>
  </div>
);

const Stats = () => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto px-4 mb-20">
    {[
      { label: 'Yuborilgan xabarlar', value: '1,240+', icon: Send, color: 'text-uz-blue' },
      { label: 'Bajarilgan ishlar', value: '850+', icon: CheckCircle2, color: 'text-uz-green' },
      { label: 'Jarayondagi ishlar', value: '120+', icon: Clock, color: 'text-amber-500' },
      { label: 'Faol foydalanuvchilar', value: '3,500+', icon: UserIcon, color: 'text-gov-blue' },
    ].map((stat, i) => (
      <motion.div 
        key={i}
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: i * 0.1 }}
        className="gov-card p-6 text-center"
      >
        <stat.icon className={`w-6 h-6 mx-auto mb-3 ${stat.color}`} />
        <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{stat.label}</p>
      </motion.div>
    ))}
  </div>
);

const ReportCard = ({ report }: { report: Report }) => {
  const statusConfig = {
    pending: { label: 'Kutilmoqda', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock },
    'in-progress': { label: 'Jarayonda', color: 'bg-uz-blue/5 text-uz-blue border-uz-blue/20', icon: Loader2 },
    fixed: { label: 'Bajarildi', color: 'bg-uz-green/5 text-uz-green border-uz-green/20', icon: CheckCircle2 }
  };

  const categoryLabels = {
    pothole: 'Yo\'l chuquri',
    trash: 'Chiqindi to\'plami',
    light: 'Singan chiroq',
    other: 'Boshqa muammo'
  };

  const config = statusConfig[report.status];

  return (
    <motion.div 
      layout
      className="gov-card group"
    >
      <div className="aspect-[16/10] relative overflow-hidden bg-slate-100">
        <img 
          src={report.imageUrl} 
          alt={report.category} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-3 left-3">
          <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 border backdrop-blur-md ${config.color}`}>
            <config.icon className={`w-3 h-3 ${report.status === 'in-progress' ? 'animate-spin' : ''}`} />
            {config.label}
          </span>
        </div>
      </div>
      <div className="p-5">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Kategoriya</p>
            <h3 className="font-bold text-slate-900">{categoryLabels[report.category]}</h3>
          </div>
          <div className="p-2 bg-slate-50 rounded-lg text-slate-400">
            {report.category === 'pothole' ? <AlertCircle className="w-4 h-4" /> : 
             report.category === 'trash' ? <Trash2 className="w-4 h-4" /> : 
             report.category === 'light' ? <Lightbulb className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
          </div>
        </div>
        <p className="text-sm text-slate-600 line-clamp-2 mb-5 min-h-[2.5rem]">
          {report.description || "Tavsif berilmagan."}
        </p>
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-slate-400">
            <MapPin className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Toshkent, UZ</span>
          </div>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            {report.createdAt?.toDate().toLocaleDateString('uz-UZ')}
          </span>
        </div>
      </div>
    </motion.div>
  );
};

const HowItWorks = () => (
  <section id="how-it-works" className="py-24 bg-white border-y border-slate-100">
    <div className="max-w-6xl mx-auto px-4">
      <div className="text-center mb-16">
        <h2 className="text-3xl font-bold text-gov-blue tracking-tight mb-4">Platforma qanday ishlaydi?</h2>
        <p className="text-slate-500 max-w-2xl mx-auto">To'rt oddiy qadamda shahrimizni birgalikda obod qilamiz.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {[
          { 
            step: '01', 
            title: 'Tizimga kirish', 
            desc: 'Google hisobingiz orqali xavfsiz tizimga kiring.', 
            icon: UserIcon,
            color: 'bg-uz-blue/10 text-uz-blue'
          },
          { 
            step: '02', 
            title: 'Rasmga olish', 
            desc: 'Muammoni (chuqur, chiqindi va h.k.) rasmga tushiring.', 
            icon: Camera,
            color: 'bg-uz-red/10 text-uz-red'
          },
          { 
            step: '03', 
            title: 'AI Tahlili', 
            desc: 'Sun\'iy intellekt muammoni avtomatik aniqlaydi.', 
            icon: Loader2,
            color: 'bg-uz-green/10 text-uz-green'
          },
          { 
            step: '04', 
            title: 'Natijani kutish', 
            desc: 'Mas\'ullar muammoni bartaraf etishini kuzating.', 
            icon: CheckCircle2,
            color: 'bg-gov-blue/10 text-gov-blue'
          }
        ].map((item, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="relative p-8 rounded-2xl border border-slate-100 hover:border-uz-blue/20 hover:shadow-xl hover:shadow-uz-blue/5 transition-all group"
          >
            <span className="absolute -top-4 left-8 text-4xl font-black text-slate-100 group-hover:text-uz-blue/10 transition-colors">
              {item.step}
            </span>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-6 ${item.color}`}>
              <item.icon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-3">{item.title}</h3>
            <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthPending, setIsAuthPending] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  
  // New Report Form State
  const [image, setImage] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [detectedCategory, setDetectedCategory] = useState<Report['category']>('other');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auth strategy:
  // - iOS Safari: redirect is more reliable
  // - others: try popup first, fallback to redirect if popup is blocked
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|EdgiOS|FxiOS/i.test(ua);
  const shouldUseRedirectFirst = isIOS && isSafari;

  useEffect(() => {
    // Handle redirect result on app load (for iOS/mobile)
    getRedirectResult(auth).catch((err) => {
      console.error('Redirect result error:', err);
    });

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      try {
        if (u) {
          setUser(u);
          try {
            const userRef = doc(db, 'users', u.uid);
            const userSnap = await getDoc(userRef);
            if (!userSnap.exists()) {
              await setDoc(userRef, {
                uid: u.uid,
                email: u.email,
                displayName: u.displayName,
                role: 'user'
              });
            }
          } catch (firestoreErr) {
            // Firestore xatolik bersa ham foydalanuvchi sahifaga kirsin
            console.warn('Firestore user doc error:', firestoreErr);
          }
        } else {
          setUser(null);
        }
      } finally {
        // MUHIM: har qanday holatda loading to'xtatilsin
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Report));
      setReports(docs);
    });
    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    if (isAuthPending) return;
    setIsAuthPending(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      if (shouldUseRedirectFirst) {
        await signInWithRedirect(auth, provider);
      } else {
        await signInWithPopup(auth, provider);
      }
    } catch (error: any) {
      const code = error?.code as string | undefined;

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          console.error('Redirect fallback error:', redirectError);
        }
      }

      if (error.code === 'auth/popup-closed-by-user') {
        // User closed the popup, no need to log as an error
        setIsAuthPending(false);
        return;
      }
      console.error("Login error:", error);
      setIsAuthPending(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setImage(base64);
        setAnalyzing(true);
        const analysis = await analyzeImage(base64);
        setDetectedCategory(analysis.category);
        setDescription(analysis.description);
        setAnalyzing(false);

        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition((pos) => {
            setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }, () => {
            // Fallback or error handling
            setLocation({ lat: 41.2995, lng: 69.2401 }); // Default to Tashkent
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!user || !image || !location) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'reports'), {
        userId: user.uid,
        userName: user.displayName || 'Anonim',
        imageUrl: image,
        category: detectedCategory,
        description,
        location,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setIsAdding(false);
      setImage(null);
      setDescription('');
      setLocation(null);
    } catch (error) {
      console.error("Submit error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-gov-blue" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar user={user} onLogout={handleLogout} />

      {!user ? (
        <>
          <Hero onLogin={handleLogin} authPending={isAuthPending} />
          <Stats />
          <HowItWorks />
          <footer className="py-12 border-t border-slate-200 text-center">
            <p className="text-xs text-slate-400 uppercase font-bold tracking-widest">
              &copy; 2026 City-Fix Portal. Barcha huquqlar himoyalangan.
            </p>
          </footer>
        </>
      ) : (
        <main className="max-w-6xl mx-auto px-4 pt-24 pb-32">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-3xl font-bold text-gov-blue tracking-tight mb-2">Mening murojaatlarim</h2>
              <p className="text-slate-500 font-medium">Siz tomondan yuborilgan barcha xabarlar va ularning holati.</p>
            </div>
            <button 
              onClick={() => setIsAdding(true)}
              className="gov-button-primary flex items-center justify-center gap-2 shadow-lg shadow-gov-blue/10"
            >
              <Plus className="w-5 h-5" />
              Yangi murojaat
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="gov-card py-24 text-center border-dashed">
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-300">
                <ImageIcon className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Hozircha murojaatlar yo'q</h3>
              <p className="text-slate-500 mb-8 max-w-xs mx-auto">Shahrimizdagi muammolar haqida birinchi bo'lib xabar bering.</p>
              <button 
                onClick={() => setIsAdding(true)}
                className="text-uz-blue font-bold uppercase tracking-wider text-xs hover:underline"
              >
                Murojaat yuborishni boshlash
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {reports.map(report => (
                  <ReportCard key={report.id} report={report} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </main>
      )}

      {/* Add Report Modal */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAdding(false)}
              className="absolute inset-0 bg-gov-blue/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              className="relative w-full max-w-xl bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h3 className="text-2xl font-bold text-gov-blue tracking-tight">Yangi murojaat</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Ma'lumotlarni to'ldiring</p>
                  </div>
                  <button onClick={() => setIsAdding(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                </div>

                <div className="space-y-8">
                  {/* Image Upload Area */}
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className={`aspect-video rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative group ${image ? 'border-uz-blue' : 'border-slate-200 hover:border-uz-blue bg-slate-50'}`}
                  >
                    {image ? (
                      <>
                        <img src={image} className="w-full h-full object-cover" alt="Preview" />
                        <div className="absolute inset-0 bg-gov-blue/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                          <p className="text-white font-bold uppercase tracking-widest text-xs">Rasmni almashtirish</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4 text-slate-400 group-hover:text-uz-blue transition-colors">
                          <Camera className="w-8 h-8" />
                        </div>
                        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Rasm yuklash</p>
                        <p className="text-[10px] text-slate-400 mt-1">JPEG, PNG formatlari</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={handleImageUpload}
                    />
                  </div>

                  {/* Analysis & Category */}
                  <AnimatePresence mode="wait">
                    {analyzing ? (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center gap-3 text-uz-blue bg-uz-blue/5 p-4 rounded-xl border border-uz-blue/10"
                      >
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="text-xs font-bold uppercase tracking-wider">Sun'iy intellekt tahlil qilmoqda...</span>
                      </motion.div>
                    ) : image && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-uz-green shadow-sm">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Aniqlangan muammo</p>
                            <p className="text-sm font-bold text-slate-900">
                              {detectedCategory === 'pothole' ? 'Yo\'l chuquri' : 
                               detectedCategory === 'trash' ? 'Chiqindi to\'plami' : 
                               detectedCategory === 'light' ? 'Singan chiroq' : 'Boshqa muammo'}
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[10px] font-bold text-uz-blue uppercase tracking-widest hover:underline"
                        >
                          O'zgartirish
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Description Input */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Murojaat tavsifi</label>
                    <textarea 
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Muammo haqida qo'shimcha ma'lumot bering..."
                      className="gov-input min-h-[120px] resize-none"
                    />
                  </div>

                  {/* Location & Submit */}
                  <div className="flex flex-col gap-6">
                    <div className="flex items-center gap-2 text-slate-400">
                      <MapPin className="w-4 h-4 text-uz-blue" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">
                        {location ? "Joylashuv aniqlandi" : "Joylashuv aniqlanmoqda..."}
                      </span>
                    </div>

                    <button 
                      disabled={!image || isSubmitting || analyzing}
                      onClick={handleSubmit}
                      className="gov-button-primary w-full flex items-center justify-center gap-3 text-sm uppercase tracking-widest font-bold py-5"
                    >
                      {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                      Murojaatni yuborish
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
