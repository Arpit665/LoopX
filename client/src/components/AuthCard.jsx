import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertCircle } from 'lucide-react';
import { auth, db } from '../firebase';

export default function AuthCard() {
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('generator');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const displayName = name.trim() || email.split('@')[0];
        await updateProfile(cred.user, { displayName });
        await setDoc(doc(db, 'users', cred.user.uid), {
          name: displayName,
          email: cred.user.email,
          role,
          tokens: 0,
          createdAt: serverTimestamp(),
        });
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const userRef = doc(db, 'users', cred.user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            name: cred.user.displayName || email.split('@')[0],
            email: cred.user.email,
            role: 'generator',
            tokens: 0,
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      setError(err.message.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto rounded-2xl border border-emerald-700/70 bg-emerald-900/50 p-6 sm:p-8 shadow-xl">
      <div className="space-y-1 mb-6">
        <h1 className="text-2xl font-bold text-white">
          {mode === 'signup' ? 'Create your CircuLoop account' : 'Welcome back'}
        </h1>
        <p className="text-sm text-[#E2F7EC]">
          Step 1: Sign in with Firebase Auth to scan waste lots, match verified buyers, and earn tokens.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-emerald-950/70 border border-emerald-800 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setError('');
          }}
          className={`py-2 rounded-lg text-sm font-semibold transition ${
            mode === 'signup'
              ? 'bg-emerald-400 text-emerald-950'
              : 'text-[#E2F7EC] hover:text-white'
          }`}
        >
          Sign up
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`py-2 rounded-lg text-sm font-semibold transition ${
            mode === 'login'
              ? 'bg-emerald-400 text-emerald-950'
              : 'text-[#E2F7EC] hover:text-white'
          }`}
        >
          Log in
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <>
            <div>
              <label className="block text-sm text-[#E2F7EC] mb-1">Full name / Company</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Arpit Pandey"
                className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white placeholder-[#B7E4CC]/60 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label className="block text-sm text-[#E2F7EC] mb-1">Account role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="generator">Waste Generator (Factory / Campus / MSME)</option>
                <option value="buyer">Recycler / B2B Buyer</option>
              </select>
            </div>
          </>
        )}

        <div>
          <label className="block text-sm text-[#E2F7EC] mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white placeholder-[#B7E4CC]/60 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div>
          <label className="block text-sm text-[#E2F7EC] mb-1">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 6 characters"
            className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white placeholder-[#B7E4CC]/60 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold hover:bg-emerald-300 disabled:opacity-60 transition"
        >
          {loading
            ? 'Please wait…'
            : mode === 'signup'
            ? 'Create Account & Start Scanning'
            : 'Log In'}
        </button>
      </form>
    </div>
  );
}