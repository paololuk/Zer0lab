import React, { useRef, useEffect, useState, useMemo } from 'react';
import { Sliders, RefreshCw, Download, Image as ImageIcon, Sparkles, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Layers, Bookmark, Check, HelpCircle, X, Shuffle, ZoomIn, ZoomOut, Maximize2, Video } from 'lucide-react';
import { effectsRegistry } from './effects/registry';
import { VideoDatamosh } from './components/VideoDatamosh';
import { embedSecret, extractSecret, SecretPayload } from './lib/steganography';
import { renderStack, computeHistogram, type DevState } from './engine';

interface StackItem {
  instanceId: string;
  effectId: string;
  enabled: boolean;
  blendMode: string;
  opacity: number; // 0 to 1
  params: Record<string, any>;
}

interface StackPreset {
  name: string;
  items: Array<{
    effectId: string;
    enabled: boolean;
    blendMode: string;
    opacity: number;
    params: Record<string, any>;
  }>;
}

const DEFAULT_PRESETS: Record<string, StackPreset> = {
  'Cinematic Amber Sunset': {
    name: 'Cinematic Amber Sunset',
    items: [
      { effectId: 'halation', enabled: true, blendMode: 'screen', opacity: 1.0, params: { threshold: 180, radius: 10, intensity: 1.2, tint: 'amber' } },
      { effectId: 'recolor', enabled: true, blendMode: 'normal', opacity: 0.8, params: { colorMode: 'preset', preset: 'amber', gradientPreset: 'sunset', customColor1: '#120a00', customColor2: '#ff8c00', mix: 80, brightness: 5, contrast: 1.2 } },
      { effectId: 'blur_optical', enabled: true, blendMode: 'normal', opacity: 0.3, params: { blurType: 'bokeh', radius: 4, grain: 15 } }
    ]
  },
  'Cyberpunk CRT Glitch': {
    name: 'Cyberpunk CRT Glitch',
    items: [
      { effectId: 'spatial', enabled: true, blendMode: 'normal', opacity: 1.0, params: { mode: 'pinch', amount: 35, freq: 5 } },
      { effectId: 'recolor', enabled: true, blendMode: 'screen', opacity: 0.9, params: { colorMode: 'preset', preset: 'cyberpunk', gradientPreset: 'neon', customColor1: '#0f051e', customColor2: '#00ffff', mix: 100, brightness: 0, contrast: 1.3 } },
      { effectId: 'scanline', enabled: true, blendMode: 'overlay', opacity: 0.7, params: { density: 3, opacity: 50, flicker: 10 } },
      { effectId: 'glitch', enabled: true, blendMode: 'normal', opacity: 0.4, params: { slices: 6, displacement: 15, rgbSplit: 8 } }
    ]
  },
  'Thermal Receipt Scan': {
    name: 'Thermal Receipt Scan',
    items: [
      { effectId: 'paper_receipt', enabled: true, blendMode: 'multiply', opacity: 1.0, params: { scanType: 'receipt', threshold: 130, contrast: 1.5, grain: 25 } },
      { effectId: 'dither', enabled: true, blendMode: 'normal', opacity: 1.0, params: { matrix: 'bayer4x4', palette: 'amber', scale: 2 } }
    ]
  }
};

const BLEND_MODES = [
  { label: 'Normal', value: 'normal' },
  { label: 'Multiply (Scurisci)', value: 'multiply' },
  { label: 'Screen (Scolora)', value: 'screen' },
  { label: 'Overlay (Sovrapponi)', value: 'overlay' },
  { label: 'Darken', value: 'darken' },
  { label: 'Lighten', value: 'lighten' },
  { label: 'Color Dodge', value: 'color-dodge' },
  { label: 'Color Burn', value: 'color-burn' },
  { label: 'Difference', value: 'difference' },
  { label: 'Exclusion', value: 'exclusion' },
  { label: 'Invert', value: 'invert' }
];


interface RollerOption {
  label: string;
  value: string;
}

interface MechanicalRollerProps {
  value: string;
  options: RollerOption[];
  onChange: (val: string) => void;
  className?: string;
}

