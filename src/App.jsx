import React, { useState, useEffect, useMemo, lazy, Suspense, useRef } from 'react';
import {
  Play, Download, ExternalLink, Smartphone, Monitor, Check,
  SlidersHorizontal, Sparkles, Layers, ShieldCheck, ChevronDown,
  LogOut, User, ArrowRight, Menu, X, Radio,
  AudioWaveform, Users, Award, BarChart3, Music2
} from 'lucide-react';
import GhostFibers from './components/GhostFibers';
import SpecularButton from './components/SpecularButton';
import BlurText from './components/BlurText';
import GradientText from './components/GradientText';
import SpotlightCard from './components/SpotlightCard';
import ClickRipple from './components/ClickRipple';
import AnimatedContent from './components/AnimatedContent';
import GradualBlur from './components/GradualBlur';
import { useAnimatedPresence } from './hooks/useAnimatedPresence';
import { getDevicePerfProfile } from './utils/perfTier';

const AuthModal = lazy(() => import('./AuthModal'));
let supabasePromise = null;
const getSupabase = () => {
  if (!supabasePromise) {
    supabasePromise = import('./supabase').then((m) => m.supabase);
  }
  return supabasePromise;
};

const WEB_PLAYER_URL = 'https://euphony-music.vercel.app';

export default function App() {
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDefaultTab, setAuthDefaultTab] = useState('signin');
  const [redirectAfterLogin, setRedirectAfterLogin] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePlatformModal, setActivePlatformModal] = useState(null);
  const lastPlatformModalRef = useRef(null);
  if (activePlatformModal) lastPlatformModalRef.current = activePlatformModal;

  const { rendered: renderPlatformModal, isClosing: closingPlatformModal } = useAnimatedPresence(
    Boolean(activePlatformModal),
    190
  );
  const { rendered: renderProfileMenu, isClosing: closingProfileMenu } = useAnimatedPresence(
    showProfileMenu,
    170
  );
  const { rendered: renderMobileMenu, isClosing: closingMobileMenu } = useAnimatedPresence(
    mobileMenuOpen,
    170
  );
  const displayedPlatformModal = activePlatformModal || lastPlatformModalRef.current;

  useEffect(() => {
    if (!activePlatformModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActivePlatformModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePlatformModal]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Detect User Device
  const detectedDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return { os: 'windows', label: 'Windows', icon: Monitor };
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return { os: 'android', label: 'Android', icon: Smartphone };
    if (/iPhone|iPad|iPod/i.test(ua)) return { os: 'ios', label: 'iOS (iPhone)', icon: Smartphone };
    if (/Macintosh|Mac OS X/i.test(ua)) return { os: 'mac', label: 'macOS (MacBook)', icon: Monitor };
    return { os: 'windows', label: 'Windows', icon: Monitor };
  }, []);

  const formatSsoUrl = (session) => {
    if (!session?.access_token || !session?.refresh_token) return WEB_PLAYER_URL;
    const nowSec = Math.round(Date.now() / 1000);
    const expiresAt = session.expires_at ? Number(session.expires_at) : (nowSec + (Number(session.expires_in) || 3600));
    const expiresIn = Math.max(60, Number(session.expires_in) || (expiresAt - nowSec) || 3600);
    const tokenType = session.token_type || 'bearer';
    return `${WEB_PLAYER_URL}/#access_token=${encodeURIComponent(session.access_token)}&refresh_token=${encodeURIComponent(session.refresh_token)}&expires_in=${encodeURIComponent(String(expiresIn))}&expires_at=${encodeURIComponent(String(expiresAt))}&token_type=${encodeURIComponent(tokenType)}`;
  };

  const buildWebPlayerSsoUrl = async () => {
    try {
      const supabase = await getSupabase();
      let { data: { session } } = await supabase.auth.getSession();
      const nowSec = Math.round(Date.now() / 1000);
      if (session && (!session.expires_at || Number(session.expires_at) - nowSec < 120)) {
        const refreshed = await supabase.auth.refreshSession();
        if (refreshed?.data?.session) {
          session = refreshed.data.session;
        }
      }
      return formatSsoUrl(session);
    } catch (e) {
      console.warn("Could not retrieve session tokens for SSO:", e);
    }
    return WEB_PLAYER_URL;
  };

  const launchWebPlayerUrl = (url, sameTab = false) => {
    if (sameTab) {
      window.location.assign(url);
      return;
    }
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.assign(url);
    }
  };

  const subscriptionRef = useRef(null);

  // Listen for Supabase Auth state (deferred briefly unless returning from OAuth so first paint stays instant)
  useEffect(() => {
    let active = true;

    const checkPendingSsoRedirect = async (session) => {
      if (!session?.user) return;
      try {
        if (sessionStorage.getItem('euphony_sso_redirect') === '1') {
          sessionStorage.removeItem('euphony_sso_redirect');
          const ssoUrl = await buildWebPlayerSsoUrl();
          launchWebPlayerUrl(ssoUrl, true);
        }
      } catch (e) {
        console.warn("Pending SSO redirect check skipped:", e);
      }
    };

    const initAuth = async () => {
      try {
        const supabase = await getSupabase();
        if (!active) return;

        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;
        setUser(session?.user ?? null);
        if (session?.user) {
          setAuthModalOpen(false);
          checkPendingSsoRedirect(session);
        }

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
          if (!active) return;
          setUser(nextSession?.user ?? null);
          if (nextSession?.user) {
            setAuthModalOpen(false);
            checkPendingSsoRedirect(nextSession);
          }
        });
        subscriptionRef.current = subscription;
      } catch (e) {
        console.warn("Auth init skipped:", e);
      }
    };

    const hasAuthParams =
      window.location.hash.includes('access_token=') ||
      window.location.search.includes('code=');
    let timerId = null;
    if (hasAuthParams) {
      initAuth();
    } else {
      timerId = window.setTimeout(initAuth, 50);
    }

    return () => {
      active = false;
      if (timerId !== null) window.clearTimeout(timerId);
      subscriptionRef.current?.unsubscribe?.();
    };
  }, []);

  // Prevent text selection and image dragging globally
  useEffect(() => {
    const handleDragStart = (e) => {
      e.preventDefault();
      return false;
    };

    const handleSelectStart = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) {
        return true;
      }
      e.preventDefault();
      return false;
    };

    const handleContextMenu = (e) => {
      if (e.target?.tagName === 'IMG' || e.target?.closest?.('img')) {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('dragstart', handleDragStart, { passive: false });
    document.addEventListener('selectstart', handleSelectStart, { passive: false });
    document.addEventListener('contextmenu', handleContextMenu, { passive: false });

    return () => {
      document.removeEventListener('dragstart', handleDragStart);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  // Handle open web player (with seamless cross-domain SSO or optional direct skip)
  const handleOpenWebPlayer = async () => {
    if (!user) {
      setRedirectAfterLogin(true);
      setAuthDefaultTab('signin');
      setAuthModalOpen(true);
      return;
    }

    const ssoUrl = await buildWebPlayerSsoUrl();
    launchWebPlayerUrl(ssoUrl);
  };

  const handleDirectWebPlayerSkip = () => {
    try {
      sessionStorage.removeItem('euphony_sso_redirect');
    } catch (_) {}
    setAuthModalOpen(false);
    setRedirectAfterLogin(false);
    launchWebPlayerUrl(WEB_PLAYER_URL);
  };

  const handleSignOut = async () => {
    try {
      const supabase = await getSupabase();
      await supabase.auth.signOut();
    } catch (_) {}
    setUser(null);
    setShowProfileMenu(false);
  };

  const handleCopyLink = (url) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const isAndroid = detectedDevice.os === 'android';

  const androidPlatform = {
    id: 'android',
    name: 'Android Mobile',
    tagline: 'Android 7.0 and up (Mobile Only)',
    icon: Smartphone,
    filename: 'Euphony.apk',
    size: '6.5 MB',
    version: 'v2.10.0',
    downloadUrl: '/downloads/Euphony.apk?v=21',
    description: 'Official standalone Android package (.apk) with automatic in-app update notifications, in-place upgrades (keeps login), and lock-screen controls.',
    features: ['Direct APK installation', 'Automatic in-place app updates', 'In-app Google sign-in', 'Background playback']
  };

  const perf = useMemo(() => getDevicePerfProfile(), []);
  const { isLowEnd, isCoarsePointer } = perf;
  const isModalOpen = authModalOpen || Boolean(activePlatformModal);

  return (
    <ClickRipple color="rgba(186, 230, 253, 0.28)" glowColor="rgba(56, 189, 248, 0.08)" maxRadius={20} duration={340}>
    <div
      className={isLowEnd ? 'low-end-perf' : ''}
      style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative', background: '#060913', color: '#E2E8F0' }}
    >
      {/* React Bits Ghost Fibers WebGL2 Background (adaptively scaled for low-end GPUs, paused behind modals) */}
      <GhostFibers
        glowColor="#3b82f6"
        secondaryColor="#7c3aed"
        lineColor="#e0f2fe"
        speed={0.48}
        layers={isLowEnd ? 2 : 3}
        threads={isLowEnd ? 34 : 56}
        density={isLowEnd ? 0.62 : 0.85}
        depthOfField={isLowEnd ? 0.7 : 0.85}
        particles={isLowEnd ? 0.28 : 0.42}
        bloomLevels={isLowEnd ? 3 : 4}
        maxFps={isLowEnd ? 30 : 60}
        lowPower={isLowEnd}
        dpr={isLowEnd ? 0.8 : 1.25}
        glow={0.85}
        brightness={1}
        vignette={0.28}
        grain={isLowEnd ? 0 : 0.04}
        mouseInteraction={!isCoarsePointer}
        hoverEffect="focus"
        pulseOnClick={true}
        paused={isModalOpen}
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}
      />

      {/* ===================== TOP NAVIGATION ===================== */}
      <header className="glass-header" style={{ position: 'sticky', top: 0, zIndex: 100, height: '72px', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          
          {/* Logo & Brand */}
          <a href="#" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)', border: '1.5px solid rgba(148, 163, 184, 0.25)' }}>
              <img src="/logo.png" alt="Euphony" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <span style={{ fontSize: '22px', fontWeight: '800', color: '#F8FAFC', letterSpacing: '-0.5px' }}>
              Euphony
            </span>
          </a>

          {/* Desktop Navigation Links (Spotify Style) */}
          <nav style={{ display: 'none', alignItems: 'center', gap: '32px' }} className="desktop-nav">
            <a href="#choice" className="nav-link-dark" style={{ fontSize: '15px', fontWeight: '600' }}>
              Overview
            </a>
            <a href="#why-euphony" className="nav-link-dark" style={{ fontSize: '15px', fontWeight: '600' }}>
              Why Euphony?
            </a>
            <a href="#download" className="nav-link-dark" style={{ fontSize: '15px', fontWeight: '600' }}>
              Download
            </a>
            <span style={{ height: '20px', width: '1px', backgroundColor: 'rgba(148, 163, 184, 0.25)' }} />
            <button
              onClick={handleOpenWebPlayer}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '15px',
                fontWeight: '700',
                color: '#38BDF8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>Web Player</span>
              <ExternalLink size={15} />
            </button>
          </nav>

          {/* Auth / Profile Area */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {user ? (
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '6px 14px 6px 8px',
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    borderRadius: '24px',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)'
                  }}
                >
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #2563EB, #38BDF8)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '700',
                    fontSize: '13px'
                  }}>
                    {user.email ? user.email.charAt(0).toUpperCase() : <User size={16} />}
                  </div>
                  <span style={{ fontSize: '14px', fontWeight: '700', color: '#F1F5F9', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.email?.split('@')[0]}
                  </span>
                  <ChevronDown size={14} color="#94A3B8" />
                </button>

                {renderProfileMenu && (
                  <div
                    className={closingProfileMenu ? 'modal-pop-out' : 'modal-pop'}
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 8px)',
                      width: '220px',
                      background: 'rgba(15, 23, 42, 0.96)',
                      backdropFilter: 'blur(16px)',
                      WebkitBackdropFilter: 'blur(16px)',
                      borderRadius: '16px',
                      boxShadow: '0 16px 36px rgba(0, 0, 0, 0.6)',
                      border: '1px solid rgba(148, 163, 184, 0.2)',
                      padding: '8px',
                      zIndex: 200
                    }}
                  >
                    <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(148, 163, 184, 0.14)' }}>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Signed in as</div>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#F8FAFC', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>
                    </div>
                    <button
                      onClick={handleOpenWebPlayer}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 12px',
                        background: 'none',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: '600',
                        color: '#38BDF8',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <Play size={14} /> Open Web Player
                    </button>
                    <button
                      onClick={handleSignOut}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 12px',
                        background: 'none',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: '600',
                        color: '#F87171',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => { setAuthDefaultTab('signin'); setAuthModalOpen(true); }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    fontSize: '14px',
                    fontWeight: '700',
                    color: '#E2E8F0',
                    cursor: 'pointer',
                    padding: '8px 12px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Log in
                </button>
                <SpecularButton
                  onClick={() => { setAuthDefaultTab('signup'); setAuthModalOpen(true); }}
                  size="sm"
                  radius={20}
                  tint="#2563EB"
                  tintOpacity={0.88}
                  lineColor="#BAE6FD"
                  baseColor="#1D4ED8"
                  textColor="#FFFFFF"
                  blur={0}
                  followMouse={!isCoarsePointer}
                  glow={1.1}
                  style={{
                    padding: '9px 18px',
                    fontSize: '14px',
                    fontWeight: '700',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Sign up
                </SpecularButton>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={{
                display: 'none',
                background: 'rgba(30, 41, 59, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '10px',
                width: '40px',
                height: '40px',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#F1F5F9',
                cursor: 'pointer'
              }}
              className="mobile-menu-btn"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {renderMobileMenu && (
          <div
            className={closingMobileMenu ? 'dropdown-out' : 'dropdown-in'}
            style={{
            position: 'absolute',
            top: '72px',
            left: 0,
            right: 0,
            background: 'rgba(11, 17, 32, 0.96)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 16px 32px rgba(0, 0, 0, 0.6)'
          }}>
            <a href="#choice" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '15px', fontWeight: '600', color: '#E2E8F0' }}>Overview</a>
            <a href="#why-euphony" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '15px', fontWeight: '600', color: '#E2E8F0' }}>Why Euphony?</a>
            <a href="#download" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '15px', fontWeight: '600', color: '#E2E8F0' }}>Android APK</a>
            <SpecularButton
              onClick={() => { setMobileMenuOpen(false); handleOpenWebPlayer(); }}
              size="md"
              radius={12}
              tint="#2563EB"
              tintOpacity={0.88}
              lineColor="#BAE6FD"
              baseColor="#1D4ED8"
              textColor="#FFFFFF"
              blur={0}
              followMouse={!isCoarsePointer}
              style={{ padding: '12px', fontSize: '14px', fontWeight: '700', width: '100%' }}
            >
              <Play size={16} /> Open Web Player
            </SpecularButton>
          </div>
        )}
      </header>

      {/* ===================== HERO SECTION ===================== */}
      <section style={{
        position: 'relative',
        zIndex: 1,
        padding: '84px 24px 96px',
        textAlign: 'center',
        background: 'radial-gradient(ellipse 80% 60% at 50% 35%, rgba(37, 99, 235, 0.14) 0%, rgba(6, 9, 19, 0.25) 65%, rgba(6, 9, 19, 0.72) 100%)',
        overflow: 'hidden'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
          {/* Device Detection Pill */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 16px',
            borderRadius: '24px',
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            color: '#7DD3FC',
            fontSize: '13px',
            fontWeight: '700',
            marginBottom: '28px',
            boxShadow: '0 4px 20px rgba(37, 99, 235, 0.2)'
          }}>
            <Sparkles size={15} color="#38BDF8" />
            <span>Detected your device: {detectedDevice.label} • Official v2.10 Ready</span>
          </div>

          {/* Main Headline */}
          <h1 style={{
            fontSize: 'clamp(36px, 6vw, 64px)',
            fontWeight: '800',
            color: '#F8FAFC',
            letterSpacing: '-1.5px',
            lineHeight: 1.15,
            marginBottom: '20px',
            textShadow: '0 4px 28px rgba(0, 0, 0, 0.5)'
          }}>
            <BlurText text="Play millions of songs." delay={65} /><br />
            <GradientText
              colors={['#38BDF8', '#60A5FA', '#A78BFA', '#38BDF8']}
              animationSpeed={6}
            >
              Unchained &amp; 100% Free.
            </GradientText>
          </h1>

          {/* Subtitle */}
          <p style={{
            fontSize: 'clamp(16px, 2.2vw, 20px)',
            color: '#CBD5E1',
            lineHeight: 1.6,
            maxWidth: '680px',
            margin: '0 auto 36px'
          }}>
            Experience real-time 4-stem isolation, personalized smart playlists, and seamless listening via Web Streaming on PC &amp; Mobile or our standalone Android APK.
          </p>

          {/* Dual Action Buttons */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            flexWrap: 'wrap',
            marginBottom: '40px'
          }}>
            {isAndroid ? (
              <>
                <SpecularButton
                  href={androidPlatform.downloadUrl}
                  download={androidPlatform.filename}
                  onClick={() => setActivePlatformModal(androidPlatform)}
                  size="lg"
                  radius={30}
                  tint="#2563EB"
                  tintOpacity={0.88}
                  lineColor="#BAE6FD"
                  baseColor="#1D4ED8"
                  textColor="#FFFFFF"
                  blur={0}
                  followMouse={!isCoarsePointer}
                  glow={1.2}
                  autoAnimate={!isLowEnd}
                  style={{
                    padding: '16px 32px',
                    fontSize: '16px',
                    fontWeight: '700',
                    boxShadow: '0 8px 28px rgba(37, 99, 235, 0.45)'
                  }}
                >
                  <Download size={18} color="#FFFFFF" />
                  <span>Download Android App (.apk)</span>
                </SpecularButton>

                <SpecularButton
                  onClick={handleOpenWebPlayer}
                  size="lg"
                  radius={30}
                  tint="#94A3B8"
                  tintOpacity={0.08}
                  lineColor="#7DD3FC"
                  baseColor="#475569"
                  textColor="#F1F5F9"
                  blur={isLowEnd ? 0 : 8}
                  followMouse={!isCoarsePointer}
                  glow={1}
                  style={{
                    padding: '16px 28px',
                    fontSize: '16px',
                    fontWeight: '600'
                  }}
                >
                  <Play size={18} fill="#38BDF8" color="#38BDF8" />
                  <span>Stream in Web Browser</span>
                </SpecularButton>
              </>
            ) : (
              <>
                <SpecularButton
                  onClick={handleOpenWebPlayer}
                  size="lg"
                  radius={30}
                  tint="#2563EB"
                  tintOpacity={0.88}
                  lineColor="#BAE6FD"
                  baseColor="#1D4ED8"
                  textColor="#FFFFFF"
                  blur={0}
                  followMouse={!isCoarsePointer}
                  glow={1.2}
                  autoAnimate={!isLowEnd}
                  style={{
                    padding: '16px 32px',
                    fontSize: '16px',
                    fontWeight: '700',
                    boxShadow: '0 8px 28px rgba(37, 99, 235, 0.45)'
                  }}
                >
                  <Play size={18} fill="#FFFFFF" color="#FFFFFF" />
                  <span>Stream in Web Browser</span>
                </SpecularButton>

                <SpecularButton
                  href={androidPlatform.downloadUrl}
                  download={androidPlatform.filename}
                  size="lg"
                  radius={30}
                  tint="#94A3B8"
                  tintOpacity={0.08}
                  lineColor="#7DD3FC"
                  baseColor="#475569"
                  textColor="#F1F5F9"
                  blur={isLowEnd ? 0 : 8}
                  followMouse={!isCoarsePointer}
                  glow={1}
                  style={{
                    padding: '16px 28px',
                    fontSize: '16px',
                    fontWeight: '600'
                  }}
                >
                  <Download size={18} color="#38BDF8" />
                  <span>Download Android .apk</span>
                </SpecularButton>
              </>
            )}
          </div>

          {/* Quick Metrics / Assurance Badges */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '24px',
            flexWrap: 'wrap',
            fontSize: '13px',
            color: '#94A3B8',
            fontWeight: '600'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={16} color="#38BDF8" /> Verified clean &amp; safe
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={16} color="#FBBF24" /> Studio AI stem separator
            </span>
          </div>

          {!user && (
            <div style={{ marginTop: '14px', fontSize: '13px', color: '#94A3B8' }}>
              Prefer to skip portal login?{' '}
              <a
                href={WEB_PLAYER_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#38BDF8', fontWeight: '700', textDecoration: 'underline' }}
              >
                Sign in or sign up directly on euphony-music.vercel.app →
              </a>
            </div>
          )}
        </div>

        {/* Gradual Blur transition along the bottom edge of the Hero */}
        <GradualBlur
          position="bottom"
          target="parent"
          height="5rem"
          strength={isLowEnd ? 1.2 : 1.7}
          divCount={isLowEnd ? 3 : 4}
          exponential={true}
          color="rgba(6, 9, 19, 0.78)"
          zIndex={2}
        />
      </section>

      {/* ===================== SPOTIFY-STYLE CHOICE SECTION ===================== */}
      <section id="choice" style={{ position: 'relative', zIndex: 1, padding: '70px 24px', maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
        <AnimatedContent distance={32} duration={0.6} blur={4}>
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', color: '#F8FAFC', letterSpacing: '-0.5px', marginBottom: '12px' }}>
              Choose how you want to listen
            </h2>
            <p style={{ fontSize: '16px', color: '#94A3B8', maxWidth: '580px', margin: '0 auto' }}>
              Enjoy the full Euphony studio suite instantly in your PC or mobile browser, or install the standalone Android APK on Android phones.
            </p>
          </div>
        </AnimatedContent>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
            
            {/* Card 1: Web Player */}
            <AnimatedContent delay={40}>
            <SpotlightCard className="glass-card" spotlightColor="rgba(56, 189, 248, 0.18)" style={{ padding: '36px', borderRadius: '24px', display: 'flex', flexDirection: 'column', position: 'relative', height: '100%' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                <Radio size={24} color="#38BDF8" />
              </div>
              <div style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '8px', background: 'rgba(148, 163, 184, 0.12)', color: '#CBD5E1', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '12px', alignSelf: 'flex-start' }}>
                PC &amp; Mobile • Zero Install
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: '800', color: '#F8FAFC', marginBottom: '12px' }}>
                Euphony Web Streaming
              </h3>
              <p style={{ fontSize: '14px', color: '#94A3B8', lineHeight: '1.6', marginBottom: '24px', flex: 1 }}>
                Start streaming immediately on Windows, Mac, iPhone, or Android in Chrome, Safari, Edge, or Firefox with full 4-stem isolation and account sync.
              </p>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '28px', fontSize: '13px', color: '#CBD5E1' }}>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#38BDF8" /> Works on both PC and mobile browsers
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#38BDF8" /> Full 4-stem real-time separation
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#38BDF8" /> Synced listening history &amp; favorites
                </li>
              </ul>
              <SpecularButton
                onClick={handleOpenWebPlayer}
                size="md"
                radius={14}
                tint="#2563EB"
                tintOpacity={0.86}
                lineColor="#BAE6FD"
                baseColor="#1D4ED8"
                textColor="#FFFFFF"
                blur={0}
                followMouse={!isCoarsePointer}
                style={{
                  width: '100%',
                  padding: '14px',
                  fontSize: '15px',
                  fontWeight: '700'
                }}
              >
                <span>Continue on Web Player</span>
                <ArrowRight size={16} />
              </SpecularButton>
            </SpotlightCard>
            </AnimatedContent>

            {/* Card 2: Android APK */}
            <AnimatedContent delay={130}>
            <SpotlightCard className="glass-card" spotlightColor="rgba(124, 58, 237, 0.22)" style={{ padding: '36px', borderRadius: '24px', display: 'flex', flexDirection: 'column', position: 'relative', border: '1.5px solid rgba(56, 189, 248, 0.45)', height: '100%' }}>
              <div style={{ position: 'absolute', top: '16px', right: '16px', background: 'linear-gradient(135deg, #2563EB, #7C3AED)', color: '#FFFFFF', fontSize: '11px', fontWeight: '800', padding: '4px 10px', borderRadius: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', boxShadow: '0 4px 14px rgba(124, 58, 237, 0.35)' }}>
                Android Only
              </div>
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(124, 58, 237, 0.16)', border: '1px solid rgba(167, 139, 250, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                <Download size={24} color="#A78BFA" />
              </div>
              <div style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.14)', color: '#34D399', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '12px', alignSelf: 'flex-start' }}>
                Android Mobile App
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: '800', color: '#F8FAFC', marginBottom: '12px' }}>
                Euphony Android APK
              </h3>
              <p style={{ fontSize: '14px', color: '#94A3B8', lineHeight: '1.6', marginBottom: '24px', flex: 1 }}>
                Download the standalone Android application (.apk) for Android phones. Enjoy lock-screen media controls, Custom Tab Google sign-in, and background playback.
              </p>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '28px', fontSize: '13px', color: '#CBD5E1' }}>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#34D399" /> Lock-screen &amp; media notification controls
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#34D399" /> Dedicated background audio service
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={16} color="#34D399" /> Exclusively for Android mobile (7.0+)
                </li>
              </ul>
              <SpecularButton
                href={androidPlatform.downloadUrl}
                download={androidPlatform.filename}
                onClick={() => setActivePlatformModal(androidPlatform)}
                size="md"
                radius={14}
                tint="#2563EB"
                tintOpacity={0.86}
                lineColor="#C4B5FD"
                baseColor="#4338CA"
                textColor="#FFFFFF"
                blur={0}
                followMouse={!isCoarsePointer}
                style={{
                  width: '100%',
                  padding: '14px',
                  fontSize: '15px',
                  fontWeight: '700'
                }}
              >
                <span>Download Android .apk ({androidPlatform.size})</span>
                <Download size={16} />
              </SpecularButton>
            </SpotlightCard>
            </AnimatedContent>

        </div>
      </section>

      {/* ===================== WHY EUPHONY? (FULL FEATURE SHOWCASE) ===================== */}
      <section id="why-euphony" style={{ position: 'relative', zIndex: 1, padding: '80px 24px', background: 'rgba(8, 13, 27, 0.84)', borderTop: '1px solid rgba(148, 163, 184, 0.12)', borderBottom: '1px solid rgba(148, 163, 184, 0.12)', contain: 'layout style' }}>
        <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
          <AnimatedContent distance={32} duration={0.6} blur={4}>
            <div style={{ textAlign: 'center', marginBottom: '56px' }}>
              <span style={{ fontSize: '13px', fontWeight: '800', color: '#38BDF8', textTransform: 'uppercase', letterSpacing: '1px' }}>Pure Sound. No Compromises.</span>
              <h2 style={{ fontSize: '36px', fontWeight: '800', color: '#F8FAFC', letterSpacing: '-0.8px', marginTop: '8px', marginBottom: '12px' }}>
                Why choose Euphony?
              </h2>
              <p style={{ fontSize: '16px', color: '#94A3B8', maxWidth: '640px', margin: '0 auto' }}>
                Everything built into Euphony—from real-time 4-stem mixing and seamless crossfades to live Jam rooms, annual Wrapped stories, deep stats, and mood-based music queues.
              </p>
            </div>
          </AnimatedContent>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(245px, 1fr))', gap: '24px' }}>
            {[
              {
                icon: SlidersHorizontal,
                color: '#60A5FA',
                bg: 'rgba(59, 130, 246, 0.16)',
                border: 'rgba(96, 165, 250, 0.25)',
                spotlight: 'rgba(59, 130, 246, 0.18)',
                title: 'AI Stem Separator',
                desc: 'Isolate vocals, mute drums, crank the bass, or create your own karaoke backing track in real-time on any song.'
              },
              {
                icon: AudioWaveform,
                color: '#38BDF8',
                bg: 'rgba(56, 189, 248, 0.16)',
                border: 'rgba(56, 189, 248, 0.28)',
                spotlight: 'rgba(56, 189, 248, 0.18)',
                title: 'Seamless Crossfade',
                desc: 'Enjoy smooth DJ-style transitions between tracks with customizable fade timing so the beat never drops into silence.'
              },
              {
                icon: Users,
                color: '#A78BFA',
                bg: 'rgba(139, 92, 246, 0.16)',
                border: 'rgba(167, 139, 250, 0.28)',
                spotlight: 'rgba(139, 92, 246, 0.2)',
                title: 'Live Jam Sessions',
                desc: 'Host or join real-time Jam rooms with friends, share a live invite link, and listen to synchronized queues together.'
              },
              {
                icon: Award,
                color: '#F472B6',
                bg: 'rgba(244, 114, 182, 0.16)',
                border: 'rgba(244, 114, 182, 0.28)',
                spotlight: 'rgba(244, 114, 182, 0.18)',
                title: 'Euphony Wrapped',
                desc: 'Interactive yearly story cards showcasing your top artists, most played songs, minutes listened, and sonic mood persona.'
              },
              {
                icon: BarChart3,
                color: '#34D399',
                bg: 'rgba(16, 185, 129, 0.16)',
                border: 'rgba(52, 211, 153, 0.25)',
                spotlight: 'rgba(16, 185, 129, 0.16)',
                title: 'Live Listening Stats',
                desc: 'Detailed play counters, monthly listening archives, and artist rankings synced automatically across your devices.'
              },
              {
                icon: Music2,
                color: '#FB923C',
                bg: 'rgba(249, 115, 22, 0.16)',
                border: 'rgba(251, 146, 60, 0.28)',
                spotlight: 'rgba(249, 115, 22, 0.18)',
                title: 'Mood Song Partitioning',
                desc: 'Browse your library partitioned by vibe—switch instantly into Romantic, Chill, Energetic, Classical, Party, or Retro queues.'
              },
              {
                icon: Sparkles,
                color: '#2DD4BF',
                bg: 'rgba(45, 212, 191, 0.16)',
                border: 'rgba(45, 212, 191, 0.25)',
                spotlight: 'rgba(45, 212, 191, 0.16)',
                title: 'Ultra-Fluid Playback',
                desc: 'Engineered with hardware compositing and zero-latency audio pipelines so scrolling, crossfading, and stems stay silky smooth.'
              },
              {
                icon: Layers,
                color: '#FBBF24',
                bg: 'rgba(245, 158, 11, 0.16)',
                border: 'rgba(251, 191, 36, 0.25)',
                spotlight: 'rgba(245, 158, 11, 0.15)',
                title: 'Cloud Synced & Ad-Free',
                desc: 'Sync playlists, liked songs, lyrics, and listening history across Web and Android APK with 100% ad-free playback.'
              }
            ].map((feat, idx) => {
              const IconComp = feat.icon;
              return (
                <AnimatedContent key={feat.title} delay={idx * 55}>
                  <SpotlightCard className="glass-card" spotlightColor={feat.spotlight} style={{ padding: '26px', borderRadius: '20px', height: '100%' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: feat.bg, border: `1px solid ${feat.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
                      <IconComp size={22} color={feat.color} />
                    </div>
                    <h4 style={{ fontSize: '18px', fontWeight: '800', color: '#F8FAFC', marginBottom: '8px' }}>{feat.title}</h4>
                    <p style={{ fontSize: '13px', color: '#94A3B8', lineHeight: '1.6' }}>
                      {feat.desc}
                    </p>
                  </SpotlightCard>
                </AnimatedContent>
              );
            })}
          </div>

          {/* Mood Partitions Spotlight Banner */}
          <AnimatedContent delay={180}>
            <SpotlightCard
              className="glass-card"
              spotlightColor="rgba(56, 189, 248, 0.18)"
              style={{
                marginTop: '32px',
                padding: '32px',
                borderRadius: '24px',
                border: '1px solid rgba(56, 189, 248, 0.28)',
                background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.88) 0%, rgba(30, 27, 75, 0.55) 100%)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px', marginBottom: '22px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#38BDF8', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Smart Library Organization
                  </span>
                  <h3 style={{ fontSize: '22px', fontWeight: '800', color: '#F8FAFC', marginTop: '4px', marginBottom: '6px' }}>
                    Every song partitioned by your exact mood
                  </h3>
                  <p style={{ fontSize: '13.5px', color: '#94A3B8', maxWidth: '620px', lineHeight: '1.5' }}>
                    Filter and play curated mood channels in one tap—or customize mood tags per track so your queue always matches the moment.
                  </p>
                </div>
                <SpecularButton
                  onClick={handleOpenWebPlayer}
                  size="sm"
                  radius={14}
                  tint="#2563EB"
                  tintOpacity={0.85}
                  lineColor="#BAE6FD"
                  baseColor="#1D4ED8"
                  textColor="#FFFFFF"
                  blur={0}
                  followMouse={!isCoarsePointer}
                  style={{
                    padding: '12px 20px',
                    fontSize: '13.5px',
                    fontWeight: '700',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <span>Try Mood Queues</span>
                  <ArrowRight size={15} />
                </SpecularButton>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {[
                  { label: 'Romantic', emoji: '💖', color: '#ff4d88' },
                  { label: 'Chill', emoji: '☕', color: '#4da6ff' },
                  { label: 'Energetic', emoji: '⚡', color: '#ffb84d' },
                  { label: 'Yearning', emoji: '🌧️', color: '#a0a0c8' },
                  { label: 'Classical', emoji: '🎻', color: '#d49b5a' },
                  { label: 'Party', emoji: '🪩', color: '#ff007f' },
                  { label: 'Retro', emoji: '📻', color: '#2a9d8f' },
                  { label: 'Desi Pop', emoji: '🪘', color: '#f77f00' },
                  { label: 'Electronic', emoji: '🎧', color: '#00e5ff' },
                  { label: 'Monsoon', emoji: '☔', color: '#38bdf8' },
                  { label: 'Pop', emoji: '🎤', color: '#d946ef' },
                  { label: 'Festival', emoji: '🪔', color: '#ff5722' }
                ].map((mood) => (
                  <span
                    key={mood.label}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '8px 14px',
                      borderRadius: '999px',
                      background: 'rgba(15, 23, 42, 0.78)',
                      border: `1px solid ${mood.color}55`,
                      color: '#F1F5F9',
                      fontSize: '13px',
                      fontWeight: '700',
                      boxShadow: `0 4px 14px ${mood.color}18`
                    }}
                  >
                    <span>{mood.emoji}</span>
                    <span>{mood.label}</span>
                  </span>
                ))}
              </div>
            </SpotlightCard>
          </AnimatedContent>
        </div>
      </section>

      {/* ===================== STREAM OR DOWNLOAD EUPHONY (2 OPTIONS ONLY) ===================== */}
      <section id="download" style={{ position: 'relative', zIndex: 1, padding: '90px 24px', maxWidth: '860px', margin: '0 auto', width: '100%' }}>
        <AnimatedContent distance={32} duration={0.6} blur={4}>
          <div style={{ textAlign: 'center', marginBottom: '56px' }}>
            <span style={{ fontSize: '13px', fontWeight: '800', color: '#38BDF8', textTransform: 'uppercase', letterSpacing: '1px' }}>Universal Access</span>
            <h2 style={{ fontSize: '36px', fontWeight: '800', color: '#F8FAFC', letterSpacing: '-0.8px', marginTop: '8px', marginBottom: '12px' }}>
              Stream or Download Euphony
            </h2>
            <p style={{ fontSize: '16px', color: '#94A3B8', maxWidth: '600px', margin: '0 auto' }}>
              Use Web Streaming on any PC or mobile browser, or download the standalone APK for Android mobile.
            </p>
          </div>
        </AnimatedContent>

        {/* 2-Card Grid Only: Web Streaming (PC & Mobile) + Android APK */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
          {/* Option 1: Web Streaming for PC & Mobile */}
          <AnimatedContent delay={40}>
          <div style={{ position: 'relative', height: '100%' }}>
            {!isAndroid && (
              <div style={{
                position: 'absolute',
                top: '-12px',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'linear-gradient(135deg, #2563EB, #38BDF8)',
                color: '#FFFFFF',
                fontSize: '11px',
                fontWeight: '800',
                padding: '3px 12px',
                borderRadius: '12px',
                whiteSpace: 'nowrap',
                zIndex: 10,
                boxShadow: '0 4px 12px rgba(56, 189, 248, 0.35)'
              }}>
                Your Device
              </div>
            )}
          <SpotlightCard
            className="glass-card"
            spotlightColor="rgba(56, 189, 248, 0.18)"
            style={{
              padding: '32px 28px',
              borderRadius: '20px',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              height: '100%',
              border: !isAndroid ? '1.5px solid #38BDF8' : '1px solid rgba(148, 163, 184, 0.16)'
            }}
          >
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: !isAndroid ? 'linear-gradient(135deg, #2563EB, #0284C7)' : 'rgba(30, 41, 59, 0.85)',
              color: !isAndroid ? '#FFFFFF' : '#E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '18px',
              boxShadow: !isAndroid ? '0 8px 20px rgba(37, 99, 235, 0.35)' : 'none'
            }}>
              <Monitor size={26} />
            </div>

            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#F8FAFC', marginBottom: '4px' }}>
              Web Streaming
            </h3>
            <span style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '14px' }}>
              PC &amp; Mobile Browsers (Windows, Mac, iOS, Android)
            </span>

            <p style={{ fontSize: '13px', color: '#CBD5E1', lineHeight: '1.5', marginBottom: '20px', flex: 1 }}>
              Instant browser streaming across desktop and mobile with zero downloads, real-time 4-stem isolation, and synced playlists.
            </p>

            <div style={{ padding: '8px 12px', background: 'rgba(15, 23, 42, 0.85)', border: '1px solid rgba(148, 163, 184, 0.14)', borderRadius: '10px', marginBottom: '20px', fontSize: '11px', color: '#94A3B8', display: 'flex', justifyContent: 'space-between' }}>
              <span>PC &amp; Mobile</span>
              <span>Instant Web App</span>
            </div>

            <SpecularButton
              onClick={handleOpenWebPlayer}
              size="md"
              radius={12}
              tint="#2563EB"
              tintOpacity={0.86}
              lineColor="#BAE6FD"
              baseColor="#1D4ED8"
              textColor="#FFFFFF"
              blur={0}
              followMouse={!isCoarsePointer}
              style={{
                width: '100%',
                padding: '12px',
                fontSize: '14px',
                fontWeight: '700'
              }}
            >
              <Play size={16} /> Open Web Player
            </SpecularButton>
          </SpotlightCard>
          </div>
          </AnimatedContent>

          {/* Option 2: Android Mobile APK */}
          <AnimatedContent delay={130}>
          <div style={{ position: 'relative', height: '100%' }}>
            {isAndroid && (
              <div style={{
                position: 'absolute',
                top: '-12px',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'linear-gradient(135deg, #2563EB, #38BDF8)',
                color: '#FFFFFF',
                fontSize: '11px',
                fontWeight: '800',
                padding: '3px 12px',
                borderRadius: '12px',
                whiteSpace: 'nowrap',
                zIndex: 10,
                boxShadow: '0 4px 12px rgba(56, 189, 248, 0.35)'
              }}>
                Your Device
              </div>
            )}
          <SpotlightCard
            className="glass-card"
            spotlightColor="rgba(124, 58, 237, 0.2)"
            style={{
              padding: '32px 28px',
              borderRadius: '20px',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              height: '100%',
              border: isAndroid ? '1.5px solid #38BDF8' : '1px solid rgba(148, 163, 184, 0.16)'
            }}
          >
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: isAndroid ? 'linear-gradient(135deg, #2563EB, #0284C7)' : 'rgba(30, 41, 59, 0.85)',
              color: isAndroid ? '#FFFFFF' : '#E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '18px',
              boxShadow: isAndroid ? '0 8px 20px rgba(37, 99, 235, 0.35)' : 'none'
            }}>
              <Smartphone size={26} />
            </div>

            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#F8FAFC', marginBottom: '4px' }}>
              {androidPlatform.name}
            </h3>
            <span style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '14px' }}>
              {androidPlatform.tagline}
            </span>

            <p style={{ fontSize: '13px', color: '#CBD5E1', lineHeight: '1.5', marginBottom: '20px', flex: 1 }}>
              {androidPlatform.description}
            </p>

            <div style={{ padding: '8px 12px', background: 'rgba(15, 23, 42, 0.85)', border: '1px solid rgba(148, 163, 184, 0.14)', borderRadius: '10px', marginBottom: '20px', fontSize: '11px', color: '#94A3B8', display: 'flex', justifyContent: 'space-between' }}>
              <span>{androidPlatform.version}</span>
              <span>{androidPlatform.size}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <SpecularButton
                href={androidPlatform.downloadUrl}
                download={androidPlatform.filename}
                size="md"
                radius={12}
                tint="#2563EB"
                tintOpacity={0.86}
                lineColor="#BAE6FD"
                baseColor="#1D4ED8"
                textColor="#FFFFFF"
                blur={0}
                followMouse={!isCoarsePointer}
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '14px',
                  fontWeight: '700'
                }}
              >
                <Download size={16} /> Download .apk ({androidPlatform.size})
              </SpecularButton>
              <SpecularButton
                onClick={() => setActivePlatformModal(androidPlatform)}
                size="sm"
                radius={12}
                tint="#94A3B8"
                tintOpacity={0.08}
                lineColor="#7DD3FC"
                baseColor="#475569"
                textColor="#F1F5F9"
                blur={isLowEnd ? 0 : 8}
                followMouse={!isCoarsePointer}
                style={{
                  width: '100%',
                  padding: '10px',
                  fontSize: '12px',
                  fontWeight: '600'
                }}
              >
                <Smartphone size={14} /> Android APK Install Guide
              </SpecularButton>
            </div>
          </SpotlightCard>
          </div>
          </AnimatedContent>
        </div>
      </section>

      {/* ===================== FOOTER ===================== */}
      <footer style={{ position: 'relative', zIndex: 1, marginTop: 'auto', background: 'rgba(4, 7, 15, 0.94)', borderTop: '1px solid rgba(148, 163, 184, 0.14)', color: '#94A3B8', padding: '60px 24px 36px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '40px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '30px' }}>
            
            {/* Brand column */}
            <div style={{ maxWidth: '320px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                <img src="/logo.png" alt="Euphony" draggable={false} style={{ width: '32px', height: '32px', borderRadius: '8px' }} />
                <span style={{ fontSize: '20px', fontWeight: '800', color: '#FFFFFF' }}>Euphony</span>
              </div>
              <p style={{ fontSize: '13px', lineHeight: '1.6', color: '#64748B' }}>
                The open studio music player. Stream tracks, isolate stems in real-time, and sync music via Web Streaming on PC &amp; Mobile or the standalone Android APK.
              </p>
            </div>

            {/* Links column */}
            <div style={{ display: 'flex', gap: '50px', flexWrap: 'wrap' }}>
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#FFFFFF', marginBottom: '14px' }}>Player</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                  <button onClick={handleOpenWebPlayer} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: '#94A3B8', transition: 'color 0.2s', cursor: 'pointer', fontSize: '13px' }}>Web Streaming (PC &amp; Mobile)</button>
                  <a href="#download" style={{ color: '#94A3B8', transition: 'color 0.2s' }}>Android Mobile App (.apk)</a>
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#FFFFFF', marginBottom: '14px' }}>Features</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                  <a href="#why-euphony" style={{ color: '#94A3B8' }}>AI Stem Separation &amp; Crossfade</a>
                  <a href="#why-euphony" style={{ color: '#94A3B8' }}>Live Jam Sessions</a>
                  <a href="#why-euphony" style={{ color: '#94A3B8' }}>Euphony Wrapped &amp; Stats</a>
                  <a href="#why-euphony" style={{ color: '#94A3B8' }}>Mood Song Partitioning</a>
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#FFFFFF', marginBottom: '14px' }}>Account</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                  <button onClick={() => { setAuthDefaultTab('signin'); setAuthModalOpen(true); }} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: '#94A3B8', cursor: 'pointer', fontSize: '13px' }}>Sign In</button>
                  <button onClick={() => { setAuthDefaultTab('signup'); setAuthModalOpen(true); }} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: '#94A3B8', cursor: 'pointer', fontSize: '13px' }}>Sign Up</button>
                  <a href="https://github.com/ayush0807rai/music-app" target="_blank" rel="noreferrer" style={{ color: '#94A3B8' }}>GitHub Repository</a>
                </div>
              </div>
            </div>

          </div>

          <div style={{ borderTop: '1px solid #1E293B', paddingTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', fontSize: '12px' }}>
            <span>© {new Date().getFullYear()} Euphony Music Inc. All rights reserved.</span>
            <div style={{ display: 'flex', gap: '20px' }}>
              <span>Verified Safe</span>
              <span>100% Free & Open Source</span>
              <span>Powered by Supabase & Vercel</span>
            </div>
          </div>
        </div>
      </footer>

      {/* ===================== AUTH MODAL ===================== */}
      <Suspense fallback={null}>
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            setRedirectAfterLogin(false);
            try { sessionStorage.removeItem('euphony_sso_redirect'); } catch (_) {}
          }}
          defaultTab={authDefaultTab}
          redirectAfterLogin={redirectAfterLogin}
          onBeforeOAuth={() => {
            if (redirectAfterLogin) {
              try { sessionStorage.setItem('euphony_sso_redirect', '1'); } catch (_) {}
            }
          }}
          onSkipToWebPlayer={handleDirectWebPlayerSkip}
          onAuthSuccess={async (authedUser) => {
            setUser(authedUser);
            setAuthModalOpen(false);
            if (redirectAfterLogin) {
              setRedirectAfterLogin(false);
              try { sessionStorage.removeItem('euphony_sso_redirect'); } catch (_) {}
              const ssoUrl = await buildWebPlayerSsoUrl();
              launchWebPlayerUrl(ssoUrl, true);
            }
          }}
        />
      </Suspense>

      {/* ===================== ANDROID INSTALL MODAL ===================== */}
      {renderPlatformModal && displayedPlatformModal && (
        <div
          className={closingPlatformModal ? 'fade-out' : 'fade-in'}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px'
          }}
          onClick={() => setActivePlatformModal(null)}
        >
          <div
            className={`${closingPlatformModal ? 'modal-pop-out' : 'modal-pop'} custom-scrollbar`}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '88vh',
              overflowY: 'auto',
              background: '#0F172A',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              borderRadius: '24px',
              padding: '32px',
              position: 'relative',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.65)',
              color: '#E2E8F0'
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setActivePlatformModal(null)}
              style={{
                position: 'absolute',
                top: '18px',
                right: '18px',
                background: 'rgba(30, 41, 59, 0.9)',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94A3B8',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'linear-gradient(135deg, #2563EB, #0284C7)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 6px 18px rgba(37, 99, 235, 0.35)' }}>
                <Smartphone size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#F8FAFC', margin: 0 }}>
                  Install on Android Mobile
                </h3>
                <span style={{ fontSize: '12px', color: '#38BDF8', fontWeight: '700' }}>
                  Official Android APK ({androidPlatform.version} • {androidPlatform.size})
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', marginBottom: '24px' }}>
              <div style={{ padding: '14px', borderRadius: '14px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(52, 211, 153, 0.28)', fontSize: '13px', color: '#A7F3D0', lineHeight: '1.5' }}>
                <strong>Standalone Android App:</strong> Installs directly from the official APK package onto your Android phone with the black Euphony icon, background playback, and Custom Tab Google sign-in.
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <SpecularButton
                  href="/downloads/Euphony.apk"
                  download="Euphony.apk"
                  size="md"
                  radius={12}
                  tint="#059669"
                  tintOpacity={0.88}
                  lineColor="#A7F3D0"
                  baseColor="#047857"
                  textColor="#FFFFFF"
                  blur={0}
                  followMouse={!isCoarsePointer}
                  style={{ width: '100%', padding: '12px 18px', fontSize: '14px', fontWeight: '700' }}
                >
                  <Download size={16} /> Download Euphony.apk ({androidPlatform.size})
                </SpecularButton>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#CBD5E1', lineHeight: '1.5' }}>
                <div style={{ background: 'rgba(30, 41, 59, 0.65)', border: '1px solid rgba(148, 163, 184, 0.14)', padding: '12px 14px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#F8FAFC', marginBottom: '4px' }}>Step 1: Download the Official APK</div>
                  <span>When Chrome warns <em>"File might be harmful"</em>, tap <strong>"Download anyway"</strong>.</span>
                </div>

                <div style={{ background: 'rgba(30, 41, 59, 0.65)', border: '1px solid rgba(148, 163, 184, 0.14)', padding: '12px 14px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#F8FAFC', marginBottom: '4px' }}>Step 2: Install from Notification or Downloads</div>
                  <span>Open your <strong>Files / Downloads</strong> app, tap <strong>Euphony.apk</strong>, and tap <strong>"Install"</strong> (allow unknown apps from this source if prompted).</span>
                </div>

                <div style={{ background: 'rgba(30, 41, 59, 0.65)', border: '1px solid rgba(148, 163, 184, 0.14)', padding: '12px 14px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#F8FAFC', marginBottom: '4px' }}>Step 3: Open Pure Native App</div>
                  <span>Tap <strong>"Open"</strong> to launch Euphony directly from your phone's home screen with full background playback.</span>
                </div>
              </div>
            </div>

            <SpecularButton
              onClick={() => { setActivePlatformModal(null); handleOpenWebPlayer(); }}
              size="md"
              radius={14}
              tint="#2563EB"
              tintOpacity={0.86}
              lineColor="#BAE6FD"
              baseColor="#1D4ED8"
              textColor="#FFFFFF"
              blur={0}
              followMouse={!isCoarsePointer}
              style={{ width: '100%', padding: '14px', fontSize: '15px', fontWeight: '700' }}
            >
              Or Stream Online in Web Browser →
            </SpecularButton>
          </div>
        </div>
      )}

      {/* Global bottom viewport progressive blur (auto-fades near footer) */}
      <GradualBlur
        position="bottom"
        target="page"
        height="4.5rem"
        strength={isLowEnd ? 1.2 : 1.7}
        divCount={isLowEnd ? 3 : 4}
        exponential={true}
        color="rgba(6, 9, 19, 0.82)"
        zIndex={45}
      />

      {/* Media query styling for responsive header */}
      <style>{`
        @media (min-width: 768px) {
          .desktop-nav { display: flex !important; }
          .mobile-menu-btn { display: none !important; }
        }
        @media (max-width: 767px) {
          .desktop-nav { display: none !important; }
          .mobile-menu-btn { display: flex !important; }
        }
      `}</style>
    </div>
    </ClickRipple>
  );
}
