import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import MobileSheetSelect from '@/components/MobileSheetSelect';
import { Search } from 'lucide-react';
import { TALENT_CATEGORIES } from '@/lib/talentCategories';
import { MUSIC_GENRES } from '@/lib/musicGenres';

const EQUIPMENT = [
  { value: 'sound_system', label: '🔊 Sound System' },
  { value: 'lighting', label: '💡 Lighting' },
  { value: 'microphones', label: '🎤 Microphones' },
  { value: 'back_lights', label: '🔦 Back Lights' },
  { value: 'fog_machine', label: '🌫️ Fog Machine' },
  { value: 'stage', label: '🎪 Stage' },
];

// Discovery filter panel: plain-words search, categories, genres, place,
// budget, rating, verification, last-minute cover and equipment.
export default function DiscoverFilters({ filters, setFilters, onApply, onReset }) {
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-b border-zinc-800 overflow-hidden">
      <div className="p-5 space-y-5">
        {/* Search in plain words — genres, name, city, style */}
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Search — a genre, act name, city or style</label>
          <div className="flex gap-2">
            <Input
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') onApply(); }}
              placeholder='e.g. "disco band" or "house DJ Manchester"'
              className="bg-slate-900 border-slate-700"
            />
            <Button onClick={onApply} className="shrink-0 bg-purple-600 hover:bg-purple-500">
              <Search className="w-4 h-4 mr-1.5" />
              Search
            </Button>
          </div>
          <p className="text-xs text-slate-500 mt-1">Nothing quite right? We'll show the closest acts we have.</p>
        </div>

        {/* Row 1: Categories (multi-select) + City */}
        <div className="grid sm:grid-cols-2 gap-4 items-start">
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Categories — select as many as you like</label>
            <div className="flex flex-wrap gap-2">
              {TALENT_CATEGORIES.filter(c => c.value !== 'all').map(cat => {
                const active = filters.categories.includes(cat.value);
                return (
                  <button
                    key={cat.value}
                    onClick={() => setFilters(prev => ({
                      ...prev,
                      categories: active
                        ? prev.categories.filter(c => c !== cat.value)
                        : [...prev.categories, cat.value]
                    }))}
                    className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                      active
                        ? 'bg-purple-600 border-purple-500 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">City</label>
            <Input value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} placeholder="Any location" className="bg-slate-900 border-slate-700" />
            <label className="text-xs text-slate-400 mb-1 mt-3 block">Distance from event city</label>
            <MobileSheetSelect
              value={filters.maxDistance}
              onChange={(v) => setFilters({ ...filters, maxDistance: v })}
              options={[
                { value: 'any', label: 'Any distance' },
                { value: '10', label: 'Within 10 miles' },
                { value: '25', label: 'Within 25 miles' },
                { value: '50', label: 'Within 50 miles' },
                { value: '100', label: 'Within 100 miles' },
              ]}
              placeholder="Any distance"
              title="Travel Distance"
              triggerClassName="bg-slate-900 border-slate-700"
              contentClassName="bg-slate-900 border-slate-700"
            />
            <p className="text-xs text-slate-500 mt-1">Talent based in the event city always shows first</p>
          </div>
        </div>

        {/* Genres — bands, DJs and other music acts by style */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-slate-400 block">Music genre — select as many as you like</label>
            {filters.genres.length > 0 && (
              <button onClick={() => setFilters(f => ({ ...f, genres: [] }))} className="text-xs text-slate-300 underline">Clear</button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {MUSIC_GENRES.map(genre => {
              const active = filters.genres.includes(genre);
              return (
                <button
                  key={genre}
                  onClick={() => setFilters(prev => ({
                    ...prev,
                    genres: active ? prev.genres.filter(g => g !== genre) : [...prev.genres, genre]
                  }))}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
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

        {/* Row 2: Budget basis + price range + Rating */}
        <div className="grid sm:grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Budget Basis</label>
            <MobileSheetSelect
              value={filters.budgetBasis}
              onChange={(v) => setFilters({ ...filters, budgetBasis: v })}
              options={[{ value: 'hourly', label: 'Per hour' }, { value: 'total', label: 'Total spend' }]}
              placeholder="Per hour"
              title="Budget Basis"
              triggerClassName="bg-slate-900 border-slate-700"
              contentClassName="bg-slate-900 border-slate-700"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Min Price ({filters.budgetBasis === 'total' ? '£ total' : '£/hr'})</label>
            <Input type="number" value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })} placeholder="0" className="bg-slate-900 border-slate-700" />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Max Price ({filters.budgetBasis === 'total' ? '£ total' : '£/hr'})</label>
            <Input type="number" value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} placeholder="Any" className="bg-slate-900 border-slate-700" />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Min Rating ⭐</label>
            <MobileSheetSelect
              value={filters.minRating}
              onChange={(v) => setFilters({ ...filters, minRating: v })}
              options={[{ value: '0', label: 'Any' }, { value: '3', label: '3+ ⭐' }, { value: '4', label: '4+ ⭐' }, { value: '4.5', label: '4.5+ ⭐' }]}
              placeholder="Any"
              title="Minimum Rating"
              triggerClassName="bg-slate-900 border-slate-700"
              contentClassName="bg-slate-900 border-slate-700"
            />
          </div>
        </div>

        {/* Verified toggle */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setFilters({ ...filters, verifiedOnly: !filters.verifiedOnly })}
            className={`w-11 h-6 rounded-full transition-colors ${filters.verifiedOnly ? 'bg-green-500' : 'bg-slate-700'} relative`}
          >
            <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${filters.verifiedOnly ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
          <label className="text-sm text-slate-300">Verified performers only</label>
        </div>

        {/* Last-minute toggle */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setFilters({ ...filters, lastMinuteOnly: !filters.lastMinuteOnly })}
            className={`w-11 h-6 rounded-full transition-colors ${filters.lastMinuteOnly ? 'bg-orange-500' : 'bg-slate-700'} relative`}
          >
            <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${filters.lastMinuteOnly ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
          <label className="text-sm text-slate-300">Do you need last-minute cover?</label>
        </div>

        {/* Equipment */}
        <div>
          <label className="text-xs text-slate-400 mb-2 block">Performer must provide equipment</label>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map(eq => {
              const active = filters.equipment.includes(eq.value);
              return (
                <button
                  key={eq.value}
                  onClick={() => setFilters(prev => ({
                    ...prev,
                    equipment: active
                      ? prev.equipment.filter(e => e !== eq.value)
                      : [...prev.equipment, eq.value]
                  }))}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                    active
                      ? 'bg-purple-600 border-purple-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {eq.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-3">
          <Button onClick={onApply} className="flex-1 bg-purple-600 hover:bg-purple-500">Apply Filters</Button>
          <Button onClick={onReset} variant="outline" className="border-slate-700 text-slate-400">
            Reset
          </Button>
        </div>
      </div>
    </motion.div>
  );
}