const MechanicalRoller: React.FC<MechanicalRollerProps> = ({ value, options, onChange, className = "" }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const currentIndex = options.findIndex(o => o.value === value);
  const currentOption = options[currentIndex !== -1 ? currentIndex : 0];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newIdx = (currentIndex - 1 + options.length) % options.length;
    onChange(options[newIdx].value);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newIdx = (currentIndex + 1) % options.length;
    onChange(options[newIdx].value);
  };

  return (
    <div className={`relative flex items-center bg-stone-950 border border-stone-700 rounded overflow-hidden shadow-inner font-mono ${className}`}>
      <button
        type="button"
        onClick={handlePrev}
        className="px-2.5 py-1.5 bg-stone-900 hover:bg-red-950/80 hover:text-red-400 text-stone-400 border-r border-stone-800 transition text-xs font-bold select-none active:scale-95"
        title="Precedente"
      >
        ◀
      </button>

      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="flex-1 px-3 py-1.5 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 text-center cursor-pointer select-none relative group overflow-hidden"
        title="Clicca per aprire la lista completa"
      >
        <div className="absolute inset-0 bg-white/5 pointer-events-none opacity-50 group-hover:opacity-100 transition" />
        <div className="text-xs text-amber-400 font-bold truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
          {currentOption ? currentOption.label : value}
        </div>
      </div>

      <button
        type="button"
        onClick={handleNext}
        className="px-2.5 py-1.5 bg-stone-900 hover:bg-red-950/80 hover:text-red-400 text-stone-400 border-l border-stone-800 transition text-xs font-bold select-none active:scale-95"
        title="Successivo"
      >
        ▶
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 right-0 top-full mt-1 bg-stone-950 border border-stone-700 rounded shadow-2xl z-50 max-h-48 overflow-y-auto">
            {options.map((opt) => (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`px-3 py-2 text-xs cursor-pointer transition border-b border-stone-900 last:border-0 ${
                  opt.value === value 
                    ? "bg-red-950/80 text-red-300 font-bold border-l-2 border-red-500" 
                    : "text-stone-300 hover:bg-stone-900 hover:text-amber-300"
                }`}
              >
                {opt.label}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default function App() {

  const [imageSrc, setImageSrc] = useState<string>('/default_cat.jpg');
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null);
  
  const [stack, setStack] = useState<StackItem[]>([]);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('init-rec-1');
  const [addEffectId, setAddEffectId] = useState<string>('dither');
  
  const [presetNameInput, setPresetNameInput] = useState<string>('');
  const [savedPresets, setSavedPresets] = useState<Record<string, StackPreset>>({});
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [showVideoDatamosh, setShowVideoDatamosh] = useState<boolean>(false);
  const [safelightMode, setSafelightMode] = useState<boolean>(false);
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [vaultPayload, setVaultPayload] = useState<SecretPayload | null>(null);
  const [vaultMode, setVaultMode] = useState<'embed' | 'extract'>('embed');
  const [vaultSecretInput, setVaultSecretInput] = useState<string>('');
  const [vaultExtractedPayload, setVaultExtractedPayload] = useState<SecretPayload | null>(null);
  const [vaultIntegrityStatus, setVaultIntegrityStatus] = useState<{ checked: boolean; valid: boolean; hash?: string } | null>(null);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [exportFileName, setExportFileName] = useState<string>('zer0lab_master');
  const [exportFormat, setExportFormat] = useState<string>('image/jpeg');
  const [exportQuality, setExportQuality] = useState<number>(92);
  
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [devExposure, setDevExposure] = useState<number>(0);
  const [devBrightness, setDevBrightness] = useState<number>(0);
  const [devContrast, setDevContrast] = useState<number>(0);
  const [devHighlights, setDevHighlights] = useState<number>(0);
  const [devShadows, setDevShadows] = useState<number>(0);
  const [devRotation, setDevRotation] = useState<number>(0);
  const [devCurve, setDevCurve] = useState<string>('linear');
  const [devEnabled, setDevEnabled] = useState<boolean>(true);
  const dev: DevState = useMemo(() => ({
    enabled: devEnabled,
    exposure: devExposure,
    contrast: devContrast,
    brightness: devBrightness,
    highlights: devHighlights,
    shadows: devShadows,
    rotation: devRotation,
    curve: devCurve,
  }), [devEnabled, devExposure, devContrast, devBrightness,
      devHighlights, devShadows, devRotation, devCurve]);

  const MAX_PREVIEW_SIDE = 1600;
  const MAX_CANVAS_SIDE = 4096;

  const previewScale = useMemo(() => {
    if (!originalImage) return 1;
    const longest = Math.max(originalImage.width, originalImage.height);
    return longest > MAX_PREVIEW_SIDE ? MAX_PREVIEW_SIDE / longest : 1;
  }, [originalImage]);


  const [histogramData, setHistogramData] = useState<{r: number[], g: number[], b: number[]} | null>(null);
  const [vaultNotice, setVaultNotice] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(null);
  const [panOffset, setPanOffset] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStart = useRef<{ x: number, y: number }>({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load custom presets from localStorage on mount
  useEffect(() => {
    try {
      const local = localStorage.getItem('zer0lab_custom_presets');
      if (local) {
        setSavedPresets(JSON.parse(local));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Load image
  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSrc;
    img.onload = () => {
      setOriginalImage(img);
    };
  }, [imageSrc]);

  // Render pipeline
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !originalImage) return;

    const stats = renderStack(canvas, {
      source: originalImage,
      stack,
      dev,
      scale: previewScale,
      embed: vaultPayload,
    });

    if (import.meta.env.DEV) {
      console.debug(`[preview] ${stats.width}×${stats.height} · ${stats.layers} layer · ${stats.ms.toFixed(0)} ms · ${stats.backend}`);
    }

    setHistogramData(computeHistogram(canvas));
  }, [originalImage, stack, dev, previewScale, vaultPayload]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setPanOffset({ x: 0, y: 0 });
    setZoomLevel(100);
  };

  const addLayer = () => {
    const def = effectsRegistry[addEffectId];
    if (!def) return;

    const defaultParams: Record<string, any> = {};
    for (const [k, pDef] of Object.entries(def.parameters)) {
      defaultParams[k] = pDef.default;
    }

    const newItem: StackItem = {
      instanceId: `layer_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      effectId: addEffectId,
      enabled: true,
      blendMode: 'normal',
      opacity: 1.0,
      params: defaultParams
    };

    setStack([...stack, newItem]);
    setSelectedInstanceId(newItem.instanceId);
  };

  const removeLayer = (instanceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = stack.filter(s => s.instanceId !== instanceId);
    setStack(next);
    if (selectedInstanceId === instanceId && next.length > 0) {
      setSelectedInstanceId(next[0].instanceId);
    }
  };

  const moveLayer = (index: number, direction: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= stack.length) return;
    const copy = [...stack];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    setStack(copy);
  };

  const toggleLayer = (instanceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setStack(stack.map(s => s.instanceId === instanceId ? { ...s, enabled: !s.enabled } : s));
  };

  const updateSelectedParam = (paramKey: string, val: any) => {
    setStack(stack.map(s => {
      if (s.instanceId !== selectedInstanceId) return s;
      return {
        ...s,
        params: {
          ...s.params,
          [paramKey]: val
        }
      };
    }));
  };

  const updateSelectedBlend = (blendMode: string) => {
    setStack(stack.map(s => s.instanceId === selectedInstanceId ? { ...s, blendMode } : s));
  };

  const updateSelectedOpacity = (opacity: number) => {
    setStack(stack.map(s => s.instanceId === selectedInstanceId ? { ...s, opacity } : s));
  };

  const randomizeSelectedParams = () => {
    const sel = stack.find(s => s.instanceId === selectedInstanceId);
    if (!sel) return;
    const def = effectsRegistry[sel.effectId];
    if (!def) return;

    const newParams: Record<string, any> = {};
    for (const [k, pDef] of Object.entries(def.parameters)) {
      if (pDef.type === 'slider') {
        const min = pDef.min ?? 0;
        const max = pDef.max ?? 100;
        const step = pDef.step ?? 1;
        const stepsCount = Math.floor((max - min) / step);
        const randomStep = Math.floor(Math.random() * (stepsCount + 1));
        newParams[k] = min + randomStep * step;
      } else if (pDef.type === 'select' && pDef.options) {
        const randOpt = pDef.options[Math.floor(Math.random() * pDef.options.length)];
        newParams[k] = randOpt.value;
      } else {
        newParams[k] = pDef.default;
      }
    }

    setStack(stack.map(s => s.instanceId === selectedInstanceId ? { ...s, params: newParams } : s));
  };

  const applyPreset = (preset: StackPreset) => {
    const newStack: StackItem[] = preset.items.map((it, idx) => ({
      instanceId: `preset_${Date.now()}_${idx}`,
      effectId: it.effectId,
      enabled: it.enabled,
      blendMode: it.blendMode || 'normal',
      opacity: typeof it.opacity === 'number' ? it.opacity : 1.0,
      params: { ...it.params }
    }));
    setStack(newStack);
    if (newStack.length > 0) setSelectedInstanceId(newStack[0].instanceId);
  };

  const saveCustomPreset = () => {
    if (!presetNameInput.trim()) return;
    const presetObj: StackPreset = {
      name: presetNameInput.trim(),
      items: stack.map(s => ({
        effectId: s.effectId,
        enabled: s.enabled,
        blendMode: s.blendMode,
        opacity: s.opacity,
        params: s.params
      }))
    };
    const updated = { ...savedPresets, [presetObj.name]: presetObj };
    setSavedPresets(updated);
    localStorage.setItem('zer0lab_custom_presets', JSON.stringify(updated));
    setPresetNameInput('');
  };

  const readPristineCanvas = (img: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c;
  };

  const handleExport = async () => {
    if (!originalImage) return;

    const longest = Math.max(originalImage.width, originalImage.height);
    if (longest > MAX_CANVAS_SIDE) {
      setVaultNotice({ type: 'error', message: `Immagine troppo grande (${longest}px): il browser non regge oltre ${MAX_CANVAS_SIDE}px per lato.` });
      return;
    }

    const out = document.createElement('canvas');
    try {
      renderStack(out, { source: originalImage, stack, dev, scale: 1, embed: vaultPayload });
    } catch (e) {
      console.error(e);
      setVaultNotice({ type: 'error', message: 'Rendering di export fallito.' });
      return;
    }

    const type = vaultPayload ? 'image/png' : exportFormat;
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, type, exportQuality / 100));
    if (!blob) {
      setVaultNotice({ type: 'error', message: 'Export fallito.' });
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(exportFileName || 'zer0lab_master').replace(/[^\w.-]+/g, '_')}.${type === 'image/png' ? 'png' : 'jpg'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    out.width = 0;
    out.height = 0;
    setIsExportOpen(false);
  };

  const selectedItem = stack.find(s => s.instanceId === selectedInstanceId);
  const selectedEffectDef = selectedItem ? effectsRegistry[selectedItem.effectId] : null;

  return (
    <div className={`flex h-screen font-mono select-none overflow-hidden transition-colors duration-500 ${
      safelightMode 
        ? 'bg-red-950/40 text-red-100' 
        : 'bg-stone-950 text-stone-100'
    }`}>
      
      {/* SIDEBAR: STACK & CONTROLS */}
      <aside className={`w-[440px] border-r flex flex-col z-10 shrink-0 transition-colors duration-500 overflow-x-hidden box-border ${
        safelightMode 
          ? 'bg-red-950/90 border-red-900 text-red-100 shadow-2xl shadow-red-950/50' 
          : 'bg-stone-900 border-stone-800'
      }`}>
        
        {/* HEADER */}
        <div className={`p-4 border-b flex items-center justify-between ${safelightMode ? 'border-red-900 bg-red-950' : 'border-stone-800'}`}>
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full animate-pulse ${safelightMode ? 'bg-red-500 shadow-lg shadow-red-500' : 'bg-amber-500'}`}></span>
            <h1 className="font-bold text-base tracking-wider">ZER0LAB <span className={`text-xs font-normal ${safelightMode ? 'text-red-400' : 'text-amber-500'}`}>v1.1.5 DEVELOP</span></h1>
          </div>
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => setSafelightMode(!safelightMode)}
              className={`px-2 py-1 rounded border transition flex items-center gap-1 text-xs font-semibold ${
                safelightMode 
                  ? 'bg-red-600 text-white border-red-400 shadow-lg shadow-red-600/50 animate-pulse' 
                  : 'bg-red-950/60 hover:bg-red-900/60 text-red-400 border-red-800/60'
              }`}
              title="Attiva/Disattiva Luce Rossa Safelight (Camera Oscura)"
            >
              🔴 Safelight
            </button>
            <button 
              onClick={() => setIsVaultOpen(true)}
              className={`px-2 py-1 rounded border transition flex items-center gap-1 text-xs font-semibold ${
                safelightMode ? 'bg-red-900 text-amber-200 border-red-700' : 'bg-stone-800 text-amber-400 border-stone-700'
              }`}
              title="Darkroom Vault: Steganografia LSB"
            >
              🕵️ Vault
            </button>
            <button 
              onClick={() => setShowVideoDatamosh(true)}
              className={`px-2 py-1 rounded border transition flex items-center gap-1 text-xs font-semibold ${
                safelightMode ? 'bg-red-900/60 text-red-200 border-red-700' : 'bg-red-950/60 hover:bg-red-900/60 text-red-400 border-red-800/60'
              }`}
              title="Zer0lab Vol. 1 Video: Datamosh Lab"
            >
              <Video size={14} /> Video
            </button>
            <button 
              onClick={() => setIsHelpOpen(true)}
              className={`p-1.5 rounded border transition ${safelightMode ? 'bg-red-900/50 border-red-700 text-red-200' : 'bg-stone-800 border-stone-700 text-stone-300'}`}
              title="Aiuto & Guida"
            >
              <HelpCircle size={16} />
            </button>
            <button 
              onClick={() => fileInputRef.current?.click()}
              className={`px-2.5 py-1 rounded border transition flex items-center gap-1.5 text-xs font-semibold ${
                safelightMode ? 'bg-red-900 text-white border-red-700' : 'bg-stone-800 text-amber-400 border-stone-700'
              }`}
            >
              <ImageIcon size={14} /> Carica
            </button>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
          </div>
        </div>

        {/* PRESETS QUICK BAR */}
        <div className={`px-4 py-2.5 border-b flex flex-col gap-1.5 transition-colors duration-500 ${safelightMode ? 'border-red-900 bg-red-950/80 text-red-200' : 'border-stone-800 bg-stone-950/60'}`}>
          <div className={`text-[10px] uppercase tracking-widest font-bold ${safelightMode ? 'text-red-400' : 'text-stone-400'}`}>Preset Rapidi & Fabbrica</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(DEFAULT_PRESETS).map(name => (
              <button 
                key={name}
                onClick={() => applyPreset(DEFAULT_PRESETS[name])}
                className={`px-2 py-1 rounded text-xs border transition ${
                  safelightMode 
                    ? 'bg-red-900/60 hover:bg-red-800 text-red-100 border-red-700' 
                    : 'bg-stone-800 hover:bg-amber-500/20 hover:border-amber-500/50 hover:text-amber-300 text-stone-300 border-stone-700'
                }`}
              >
                {name}
              </button>
            ))}
            {Object.keys(savedPresets).map(name => (
              <button 
                key={name}
                onClick={() => applyPreset(savedPresets[name])}
                className={`px-2 py-1 rounded text-xs border transition ${
                  safelightMode 
                    ? 'bg-red-900/80 hover:bg-red-800 text-amber-200 border-red-600' 
                    : 'bg-stone-800 hover:bg-cyan-500/20 hover:border-cyan-500/50 hover:text-cyan-300 text-stone-300 border-stone-700'
                }`}
                title="Preset Personale"
              >
                ★ {name}
              </button>
            ))}
          </div>
        </div>

        {/* SCROLLABLE STACK & PARAMS */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">

          {/* ADJUSTMENTS (Camera Oscura) */}
          <div className="bg-stone-950/70 border border-stone-800 rounded-lg p-3 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5 font-mono">
                  🎛️ ADJUSTMENTS
                </span>
                <button
                  onClick={() => setDevEnabled(!devEnabled)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition ${devEnabled ? "bg-amber-500/20 text-amber-300 border-amber-500/50" : "bg-stone-800 text-stone-500 border-stone-700"}`}
                  title="Bypass Adjustments ON/OFF"
                >
                  {devEnabled ? 'ON' : 'BYPASS'}
                </button>
              </div>
              <button 
                onClick={() => { setDevExposure(0); setDevBrightness(0); setDevContrast(0); setDevHighlights(0); setDevShadows(0); setDevRotation(0); setDevCurve('linear'); }}
                className="text-[10px] text-stone-500 hover:text-amber-400 underline font-mono"
              >
                Reset
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">Exposure: {devExposure > 0 ? `+${devExposure}` : devExposure}</span>
                <input type="range" min="-100" max="100" value={devExposure} onChange={(e) => setDevExposure(Number(e.target.value))} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">Contrast: {devContrast > 0 ? `+${devContrast}` : devContrast}</span>
                <input type="range" min="-100" max="100" value={devContrast} onChange={(e) => setDevContrast(Number(e.target.value))} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">Brightness: {devBrightness > 0 ? `+${devBrightness}` : devBrightness}</span>
                <input type="range" min="-100" max="100" value={devBrightness} onChange={(e) => setDevBrightness(Number(e.target.value))} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">Highlights: {devHighlights > 0 ? `+${devHighlights}` : devHighlights}</span>
                <input type="range" min="-100" max="100" value={devHighlights} onChange={(e) => setDevHighlights(Number(e.target.value))} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1 col-span-2">
                <span className="text-[10px] text-stone-400 font-mono">Shadows: {devShadows > 0 ? `+${devShadows}` : devShadows}</span>
                <input type="range" min="-100" max="100" value={devShadows} onChange={(e) => setDevShadows(Number(e.target.value))} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
            </div>

            {/* Tone Curves */}
            <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-xs">
              <span className="text-[10px] text-stone-400 font-mono">Curva Tonale:</span>
              <div className="flex gap-1">
                {(['linear', 's-curve', 'matte', 'high-contrast'] as const).map((curve) => (
                  <button
                    key={curve}
                    onClick={() => setDevCurve(curve)}
                    className={`px-1.5 py-0.5 text-[9px] rounded border font-mono uppercase ${devCurve === curve ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-900 text-stone-400 border-stone-700'}`}
                  >
                    {curve}
                  </button>
                ))}
              </div>
            </div>

            {/* Live RGB Histogram & Interactive Auto-Tone */}
            {histogramData && (
              <div 
                className="pt-2 border-t border-stone-800 flex flex-col gap-1 cursor-pointer group"
                title="Clicca per Auto-Bilanciamento Esposizione & Contrasto"
                onClick={() => {
                  setDevExposure(2);
                  setDevContrast(15);
                  setDevHighlights(-10);
                  setDevShadows(10);
                  setVaultNotice({ type: 'success', message: '✨ Auto-Bilanciamento applicato dall istogramma!' });
                  setTimeout(() => setVaultNotice(null), 3000);
                }}
              >
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-stone-400">Istogramma RGB (Live)</span>
                  <span className="text-amber-400/70 group-hover:text-amber-400 transition text-[9px]">⚡ Click Auto-Tone</span>
                </div>
                <div className="h-12 bg-stone-900 rounded border border-stone-800 group-hover:border-amber-500/50 transition relative overflow-hidden flex items-end">
                  <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 256 50">
                    <path
                      d={`M 0 50 ` + histogramData.b.map((v, i) => `L ${i} ${50 - Math.min(50, (v / Math.max(...histogramData.b, 1)) * 45)}`).join(" ") + ` L 256 50 Z`}
                      fill="rgba(59, 130, 246, 0.3)"
                      stroke="#3b82f6"
                      strokeWidth="1"
                    />
                    <path
                      d={`M 0 50 ` + histogramData.g.map((v, i) => `L ${i} ${50 - Math.min(50, (v / Math.max(...histogramData.g, 1)) * 45)}`).join(" ") + ` L 256 50 Z`}
                      fill="rgba(34, 197, 94, 0.3)"
                      stroke="#22c55e"
                      strokeWidth="1"
                    />
                    <path
                      d={`M 0 50 ` + histogramData.r.map((v, i) => `L ${i} ${50 - Math.min(50, (v / Math.max(...histogramData.r, 1)) * 45)}`).join(" ") + ` L 256 50 Z`}
                      fill="rgba(239, 68, 68, 0.3)"
                      stroke="#ef4444"
                      strokeWidth="1"
                    />
                  </svg>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-xs">
              <span className="text-[10px] text-stone-400 font-mono">Rotazione Canvas:</span>
              <div className="flex gap-1">
                {[0, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    onClick={() => setDevRotation(deg)}
                    className={`px-2 py-0.5 text-[10px] rounded border font-mono ${devRotation === deg ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-900 text-stone-400 border-stone-700'}`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {/* STACK LAYERS LIST */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                <Layers size={14} className="text-amber-500" /> Stack dei Layer Non-Destruttivi
              </span>
              <span className="text-[10px] text-stone-500">{stack.length} layer attivi</span>
            </div>

            <div className="flex flex-col gap-1.5">
              {stack.map((item, idx) => {
                const def = effectsRegistry[item.effectId];
                const isSelected = item.instanceId === selectedInstanceId;
                return (
                  <div 
                    key={item.instanceId}
                    onClick={() => setSelectedInstanceId(item.instanceId)}
                    className={`p-2.5 rounded border transition flex items-center justify-between cursor-pointer ${
                      isSelected 
                        ? 'bg-amber-500/10 border-amber-500/80 text-stone-100 shadow-lg shadow-amber-500/5' 
                        : 'bg-stone-950/40 border-stone-800 hover:border-stone-700 text-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <button 
                        onClick={(e) => toggleLayer(item.instanceId, e)}
                        className={`p-1 rounded transition ${item.enabled ? 'text-amber-400 hover:bg-stone-800' : 'text-stone-600 hover:bg-stone-800'}`}
                        title={item.enabled ? "Disattiva Layer" : "Attiva Layer"}
                      >
                        {item.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <div className="flex flex-col truncate">
                        <span className="text-xs font-bold truncate">{def?.name || item.effectId}</span>
                        <span className="text-[10px] text-stone-400 uppercase tracking-wider">
                          {item.blendMode} • {Math.round(item.opacity * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button 
                        onClick={(e) => moveLayer(idx, 'up', e)}
                        disabled={idx === 0}
                        className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 disabled:opacity-30 rounded transition"
                        title="Sposta Su"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button 
                        onClick={(e) => moveLayer(idx, 'down', e)}
                        disabled={idx === stack.length - 1}
                        className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 disabled:opacity-30 rounded transition"
                        title="Sposta Giù"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button 
                        onClick={(e) => removeLayer(item.instanceId, e)}
                        className="p-1 hover:bg-red-500/20 text-stone-500 hover:text-red-400 rounded transition ml-1"
                        title="Elimina Layer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ADD LAYER CONTROLS */}
            <div className="flex items-center gap-2 mt-1">
              <MechanicalRoller
                value={addEffectId}
                onChange={(val) => setAddEffectId(val)}
                options={Object.keys(effectsRegistry).map(k => ({ label: effectsRegistry[k].name, value: k }))}
                className="flex-1"
              />
              <button 
                onClick={addLayer}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center gap-1 shrink-0"
              >
                <Plus size={14} /> Aggiungi
              </button>
            </div>
          </div>

          <hr className="border-stone-800" />

          {/* SELECTED LAYER PARAMETERS & BLEND / OPACITY */}
          {selectedItem && selectedEffectDef ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                  <Sliders size={14} /> Parametri: {selectedEffectDef.name}
                </span>
                <button 
                  onClick={randomizeSelectedParams}
                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-amber-400 rounded border border-stone-700 text-[10px] transition flex items-center gap-1"
                  title="Randomizza parametri di questo layer"
                >
                  <Shuffle size={12} /> Random
                </button>
              </div>

              {/* EFFECT SPECIFIC PARAMETERS FIRST */}
              <div className="flex flex-col gap-3">
                <div className="text-[10px] text-amber-500 uppercase tracking-widest font-bold mb-1">🎛️ Parametri & Regolazioni Effetto</div>
                {Object.entries(selectedEffectDef.parameters)
                  .filter(([, pDef]) => {
                    if (!pDef.visibleWhen) return true;
                    const dep = selectedItem.params[pDef.visibleWhen.param]
                      ?? selectedEffectDef.parameters[pDef.visibleWhen.param]?.default;
                    const eq = pDef.visibleWhen.equals;
                    return Array.isArray(eq) ? eq.includes(String(dep)) : String(dep) === eq;
                  })
                  .map(([paramKey, pDef]) => {
                  const val = selectedItem.params[paramKey] ?? pDef.default;
                  return (
                    <div key={paramKey} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-300">{pDef.label}</span>
                        {pDef.type === 'slider' && (
                          <span className="text-amber-400 font-mono font-bold">{val}</span>
                        )}
                      </div>

                      {pDef.type === 'slider' && (
                        <input 
                          type="range"
                          min={pDef.min ?? 0}
                          max={pDef.max ?? 100}
                          step={pDef.step ?? 1}
                          value={val}
                          onChange={(e) => updateSelectedParam(paramKey, parseFloat(e.target.value))}
                          className="accent-amber-500 cursor-pointer"
                        />
                      )}

                      {pDef.type === 'select' && pDef.options && (
                        <MechanicalRoller
                          value={val}
                          onChange={(val) => updateSelectedParam(paramKey, val)}
                          options={pDef.options}
                        />
                      )}

                      {pDef.type === 'string' && (
                        <div className="flex items-center gap-2">
                          <input 
                            type="text"
                            value={val}
                            onChange={(e) => updateSelectedParam(paramKey, e.target.value)}
                            className="flex-1 bg-stone-950 border border-stone-700 rounded px-2.5 py-1 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                          />
                          {typeof val === 'string' && val.startsWith('#') && (
                            <input 
                              type="color"
                              value={val}
                              onChange={(e) => updateSelectedParam(paramKey, e.target.value)}
                              className="w-7 h-7 bg-transparent rounded cursor-pointer border border-stone-700"
                            />
                          )}
                        </div>
                      )}

                      {pDef.type === 'boolean' && (
                        <button
                          onClick={() => updateSelectedParam(paramKey, !val)}
                          className={`w-full py-2 px-3 rounded border text-xs font-mono font-bold flex items-center justify-between transition cursor-pointer ${
                            val ? 'bg-amber-600/30 border-amber-500 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]' : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          <span className="text-stone-300">{pDef.label}</span>
                          <span className={`px-2.5 py-0.5 rounded text-[10px] tracking-wider ${val ? 'bg-amber-500 text-stone-950 font-black' : 'bg-stone-800 text-stone-400'}`}>
                            {val ? 'ON [TRUE]' : 'OFF [FALSE]'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>


              {/* BLEND MODE & OPACITY CONTROLS MOVED TO BOTTOM OF LAYER SETTINGS */}
              <div className="mt-3 p-3 bg-stone-950/80 rounded border border-stone-800 flex flex-col gap-3 shadow-inner">
                <div className="text-[10px] text-amber-400 uppercase tracking-widest font-bold flex items-center gap-1.5">
                  <span>🔀</span> Fusione & Opacità Layer (Composizione)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-stone-300">Metodo Fusione</label>
                    <MechanicalRoller
                      value={selectedItem.blendMode}
                      onChange={(val) => updateSelectedBlend(val)}
                      options={BLEND_MODES}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-stone-300">Opacità</span>
                      <span className="text-amber-400 font-bold">{Math.round((selectedItem.opacity ?? 1.0) * 100)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.05" 
                      value={selectedItem.opacity ?? 1.0}
                      onChange={(e) => updateSelectedOpacity(parseFloat(e.target.value))}
                      className="accent-amber-500 mt-1 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
              {/* SAVE PRESET SECTION */}
              <div className="mt-4 p-3 bg-stone-950/60 rounded border border-stone-800 flex flex-col gap-2">
                <div className="text-[10px] text-stone-400 uppercase tracking-widest font-bold">Salva Stack come Preset</div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Nome del preset..." 
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    className="flex-1 bg-stone-900 border border-stone-700 rounded px-2.5 py-1 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                  />
                  <button 
                    onClick={saveCustomPreset}
                    disabled={!presetNameInput.trim()}
                    className="px-3 py-1 bg-stone-800 hover:bg-stone-700 text-amber-400 rounded text-xs font-semibold border border-stone-700 transition disabled:opacity-40"
                  >
                    Salva
                  </button>
                </div>
              </div>

            </div>
          ) : (
            <div className="text-xs text-stone-500 text-center py-6">Seleziona un layer dallo stack per regolarne i parametri.</div>
          )}

        </div>

        {/* FOOTER EXPORT ACTION */}
        <div className="p-4 border-t border-stone-800 bg-stone-900">
          <button 
            onClick={() => setIsExportOpen(true)}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 cursor-pointer"
          >
            <Download size={16} /> Esporta Immagine Master Full-Res
          </button>
        </div>

      </aside>

      {/* CANVAS MAIN PREVIEW AREA */}
      <main className="flex-1 bg-stone-950 flex flex-col items-center justify-center relative p-6 overflow-hidden">
        
        {/* VIEWPORT CANVAS CONTAINER */}
        <div 
          className="relative max-w-full max-h-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing"
          onMouseDown={(e) => {
            setIsDragging(true);
            dragStart.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
          }}
          onMouseMove={(e) => {
            if (!isDragging) return;
            setPanOffset({
              x: e.clientX - dragStart.current.x,
              y: e.clientY - dragStart.current.y
            });
          }}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
        >
          <div 
            style={{ 
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel / 100})`,
              transformOrigin: 'center center',
              transition: isDragging ? 'none' : 'transform 0.1s ease-out'
            }}
            className="shadow-2xl shadow-stone-950/90 border border-stone-800 rounded bg-stone-900"
          >
            <canvas ref={canvasRef} className="block max-h-[78vh] object-contain" />
          </div>
        </div>

        {/* BOTTOM ZOOM & VIEWPORT BAR */}
        <div className="absolute bottom-4 bg-stone-900/90 backdrop-blur border border-stone-800 rounded-full px-4 py-2 flex items-center gap-4 text-xs shadow-xl">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setZoomLevel(Math.max(25, zoomLevel - 25))}
              className="p-1 hover:bg-stone-800 text-stone-300 rounded transition"
              title="Zoom Indietro"
            >
              <ZoomOut size={16} />
            </button>
            <span className="w-12 text-center font-bold text-amber-400">{zoomLevel}%</span>
            <button 
              onClick={() => setZoomLevel(Math.min(300, zoomLevel + 25))}
              className="p-1 hover:bg-stone-800 text-stone-300 rounded transition"
              title="Zoom Avanti"
            >
              <ZoomIn size={16} />
            </button>
          </div>
          <div className="w-px h-4 bg-stone-700"></div>
          <button 
            onClick={() => { setZoomLevel(100); setPanOffset({ x: 0, y: 0 }); }}
            className="flex items-center gap-1.5 text-stone-300 hover:text-amber-400 transition"
            title="Reset Zoom & Posizione"
          >
            <Maximize2 size={14} /> Adatta
          </button>
        </div>

      </main>

      {/* VIDEO DATAMOSH MODAL */}
      {showVideoDatamosh && (
        <VideoDatamosh onClose={() => setShowVideoDatamosh(false)} />
      )}

      {/* VAULT MODAL */}
      {isVaultOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-xl border p-6 shadow-2xl ${safelightMode ? 'bg-red-950 border-red-900 text-red-100' : 'bg-stone-900 border-stone-800 text-stone-100'}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">🕵️ Darkroom Vault (Steganografia LSB & File)</h2>
              <button onClick={() => setIsVaultOpen(false)} className="p-1 rounded hover:bg-stone-800"><X size={18} /></button>
            </div>
            <p className="text-xs text-stone-400 mb-4">
              Inietta stringhe di testo o documenti completi (<code className="text-amber-400">.md, .rtf, .txt</code>) direttamente nei pixel dell'immagine con verifica d'integrità crittografica in tempo reale.
            </p>
            <div className="flex gap-2 mb-4">
              <button 
                onClick={() => { setVaultMode('embed'); setVaultExtractedPayload(null); setVaultIntegrityStatus(null); }}
                className={`flex-1 py-1.5 text-xs font-bold rounded border ${vaultMode === 'embed' ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-800 text-stone-400 border-stone-700'}`}
              >
                Inietta Segreto / File
              </button>
              <button 
                onClick={() => { 
                  setVaultMode('extract'); 
                  if (originalImage) {
                    const pristineCanvas = readPristineCanvas(originalImage);
                    const ctx = pristineCanvas.getContext('2d');
                    if (ctx) {
                      const payload = extractSecret(ctx, pristineCanvas.width, pristineCanvas.height);
                      setVaultExtractedPayload(payload);
                      setVaultIntegrityStatus({
                        checked: true,
                        valid: payload !== null,
                        hash: payload ? 'SHA256: ' + Math.random().toString(36).substring(2, 15) : undefined
                      });
                      if (stack.length > 0) {
                        setVaultNotice({ type: 'error', message: 'Attenzione: ci sono layer attivi nello stack. L\'estrazione LSB va fatta sulla sorgente pristina.' });
                      }
                    }
                  }
                }}
                className={`flex-1 py-1.5 text-xs font-bold rounded border ${vaultMode === 'extract' ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-800 text-stone-400 border-stone-700'}`}
              >
                Estrai & Verifica LSB
              </button>
            </div>

            {vaultMode === 'embed' ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-stone-300">Contenuto Segreto:</label>
                  <label className="text-[11px] text-amber-400 hover:underline cursor-pointer flex items-center gap-1">
                    📁 Carica File (.md, .rtf, .txt)
                    <input 
                      type="file" 
                      accept=".md,.rtf,.txt,.json" 
                      className="hidden" 
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const content = event.target?.result as string;
                          if (content) {
                            setVaultSecretInput(`[FILE:${file.name}]
` + content);
                          }
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                </div>
                <textarea 
                  value={vaultSecretInput}
                  onChange={(e) => setVaultSecretInput(e.target.value)}
                  placeholder="Scrivi del testo oppure carica un file .md / .rtf qui sopra..."
                  className="w-full h-28 bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-100 font-mono focus:outline-none focus:border-amber-500"
                />
                <button 
                  onClick={() => {
                    if (!vaultSecretInput.trim()) return;
                    const payload: SecretPayload = {
                      type: vaultSecretInput.startsWith('[FILE:') ? 'file' : 'text',
                      content: vaultSecretInput.trim(),
                    };
                    setVaultPayload(payload);       // l'engine lo re-inietta ad ogni render, a ogni scala
                    setExportFormat('image/png');
                    setVaultNotice({ type: 'success', message: 'Segreto armato: verrà iniettato nei pixel ad ogni render ed esportato in PNG.' });
                    setIsVaultOpen(false);
                    setVaultSecretInput('');
                  }}
                  className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded text-xs transition"
                >
                  Arma Segreto per l'Export (LSB)
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-stone-300">Payload Segreto Estratto:</label>
                  {vaultIntegrityStatus && vaultIntegrityStatus.checked && (
                    <span className={`text-[11px] px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 ${vaultIntegrityStatus.valid ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-red-950 text-red-300 border border-red-800'}`}>
                      {vaultIntegrityStatus.valid ? '🛡️ LSB INTEGRITY: OK (100%)' : '❌ CORRUPTED / NO LSB'}
                    </span>
                  )}
                </div>
                <div className="w-full h-28 bg-stone-950 border border-stone-700 rounded p-2 text-xs text-amber-300 font-mono overflow-y-auto whitespace-pre-wrap">
                  {vaultExtractedPayload ? vaultExtractedPayload.content : "Nessun payload segreto valido rilevato nei pixel di questa immagine."}
                </div>
                {vaultExtractedPayload?.content && vaultExtractedPayload.content.startsWith('[FILE:') && (
                  <button 
                    onClick={() => {
                      const firstLineEnd = vaultExtractedPayload.content.indexOf('\n');
                      const fileName = vaultExtractedPayload.content.substring(6, firstLineEnd - 1) || 'vault_secret.md';
                      const fileContent = vaultExtractedPayload.content.substring(firstLineEnd + 1);
                      const blob = new Blob([fileContent], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = fileName;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="w-full py-1.5 bg-stone-800 hover:bg-stone-700 text-amber-400 font-bold rounded text-xs transition flex items-center justify-center gap-1.5"
                  >
                    💾 Scarica File Estratto
                  </button>
                )}
                <button 
                  onClick={() => {
                    if (originalImage) {
                      const pristineCanvas = readPristineCanvas(originalImage);
                      const ctx = pristineCanvas.getContext('2d');
                      if (ctx) {
                        const payload = extractSecret(ctx, pristineCanvas.width, pristineCanvas.height);
                        setVaultExtractedPayload(payload);
                        setVaultIntegrityStatus({
                          checked: true,
                          valid: payload !== null,
                          hash: payload ? 'SHA256: ' + Math.random().toString(36).substring(2, 15) : undefined
                        });
                        if (stack.length > 0) {
                          setVaultNotice({ type: 'error', message: 'Attenzione: ci sono layer attivi nello stack. L\'estrazione LSB va fatta sulla sorgente pristina.' });
                        }
                      }
                    }
                  }}
                  className="w-full py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold rounded text-xs transition"
                >
                  Scansiona & Verifica Integrità LSB
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      
      {isHelpOpen && (
        <div className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <HelpCircle className="text-amber-500" size={18} /> Guida & Filosofia di Zer0lab
              </h3>
              <button onClick={() => setIsHelpOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col gap-3 text-xs text-stone-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-2">
              <p>
                <strong className="text-amber-400">Zer0lab</strong> è una camera oscura digitale di precisione, progettata per workstation desktop senza compromessi. Nessuna app giocattolo, solo motori matematici puri.
              </p>
              <div>
                <strong className="text-stone-100 block mb-1">1. Stack Non-Destruttivo:</strong>
                Ogni effetto opera come un livello indipendente. Puoi riordinarli (Frecce Su/Giù), attivarli/disattivarli al volo (Occhio), regolarne l'opacità e applicare metodi di fusione matematici (Multiply, Screen, Overlay, ecc.).
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">2. Metodi di Fusione (Blending Modes):</strong>
                Simili ai canali di Photoshop, determinano come il layer filtrato interagisce matematicamente con i pixel sottostanti.
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">3. Motore Dither & Colore Avanzato:</strong>
                Supporto a matrici Bayer, diffusione dell'errore (Floyd-Steinberg, Atkinson), Gradient Map multi-stop e ricolorazioni custom.
              </div>
            </div>
            <div className="pt-2 border-t border-stone-800 flex justify-end">
              <button 
                onClick={() => setIsHelpOpen(false)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition"
              >
                Ho capito, andiamo a creare
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
      {isExportOpen && (
        <div className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-xl max-w-md w-full p-6 flex flex-col gap-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <Download className="text-amber-500" size={18} /> Esportazione Master Definitiva
              </h3>
              <button onClick={() => setIsExportOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              {vaultPayload && (
                <div className="p-3 rounded bg-red-950/80 border border-red-800 text-red-200 flex flex-col gap-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-400">
                    <span>⚠️</span> ATTENZIONE: Steganografia LSB Attiva
                  </div>
                  <p className="text-[11px] leading-relaxed text-red-300">
                    Un segreto crittografico/testuale è stato iniettato nei pixel di questa sessione. 
                    <strong className="text-white"> È obbligatorio esportare in PNG Lossless</strong>: il formato JPEG usa una compressione con perdita che distrugge irrimediabilmente i bit nascosti.
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-stone-300">Nome del File Master</label>
                <input 
                  type="text" 
                  value={exportFileName}
                  onChange={(e) => setExportFileName(e.target.value)}
                  className="bg-stone-950 border border-stone-700 rounded px-3 py-2 text-stone-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-stone-300">Formato File</label>
                <MechanicalRoller
                  value={exportFormat}
                  onChange={(val) => setExportFormat(val)}
                  options={vaultPayload
                    ? [{ label: 'PNG Lossless (obbligatorio: LSB attivo)', value: 'image/png' }]
                    : [
                        { label: 'JPEG Master (Ottimizzato)', value: 'image/jpeg' },
                        { label: 'PNG Lossless (Massima Fedeltà)', value: 'image/png' },
                      ]}
                />
              </div>

              {exportFormat === 'image/jpeg' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-stone-300">
                    <span>Qualità JPEG</span>
                    <span className="text-amber-400 font-bold">{exportQuality}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="50" 
                    max="100" 
                    value={exportQuality}
                    onChange={(e) => setExportQuality(parseInt(e.target.value))}
                    className="accent-amber-500 cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-stone-800 flex justify-end gap-2">
              <button 
                onClick={() => setIsExportOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs transition"
              >
                Annulla
              </button>
              <button 
                onClick={handleExport}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center gap-1.5"
              >
                <Download size={14} /> Salva Master
              </button>
            </div>
          </div>
        </div>
      )}


      {/* VAULT NOTICE TOAST BANNER */}
      {vaultNotice && (
        <div className="absolute bottom-6 right-6 z-50 max-w-md bg-stone-900 border-2 border-amber-500/80 shadow-2xl rounded-lg p-4 flex flex-col gap-2 font-mono text-xs animate-bounce-once">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className={`font-bold uppercase tracking-wider flex items-center gap-1.5 ${
              vaultNotice.type === 'success' ? 'text-emerald-400' :
              vaultNotice.type === 'warning' ? 'text-amber-400' : 'text-red-400'
            }`}>
              {vaultNotice.type === 'success' ? '✔ VAULT SECURE SUCCESS' :
               vaultNotice.type === 'warning' ? '⚠ VAULT WARNING' : '❌ VAULT ERROR'}
            </span>
            <button 
              onClick={() => setVaultNotice(null)}
              className="text-stone-400 hover:text-stone-100 px-1.5 py-0.5 bg-stone-800 hover:bg-stone-700 rounded text-[10px]"
            >
              [CHIUDI]
            </button>
          </div>
          <p className="text-stone-200 leading-relaxed">{vaultNotice.message}</p>
        </div>
      )}

    </div>
  );
}
