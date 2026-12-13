import { useState } from 'react';
import { Check } from 'lucide-react';
import type {
  ButtonShape,
  CardSpacing,
  CardVisualStyle,
  Restaurant,
  RestaurantFont,
  RestaurantTheme,
} from '../../types';
import { THEME_TEMPLATES } from '../../lib/demoData';
import { ImageUploader } from '../../components/ImageUploader';
import { updateRestaurant } from '../../lib/firestoreService';
import { useToast } from '../../context/ToastContext';

interface AppearanceTabProps {
  restaurant: Restaurant;
  onDraftChange: (next: Restaurant) => void;
  onSaved: (next: Restaurant) => void;
}

const FONT_OPTIONS: { id: RestaurantFont; label: string; sample: string }[] = [
  { id: 'jakarta', label: 'Plus Jakarta Sans', sample: 'Modern geometric sans' },
  { id: 'cormorant', label: 'Cormorant Garamond', sample: 'Editorial luxury serif' },
  { id: 'playfair', label: 'Playfair Display', sample: 'Classic bistro serif' },
  { id: 'fraunces', label: 'Fraunces', sample: 'Warm artisan serif' },
  { id: 'dm', label: 'DM Sans', sample: 'Clean minimalist sans' },
];

export function AppearanceTab({ restaurant, onDraftChange, onSaved }: AppearanceTabProps) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const theme = restaurant.theme;

  const patchTheme = (partial: Partial<RestaurantTheme>) => {
    onDraftChange({
      ...restaurant,
      theme: { ...theme, ...partial },
    });
  };

  const applyTemplate = (preset: (typeof THEME_TEMPLATES)[number]) => {
    onDraftChange({
      ...restaurant,
      theme: { ...preset.theme },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateRestaurant(restaurant.id, {
        logoUrl: restaurant.logoUrl || '',
        bannerUrl: restaurant.bannerUrl || '',
        theme: restaurant.theme,
      });
      onSaved(restaurant);
      toast.success('Appearance and branding published.');
    } catch {
      toast.error('Failed to save appearance settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#432818]">
            Appearance & Branding
          </h1>
          <p className="text-sm text-[#6C4832] mt-0.5">
            Preview edits live on the right, then publish directly to your NFC URL.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#7F5539] text-white text-sm font-semibold hover:bg-[#6A452E] disabled:opacity-60 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          {saving ? 'Publishing...' : 'Publish Branding'}
        </button>
      </div>

      {/* Templates */}
      <section className="bg-[#E6CCB2] border border-[#7F5539]/25 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-[#432818] mb-1">Page templates</h2>
        <p className="text-xs text-[#6C4832] mb-4">
          Start with a curated hospitality preset and fine-tune colors or typography below.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {THEME_TEMPLATES.map((preset) => {
            const active = theme.template === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyTemplate(preset)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'border-[#7F5539] bg-[#7F5539]/12 ring-1 ring-[#7F5539]/30'
                    : 'border-[#7F5539]/25 bg-[#FFF8F0] hover:border-[#7F5539]/55'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-md border border-[#7F5539]/30"
                      style={{ backgroundColor: preset.theme.backgroundColor }}
                    />
                    <span
                      className="w-5 h-5 rounded-md border border-[#7F5539]/30"
                      style={{ backgroundColor: preset.theme.primaryColor }}
                    />
                  </div>
                  {active && <Check className="w-4 h-4 text-[#7F5539]" />}
                </div>
                <p className="text-sm font-semibold text-[#432818]">{preset.name}</p>
                <p className="text-xs text-[#6C4832] mt-0.5 leading-snug">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Media Uploads */}
      <section className="bg-[#E6CCB2] border border-[#7F5539]/25 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <ImageUploader
          label="Restaurant logo"
          value={restaurant.logoUrl}
          onChange={(logoUrl) => onDraftChange({ ...restaurant, logoUrl })}
          aspectClass="aspect-square max-w-[140px]"
          maxDimension={400}
          helperText="Square logo works best. Monogram shown if blank."
        />
        <ImageUploader
          label="Cover / banner image"
          value={restaurant.bannerUrl}
          onChange={(bannerUrl) => onDraftChange({ ...restaurant, bannerUrl })}
          aspectClass="aspect-[16/9]"
          maxDimension={900}
          galleryCategory="banner"
          helperText="Wide hospitality photo recommended (16:9)."
        />
      </section>

      {/* Theme Controls */}
      <section className="bg-[#E6CCB2] border border-[#7F5539]/25 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">Theme mode</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FFF8F0] border border-[#7F5539]/25 rounded-lg">
              {(['light', 'dark'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    patchTheme({
                      mode: m,
                      backgroundColor: m === 'dark' ? '#09090B' : '#FFF8F0',
                    })
                  }
                  className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    theme.mode === m
                      ? 'bg-[#7F5539] text-white font-semibold'
                      : 'text-[#6C4832] hover:text-[#432818]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">
              Primary brand color
            </label>
            <div className="flex items-center gap-2 border border-[#7F5539]/25 bg-[#FFF8F0] rounded-lg px-2.5 py-1.5">
              <input
                type="color"
                value={theme.primaryColor}
                onChange={(e) => patchTheme({ primaryColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer border-0 p-0 bg-transparent"
              />
              <input
                type="text"
                maxLength={20}
                value={theme.primaryColor}
                onChange={(e) => patchTheme({ primaryColor: e.target.value })}
                className="flex-1 text-xs font-mono bg-transparent text-[#432818] focus:outline-none uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">
              Background color
            </label>
            <div className="flex items-center gap-2 border border-[#7F5539]/25 bg-[#FFF8F0] rounded-lg px-2.5 py-1.5">
              <input
                type="color"
                value={theme.backgroundColor}
                onChange={(e) => patchTheme({ backgroundColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer border-0 p-0 bg-transparent"
              />
              <input
                type="text"
                maxLength={20}
                value={theme.backgroundColor}
                onChange={(e) => patchTheme({ backgroundColor: e.target.value })}
                className="flex-1 text-xs font-mono bg-transparent text-[#432818] focus:outline-none uppercase"
              />
            </div>
          </div>
        </div>

        {/* Font selector */}
        <div>
          <label className="block text-sm font-medium text-[#432818] mb-2">Heading font</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patchTheme({ fontFamily: f.id })}
                className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                  theme.fontFamily === f.id
                    ? 'border-[#7F5539] bg-[#7F5539]/12'
                    : 'border-[#7F5539]/25 bg-[#FFF8F0] hover:border-[#7F5539]/55'
                }`}
              >
                <p className="text-sm font-semibold text-[#432818]">{f.label}</p>
                <p className="text-xs text-[#6C4832]">{f.sample}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Card Style, Shape, Spacing */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#7F5539]/20">
          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">Card style</label>
            <select
              value={theme.cardStyle}
              onChange={(e) => patchTheme({ cardStyle: e.target.value as CardVisualStyle })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#7F5539]/25 bg-[#FFF8F0] text-[#432818] focus:outline-none focus:border-[#7F5539]"
            >
              <option value="bordered">Bordered hairline</option>
              <option value="elevated">Soft elevated shadow</option>
              <option value="filled">Subtle tinted fill</option>
              <option value="glass">Frosted glass</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">Button shape</label>
            <select
              value={theme.buttonShape}
              onChange={(e) => patchTheme({ buttonShape: e.target.value as ButtonShape })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#7F5539]/25 bg-[#FFF8F0] text-[#432818] focus:outline-none focus:border-[#7F5539]"
            >
              <option value="sharp">Architectural sharp</option>
              <option value="rounded">Soft rounded</option>
              <option value="pill">Full capsule</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#432818] mb-1.5">Card spacing</label>
            <select
              value={theme.cardSpacing}
              onChange={(e) => patchTheme({ cardSpacing: e.target.value as CardSpacing })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#7F5539]/25 bg-[#FFF8F0] text-[#432818] focus:outline-none focus:border-[#7F5539]"
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
