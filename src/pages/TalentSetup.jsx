import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ChevronRight, ChevronLeft, Camera, Upload, Music, Star, Banknote, Check, X, Loader2, Zap, Share2, Eye, Video, Sparkles } from 'lucide-react';
import Logo from '@/components/Logo';
import MobileSheetSelect from '@/components/MobileSheetSelect';
import CameraCapture from '@/components/CameraCapture';
import { isVideoUrl, isAudioUrl, isImageUrl } from '@/lib/mediaType';
import { CURRENCIES, currencySymbol, money } from '@/lib/currency';
import { MUSIC_GENRES, isMusicAct } from '@/lib/musicGenres';

// Downscale large photos before upload — keeps setup uploads fast on mobile data
function compressImage(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') { resolve(file); return; }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const max = 1200;
      let { width, height } = img;
      if (width > max || height > max) {
        const scale = Math.min(max / width, max / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob && blob.size < file.size) resolve(new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
        else resolve(file);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); resolve(file); };
    img.src = objectUrl;
  });
}

const TALENT_CATEGORIES = [
  { value: 'dj', label: 'DJ', icon: '🎧' },
  { value: 'dancer', label: 'Dancer / Fire Dancer', icon: '💃' },
  { value: 'drag_performer', label: 'Drag Performer', icon: '👑' },
  { value: 'band', label: 'Band / Quartet', icon: '🎸' },
  { value: 'guitarist', label: 'Guitarist', icon: '🎸' },
  { value: 'singer', label: 'Singer', icon: '🎤' },
  { value: 'pianist', label: 'Pianist / Organ Player', icon: '🎹' },
  { value: 'harpist', label: 'Harpist', icon: '🎵' },
  { value: 'saxophonist', label: 'Saxophonist', icon: '🎷' },
  { value: 'flute_player', label: 'Flute Player', icon: '🎶' },
  { value: 'drummer', label: 'Drummer', icon: '🥁' },
  { value: 'violinist', label: 'Violinist', icon: '🎻' },
  { value: 'cello_player', label: 'Cello Player', icon: '🎻' },
  { value: 'cellist', label: 'Cellist', icon: '🎻' },
  { value: 'rapper', label: 'Rapper', icon: '🎤' },
  { value: 'magician', label: 'Magician / Mentalist / Illusionist', icon: '🎩' },
  { value: 'choreographer', label: 'Choreographer', icon: '🩰' },
  { value: 'circus_performer', label: 'Circus Performer', icon: '🎪' },
  { value: 'vr_artist', label: 'VR Artist', icon: '🥽' },
  { value: 'fortune_teller', label: 'Fortune Teller / Psychic', icon: '🔮' },
  { value: 'juggler', label: 'Juggler', icon: '🤹' },
  { value: 'caricature_artist', label: 'Caricature Artist', icon: '🎨' },
  { value: 'face_painter', label: 'Face Painter', icon: '🖌️' },
  { value: 'mixing_mastering_engineer', label: 'Mixing & Mastering Engineer', icon: '🎛️' },
  { value: 'comedian', label: 'Comedian', icon: '😂' },
  { value: 'tribute_act', label: 'Tribute Act', icon: '🎤' },
  { value: 'impersonator', label: 'Impersonator', icon: '🎭' },
  { value: 'pyrotechnics', label: 'Pyrotechnics / Drone Display', icon: '🎆' },
  { value: 'live_painter', label: 'Live Painter', icon: '🖼️' },
  { value: 'photographer', label: 'Photography / Filmmaker', icon: '📸' },
  { value: 'lighting_specialist', label: 'Lighting Specialist', icon: '💡' },
  { value: 'bagpiper', label: 'Bagpiper', icon: '🎶' },
  { value: 'harmonica_player', label: 'Harmonica Player', icon: '🎶' },
  { value: 'songwriter', label: 'Songwriter', icon: '✍️' },
  { value: 'composer', label: 'Composer', icon: '🎼' },
  { value: 'choir', label: 'Choir', icon: '🎶' },
  { value: 'orchestra', label: 'Orchestra', icon: '🎻' },
  { value: 'sound_engineer', label: 'Sound Engineer', icon: '🎚️' },
  { value: 'mc_entertainer', label: 'MC / Entertainer', icon: '🎙️' },
];

