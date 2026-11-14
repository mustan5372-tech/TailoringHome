import React, { useState, useEffect, useCallback } from 'react';
import {
  Save,
  Phone,
  Clock,
  MapPin,
  Database,
  Layers,
  Scissors,
  Sliders,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Lock,
  MessageCircle,
  ShieldCheck,
  Building,
} from 'lucide-react';

import { useAuth } from '../../context';
import { ROLES, hasRoleAccess } from '../../constants/roles';
import {
  fetchSiteSettings,
  updateSiteSettings,
  DEFAULT_SITE_SETTINGS,
} from '../../services/firebase/settings.service';
import { env } from '../../config/env.config';

import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AdminSectionHeader } from '../../components/admin/AdminSectionHeader';

export const AdminSettingsPage = () => {
  const { user, role } = useAuth();
  const isSuperAdmin = hasRoleAccess(role, ROLES.SUPER_ADMIN);

  // Settings State
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Form Fields
  // Tailoring Home
  const [tailoringName, setTailoringName] = useState('');
  const [tailoringSpecialty, setTailoringSpecialty] = useState('');
  const [tailoringPhone, setTailoringPhone] = useState('');
  const [tailoringPhoneDisplay, setTailoringPhoneDisplay] = useState('');
  const [tailoringWhatsapp, setTailoringWhatsapp] = useState('');
  const [tailoringLocation, setTailoringLocation] = useState('');

  // Fabric Home
  const [fabricName, setFabricName] = useState('');
  const [fabricSpecialty, setFabricSpecialty] = useState('');
  const [fabricPhone, setFabricPhone] = useState('');
  const [fabricPhoneDisplay, setFabricPhoneDisplay] = useState('');
  const [fabricWhatsapp, setFabricWhatsapp] = useState('');
  const [fabricLocation, setFabricLocation] = useState('');

  // Operating Schedule
  const [workingHours, setWorkingHours] = useState('');
  const [fullHours, setFullHours] = useState('');

  // Companion Cross-Promotion Copy
  const [tailoringToFabricCta, setTailoringToFabricCta] = useState('');
  const [fabricToTailoringCta, setFabricToTailoringCta] = useState('');

  // System Controls
  const [allowPublicInquiries, setAllowPublicInquiries] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Load settings from Firestore
  const loadSettings = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchSiteSettings();
      setSettings(data);

      // Populate form inputs
      setTailoringName(data.tailoringShop?.name || '');
      setTailoringSpecialty(data.tailoringShop?.specialty || '');
      setTailoringPhone(data.tailoringShop?.phone || '');
      setTailoringPhoneDisplay(data.tailoringShop?.phoneDisplay || '');
      setTailoringWhatsapp(data.tailoringShop?.whatsapp || '');
      setTailoringLocation(data.tailoringShop?.location || '');

      setFabricName(data.fabricShop?.name || '');
      setFabricSpecialty(data.fabricShop?.specialty || '');
      setFabricPhone(data.fabricShop?.phone || '');
      setFabricPhoneDisplay(data.fabricShop?.phoneDisplay || '');
      setFabricWhatsapp(data.fabricShop?.whatsapp || '');
      setFabricLocation(data.fabricShop?.location || '');

      setWorkingHours(data.workingHours || '');
      setFullHours(data.fullHours || '');

      setTailoringToFabricCta(data.companionShop?.tailoringToFabricCta || '');
      setFabricToTailoringCta(data.companionShop?.fabricToTailoringCta || '');

      setAllowPublicInquiries(
        data.system?.allowPublicInquiries !== undefined
          ? data.system.allowPublicInquiries
          : true
      );
      setMaintenanceMode(Boolean(data.system?.maintenanceMode));
    } catch (err) {
      console.error('[AdminSettings] Load error:', err);
      setErrorMessage(err.message || 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSiteSettings()
      .then((data) => {
        if (!active || !data) return;
        setSettings(data);
        setTailoringName(data.tailoringShop?.name || '');
        setTailoringSpecialty(data.tailoringShop?.specialty || '');
        setTailoringPhone(data.tailoringShop?.phone || '');
        setTailoringPhoneDisplay(data.tailoringShop?.phoneDisplay || '');
        setTailoringWhatsapp(data.tailoringShop?.whatsapp || '');
        setTailoringLocation(data.tailoringShop?.location || '');

        setFabricName(data.fabricShop?.name || '');
        setFabricSpecialty(data.fabricShop?.specialty || '');
        setFabricPhone(data.fabricShop?.phone || '');
        setFabricPhoneDisplay(data.fabricShop?.phoneDisplay || '');
        setFabricWhatsapp(data.fabricShop?.whatsapp || '');
        setFabricLocation(data.fabricShop?.location || '');

        setWorkingHours(data.workingHours || '');
        setFullHours(data.fullHours || '');

        setTailoringToFabricCta(data.companionShop?.tailoringToFabricCta || '');
        setFabricToTailoringCta(data.companionShop?.fabricToTailoringCta || '');

        setAllowPublicInquiries(
          data.system?.allowPublicInquiries !== undefined
            ? data.system.allowPublicInquiries
            : true
        );
        setMaintenanceMode(Boolean(data.system?.maintenanceMode));
        setLoading(false);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(err.message || 'Failed to load settings.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Handle Save
  const handleSaveSettings = async (e) => {
    e?.preventDefault();
    if (!isSuperAdmin) {
      setErrorMessage('Permission denied: Only Super Administrators can modify site settings.');
      return;
    }

    setIsSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    const payload = {
      tailoringShop: {
        name: tailoringName,
        specialty: tailoringSpecialty,
        phone: tailoringPhone,
        phoneDisplay: tailoringPhoneDisplay,
        whatsapp: tailoringWhatsapp,
        location: tailoringLocation,
      },
      fabricShop: {
        name: fabricName,
        specialty: fabricSpecialty,
        phone: fabricPhone,
        phoneDisplay: fabricPhoneDisplay,
        whatsapp: fabricWhatsapp,
        location: fabricLocation,
      },
      workingHours,
      fullHours,
      companionShop: {
        tailoringToFabricCta,
        fabricToTailoringCta,
      },
      system: {
        allowPublicInquiries,
        maintenanceMode,
      },
    };

    try {
      const updated = await updateSiteSettings({
        settingsData: payload,
        user,
        role,
      });

      setSettings(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 5000);
    } catch (err) {
      console.error('[AdminSettings] Save error:', err);
      setErrorMessage(err.message || 'Failed to persist settings to database.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* Standardized Header */}
      <AdminSectionHeader
        title="Boutique & Atelier Settings"
        subtitle="Configure verified contact information, atelier operating hours, and public website preferences."
        badgeText="Site Settings"
        badgeVariant="chocolate"
        badgeIcon={Sliders}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadSettings}
              disabled={loading || isSaving}
            >
              Reload
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Save}
              onClick={handleSaveSettings}
              disabled={!isSuperAdmin || isSaving || loading}
            >
              {isSaving ? 'Saving Changes...' : 'Save Preferences'}
            </Button>
          </div>
        }
      />

      {/* Permission Clearance Banner */}
      {!isSuperAdmin && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-sm text-xs text-amber-900 flex items-center gap-2 shadow-2xs">
          <Lock className="h-4 w-4 text-amber-700 shrink-0" />
          <span>
            <strong>Read-Only Access:</strong> Modifying boutique parameters is restricted exclusively to
            Super Administrators. Changes made here affect public brand metadata and contact channels.
          </span>
        </div>
      )}

      {/* Save Success Alert */}
      {saveSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-900 flex items-center gap-2 shadow-2xs animate-fade-in">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Preferences Saved:</strong> Site configuration and contact channels have been persistently updated
            in Firestore. The public website now reflects the latest verified details.
          </span>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-900 flex items-center gap-2 shadow-2xs animate-fade-in">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Two Column Business Info Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ================================================================= */}
          {/* Tailoring Home Card                                               */}
          {/* ================================================================= */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2 text-maroon-800">
                <Scissors className="h-5 w-5" />
                <h2 className="font-serif font-bold text-lg text-chocolate-900">
                  Tailoring Home Information
                </h2>
              </div>
              <Badge variant="maroon" size="xs">
                Stitching Atelier
              </Badge>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Atelier Business Name
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={tailoringName}
                  onChange={(e) => setTailoringName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Craftsmanship Specialty
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={tailoringSpecialty}
                  onChange={(e) => setTailoringSpecialty(e.target.value)}
                  placeholder="e.g. Custom bespoke stitching, suits, traditional wear & alterations"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Direct Phone (Dialable)
                  </label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-chocolate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled={!isSuperAdmin || loading}
                      value={tailoringPhone}
                      onChange={(e) => setTailoringPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-mono text-xs focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Display Phone Format
                  </label>
                  <input
                    type="text"
                    disabled={!isSuperAdmin || loading}
                    value={tailoringPhoneDisplay}
                    onChange={(e) => setTailoringPhoneDisplay(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  WhatsApp Inquiry Line (International format with country code)
                </label>
                <div className="relative">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    disabled={!isSuperAdmin || loading}
                    value={tailoringWhatsapp}
                    onChange={(e) => setTailoringWhatsapp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-mono text-xs focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                  />
                </div>
                {tailoringWhatsapp && (
                  <span className="text-[10px] text-chocolate-500 font-mono mt-1 block">
                    Public wa.me link: wa.me/{tailoringWhatsapp.replace(/[^0-9]/g, '')}
                  </span>
                )}
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Atelier Address & Location
                </label>
                <div className="relative">
                  <MapPin className="h-3.5 w-3.5 text-maroon-700 absolute left-2.5 top-3" />
                  <textarea
                    rows={2}
                    disabled={!isSuperAdmin || loading}
                    value={tailoringLocation}
                    onChange={(e) => setTailoringLocation(e.target.value)}
                    placeholder="Full street address, landmark, city, postal code"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75 leading-relaxed"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* ================================================================= */}
          {/* Fabric Home Card                                                  */}
          {/* ================================================================= */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2 text-chocolate-800">
                <Layers className="h-5 w-5" />
                <h2 className="font-serif font-bold text-lg text-chocolate-900">
                  Fabric Home Information
                </h2>
              </div>
              <Badge variant="chocolate" size="xs">
                Textile Store
              </Badge>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Showroom Business Name
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={fabricName}
                  onChange={(e) => setFabricName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Textile Selection Specialty
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={fabricSpecialty}
                  onChange={(e) => setFabricSpecialty(e.target.value)}
                  placeholder="e.g. Pure silks, fine linens, cottons, brocades & designer textiles"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Direct Phone (Dialable)
                  </label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-chocolate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled={!isSuperAdmin || loading}
                      value={fabricPhone}
                      onChange={(e) => setFabricPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-mono text-xs focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Display Phone Format
                  </label>
                  <input
                    type="text"
                    disabled={!isSuperAdmin || loading}
                    value={fabricPhoneDisplay}
                    onChange={(e) => setFabricPhoneDisplay(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  WhatsApp Inquiry Line (International format with country code)
                </label>
                <div className="relative">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    disabled={!isSuperAdmin || loading}
                    value={fabricWhatsapp}
                    onChange={(e) => setFabricWhatsapp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-mono text-xs focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                  />
                </div>
                {fabricWhatsapp && (
                  <span className="text-[10px] text-chocolate-500 font-mono mt-1 block">
                    Public wa.me link: wa.me/{fabricWhatsapp.replace(/[^0-9]/g, '')}
                  </span>
                )}
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Textile Store Address & Location
                </label>
                <div className="relative">
                  <MapPin className="h-3.5 w-3.5 text-chocolate-700 absolute left-2.5 top-3" />
                  <textarea
                    rows={2}
                    disabled={!isSuperAdmin || loading}
                    value={fabricLocation}
                    onChange={(e) => setFabricLocation(e.target.value)}
                    placeholder="Full street address, landmark, city, postal code"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm pl-8 pr-2 py-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75 leading-relaxed"
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* =================================================================== */}
        {/* Operating Hours & Cross-Promotion CTAs                              */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Operating Hours Card */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center gap-2 text-chocolate-900 font-serif font-bold text-base border-b border-cream-border pb-2">
              <Clock className="h-4 w-4 text-gold-dark" />
              <span>Visiting Hours & Atelier Operating Schedule</span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Standard Visiting Hours (Header & Footer display)
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={workingHours}
                  onChange={(e) => setWorkingHours(e.target.value)}
                  placeholder="e.g. Mon – Sat: 10:30 AM – 8:30 PM | Sun: Closed"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Full Consultation Schedule (About & Contact page display)
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin || loading}
                  value={fullHours}
                  onChange={(e) => setFullHours(e.target.value)}
                  placeholder="e.g. Monday to Saturday 10:30 AM – 8:30 PM, Friday prayer recess 12:30 PM – 2:30 PM"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75"
                />
              </div>
            </div>
          </Card>

          {/* Cross-Promotion Companion Copy */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center gap-2 text-chocolate-900 font-serif font-bold text-base border-b border-cream-border pb-2">
              <Building className="h-4 w-4 text-maroon-800" />
              <span>Twin Boutique Cross-Promotion Callouts</span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Tailoring-to-Fabric Recommendation Copy
                </label>
                <textarea
                  rows={2}
                  disabled={!isSuperAdmin || loading}
                  value={tailoringToFabricCta}
                  onChange={(e) => setTailoringToFabricCta(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75 leading-relaxed"
                />
              </div>

              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Fabric-to-Tailoring Recommendation Copy
                </label>
                <textarea
                  rows={2}
                  disabled={!isSuperAdmin || loading}
                  value={fabricToTailoringCta}
                  onChange={(e) => setFabricToTailoringCta(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-75 leading-relaxed"
                />
              </div>
            </div>
          </Card>
        </div>

        {/* =================================================================== */}
        {/* System & Architecture Flags                                         */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Controls */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center gap-2 text-chocolate-900 font-serif font-bold text-base border-b border-cream-border pb-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>Public Service Channels</span>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between p-3 rounded-sm bg-stone-50 border border-stone-200 cursor-pointer">
                <div>
                  <div className="font-semibold text-chocolate-900">Allow Public Enquiries</div>
                  <div className="text-[11px] text-chocolate-500">
                    Accept customer contact form submissions into the Firestore enquiry inbox.
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin || loading}
                  checked={allowPublicInquiries}
                  onChange={(e) => setAllowPublicInquiries(e.target.checked)}
                  className="rounded-xs text-maroon-800 focus:ring-maroon-800 h-4 w-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-sm bg-stone-50 border border-stone-200 cursor-pointer">
                <div>
                  <div className="font-semibold text-chocolate-900">Maintenance Mode Banner</div>
                  <div className="text-[11px] text-chocolate-500">
                    Display a temporary atelier refurbishment notice on the public website.
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin || loading}
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="rounded-xs text-maroon-800 focus:ring-maroon-800 h-4 w-4 cursor-pointer"
                />
              </label>
            </div>
          </Card>

          {/* Architecture & Environment Diagnostics */}
          <Card variant="default" className="border border-cream-border space-y-4 shadow-2xs">
            <div className="flex items-center gap-2 text-chocolate-900 font-serif font-bold text-base border-b border-cream-border pb-2">
              <Database className="h-4 w-4 text-maroon-800" />
              <span>Deployment & Persistence Diagnostics</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-2 rounded-sm bg-stone-50 border border-stone-200">
                <span className="font-semibold text-chocolate-900">Current Environment</span>
                <span className="font-mono text-gold-dark font-bold uppercase">{env.mode}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-sm bg-stone-50 border border-stone-200">
                <span className="font-semibold text-chocolate-900">Firestore Settings Collection</span>
                <span className="font-mono text-chocolate-700">{env.firestorePrefix}site_settings</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-sm bg-stone-50 border border-stone-200">
                <span className="font-semibold text-chocolate-900">Last Database Synchronization</span>
                <span className="font-mono text-chocolate-600 text-[11px]">
                  {settings.updatedAt ? new Date(settings.updatedAt.toDate ? settings.updatedAt.toDate() : settings.updatedAt).toLocaleString() : 'Baseline Default'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-sm bg-stone-50 border border-stone-200">
                <span className="font-semibold text-chocolate-900">Updated By</span>
                <span className="font-mono text-chocolate-600 text-[11px]">
                  {settings.updatedBy || 'System Baseline'}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Floating / Bottom Save Bar */}
        {isSuperAdmin && (
          <div className="bg-white p-4 rounded-sm border border-gold/40 shadow-md flex items-center justify-between">
            <span className="text-xs text-chocolate-600">
              Ensure contact numbers include proper country codes for WhatsApp and telephone dialing.
            </span>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Save}
              disabled={isSaving || loading}
            >
              {isSaving ? 'Saving Changes...' : 'Save Preferences'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
};

export default AdminSettingsPage;
