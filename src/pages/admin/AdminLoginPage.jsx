import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Shield,
  AlertTriangle,
  Copy,
  Check,
  Store,
  Layers,
  Scissors,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../context';
import { ROUTES } from '../../constants/navigation';

const CURRENT_YEAR = new Date().getFullYear();
const SUPER_ADMIN_EMAIL = 'mustan5372@gmail.com';

export const AdminLoginPage = () => {
  const {
    isAuthenticated,
    loading,
    error,
    unauthorizedUser,
    signInWithGoogle,
    clearUnauthorizedUser,
  } = useAuth();

  const [signingIn, setSigningIn] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // If already authenticated and active, redirect to destination or dashboard
  const destination = location.state?.from?.pathname || ROUTES.ADMIN.DASHBOARD;
  if (isAuthenticated && !loading) {
    return <Navigate to={destination} replace />;
  }

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    const result = await signInWithGoogle();
    setSigningIn(false);

    if (result.success) {
      navigate(destination, { replace: true });
    }
  };

  const copyUidToClipboard = async () => {
    if (!unauthorizedUser?.uid) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(unauthorizedUser.uid);
      }
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      // Fallback: UID code element uses select-all for manual copy
    }
  };

  const isSuperAdminEmail =
    unauthorizedUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  return (
    <div className="min-h-screen bg-gradient-to-br from-chocolate-950 via-chocolate-900 to-maroon-950 text-ivory flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Background Radial Pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:28px_28px] opacity-10 pointer-events-none" />

      {/* Top Boutique Navigation Link */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-2 text-xs font-medium text-cream/70 hover:text-gold transition-colors"
        >
          <Store className="h-4 w-4 text-gold" />
          <span>Return to Boutique Website</span>
        </Link>

        <div className="flex items-center gap-2 text-[11px] text-gold-light/60 font-mono">
          <Shield className="h-3.5 w-3.5 text-gold" />
          <span>Atelier Security Guard • Production RBAC</span>
        </div>
      </header>

      {/* Main Authentication Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="max-w-md w-full bg-chocolate-900/90 backdrop-blur-md rounded-sm border-2 border-gold/40 shadow-2xl p-6 sm:p-8 space-y-6">
          {/* Atelier Brand Badge */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-maroon-950 border border-gold/40 text-gold shadow-xs mx-auto">
              <Shield className="h-7 w-7 text-gold" />
            </div>

            <div>
              <span className="text-[10px] uppercase font-semibold tracking-widest text-gold-light font-mono block">
                Atelier Operations Console
              </span>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl text-ivory tracking-tight mt-1">
                Administrator Sign In
              </h1>
              <p className="text-xs text-cream/70 mt-1.5 leading-relaxed">
                Tailoring Home & Fabric Home • Managerial access only.
              </p>
            </div>
          </div>

          {/* Case A: Unauthorized Account Message */}
          {unauthorizedUser ? (
            <div className="p-4 sm:p-5 rounded-sm bg-red-950/70 border border-red-500/50 space-y-4 text-left animate-fade-in">
              <div className="flex items-start gap-2.5 text-red-200">
                {unauthorizedUser.reason === 'inactive' ? (
                  <UserX className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="font-serif font-bold text-base text-red-200">
                    {unauthorizedUser.reason === 'inactive'
                      ? 'Administrator Inactive'
                      : 'Access Denied'}
                  </h3>
                  <p className="text-xs text-red-100 font-medium leading-relaxed mt-1">
                    {unauthorizedUser.reason === 'inactive'
                      ? 'Your administrator account is inactive. Please contact the Super Admin.'
                      : 'This Google account is not registered as an administrator. Please contact the Super Admin.'}
                  </p>
                </div>
              </div>

              {/* Verified Google Identity & Firebase UID Card (for unregistered accounts) */}
              <div className="bg-black/45 rounded-xs p-3.5 border border-gold/40 space-y-2.5">
                <div className="text-xs text-cream/85 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-gold-light/80 font-semibold block">
                    Google Account
                  </span>
                  <span className="font-mono text-ivory break-all block">
                    {unauthorizedUser.email}
                  </span>
                </div>

                {unauthorizedUser.reason !== 'inactive' && unauthorizedUser.uid && (
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <span className="text-[11px] uppercase tracking-wider text-gold-light/80 font-semibold block">
                      Firebase UID
                    </span>
                    <code className="text-xs font-mono text-gold-light bg-chocolate-950/90 px-2.5 py-2 rounded-xs border border-cream/15 break-all block select-all">
                      {unauthorizedUser.uid}
                    </code>
                    <button
                      type="button"
                      onClick={copyUidToClipboard}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-semibold bg-gold hover:bg-gold-light text-chocolate-950 transition-colors cursor-pointer shadow-xs"
                    >
                      {copiedUid ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-800" />
                          <span>UID Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy UID</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Super Admin Bootstrap Guidance for mustan5372@gmail.com */}
              {isSuperAdminEmail && unauthorizedUser.reason !== 'inactive' ? (
                <div className="bg-black/40 rounded-xs p-3 border border-gold/30 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-gold-light">
                    <span>Super Admin Initial Bootstrap</span>
                    <span className="text-emerald-400 text-[9px] bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/40">
                      Authorized Master
                    </span>
                  </div>
                  <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-cream/75">
                    <li>Open <strong>Firebase Console &rarr; Firestore Database</strong> &rarr; <code>admins</code>.</li>
                    <li>Click <strong>Add document</strong> using the Firebase UID copied above as Document ID.</li>
                    <li>
                      Add <code>role: &quot;super_admin&quot;</code>, <code>active: true</code>, <code>email: &quot;{SUPER_ADMIN_EMAIL}&quot;</code>, and sign in again.
                    </li>
                  </ol>
                </div>
              ) : null}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={clearUnauthorizedUser}
                  className="w-full text-center py-2 px-3 text-xs font-medium rounded-xs bg-red-900/60 hover:bg-red-800 text-ivory border border-red-500/40 transition-colors cursor-pointer"
                >
                  Try Another Account
                </button>
              </div>
            </div>
          ) : (
            /* Case B: Standard Sign-In Button (Requirement 3: "Continue with Google") */
            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-xs bg-red-900/40 border border-red-500/50 text-xs text-red-200 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Official Google Sign-In Button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn || loading}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-sm bg-white hover:bg-stone-100 text-chocolate-950 font-semibold text-sm shadow-md transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group border border-gold/30 hover:border-gold"
              >
                {signingIn || loading ? (
                  <div className="h-5 w-5 border-2 border-chocolate-900 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="pt-2 text-center">
                <span className="text-[11px] text-cream/50 leading-relaxed block">
                  Public self-registration is closed. Only accounts registered in <code>/admins</code> by the Super Administrator can sign in.
                </span>
              </div>
            </div>
          )}

          {/* Security Policy Footnote */}
          <div className="pt-4 border-t border-chocolate-800 text-[11px] text-cream/60 space-y-2">
            <div className="flex items-center justify-between text-gold-light/80">
              <span className="flex items-center gap-1">
                <Scissors className="h-3 w-3 text-maroon-400" />
                <span>Tailoring Admin</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3 text-chocolate-400" />
                <span>Fabric Admin</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Shield className="h-3 w-3 text-gold" />
                <span>Super Admin</span>
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 max-w-7xl w-full mx-auto px-6 py-4 text-center text-xs text-cream/40">
        <p>© {CURRENT_YEAR} Tailoring Home & Fabric Home • Proprietary Atelier Console</p>
      </footer>
    </div>
  );
};

export default AdminLoginPage;