const EMPTY_FORM = { stage_name: '', talent_category: '', talent_categories: [], bio: '', currency: 'GBP', hourly_rate: '', evening_rate: '', day_rate: '', minimum_hours: '1', location_city: '', location_radius: '25', experience_years: '', specialties: [], genres: [], profile_photo: '', media_gallery: [], equipment_provided: [], last_minute_available: false, social_links: { instagram: '', tiktok: '', facebook: '', youtube: '', website: '' } };

// Unfinished wizard answers live on this device, keyed to the person filling it in
const draftKey = (userId) => `gt_talentsetup_draft_${userId}`;

export default function TalentSetup() {
  const urlParams = new URLSearchParams(window.location.search);
  const isEdit = urlParams.get('edit') === 'true';

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [existingProfile, setExistingProfile] = useState(null);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [profileVideo, setProfileVideo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [specialtyInput, setSpecialtyInput] = useState('');

  useEffect(() => { loadUser(); }, []);

  const loadUser = async () => {
    const currentUser = await base44.auth.me();
    setUser(currentUser);
    const profiles = await base44.entities.TalentProfile.filter({ user_id: currentUser.id });
    if (profiles.length > 0) {
      const profile = profiles[0];
      setExistingProfile(profile);
      setFormData({ stage_name: profile.stage_name || '', talent_category: profile.talent_category || '', talent_categories: profile.talent_categories?.length ? profile.talent_categories : (profile.talent_category ? [profile.talent_category] : []), bio: profile.bio || '', currency: profile.currency || 'GBP', hourly_rate: profile.hourly_rate?.toString() || '', evening_rate: profile.evening_rate?.toString() || '', day_rate: profile.day_rate?.toString() || '', minimum_hours: profile.minimum_hours?.toString() || '1', location_city: profile.location_city || '', location_radius: profile.location_radius?.toString() || '25', experience_years: profile.experience_years?.toString() || '', specialties: profile.specialties || [], genres: profile.genres || [], profile_photo: profile.profile_photo || '', profile_video: profile.profile_video || '', media_gallery: profile.media_gallery || [], equipment_provided: profile.equipment_provided || [], last_minute_available: profile.last_minute_available || false, social_links: { instagram: profile.social_links?.instagram || '', tiktok: profile.social_links?.tiktok || '', facebook: profile.social_links?.facebook || '', youtube: profile.social_links?.youtube || '', website: profile.social_links?.website || '' } });
      setProfileVideo(profile.profile_video || null);
      setProfilePhoto(profile.profile_photo);
    } else if (currentUser.preferred_city) {
      setFormData(prev => ({ ...prev, location_city: currentUser.preferred_city }));
    }
    // Restore an unfinished draft — a reload or a detour must not wipe the wizard
    let draft = null;
    try { draft = JSON.parse(sessionStorage.getItem(draftKey(currentUser.id)) || 'null'); } catch { /* ignore */ }
    if (draft && draft.step > 1 && draft.formData) {
      setFormData(prev => ({ ...prev, ...draft.formData }));
      if (draft.profilePhoto) setProfilePhoto(draft.profilePhoto);
      if (draft.profileVideo) setProfileVideo(draft.profileVideo);
      setStep(draft.step);
    }
    setInitialLoading(false);
  };

  // Keep the wizard's answers on this device so nothing typed is ever lost
  useEffect(() => {
    if (initialLoading || !user) return;
    try {
      sessionStorage.setItem(draftKey(user.id), JSON.stringify({ step, formData, profilePhoto, profileVideo }));
    } catch { /* storage unavailable — the wizard still works in memory */ }
  }, [initialLoading, user, step, formData, profilePhoto, profileVideo]);

  const [showCamera, setShowCamera] = useState(null); // null | 'video' | 'photo'

  const uploadAndApply = async (file, apply) => {
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      apply(file_url);
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoFile = async (file) => {
    const compressed = await compressImage(file);
    await uploadAndApply(compressed, (url) => {
      setProfilePhoto(url);
      setFormData(prev => ({ ...prev, profile_photo: url }));
    });
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) handlePhotoFile(file);
  };

  // The hero slot takes a photograph just as happily as a video or audio clip
  const handleVideoFile = async (file) => {
    const prepared = file.type?.startsWith('image/') ? await compressImage(file) : file;
    await uploadAndApply(prepared, (url) => {
      setProfileVideo(url);
      setFormData(prev => ({ ...prev, profile_video: url }));
    });
  };

  const handleVideoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) handleVideoFile(file);
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const prepared = await Promise.all(files.map(f => f.type.startsWith('image/') ? compressImage(f) : f));
      const results = await Promise.all(prepared.map(file => base44.integrations.Core.UploadFile({ file })));
      setFormData(prev => ({ ...prev, media_gallery: [...prev.media_gallery, ...results.map(r => r.file_url)].slice(0, 25) }));
    } finally {
      setUploading(false);
    }
  };

  const handleCameraCapture = (file) => {
    const kind = showCamera;
    setShowCamera(null);
    if (kind === 'photo') handlePhotoFile(file);
    else handleVideoFile(file);
  };

  const removeFromGallery = (index) => setFormData(prev => ({ ...prev, media_gallery: prev.media_gallery.filter((_, i) => i !== index) }));
  const addSpecialty = () => { if (specialtyInput.trim() && !formData.specialties.includes(specialtyInput.trim())) { setFormData(prev => ({ ...prev, specialties: [...prev.specialties, specialtyInput.trim()] })); setSpecialtyInput(''); } };
  const removeSpecialty = (index) => setFormData(prev => ({ ...prev, specialties: prev.specialties.filter((_, i) => i !== index) }));
  const toggleGenre = (genre) => setFormData(prev => ({
    ...prev,
    genres: prev.genres.includes(genre) ? prev.genres.filter(g => g !== genre) : [...prev.genres, genre]
  }));

  // AI profile helper (secure server-side function) — writes a catchy bio and suggests specialties
  const [aiBioLoading, setAiBioLoading] = useState(false);
  const [aiSpecLoading, setAiSpecLoading] = useState(false);
  const aiProfileContext = () => ({
    stage_name: formData.stage_name,
    category_label: formData.talent_categories.map(v => TALENT_CATEGORIES.find(c => c.value === v)?.label || v).join(', '),
    experience_years: formData.experience_years,
    location_city: formData.location_city,
    hourly_rate: formData.hourly_rate,
    specialties: formData.specialties,
    equipment: formData.equipment_provided,
  });

  const handleGenerateBio = async () => {
    setAiBioLoading(true);
    try {
      const res = await base44.functions.invoke('aiProfileHelper', { kind: 'bio', ...aiProfileContext(), current_bio: formData.bio });
      if (res.data?.bio) setFormData(prev => ({ ...prev, bio: res.data.bio }));
    } finally { setAiBioLoading(false); }
  };

  const handleSuggestSpecialties = async () => {
    setAiSpecLoading(true);
    try {
      const res = await base44.functions.invoke('aiProfileHelper', { kind: 'specialties', ...aiProfileContext() });
      const suggestions = (res.data?.specialties || []).filter(s => !formData.specialties.includes(s));
      if (suggestions.length > 0) setFormData(prev => ({ ...prev, specialties: [...prev.specialties, ...suggestions] }));
    } finally { setAiSpecLoading(false); }
  };

  const handleSubmit = async () => {
    setLoading(true);
    const profileData = { ...formData, talent_category: formData.talent_categories[0] || '', user_id: user.id, currency: formData.currency || 'GBP', hourly_rate: formData.hourly_rate ? parseFloat(formData.hourly_rate) : null, evening_rate: formData.evening_rate ? parseFloat(formData.evening_rate) : null, day_rate: formData.day_rate ? parseFloat(formData.day_rate) : null, minimum_hours: parseInt(formData.minimum_hours), location_radius: parseInt(formData.location_radius), experience_years: formData.experience_years ? parseInt(formData.experience_years) : null, last_minute_available: !!formData.last_minute_available, is_available: true };
    // Best-effort geocoding — lets the talent show up for nearby event-city searches
    const needsGeo = formData.location_city && (!existingProfile || existingProfile.location_city !== formData.location_city || existingProfile.lat == null);
    if (needsGeo) {
      try {
        const geoRes = await base44.functions.invoke('geocodeCity', { city: formData.location_city });
        if (geoRes.data?.lat != null) { profileData.lat = geoRes.data.lat; profileData.lng = geoRes.data.lng; }
      } catch (e) { /* geocoding is optional — save continues without it */ }
    }
    let savedProfile;
    if (existingProfile) {
      savedProfile = await base44.entities.TalentProfile.update(existingProfile.id, profileData);
    } else {
      // Protected fields (is_verified, rating stats) come from schema defaults / backend only
      savedProfile = await base44.entities.TalentProfile.create(profileData);
    }
    const profileId = savedProfile?.id || existingProfile?.id;
    try { sessionStorage.removeItem(draftKey(user.id)); } catch { /* ignore */ }
    window.location.href = profileId ? `/TalentProfile?id=${profileId}` : createPageUrl('Dashboard');
  };

  if (initialLoading) return (<div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-purple-500" /></div>);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 pb-28">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-orange-600/20 rounded-full blur-3xl" />
        <div className="absolute bottom-20 -left-40 w-80 h-80 bg-purple-500/15 rounded-full blur-3xl" />
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative z-10 w-full max-w-2xl">
        <div className="relative text-center mb-8">
          <button
            type="button"
            onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.href = createPageUrl('Dashboard'); }}
            className="absolute left-0 top-0 flex items-center gap-1.5 text-sm text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800 rounded-full px-4 py-2 transition-colors"
          >
            <X className="w-4 h-4" />
            Exit
          </button>
          <Logo className="h-12 w-auto mx-auto mb-4" />
          <h1 className="text-xl font-bold">{existingProfile ? 'Edit' : 'Create'} Your Profile</h1>
          {existingProfile && (
            <Link to={`/TalentProfile?id=${existingProfile.id}`} className="inline-flex items-center gap-1.5 mt-3 text-sm text-purple-300 hover:text-purple-200 transition-colors">
              <Eye className="w-4 h-4" />
              Preview my profile as customers see it
            </Link>
          )}
        </div>

        <div className="flex gap-2 mb-10">{[1, 2, 3, 4, 5].map(i => (<div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= step ? 'bg-gradient-to-r from-orange-500 to-purple-500' : 'bg-slate-800'}`} />))}</div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="text-center mb-6"><Music className="w-10 h-10 text-orange-400 mx-auto mb-3" /><h2 className="text-xl font-semibold">Basic Info</h2></div>
              <div className="space-y-4">
                <div><Label className="text-slate-400">Stage Name</Label><Input value={formData.stage_name} onChange={(e) => setFormData({ ...formData, stage_name: e.target.value })} placeholder="e.g. DJ Shadow" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">Categories</Label>
                  <p className="text-xs text-slate-500 mt-1 mb-2">Select everything you do — you can be discovered in each one.</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {TALENT_CATEGORIES.map(cat => {
                      const active = formData.talent_categories.includes(cat.value);
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => setFormData(prev => ({
                            ...prev,
                            talent_categories: active
                              ? prev.talent_categories.filter(c => c !== cat.value)
                              : [...prev.talent_categories, cat.value]
                          }))}
                          className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all ${
                            active
                              ? 'bg-orange-600 border-orange-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          {cat.icon} {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div><Label className="text-slate-400">Years of Experience</Label><Input type="number" value={formData.experience_years} onChange={(e) => setFormData({ ...formData, experience_years: e.target.value })} placeholder="e.g. 5" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
              </div>
              <div className="flex justify-end pt-4"><Button onClick={() => setStep(2)} disabled={!formData.stage_name || formData.talent_categories.length === 0} className="bg-gradient-to-r from-orange-600 to-orange-500">Continue<ChevronRight className="w-4 h-4 ml-2" /></Button></div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="text-center mb-6"><Star className="w-10 h-10 text-purple-400 mx-auto mb-3" /><h2 className="text-xl font-semibold">Your Story</h2></div>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-slate-400">Bio</Label>
                    <button type="button" onClick={handleGenerateBio} disabled={aiBioLoading} className="flex items-center gap-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 disabled:opacity-50">
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiBioLoading ? 'Writing...' : 'Write it for me'}
                    </button>
                  </div>
                  <Textarea value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} placeholder="Tell seekers about yourself — or let AI write a bio that catches the eye..." className="bg-slate-900 border-slate-800 h-32 mt-2 resize-none" />
                  <p className="text-xs text-slate-500 mt-1">The AI draft uses your details from this form — edit it as much as you like.</p>
                </div>
                <div><Label className="text-slate-400">Specialties</Label>
                  <div className="flex gap-2 mt-2"><Input value={specialtyInput} onChange={(e) => setSpecialtyInput(e.target.value)} placeholder="e.g. Wedding DJ" className="bg-slate-900 border-slate-800" onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSpecialty())} /><Button onClick={addSpecialty} variant="outline" className="border-slate-700">Add</Button></div>
                  <button type="button" onClick={handleSuggestSpecialties} disabled={aiSpecLoading} className="flex items-center gap-1.5 text-xs text-purple-300 hover:text-purple-200 disabled:opacity-50 mt-2"><Sparkles className="w-3.5 h-3.5" />{aiSpecLoading ? 'Thinking...' : 'Suggest specialties with AI'}</button>
                  {formData.specialties.length > 0 && (<div className="flex flex-wrap gap-2 mt-3">{formData.specialties.map((s, i) => (<span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-purple-500/20 text-purple-300 rounded-full text-sm">{s}<button onClick={() => removeSpecialty(i)} className="hover:text-white"><X className="w-3 h-3" /></button></span>))}</div>)}
                </div>

                {/* Music genres — bands, DJs and other music acts so seekers can
                    filter for a style (e.g. a band that plays disco / house) */}
                {isMusicAct(formData.talent_categories) && (
                  <div>
                    <Label className="text-slate-400">Music genres you play</Label>
                    <p className="text-xs text-slate-500 mt-1 mb-2">Pick as many as you like — seekers filter by these.</p>
                    <div className="flex flex-wrap gap-2">
                      {MUSIC_GENRES.map(genre => {
                        const active = formData.genres.includes(genre);
                        return (
                          <button
                            key={genre}
                            type="button"
                            onClick={() => toggleGenre(genre)}
                            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                              active
                                ? 'bg-purple-600 border-purple-500 text-white'
                                : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                            }`}
                          >
                            {genre}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <Label className="text-slate-400">Equipment You Provide</Label>
                  <p className="text-xs text-slate-500 mt-1 mb-3">Let bookers know what you bring to the event</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: 'sound_system', label: '🔊 Sound System' },
                      { value: 'lighting', label: '💡 Lighting' },
                      { value: 'microphones', label: '🎤 Microphones' },
                      { value: 'back_lights', label: '🔦 Back Lights' },
                      { value: 'fog_machine', label: '🌫️ Fog Machine' },
                      { value: 'stage', label: '🎪 Stage' },
                    ].map(eq => {
                      const active = formData.equipment_provided.includes(eq.value);
                      return (
                        <button
                          key={eq.value}
                          type="button"
                          onClick={() => setFormData(prev => ({
                            ...prev,
                            equipment_provided: active
                              ? prev.equipment_provided.filter(e => e !== eq.value)
                              : [...prev.equipment_provided, eq.value]
                          }))}
                          className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all ${
                            active
                              ? 'bg-orange-600 border-orange-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          {eq.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex gap-3 pt-4"><Button variant="outline" onClick={() => setStep(1)} className="flex-1 bg-transparent border-slate-700"><ChevronLeft className="w-4 h-4 mr-2" />Back</Button><Button onClick={() => setStep(3)} className="flex-1 bg-gradient-to-r from-orange-600 to-orange-500">Continue<ChevronRight className="w-4 h-4 ml-2" /></Button></div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="text-center mb-6"><Banknote className="w-10 h-10 text-green-400 mx-auto mb-3" /><h2 className="text-xl font-semibold">Pricing & Location</h2></div>
              <div>
                <Label className="text-slate-400">Your Rates ({currencySymbol(formData.currency)})</Label>
                <p className="text-xs text-slate-500 mt-1 mb-3">Fill in whichever ways you charge — at least one is needed.</p>
                <div className="mb-4">
                  <Label className="text-xs text-slate-400">Currency</Label>
                  <MobileSheetSelect value={formData.currency || 'GBP'} onChange={(value) => setFormData({ ...formData, currency: value })} options={CURRENCIES.map(c => ({ value: c.code, label: c.label }))} title="Currency" triggerClassName="bg-slate-900 border-slate-800 h-12 mt-2" contentClassName="bg-slate-900 border-slate-800" />
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div><Label className="text-xs text-slate-400">Per Hour</Label><Input type="number" value={formData.hourly_rate} onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })} placeholder="e.g. 150" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                  <div><Label className="text-xs text-slate-400">Evening Rate</Label><Input type="number" value={formData.evening_rate} onChange={(e) => setFormData({ ...formData, evening_rate: e.target.value })} placeholder="e.g. 400" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                  <div><Label className="text-xs text-slate-400">Day Rate</Label><Input type="number" value={formData.day_rate} onChange={(e) => setFormData({ ...formData, day_rate: e.target.value })} placeholder="e.g. 600" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label className="text-slate-400">Min Hours</Label><MobileSheetSelect value={formData.minimum_hours} onChange={(value) => setFormData({ ...formData, minimum_hours: value })} options={[1,2,3,4,5,6].map(h => ({ value: h.toString(), label: `${h}h` }))} title="Minimum Hours" triggerClassName="bg-slate-900 border-slate-800 h-12 mt-2" contentClassName="bg-slate-900 border-slate-800" /></div>
                <div><Label className="text-slate-400">City</Label><Input value={formData.location_city} onChange={(e) => setFormData({ ...formData, location_city: e.target.value })} placeholder="London" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">Travel Radius</Label><MobileSheetSelect value={formData.location_radius} onChange={(value) => setFormData({ ...formData, location_radius: value })} options={[...[10,25,50,100,200,500,1000].map(r => ({ value: r.toString(), label: `${r} miles` })), { value: '25000', label: 'Worldwide — anywhere' }]} title="Travel Radius" triggerClassName="bg-slate-900 border-slate-800 h-12 mt-2" contentClassName="bg-slate-900 border-slate-800" />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, location_radius: prev.location_radius === '25000' ? '25' : '25000' }))}
                    className={`w-full flex items-center gap-3 mt-3 px-4 py-3.5 rounded-2xl border-2 text-sm font-semibold transition-all text-left ${
                      formData.location_radius === '25000'
                        ? 'bg-orange-500/10 border-orange-500 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <span className="text-xl">✈️</span>
                    <span className="flex-1">I'll go anywhere — no distance limit</span>
                    <span className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${formData.location_radius === '25000' ? 'bg-orange-600 border-orange-500' : 'border-slate-600'}`}>
                      {formData.location_radius === '25000' && <Check className="w-4 h-4 text-white" />}
                    </span>
                  </button></div>
              </div>

              <div
                onClick={() => setFormData(prev => ({ ...prev, last_minute_available: !prev.last_minute_available }))}
                className={`flex items-center justify-between p-5 rounded-2xl border-2 cursor-pointer transition-all ${formData.last_minute_available ? 'border-orange-500 bg-orange-500/10' : 'border-slate-700 bg-slate-900 hover:border-slate-600'}`}
              >
                <div className="flex items-start gap-3">
                  <Zap className={`w-5 h-5 mt-0.5 shrink-0 ${formData.last_minute_available ? 'text-orange-400' : 'text-slate-500'}`} />
                  <div>
                    <p className="font-bold text-white">Available for last-minute cover</p>
                    <p className="text-sm text-slate-400 mt-1">Opt in to take on urgent bookings (same-day or within a week). You'll be shown first to seekers needing cover at short notice.</p>
                  </div>
                </div>
                <div className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ml-4 ${formData.last_minute_available ? 'bg-orange-500' : 'bg-slate-700'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${formData.last_minute_available ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </div>
              </div>

              <div className="flex gap-3 pt-4"><Button variant="outline" onClick={() => setStep(2)} className="flex-1 bg-transparent border-slate-700"><ChevronLeft className="w-4 h-4 mr-2" />Back</Button><Button onClick={() => setStep(4)} disabled={(!formData.hourly_rate && !formData.evening_rate && !formData.day_rate) || !formData.location_city} className="flex-1 bg-gradient-to-r from-orange-600 to-orange-500">Continue<ChevronRight className="w-4 h-4 ml-2" /></Button></div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="text-center mb-6"><Video className="w-10 h-10 text-pink-400 mx-auto mb-3" /><h2 className="text-xl font-semibold">Showcase Your Best Work</h2></div>
              <div className="p-4 rounded-xl bg-gradient-to-r from-orange-500/20 to-purple-500/20 border border-orange-500/40 mb-6 flex items-start gap-3"><Sparkles className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" /><p className="text-sm text-orange-100"><strong>Tip:</strong> Lead with your best work — a photograph, a music clip or a video. Profiles with media up top get up to 5× more views. This is the first thing people see!</p></div>
              <div>
                <Label className="text-slate-400">Best Work — Photography, Music or Video <span className="text-orange-400 text-xs font-normal">★ shown first on your profile</span></Label>
                <p className="text-xs text-slate-500 mt-1 mb-3">Upload your strongest piece of work: a photograph, a music clip or a video. This is the first thing people see, so it's highly recommended! Supports JPG, PNG, MP4, MOV, MP3, WAV.</p>
                <div className="flex items-center gap-4">
                  {profileVideo ? (
                    <div className="flex-1">
                      {isImageUrl(profileVideo) ? (
                        <img src={profileVideo} alt="Best work" className="w-full rounded-xl max-h-40 object-cover bg-slate-900" />
                      ) : profileVideo.match(/\.(mp4|mov|webm)/i) ? (
                        <video src={profileVideo} controls className="w-full rounded-xl max-h-40 bg-slate-900" />
                      ) : (
                        <audio src={profileVideo} controls className="w-full" />
                      )}
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-slate-900 border-2 border-dashed border-orange-500/50 flex items-center justify-center shrink-0">
                      <Video className="w-8 h-8 text-orange-500/60" />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer"><input type="file" accept="image/*,video/*,audio/*" onChange={handleVideoUpload} className="hidden" /><div className="px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-lg text-sm font-medium">{uploading ? 'Uploading...' : profileVideo ? 'Replace Work' : 'Upload Work'}</div></label>
                    <button type="button" onClick={() => setShowCamera('video')} className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"><Camera className="w-3.5 h-3.5" />Record with Camera</button>
                    {profileVideo && <button type="button" onClick={() => { setProfileVideo(null); setFormData(prev => ({ ...prev, profile_video: '' })); }} className="px-4 py-2 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded-lg text-sm">Remove</button>}
                  </div>
                </div>
              </div>

              <div><Label className="text-slate-400">Profile Photo</Label>
                <div className="mt-3 flex items-center gap-6">
                  <div className="w-24 h-24 rounded-2xl bg-slate-900 border-2 border-dashed border-slate-700 flex items-center justify-center overflow-hidden">{profilePhoto ? <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" /> : <Camera className="w-8 h-8 text-slate-600" />}</div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer"><input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" /><div className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm font-medium">{uploading ? 'Uploading...' : 'Upload'}</div></label>
                    <button type="button" onClick={() => setShowCamera('photo')} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"><Camera className="w-3.5 h-3.5" />Take Photo</button>
                    {profilePhoto && <button type="button" onClick={() => { setProfilePhoto(null); setFormData(prev => ({ ...prev, profile_photo: '' })); }} className="px-4 py-2 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded-lg text-sm">Remove</button>}
                  </div>
                </div>
              </div>

              <div><Label className="text-slate-400">Gallery — photos, videos & audio clips (up to 25)</Label>
                <p className="text-xs text-slate-500 mt-1 mb-3">Add more clips of what you do — performances, sets, recordings. Mix photos, videos and audio freely.</p>
                <div className="mt-3 grid grid-cols-4 gap-3">
                  {formData.media_gallery.map((url, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden group bg-slate-900">
                      {isVideoUrl(url) ? (
                        <>
                          <video src={url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30"><Video className="w-6 h-6 text-white" /></div>
                        </>
                      ) : isAudioUrl(url) ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-purple-900/60 to-slate-900">
                          <Music className="w-6 h-6 text-purple-300" />
                          <span className="text-[10px] text-slate-400">Audio</span>
                        </div>
                      ) : (
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      )}
                      <button onClick={() => removeFromGallery(i)} className="absolute top-1 right-1 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center"><X className="w-4 h-4" /></button>
                    </div>
                  ))}
                  {formData.media_gallery.length < 25 && (<label className="aspect-square rounded-lg bg-slate-900 border-2 border-dashed border-slate-700 flex items-center justify-center cursor-pointer hover:border-slate-600"><input type="file" accept="image/*,video/*,audio/*" multiple onChange={handleGalleryUpload} className="hidden" /><Upload className="w-6 h-6 text-slate-600" /></label>)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><h3 className="font-medium mb-3 flex items-center gap-2"><Check className="w-4 h-4 text-green-400" />Summary</h3><div className="text-sm text-slate-400 space-y-1"><p><span className="text-white">{formData.stage_name}</span> • {formData.talent_categories.map(v => TALENT_CATEGORIES.find(c => c.value === v)?.label || v).join(', ')}</p><p>📍 {formData.location_city} • 💷 {[formData.hourly_rate && `${money(formData.hourly_rate, formData.currency)}/hr`, formData.evening_rate && `${money(formData.evening_rate, formData.currency)} evening`, formData.day_rate && `${money(formData.day_rate, formData.currency)} day`].filter(Boolean).join(' • ') || 'No rates set'}</p></div></div>
              <div className="flex gap-3 pt-4"><Button variant="outline" onClick={() => setStep(3)} className="flex-1 bg-transparent border-slate-700"><ChevronLeft className="w-4 h-4 mr-2" />Back</Button><Button onClick={() => setStep(5)} disabled={!formData.profile_photo && !profileVideo} className="flex-1 bg-gradient-to-r from-orange-600 via-pink-600 to-purple-600">Continue<ChevronRight className="w-4 h-4 ml-2" /></Button></div>
            </motion.div>
          )}

          {step === 5 && (
            <motion.div key="step5" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="text-center mb-6"><Share2 className="w-10 h-10 text-blue-400 mx-auto mb-3" /><h2 className="text-xl font-semibold">Social Media & Sharing</h2><p className="text-sm text-slate-400 mt-1">Link your profiles so bookers can see more of your work. Optional.</p></div>
              <div className="space-y-4">
                <div><Label className="text-slate-400">Instagram</Label><Input value={formData.social_links.instagram} onChange={(e) => setFormData({ ...formData, social_links: { ...formData.social_links, instagram: e.target.value } })} placeholder="@yourhandle or instagram.com/yourhandle" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">TikTok</Label><Input value={formData.social_links.tiktok} onChange={(e) => setFormData({ ...formData, social_links: { ...formData.social_links, tiktok: e.target.value } })} placeholder="@yourhandle or tiktok.com/@yourhandle" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">Facebook</Label><Input value={formData.social_links.facebook} onChange={(e) => setFormData({ ...formData, social_links: { ...formData.social_links, facebook: e.target.value } })} placeholder="facebook.com/yourpage" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">YouTube</Label><Input value={formData.social_links.youtube} onChange={(e) => setFormData({ ...formData, social_links: { ...formData.social_links, youtube: e.target.value } })} placeholder="youtube.com/@yourchannel" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
                <div><Label className="text-slate-400">Website</Label><Input value={formData.social_links.website} onChange={(e) => setFormData({ ...formData, social_links: { ...formData.social_links, website: e.target.value } })} placeholder="yourdomain.com" className="bg-slate-900 border-slate-800 h-12 mt-2" /></div>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-400"><p className="flex items-center gap-2"><Share2 className="w-4 h-4 text-blue-400 shrink-0" />After saving, you'll get a shareable link to your Grab Talent profile — post it on your socials to show you're available for work.</p></div>
              <div className="flex gap-3 pt-4"><Button variant="outline" onClick={() => setStep(4)} className="flex-1 bg-transparent border-slate-700"><ChevronLeft className="w-4 h-4 mr-2" />Back</Button><Button onClick={handleSubmit} disabled={loading} className="flex-1 bg-gradient-to-r from-orange-600 via-pink-600 to-purple-600">{loading ? 'Saving...' : existingProfile ? 'Save Changes' : 'Create Profile'}</Button></div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <CameraCapture open={showCamera !== null} mode={showCamera || 'video'} onClose={() => setShowCamera(null)} onCapture={handleCameraCapture} />
    </div>
  );
}