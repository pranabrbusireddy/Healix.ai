import { useState } from 'react';
import { Mail, FileText, CheckCircle, User, MapPin, Lock, Phone } from 'lucide-react';

export default function StaffPortal({ patients }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    if (password === 'Jackfrost2408') {
      setIsAuthenticated(true);
      setError(false);
    } else {
      setError(true);
    }
  };

  const handleSendReport = () => {
    // Simulation of email sending
    alert("Full report has been compiled and emailed to pranabrbusireddy@gmail.com");
    const body = patients.map(p => 
      `Patient: ${p.firstName} ${p.lastName}\nLocation: ${p.location}\nEmail: ${p.email}\nPhone: ${p.phoneNumber}\nInsurance: ${p.insuranceProvider}\nReason: ${p.reasonForCall}\n\n`
    ).join('------------------\n');
    
    window.location.href = `mailto:pranabrbusireddy@gmail.com?subject=Daily Patient Intake Report&body=${encodeURIComponent(body)}`;
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-4">
        <div className="w-full max-w-md p-8 bg-zinc-900 rounded-3xl border border-white/10 shadow-2xl backdrop-blur-sm relative overflow-hidden">
             {/* Background Glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/10 rounded-full blur-[40px] pointer-events-none"></div>

            <div className="flex justify-center mb-6 relative z-10">
                <div className="p-5 bg-black rounded-full border border-white/10 shadow-inner">
                    <Lock className="w-8 h-8 text-teal-400" />
                </div>
            </div>
            
            <h2 className="text-3xl font-bold text-center text-white font-serif mb-2 relative z-10">
                Staff Access
            </h2>
            <p className="text-center text-slate-400 mb-8 text-sm relative z-10">
                This area is restricted to authorized dental staff. Please enter your security key.
            </p>
            
            <form onSubmit={handleLogin} className="space-y-4 relative z-10">
                <div className="relative">
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setError(false);
                        }}
                        placeholder="Enter Password"
                        className={`w-full p-4 bg-white/5 border ${error ? 'border-red-500/50 focus:border-red-500' : 'border-white/10 focus:border-teal-500/50'} rounded-xl text-white focus:outline-none focus:ring-1 ${error ? 'focus:ring-red-500/50' : 'focus:ring-teal-500/50'} transition-all placeholder:text-slate-600`}
                    />
                </div>
                
                {error && (
                    <div className="text-red-400 text-xs text-center bg-red-900/20 py-2 rounded-lg border border-red-900/30 animate-pulse">
                        Access Denied: Incorrect Password
                    </div>
                )}
                
                <button
                    type="submit"
                    className="w-full py-4 bg-teal-400 hover:bg-teal-300 text-black font-bold rounded-xl transition-all hover:shadow-[0_0_20px_rgba(45,212,191,0.3)] hover:-translate-y-0.5"
                >
                    Unlock Portal
                </button>
            </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-10 px-4 sm:px-6 lg:px-8">
      <div className="md:flex md:items-center md:justify-between mb-8">
        <div className="flex-1 min-w-0">
          <h2 className="text-3xl font-bold leading-7 text-white font-serif">
            Staff Portal
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Review collected patient information from AI agents.
          </p>
        </div>
        <div className="mt-4 flex md:mt-0 md:ml-4">
          <button
            onClick={handleSendReport}
            type="button"
            className="inline-flex items-center px-6 py-3 border border-transparent rounded-full shadow-lg text-sm font-bold text-black bg-teal-400 hover:bg-teal-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 focus:ring-offset-black transition-all"
          >
            <Mail className="-ml-1 mr-2 h-5 w-5" />
            Email Report
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {patients.length === 0 ? (
          <div className="p-16 text-center border border-dashed border-white/10 rounded-3xl bg-white/5">
            <FileText className="mx-auto h-12 w-12 text-slate-500 mb-4" />
            <p className="text-slate-300 text-lg">No patient records collected yet.</p>
            <p className="text-sm text-slate-500 mt-2">Start a Voice or Chat session to collect data.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {patients.map((patient) => (
              <li key={patient.id} className="col-span-1 bg-zinc-900 rounded-2xl border border-white/5 shadow-lg hover:border-teal-500/30 transition-all duration-300 group">
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0 h-10 w-10 rounded-full bg-teal-900/20 flex items-center justify-center border border-teal-500/20 group-hover:border-teal-500/50 transition-colors">
                            <User className="h-5 w-5 text-teal-400" />
                        </div>
                        <div>
                             <p className="text-sm font-medium text-white truncate">
                                {patient.firstName} {patient.lastName}
                            </p>
                            <p className="text-xs text-slate-400 flex items-center mt-0.5">
                                <MapPin className="w-3 h-3 mr-1" /> {patient.location}
                            </p>
                        </div>
                    </div>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full bg-green-900/30 text-green-400 border border-green-500/20`}>
                        {patient.status.toUpperCase()}
                    </span>
                  </div>
                  
                  <div className="space-y-3">
                      <div className="flex items-center text-sm text-slate-300">
                        <Mail className="flex-shrink-0 mr-2 h-4 w-4 text-slate-500" />
                        <span className="truncate">{patient.email}</span>
                      </div>
                      <div className="flex items-center text-sm text-slate-300">
                        <Phone className="flex-shrink-0 mr-2 h-4 w-4 text-slate-500" />
                        <span className="truncate">{patient.phoneNumber || 'N/A'}</span>
                      </div>
                      <div className="flex items-center text-sm text-slate-300">
                        <CheckCircle className="flex-shrink-0 mr-2 h-4 w-4 text-slate-500" />
                        <span className="truncate">{patient.insuranceProvider}</span>
                      </div>
                      <div className="pt-3 border-t border-white/5">
                          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Reason</p>
                          <p className="text-sm text-white font-medium">{patient.reasonForCall}</p>
                      </div>
                  </div>
                  
                  <div className="mt-4 pt-4 flex items-center justify-between border-t border-white/5">
                     <div className="text-xs text-slate-500">
                        {new Date(patient.timestamp).toLocaleDateString()}
                     </div>
                     <div className="text-xs text-slate-500">
                        {new Date(patient.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                     </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

