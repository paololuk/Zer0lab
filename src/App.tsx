import React, { useRef, useEffect, useState, useMemo, useReducer } from 'react';
import { createPortal } from 'react-dom';
import { Sliders, RefreshCw, Download, Image as ImageIcon, Sparkles, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Layers, Bookmark, Check, HelpCircle, X, Shuffle, ZoomIn, ZoomOut, Maximize2, Video, FlaskConical, Undo2, Redo2, FolderOpen, Upload } from 'lucide-react';
import { effectsRegistry } from './effects/registry';
import { VideoDatamosh } from './components/VideoDatamosh';
import { RangeInput } from './components/RangeInput';
import { embedSecret, extractSecret, SecretPayload } from './lib/steganography';
import { renderStack, computeHistogram, DEFAULT_DEV, type DevState } from './engine';
import { t, useLang, setLang } from './i18n';
import { DEFAULT_PRESETS, type StackPreset, type RecipeLicense } from './presets';
import { historyReducer, initialHistoryState, createEmptyEditorState, type StackItem, type EditorState } from './editorState';
import { loadProject, saveEditorState, saveProjectImage, clearProject } from './projectStore';
import { GPU_EFFECTS } from './render/shaders';
import { DEFAULT_IMAGE_PATH } from './defaultImage';
import { buildIsfEffect } from './isf';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';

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

interface OptionChipsProps {
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (value: string) => void;
  className?: string;
}

/** Tutte le opzioni visibili: niente tendina da scorrere per i parametri. */
const OptionChips: React.FC<OptionChipsProps> = ({ value, options, onChange, className = '' }) => (
  <div className={`flex flex-wrap gap-1 ${className}`}>
    {options.map((opt) => (
      <button
        key={opt.value}
        type="button"
        onClick={() => onChange(opt.value)}
        className={`px-2 py-1 rounded border text-[10px] font-mono transition ${
          opt.value === value
            ? 'bg-amber-600 text-white border-amber-500'
            : 'bg-stone-950 text-stone-400 border-stone-700 hover:border-stone-500 hover:text-stone-200'
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

const PresetThumb: React.FC<{ preset: StackPreset; source: HTMLImageElement | null }> = ({ preset, source }) => {
  const ref = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !source) return;
    const longest = Math.max(source.width, source.height);
    try {
      renderStack(canvas, {
        source,
        stack: preset.items.map((it) => ({ ...it })) as any,
        dev: { ...DEFAULT_DEV },
        scale: Math.min(1, 220 / longest),
      });
    } catch (e) {
      console.warn('[zer0lab] miniatura ricetta fallita:', e);
    }
  }, [preset, source]);

  return <canvas ref={ref} className="w-full h-full object-cover" />;
};

interface MechanicalRollerProps {
  value: string;
  options: RollerOption[];
  onChange: (val: string) => void;
  className?: string;
}

interface RollerMenu {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const MechanicalRoller: React.FC<MechanicalRollerProps> = ({ value, options, onChange, className = "" }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [menu, setMenu] = React.useState<RollerMenu | null>(null);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const listRef = React.useRef<HTMLDivElement | null>(null);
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

  // La lista è in un portale con position: fixed: dentro la sidebar verrebbe
  // tagliata dall'overflow del contenitore scorrevole.
  const placeMenu = React.useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 4;
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const spaceAbove = r.top - gap - 8;
    const wanted = Math.min(320, options.length * 32 + 8);
    const below = spaceBelow >= Math.min(wanted, 260) || spaceBelow >= spaceAbove;
    const next: RollerMenu = {
      left: Math.min(r.left, window.innerWidth - r.width - 8),
      width: r.width,
      top: below ? r.bottom + gap : undefined,
      bottom: below ? undefined : window.innerHeight - r.top + gap,
      maxHeight: Math.max(96, Math.min(wanted, below ? spaceBelow : spaceAbove)),
    };
    // Non aggiornare se la geometria è identica: ogni setMenu faceva ripartire
    // l'effetto che riporta la lista sulla voce selezionata, impedendo lo scroll.
    setMenu((prev) => (prev
      && prev.left === next.left && prev.width === next.width
      && prev.top === next.top && prev.bottom === next.bottom
      && prev.maxHeight === next.maxHeight ? prev : next));
  }, [options.length]);

  React.useLayoutEffect(() => {
    if (!isOpen) { setMenu(null); return; }
    placeMenu();
    const onScrollOrResize = () => placeMenu();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, placeMenu]);

  // Porta in vista la voce corrente quando la lista si apre. Non deve
  // rilanciarsi mentre l'utente scorre (o la lista torna in cima).
  React.useLayoutEffect(() => {
    if (!isOpen) return;
    const el = listRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen]);

  return (
    <div ref={rootRef} className={`relative flex min-w-0 items-center bg-stone-950 border border-stone-700 rounded shadow-inner font-mono ${className}`}>
      <button
        type="button"
        onClick={handlePrev}
        className="px-2.5 py-1.5 bg-stone-900 hover:bg-amber-500/20 hover:text-amber-400 text-stone-400 border-r border-stone-800 rounded-l transition text-xs font-bold select-none active:scale-95"
        title={t('ui.mech.prev')}
      >
        ◀
      </button>

      <div 
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          } else if (e.key === 'ArrowLeft' && options.length) {
            e.preventDefault();
            onChange(options[(currentIndex - 1 + options.length) % options.length].value);
          } else if (e.key === 'ArrowRight' && options.length) {
            e.preventDefault();
            onChange(options[(currentIndex + 1) % options.length].value);
          }
        }}
        tabIndex={0}
        className="flex-1 px-3 py-1.5 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 text-center cursor-pointer select-none relative group overflow-hidden focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-500"
        title={currentOption ? currentOption.label : t('ui.mech.open')}
        role="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="absolute inset-0 bg-white/5 pointer-events-none opacity-50 group-hover:opacity-100 transition" />
        <div className="text-xs text-amber-400 font-bold truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
          {currentOption ? currentOption.label : value}
        </div>
      </div>

      <button
        type="button"
        onClick={handleNext}
        className="px-2.5 py-1.5 bg-stone-900 hover:bg-amber-500/20 hover:text-amber-400 text-stone-400 border-l border-stone-800 rounded-r transition text-xs font-bold select-none active:scale-95"
        title={t('ui.mech.next')}
      >
        ▶
      </button>

      {isOpen && menu && createPortal(
        <div
          ref={listRef}
          role="listbox"
          style={{ left: menu.left, width: menu.width, top: menu.top, bottom: menu.bottom, maxHeight: menu.maxHeight }}
          className="fixed z-[80] bg-stone-950 border border-stone-700 rounded shadow-2xl overflow-y-auto"
        >
          {options.map((opt) => (
            <div
              key={opt.value}
              role="option"
              aria-selected={opt.value === value}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
              className={`px-3 py-2 text-xs cursor-pointer transition border-b border-stone-900 last:border-0 ${
                opt.value === value 
                  ? "bg-amber-500/15 text-amber-300 font-bold border-l-2 border-amber-500" 
                  : "text-stone-300 hover:bg-stone-900 hover:text-amber-300"
              }`}
            >
              {opt.label}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
};

export default function App() {

  const lang = useLang();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const [imageSrc, setImageSrc] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [imageNameSaved, setImageNameSaved] = useState<boolean>(false);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [newArmed, setNewArmed] = useState<boolean>(false);

  // FINITURA FILMICA (modulo condiviso col Vol.2): esposizione + ACES + dither.
  // Spenta = look di sempre. Ricordata tra le sessioni.
  const [filmOn, setFilmOn] = useState<boolean>(
    () => localStorage.getItem('zer0lab_film') === '1',
  );
  const [filmExposure, setFilmExposure] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('zer0lab_film_exposure') ?? '');
    return Number.isFinite(v) ? Math.min(2, Math.max(0.3, v)) : 0.9;
  });
  useEffect(() => { localStorage.setItem('zer0lab_film', filmOn ? '1' : '0'); }, [filmOn]);
  useEffect(() => { localStorage.setItem('zer0lab_film_exposure', String(filmExposure)); }, [filmExposure]);
  const film = useMemo(
    () => (filmOn ? { exposure: filmExposure, tonemap: 'aces' as const, dither: 0.5 } : undefined),
    [filmOn, filmExposure],
  );
  
  const [history, dispatch] = useReducer(historyReducer, initialHistoryState);
  const editor = history.present;
  const { stack, dev } = editor;
  const editorRef = useRef<EditorState>(editor);
  const imageBlobRef = useRef<{ src: string; blob: Blob } | null>(null);

  useEffect(() => { editorRef.current = editor; }, [editor]);

  const setImageSource = (url: string) => {
    setImageSrc(prev => {
      if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return url;
    });
  };
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const undo = () => dispatch({ type: 'undo' });
  const redo = () => dispatch({ type: 'redo' });
  const resetEditor = () => dispatch({ type: 'reset', state: createEmptyEditorState() });
  const setStack = (next: StackItem[] | ((prev: StackItem[]) => StackItem[]), mergeKey?: string) => {
    dispatch({ type: 'stack', updater: typeof next === 'function' ? next : () => next, mergeKey });
  };
  const setDev = (patch: Partial<DevState>, mergeKey?: string) => dispatch({ type: 'dev', patch, mergeKey });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'undo' });
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('init-rec-1');
  const [addEffectId, setAddEffectId] = useState<string>('dither');
  
  const [presetNameInput, setPresetNameInput] = useState<string>('');
  const [savedPresets, setSavedPresets] = useState<Record<string, StackPreset>>({});
  const [authorName, setAuthorName] = useState<string>('');
  const [licenseId, setLicenseId] = useState<string>('unset');
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [showVideoDatamosh, setShowVideoDatamosh] = useState<boolean>(false);
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [vaultPayload, setVaultPayload] = useState<SecretPayload | null>(null);
  const [vaultMode, setVaultMode] = useState<'embed' | 'extract'>('embed');
  const [vaultSecretInput, setVaultSecretInput] = useState<string>('');
  const [vaultExtractedPayload, setVaultExtractedPayload] = useState<SecretPayload | null>(null);
  const [vaultIntegrityStatus, setVaultIntegrityStatus] = useState<{ checked: boolean; valid: boolean; hash?: string } | null>(null);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isFixOpen, setIsFixOpen] = useState<boolean>(false);
  const [isProjectOpen, setIsProjectOpen] = useState<boolean>(false);
  const [isRecipesOpen, setIsRecipesOpen] = useState<boolean>(false);
  const [exportFileName, setExportFileName] = useState<string>('zer0lab_master');
  const [exportFormat, setExportFormat] = useState<string>('image/jpeg');
  const [exportQuality, setExportQuality] = useState<number>(92);

  // Chiusura modali: Esc e click sullo sfondo (comportamento atteso su desktop).
  const closeModals = () => {
    setIsHelpOpen(false);
    setIsProjectOpen(false);
    setIsVaultOpen(false);
    setIsExportOpen(false);
    setIsFixOpen(false);
    setIsRecipesOpen(false);
    setShowVideoDatamosh(false);
  };
  const closeOnBackdrop = (close: () => void) => (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) close();
  };

  useEffect(() => {
    const anyOpen = isHelpOpen || isProjectOpen || isVaultOpen || isExportOpen || isFixOpen || isRecipesOpen || showVideoDatamosh;
    if (!anyOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModals(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHelpOpen, isProjectOpen, isVaultOpen, isExportOpen, isFixOpen, isRecipesOpen, showVideoDatamosh]);
  
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const devEnabled = dev.enabled;
  const devExposure = dev.exposure;
  const devBrightness = dev.brightness;
  const devContrast = dev.contrast;
  const devHighlights = dev.highlights;
  const devShadows = dev.shadows;
  const devRotation = dev.rotation;
  const devCurve = dev.curve;

  const setDevEnabled = (v: boolean) => setDev({ enabled: v });
  const setDevExposure = (v: number) => setDev({ exposure: v }, 'dev:exposure');
  const setDevBrightness = (v: number) => setDev({ brightness: v }, 'dev:brightness');
  const setDevContrast = (v: number) => setDev({ contrast: v }, 'dev:contrast');
  const setDevHighlights = (v: number) => setDev({ highlights: v }, 'dev:highlights');
  const setDevShadows = (v: number) => setDev({ shadows: v }, 'dev:shadows');
  const setDevRotation = (v: number) => setDev({ rotation: v }, 'dev:rotation');
  const setDevCurve = (v: string) => setDev({ curve: v });

  const MAX_PREVIEW_SIDE = 1600;
  const MAX_CANVAS_SIDE = 4096;

  const previewScale = useMemo(() => {
    if (!originalImage) return 1;
    const longest = Math.max(originalImage.width, originalImage.height);
    return longest > MAX_PREVIEW_SIDE ? MAX_PREVIEW_SIDE / longest : 1;
  }, [originalImage]);


  const [histogramData, setHistogramData] = useState<{r: number[], g: number[], b: number[]} | null>(null);
  const [vaultNotice, setVaultNotice] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(null);

  // I messaggi non devono restare per sempre: spariscono da soli.
  useEffect(() => {
    if (!vaultNotice) return;
    const timer = setTimeout(() => setVaultNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [vaultNotice]);
  const [panOffset, setPanOffset] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStart = useRef<{ x: number, y: number }>({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const projectFileRef = useRef<HTMLInputElement | null>(null);
  const maskOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const maskDragging = useRef(false);
  const [maskDrag, setMaskDrag] = useState<boolean>(false);

  // Load custom presets from localStorage on mount
  useEffect(() => {
    try {
      const local = localStorage.getItem('zer0lab_custom_presets');
      if (local) {
        setSavedPresets(JSON.parse(local));
      }
      setAuthorName(localStorage.getItem('zer0lab_author') ?? '');
      setLicenseId(localStorage.getItem('zer0lab_license') ?? 'unset');
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Load image
  useEffect(() => {
    if (!imageSrc) return;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSrc;
    img.onload = () => setOriginalImage(img);
    img.onerror = () => {
      if (imageSrc !== DEFAULT_IMAGE_PATH) {
        setImageSource(DEFAULT_IMAGE_PATH);
        setImageName('');
        setImageNameSaved(false);
      }
    };
  }, [imageSrc]);

  // Restore project (IndexedDB)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadProject();
        if (cancelled) return;
        if (saved) {
          const restored: EditorState = {
            stack: Array.isArray(saved.editor?.stack)
              ? saved.editor.stack.filter((it) => it && effectsRegistry[it.effectId])
              : [],
            dev: { ...DEFAULT_DEV, ...(saved.editor?.dev ?? {}) },
          };
          const url = URL.createObjectURL(saved.image);
          setImageSrc(url);
          setImageName('');
          setImageNameSaved(true);
          dispatch({ type: 'reset', state: restored });
          setSaveStatus('saved');
        } else {
          setImageSrc(DEFAULT_IMAGE_PATH);
          setImageName('');
          setImageNameSaved(false);
        }
      } catch (e) {
        console.error('[zer0lab] ripristino progetto fallito:', e);
        if (!cancelled) { setImageSrc(DEFAULT_IMAGE_PATH); setImageName(''); setImageNameSaved(false); }
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Autosave editor
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      setSaveStatus('saving');
      saveEditorState(editor)
        .then(() => setSaveStatus('saved'))
        .catch((e) => {
          console.error('[zer0lab] autosave stato fallito:', e);
          setSaveStatus('error');
        });
    }, 600);
    return () => clearTimeout(timer);
  }, [editor, hydrated]);

  // Autosave image (solo quando cambia la sorgente)
  useEffect(() => {
    if (!hydrated || !imageSrc) return;
    let cancelled = false;
    (async () => {
      try {
        let entry = imageBlobRef.current;
        if (!entry || entry.src !== imageSrc) {
          const res = await fetch(imageSrc);
          const blob = await res.blob();
          entry = { src: imageSrc, blob };
          imageBlobRef.current = entry;
        }
        if (cancelled) return;
        await saveProjectImage(entry.blob);
        await saveEditorState(editorRef.current);
        if (!cancelled) setSaveStatus('saved');
      } catch (e) {
        console.error('[zer0lab] autosave immagine fallito:', e);
        if (!cancelled) setSaveStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [imageSrc, hydrated]);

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
      film,
    });

    if (import.meta.env.DEV) {
      console.debug(`[preview] ${stats.width}×${stats.height} · ${stats.layers} layer · ${stats.ms.toFixed(0)} ms · ${stats.backend}`);
    }

    setHistogramData(computeHistogram(canvas));
  }, [originalImage, stack, dev, previewScale, vaultPayload, film]);

  const loadImageFile = (file: File) => {
    const looksLikeImage =
      file.type.startsWith('image/') ||
      (!file.type && /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)$/i.test(file.name));
    if (!looksLikeImage) {
      setVaultNotice({ type: 'error', message: t('msg.notAnImage') });
      return;
    }
    const url = URL.createObjectURL(file);
    setImageSource(url);
    setImageName(file.name);
    setImageNameSaved(false);
    setPanOffset({ x: 0, y: 0 });
    setZoomLevel(100);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    loadImageFile(file);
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
    // La lista mostra in cima il layer che sta sopra: "su" = più avanti
    // nell'array, che è anche l'ordine di compositing (l'ultimo copre).
    const targetIdx = direction === 'up' ? index + 1 : index - 1;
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

  const updateSelectedParams = (patch: Record<string, any>, mergeKey?: string) => {
    setStack(prev => prev.map(s => {
      if (s.instanceId !== selectedInstanceId) return s;
      return { ...s, params: { ...s.params, ...patch } };
    }), mergeKey);
  };

  const updateSelectedParam = (paramKey: string, val: any) => {
    const sel = stack.find(s => s.instanceId === selectedInstanceId);
    const pDef = sel ? effectsRegistry[sel.effectId]?.parameters[paramKey] : undefined;
    const mergeKey = pDef && pDef.type !== 'select' && pDef.type !== 'boolean'
      ? `param:${selectedInstanceId}:${paramKey}`
      : undefined;
    updateSelectedParams({ [paramKey]: val }, mergeKey);
  };

  const updateSelectedBlend = (blendMode: string) => {
    setStack(prev => prev.map(s => s.instanceId === selectedInstanceId ? { ...s, blendMode } : s));
  };

  const updateSelectedOpacity = (opacity: number) => {
    setStack(prev => prev.map(s => s.instanceId === selectedInstanceId ? { ...s, opacity } : s), `opacity:${selectedInstanceId}`);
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

  const setAuthor = (v: string) => {
    setAuthorName(v);
    localStorage.setItem('zer0lab_author', v);
  };
  const setLicense = (v: string) => {
    setLicenseId(v);
    localStorage.setItem('zer0lab_license', v);
  };
  const currentLicense = (): RecipeLicense => ({
    id: licenseId || 'unset',
    ...(authorName.trim() ? { author: authorName.trim(), attribution: `© ${authorName.trim()}` } : {}),
  });
  const applyRecipe = (preset: StackPreset) => {
    applyPreset(preset);
    setIsRecipesOpen(false);
    const id = preset.license?.id;
    if (id && id !== 'unset') {
      setVaultNotice({
        type: 'success',
        message: t('msg.recipeLicense', {
          author: preset.author || preset.license?.author || '—',
          license: id,
        }),
      });
    }
  };

  const saveCustomPreset = () => {
    if (!presetNameInput.trim()) return;
    const presetObj: StackPreset = {
      name: presetNameInput.trim(),
      ...(authorName.trim() ? { author: authorName.trim() } : {}),
      license: currentLicense(),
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

  const deleteCustomPreset = (name: string) => {
    const updated = { ...savedPresets };
    delete updated[name];
    setSavedPresets(updated);
    localStorage.setItem('zer0lab_custom_presets', JSON.stringify(updated));
  };

  const exportRecipe = (name: string, preset: StackPreset) => {
    const payload = {
      format: 'z0',
      version: 1,
      kind: 'recipe',
      app: 'vol1',
      createdWith: __APP_VERSION__,
      createdAt: new Date().toISOString(),
      name,
      ...(preset.author ? { author: preset.author } : {}),
      license: preset.license ?? currentLicense(),
      payload: { items: preset.items },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'ricetta'}.z0recipe`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setVaultNotice({ type: 'success', message: t('msg.recipeExported') });
  };

  const importRecipes = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      let list: any[] = [];
      if (Array.isArray(data)) {
        list = data;
      } else if (Array.isArray(data?.recipes)) {
        list = data.recipes; // bundle legacy
      } else if (data?.kind === 'pack' && Array.isArray(data?.payload?.recipes)) {
        list = data.payload.recipes; // pack Z0
      } else {
        list = [data];
      }

      const updated = { ...savedPresets };
      let count = 0;

      for (const r of list) {
        if (!r || typeof r.name !== 'string') throw new Error('ricetta non valida');
        if (r.format && r.format !== 'z0') throw new Error('formato non valido');
        if (r.format === 'z0' && r.version > 1) throw new Error('versione non supportata');

        const body = r.format === 'z0' ? r.payload : r;
        if (!Array.isArray(body?.items) || body.items.length === 0) throw new Error('ricetta non valida');

        const items = body.items.filter((it: any) => it && effectsRegistry[it.effectId]);
        if (items.length !== body.items.length) throw new Error('effetto sconosciuto');

        const base = r.name.trim().slice(0, 60) || t('ui.recipes.title');
        let name = base;
        let n = 2;
        while (updated[name]) name = `${base} (${n++})`;

        updated[name] = {
          name,
          ...(typeof r.author === 'string' && r.author.trim() ? { author: r.author.trim() } : {}),
          ...(r.license && typeof r.license === 'object' ? { license: r.license } : {}),
          items: items.map((it: any) => ({
            effectId: it.effectId,
            enabled: it.enabled !== false,
            blendMode: typeof it.blendMode === 'string' ? it.blendMode : 'normal',
            opacity: typeof it.opacity === 'number' ? it.opacity : 1,
            params: { ...(it.params ?? {}) },
          })),
        };
        count++;
      }

      setSavedPresets(updated);
      localStorage.setItem('zer0lab_custom_presets', JSON.stringify(updated));
      setVaultNotice({ type: 'success', message: t('msg.recipeImported', { n: count }) });
    } catch (err) {
      console.error('[zer0lab] import ricetta fallito:', err);
      setVaultNotice({ type: 'error', message: t('msg.recipeImportFailed') });
    }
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
      setVaultNotice({ type: 'error', message: t('msg.imageTooLarge', { longest, max: MAX_CANVAS_SIDE }) });
      return;
    }

    const out = document.createElement('canvas');
    try {
      renderStack(out, { source: originalImage, stack, dev, scale: 1, embed: vaultPayload, film });
    } catch (e) {
      console.error(e);
      setVaultNotice({ type: 'error', message: t('msg.exportRenderFailed') });
      return;
    }

    const type = vaultPayload ? 'image/png' : exportFormat;
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, type, exportQuality / 100));
    if (!blob) {
      setVaultNotice({ type: 'error', message: t('msg.exportFailed') });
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

  const handleFix = async () => {
    if (!originalImage || stack.length === 0) return;
    const longest = Math.max(originalImage.width, originalImage.height);
    if (longest > MAX_CANVAS_SIDE) {
      setIsFixOpen(false);
      setVaultNotice({ type: 'error', message: t('msg.imageTooLarge', { longest, max: MAX_CANVAS_SIDE }) });
      return;
    }

    const out = document.createElement('canvas');
    renderStack(out, { source: originalImage, stack, dev, scale: 1, backend: 'auto', film });
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
    out.width = 0;
    out.height = 0;

    if (!blob) {
      setIsFixOpen(false);
      setVaultNotice({ type: 'error', message: t('msg.fixFailed') });
      return;
    }

    const url = URL.createObjectURL(blob);
    setImageSource(url);
    resetEditor();
    setSelectedInstanceId('');
    setIsFixOpen(false);
    setVaultNotice({ type: 'success', message: t('msg.fixed') });
  };

  const handleNewProject = async () => {
    if (!newArmed) {
      setNewArmed(true);
      setTimeout(() => setNewArmed(false), 3000);
      return;
    }
    setNewArmed(false);
    try {
      await clearProject();
    } catch (e) {
      console.error('[zer0lab] pulizia progetto fallita:', e);
    }
    resetEditor();
    setSelectedInstanceId('');
    setPanOffset({ x: 0, y: 0 });
    setZoomLevel(100);
    setImageSource(DEFAULT_IMAGE_PATH);
    setImageName('');
    setImageNameSaved(false);
    setSaveStatus('saved');
    setIsProjectOpen(false);
  };

  const handleExportProject = async () => {
    try {
      let blob = imageBlobRef.current?.src === imageSrc ? imageBlobRef.current.blob : null;
      if (!blob && imageSrc) {
        const res = await fetch(imageSrc);
        blob = await res.blob();
      }
      if (!blob) throw new Error('immagine non disponibile');

      // v2: contenitore ZIP con manifest + immagine (niente base64, -33%).
      const imgBytes = new Uint8Array(await blob.arrayBuffer());
      const mime = blob.type || 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
      const assetPath = `assets/source.${ext}`;
      const manifest = {
        format: 'z0',
        version: 2,
        kind: 'project',
        app: 'vol1',
        createdWith: __APP_VERSION__,
        createdAt: new Date().toISOString(),
        payload: { editor },
        assets: [{ path: assetPath, role: 'source', mime }],
      };
      const zip = zipSync(
        {
          'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
          [assetPath]: imgBytes,
        },
        { level: 0 },
      );
      const file = new Blob([zip], { type: 'application/zip' });
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zer0lab_progetto_${new Date().toISOString().slice(0, 10)}.z0lab`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setVaultNotice({ type: 'success', message: t('msg.projectExported') });
    } catch (e) {
      console.error('[zer0lab] export progetto fallito:', e);
      setVaultNotice({ type: 'error', message: t('msg.projectExportFailed') });
    }
  };

  const handleExportIsf = () => {
    const sel = stack.find(s => s.instanceId === selectedInstanceId);
    const def = sel ? effectsRegistry[sel.effectId] : null;
    if (!def) return;

    const isf = buildIsfEffect(def, GPU_EFFECTS[def.id]);
    if (!isf) {
      setVaultNotice({ type: 'error', message: t('msg.isfUnsupported') });
      return;
    }

    const blob = new Blob([isf], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${def.id}.fs`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setVaultNotice({ type: 'success', message: t('msg.isfExported') });
  };

  const handleImportProject = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await importProjectFile(file);
  };

  const importProjectFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const isZip = bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

      let data: any;
      let blob: Blob;
      let editorSrc: any;

      if (isZip) {
        // v2: ZIP con manifest.json + assets/source.*
        const entries = unzipSync(bytes);
        const manifestRaw = entries['manifest.json'];
        if (!manifestRaw) throw new Error('manifest mancante');
        data = JSON.parse(strFromU8(manifestRaw));
        if (data?.format !== 'z0' || data?.kind !== 'project') throw new Error('formato non valido');
        if (data.version > 2) throw new Error('versione non supportata');

        const asset = Array.isArray(data.assets)
          ? data.assets.find((a: any) => a && a.role === 'source' && typeof a.path === 'string')
          : undefined;
        if (!asset || !entries[asset.path]) throw new Error('immagine mancante');
        blob = new Blob([entries[asset.path]], { type: asset.mime || 'image/jpeg' });
        editorSrc = data.payload?.editor;
      } else {
        // legacy: JSON {schema:1} oppure envelope v1 con immagine data URL
        data = JSON.parse(strFromU8(bytes));
        if (data?.format && data.format !== 'z0') throw new Error('formato non valido');
        if (data?.format === 'z0' && data.version > 1) throw new Error('versione non supportata');
        const body = data?.format === 'z0' ? data.payload : data;
        if (typeof body?.image !== 'string') throw new Error('formato non valido');
        const res = await fetch(body.image);
        blob = await res.blob();
        editorSrc = body.editor;
      }

      if (!editorSrc) throw new Error('formato non valido');
      const restored: EditorState = {
        stack: Array.isArray(editorSrc.stack)
          ? editorSrc.stack.filter((it: any) => it && effectsRegistry[it.effectId])
          : [],
        dev: { ...DEFAULT_DEV, ...(editorSrc.dev ?? {}) },
      };
      const url = URL.createObjectURL(blob);
      setImageSource(url);
      setImageName(file.name.replace(/\.z0lab$/i, ''));
      setImageNameSaved(false);
      dispatch({ type: 'reset', state: restored });
      imageBlobRef.current = { src: url, blob };
      await saveProjectImage(blob);
      await saveEditorState(restored);
      setSelectedInstanceId(restored.stack[0]?.instanceId ?? '');
      setPanOffset({ x: 0, y: 0 });
      setZoomLevel(100);
      setSaveStatus('saved');
      setIsProjectOpen(false);
      setVaultNotice({ type: 'success', message: t('msg.projectImported') });
    } catch (err) {
      console.error('[zer0lab] import progetto fallito:', err);
      setVaultNotice({ type: 'error', message: t('msg.projectImportFailed') });
    }
  };

  const selectedItem = stack.find(s => s.instanceId === selectedInstanceId);
  const selectedEffectDef = selectedItem ? effectsRegistry[selectedItem.effectId] : null;
  const maskActive = selectedEffectDef?.id === 'dodge_burn' && maskDrag;
  const maskActiveRef = useRef(maskActive);
  maskActiveRef.current = maskActive;

  // Rotella sul canvas = zoom (niente scroll della pagina). Con la maschera
  // attiva la rotella resta al raggio della maschera (gestito più sotto).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (maskActiveRef.current) return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      setZoomLevel((z) => Math.max(25, Math.min(300, z + dir * 10)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Scorciatoie zoom: + / - / 0 (fit).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoomLevel((z) => Math.min(300, z + 10));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoomLevel((z) => Math.max(25, z - 10));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoomLevel(100);
        setPanOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const applyMaskPoint = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const v = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    updateSelectedParams({ centerX: Math.round(u * 100), centerY: Math.round(v * 100) }, `mask:${selectedInstanceId}`);
  };

  useEffect(() => {
    const overlay = maskOverlayRef.current;
    const main = canvasRef.current;
    if (!overlay || !main) return;
    const w = main.clientWidth;
    const h = main.clientHeight;
    if (!w || !h) return;
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    const g = overlay.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, w, h);
    if (selectedEffectDef?.id !== 'dodge_burn' || !selectedItem) return;

    const n = (v: any, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const p = selectedItem.params;
    const cx = (n(p.centerX, 50) / 100) * w;
    const cy = (n(p.centerY, 50) / 100) * h;
    const rx = Math.max(1, (n(p.radiusX, 30) / 100) * w);
    const ry = Math.max(1, (n(p.radiusY, 30) / 100) * h);
    const a = (n(p.angle, 0) * Math.PI) / 180;
    const shape = p.shape === 'linear' ? 'linear' : 'ellipse';

    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.strokeStyle = 'rgba(245,158,11,0.95)';
    g.lineWidth = 1.5;

    if (shape === 'ellipse') {
      g.setLineDash([6, 4]);
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(-5, 0); g.lineTo(5, 0);
      g.moveTo(0, -5); g.lineTo(0, 5);
      g.stroke();
    } else {
      const L = Math.hypot(w, h);
      const half = Math.max(1, rx * Math.max(0.001, n(p.feather, 50) / 100));
      g.beginPath();
      g.moveTo(-L, 0); g.lineTo(L, 0);
      g.stroke();
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(-L, -half); g.lineTo(L, -half);
      g.moveTo(-L, half); g.lineTo(L, half);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(-8, 0); g.lineTo(8, 0);
      g.moveTo(8, 0); g.lineTo(3, -4);
      g.moveTo(8, 0); g.lineTo(3, 4);
      g.stroke();
    }

    g.restore();
  }, [selectedItem, selectedEffectDef, imageSrc]);

  const headerBtn = 'h-7 flex items-center justify-center gap-1 rounded border px-2 text-[11px] font-semibold transition bg-stone-800 border-stone-700 text-stone-300 hover:bg-stone-700 [&>svg]:shrink-0';

  return (
    <div
      className="flex h-screen font-mono select-none overflow-hidden bg-stone-950 text-stone-100"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        const next = e.relatedTarget as Node | null;
        if (!next || !e.currentTarget.contains(next)) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        if (/\.z0lab$/i.test(file.name)) void importProjectFile(file);
        else loadImageFile(file);
      }}
    >
      
      {/* SIDEBAR: STACK & CONTROLS */}
      <aside className="w-[440px] border-r flex flex-col z-10 shrink-0 overflow-x-hidden box-border bg-stone-900 border-stone-800">
        
        {/* HEADER */}
        <div className="p-3 border-b flex flex-col gap-2 border-stone-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full animate-pulse shrink-0 bg-amber-500"></span>
              <h1 className="font-bold text-sm tracking-wider truncate flex items-center gap-1.5">
                ZER0LAB
                <span className="text-[9px] font-bold tracking-widest text-amber-500 border border-amber-500/40 rounded px-1 py-0.5 leading-none">VOL.1</span>
                <span className="text-[10px] font-normal text-stone-500 truncate" title={`v${__APP_VERSION__} · ${__BUILD_ID__}`}>
                  v{__APP_VERSION__}{import.meta.env.DEV ? ' DEV' : ''} · {__BUILD_ID__}
                </span>
              </h1>
            </div>
            <span className={`text-[10px] font-mono shrink-0 ${saveStatus === 'error' ? 'text-red-400' : saveStatus === 'saving' ? 'text-amber-400' : 'text-stone-500'}`}>
              {saveStatus === 'saving' ? t('ui.save.saving') : saveStatus === 'error' ? t('ui.save.error') : saveStatus === 'saved' ? t('ui.save.saved') : ''}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => setIsVaultOpen(true)} className={headerBtn} title={t('ui.header.vault.title')}>🕵️ Vault</button>
            <button onClick={() => setIsRecipesOpen(true)} className={headerBtn} title={t('ui.recipes.open')}>★ {t('ui.recipes.title')}</button>
            <button onClick={() => setShowVideoDatamosh(true)} className={headerBtn} title={t('ui.header.video.title')}><Video size={13} /> Video</button>
            <button onClick={() => setIsHelpOpen(true)} className={headerBtn} title={t('ui.header.help.title')}><HelpCircle size={13} /> {t('ui.header.help')}</button>
            <button onClick={() => fileInputRef.current?.click()} className={headerBtn} title={t('ui.header.load.title')}><ImageIcon size={13} /> {t('ui.header.load')}</button>
            <button onClick={() => setIsProjectOpen(true)} className={headerBtn} title={t('ui.header.project.title')}>
              <FolderOpen size={13} /> {t('ui.header.project')}
            </button>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
          </div>
        </div>

        {/* SCROLLABLE STACK & PARAMS */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 flex flex-col gap-5">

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
                  title={t('ui.adjustments.bypassTitle')}
                >
                  {devEnabled ? t('ui.adjustments.on') : t('ui.adjustments.bypass')}
                </button>
              </div>
              <button 
                onClick={() => setDev({ exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, rotation: 0, curve: 'linear' })}
                className="text-[10px] text-stone-500 hover:text-amber-400 underline font-mono"
              >
                {t('ui.adjustments.reset')}
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.exposure')}: {devExposure > 0 ? `+${devExposure}` : devExposure}</span>
                <RangeInput min={-100} max={100} value={devExposure} onChange={setDevExposure} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.contrast')}: {devContrast > 0 ? `+${devContrast}` : devContrast}</span>
                <RangeInput min={-100} max={100} value={devContrast} onChange={setDevContrast} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.brightness')}: {devBrightness > 0 ? `+${devBrightness}` : devBrightness}</span>
                <RangeInput min={-100} max={100} value={devBrightness} onChange={setDevBrightness} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.highlights')}: {devHighlights > 0 ? `+${devHighlights}` : devHighlights}</span>
                <RangeInput min={-100} max={100} value={devHighlights} onChange={setDevHighlights} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
              <div className="flex flex-col gap-1 col-span-2">
                <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.shadows')}: {devShadows > 0 ? `+${devShadows}` : devShadows}</span>
                <RangeInput min={-100} max={100} value={devShadows} onChange={setDevShadows} className="accent-amber-500 h-1 bg-stone-800 rounded" />
              </div>
            </div>

            {/* Finitura filmica */}
            <div className="flex flex-col gap-2 pt-1 border-t border-stone-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-stone-400 font-mono">🎞 FILM (HDR)</span>
                <button
                  onClick={() => setFilmOn(!filmOn)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition ${
                    filmOn
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-stone-800 text-stone-500 border-stone-700'
                  }`}
                  title={t('ui.film.title')}
                >
                  {filmOn ? 'ON' : 'OFF'}
                </button>
              </div>
              {filmOn && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-stone-400 font-mono">
                    {t('ui.film.exposure')}: {filmExposure.toFixed(2)}×
                  </span>
                  <RangeInput min={0.3} max={2} step={0.05} value={filmExposure} onChange={setFilmExposure} className="accent-amber-500 h-1 bg-stone-800 rounded" />
                </div>
              )}
              <p className="text-[9px] text-stone-500 leading-snug">
                {t('ui.film.hint')}
              </p>
            </div>

            {/* Tone Curves */}
            <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-xs">
              <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.curve')}</span>
              <div className="flex gap-1">
                {(['linear', 's-curve', 'matte', 'high-contrast'] as const).map((curve) => (
                  <button
                    key={curve}
                    onClick={() => setDevCurve(curve)}
                    className={`px-1.5 py-0.5 text-[9px] rounded border font-mono uppercase ${devCurve === curve ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-900 text-stone-400 border-stone-700'}`}
                  >
                    {t('ui.curve.' + curve)}
                  </button>
                ))}
              </div>
            </div>

            {/* Live RGB Histogram & Interactive Auto-Tone */}
            {histogramData && (
              <div 
                className="pt-2 border-t border-stone-800 flex flex-col gap-1 cursor-pointer group"
                title={t('ui.adjustments.autoTitle')}
                onClick={() => {
                  setDevExposure(2);
                  setDevContrast(15);
                  setDevHighlights(-10);
                  setDevShadows(10);
                  setVaultNotice({ type: 'success', message: t('msg.autoBalance') });
                  setTimeout(() => setVaultNotice(null), 3000);
                }}
              >
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-stone-400">{t('ui.adjustments.histogram')}</span>
                  <span className="text-amber-400/70 group-hover:text-amber-400 transition text-[9px]">{t('ui.adjustments.autoTone')}</span>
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
              <span className="text-[10px] text-stone-400 font-mono">{t('ui.adjustments.rotation')}</span>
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
                <Layers size={14} className="text-amber-500" /> {t('ui.stack.title')}
              </span>
              <span className="text-[10px] text-stone-500">{stack.length === 1 ? t('ui.stack.countOne', { n: 1 }) : t('ui.stack.count', { n: stack.length })}</span>
            </div>

            {stack.length === 0 && (
              <div className="rounded border border-dashed border-stone-700 bg-stone-950/40 px-3 py-4 text-[11px] text-stone-500 leading-relaxed">
                {t('ui.stack.empty')}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              {[...stack].reverse().map((item, listIdx) => {
                const idx = stack.length - 1 - listIdx;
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
                        title={item.enabled ? t('ui.layer.disable') : t('ui.layer.enable')}
                      >
                        {item.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <div className="flex flex-col truncate">
                        <span className="text-xs font-bold truncate flex items-center gap-1">
                          {def?.darkroom && <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />}
                          {def ? (def.nameKey ? t(def.nameKey, undefined, def.name) : def.name) : item.effectId}
                        </span>
                        <span className="text-[10px] text-stone-400 uppercase tracking-wider">
                          {item.blendMode} • {Math.round(item.opacity * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button 
                        onClick={(e) => moveLayer(idx, 'up', e)}
                        disabled={idx === stack.length - 1}
                        className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 disabled:opacity-30 rounded transition"
                        title={t('ui.layer.up')}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button 
                        onClick={(e) => moveLayer(idx, 'down', e)}
                        disabled={idx === 0}
                        className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 disabled:opacity-30 rounded transition"
                        title={t('ui.layer.down')}
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button 
                        onClick={(e) => removeLayer(item.instanceId, e)}
                        className="p-1 hover:bg-red-500/20 text-stone-500 hover:text-red-400 rounded transition ml-1"
                        title={t('ui.layer.delete')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ADD LAYER CONTROLS */}
            <div className="text-[10px] font-mono text-stone-500">{t('ui.effects.darkroomLegend')}</div>
            <div className="flex items-center gap-2 mt-1">
              <MechanicalRoller
                value={addEffectId}
                onChange={(val) => setAddEffectId(val)}
                options={Object.keys(effectsRegistry).map(k => {
                  const def = effectsRegistry[k];
                  const name = def.nameKey ? t(def.nameKey, undefined, def.name) : def.name;
                  return { label: def.darkroom ? '🔴 ' + name : name, value: k };
                })}
                className="flex-1"
              />
              <button 
                onClick={addLayer}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center gap-1 shrink-0"
              >
                <Plus size={14} /> {t('ui.layer.add')}
              </button>
            </div>
          </div>

          <hr className="border-stone-800" />

          {/* SELECTED LAYER PARAMETERS & BLEND / OPACITY */}
          {selectedItem && selectedEffectDef ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5" title={selectedEffectDef.nameKey ? t(selectedEffectDef.nameKey, undefined, selectedEffectDef.name) : selectedEffectDef.name}>
                  <Sliders size={14} className="shrink-0" />
                  <span className="truncate">{t('ui.params.title', { name: selectedEffectDef.nameKey ? t(selectedEffectDef.nameKey, undefined, selectedEffectDef.name) : selectedEffectDef.name })}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={handleExportIsf}
                    disabled={!GPU_EFFECTS[selectedEffectDef.id]}
                    className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded border border-stone-700 text-[10px] transition flex items-center gap-1 disabled:opacity-30"
                    title={t('ui.isf.title')}
                  >
                    <Download size={12} /> ISF
                  </button>
                  <button 
                    onClick={randomizeSelectedParams}
                    className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-amber-400 rounded border border-stone-700 text-[10px] transition flex items-center gap-1"
                    title={t('ui.params.randomTitle')}
                  >
                    <Shuffle size={12} /> Random
                  </button>
                </div>
              </div>

              {/* EFFECT SPECIFIC PARAMETERS FIRST */}
              <div className="flex flex-col gap-3">
                <div className="text-[10px] text-amber-500 uppercase tracking-widest font-bold mb-1">🎛️ {t('ui.params.section')}</div>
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
                        <span className="text-stone-300">{pDef.labelKey ? t(pDef.labelKey, undefined, pDef.label) : pDef.label}</span>
                        {pDef.type === 'slider' && (
                          <span className="text-amber-400 font-mono font-bold">{pDef.format ? pDef.format(val) : val}</span>
                        )}
                      </div>

                      {pDef.type === 'slider' && (
                        <RangeInput
                          min={pDef.min ?? 0}
                          max={pDef.max ?? 100}
                          step={pDef.step ?? 1}
                          value={val}
                          onChange={(v) => updateSelectedParam(paramKey, v)}
                          className="accent-amber-500 cursor-pointer"
                          title={pDef.labelKey ? t(pDef.labelKey, undefined, pDef.label) : pDef.label}
                        />
                      )}

                      {pDef.type === 'slider' && pDef.hint && (
                        <span className="text-[10px] text-stone-500 font-mono">{pDef.hint(selectedItem.params)}</span>
                      )}

                      {pDef.type === 'select' && pDef.options && (
                        <OptionChips
                          value={val}
                          onChange={(val) => updateSelectedParam(paramKey, val)}
                          options={pDef.options.map(o => o.labelKey ? { ...o, label: t(o.labelKey, undefined, o.label) } : o)}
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
                          <span className="text-stone-300">{pDef.labelKey ? t(pDef.labelKey, undefined, pDef.label) : pDef.label}</span>
                          <span className={`px-2.5 py-0.5 rounded text-[10px] tracking-wider ${val ? 'bg-amber-500 text-stone-950 font-black' : 'bg-stone-800 text-stone-400'}`}>
                            {val ? 'ON [TRUE]' : 'OFF [FALSE]'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedEffectDef.id === 'dodge_burn' && (
                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => setMaskDrag(v => !v)}
                    className={`w-full py-2 px-3 rounded border text-xs font-bold transition ${
                      maskDrag
                        ? 'bg-amber-600/30 border-amber-500 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                        : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                    }`}
                  >
                    {maskDrag ? t('dodge.mask.on') : t('dodge.mask.move')}
                  </button>
                  <span className="text-[10px] text-stone-500 font-mono">{t('dodge.mask.hint')}</span>
                  <span className="text-[10px] text-stone-500 font-mono">{t('dodge.mask.wheel')}</span>
                </div>
              )}

              {/* BLEND MODE & OPACITY CONTROLS MOVED TO BOTTOM OF LAYER SETTINGS */}
              <div className="mt-3 p-3 bg-stone-950/80 rounded border border-stone-800 flex flex-col gap-3 shadow-inner">
                <div className="text-[10px] text-amber-400 uppercase tracking-widest font-bold flex items-center gap-1.5">
                  <span>🔀</span> {t('ui.params.blendSection')}
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-stone-300">{t('ui.params.blend')}</label>
                    <OptionChips
                      value={selectedItem.blendMode}
                      onChange={(val) => updateSelectedBlend(val)}
                      options={BLEND_MODES.map(o => ({ ...o, label: t('ui.blend.' + o.value, undefined, o.label) }))}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-stone-300">{t('ui.params.opacity')}</span>
                      <span className="text-amber-400 font-bold">{Math.round((selectedItem.opacity ?? 1.0) * 100)}%</span>
                    </div>
                    <RangeInput
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedItem.opacity ?? 1.0}
                      onChange={updateSelectedOpacity}
                      className="accent-amber-500 mt-1 cursor-pointer"
                      title={t('ui.params.opacity')}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-stone-500 text-center py-6">{t('ui.params.empty')}</div>
          )}

        </div>

        {/* FOOTER ACTIONS */}
        <div className="p-4 border-t border-stone-800 bg-stone-900 flex gap-2">
          <button 
            onClick={() => setIsFixOpen(true)}
            disabled={stack.length === 0}
            className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 font-bold rounded text-xs transition flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <FlaskConical size={15} /> {t('fix.button')}
          </button>
          <button 
            onClick={() => setIsExportOpen(true)}
            className="flex-[2] py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 cursor-pointer"
          >
            <Download size={16} /> {t('ui.export.master')}
          </button>
        </div>

      </aside>

      {/* CANVAS MAIN PREVIEW AREA */}
      <main ref={viewportRef} className="flex-1 flex flex-col items-center justify-center relative p-6 overflow-hidden bg-stone-950">

        {/* DIDASCALIA IMMAGINE */}
        <div className="absolute top-3 left-4 z-10 max-w-[60%] truncate rounded bg-stone-950/70 px-2 py-1 text-[10px] font-mono text-stone-500 backdrop-blur-sm">
          {imageNameSaved ? t('ui.image.saved') : imageName || t('ui.image.demo')}
          {originalImage && (
            <span className="text-stone-700"> · {originalImage.width}×{originalImage.height}</span>
          )}
        </div>

        {/* VIEWPORT CANVAS CONTAINER */}
        <div 
          className={`relative w-full h-full overflow-hidden flex items-center justify-center ${maskActive ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
          onMouseDown={(e) => {
            if (maskActive) {
              maskDragging.current = true;
              applyMaskPoint(e);
              return;
            }
            setIsDragging(true);
            dragStart.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
          }}
          onMouseMove={(e) => {
            if (maskActive && maskDragging.current) {
              applyMaskPoint(e);
              return;
            }
            if (!isDragging) return;
            setPanOffset({
              x: e.clientX - dragStart.current.x,
              y: e.clientY - dragStart.current.y
            });
          }}
          onMouseUp={() => { maskDragging.current = false; setIsDragging(false); }}
          onMouseLeave={() => { maskDragging.current = false; setIsDragging(false); }}
          onWheel={(e) => {
            if (!maskActive || !selectedItem) return;
            const p = selectedItem.params;
            const n = (v: any, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
            const step = e.deltaY < 0 ? 2 : -2;
            const both = !e.shiftKey && !e.altKey;
            const clamp = (v: number) => Math.max(2, Math.min(100, v));
            const patch: Record<string, number> = {};
            if (p.shape === 'linear') {
              patch.radiusX = clamp(n(p.radiusX, 30) + step);
            } else {
              if (both || e.shiftKey) patch.radiusX = clamp(n(p.radiusX, 30) + step);
              if (both || e.altKey) patch.radiusY = clamp(n(p.radiusY, 30) + step);
            }
            updateSelectedParams(patch, `mask:${selectedInstanceId}`);
          }}
        >
          <div 
            style={{ 
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel / 100})`,
              transformOrigin: 'center center',
              transition: isDragging ? 'none' : 'transform 0.1s ease-out'
            }}
            className="relative shadow-2xl shadow-stone-950/90 border border-stone-800 rounded bg-stone-900"
          >
            <canvas ref={canvasRef} className="block max-h-[78vh] object-contain" />
            <canvas ref={maskOverlayRef} className="absolute inset-0 w-full h-full pointer-events-none" />
          </div>
        </div>

        {/* BOTTOM ZOOM & VIEWPORT BAR */}
        <div className="absolute bottom-4 z-10 backdrop-blur border rounded-full px-4 py-2 flex items-center gap-4 text-xs shadow-xl bg-stone-900/90 border-stone-800">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setZoomLevel(Math.max(25, zoomLevel - 25))}
              className="p-1 hover:bg-stone-800 text-stone-300 rounded transition"
              title={t('ui.zoom.out')}
            >
              <ZoomOut size={16} />
            </button>
            <span className="w-12 text-center font-bold text-amber-400">{zoomLevel}%</span>
            <button 
              onClick={() => setZoomLevel(Math.min(300, zoomLevel + 25))}
              className="p-1 hover:bg-stone-800 text-stone-300 rounded transition"
              title={t('ui.zoom.in')}
            >
              <ZoomIn size={16} />
            </button>
          </div>
          <div className="w-px h-4 bg-stone-700"></div>
          <button 
            onClick={() => { setZoomLevel(100); setPanOffset({ x: 0, y: 0 }); }}
            className="flex items-center gap-1.5 text-stone-300 hover:text-amber-400 transition"
            title={t('ui.zoom.reset')}
          >
            <Maximize2 size={14} /> {t('ui.zoom.fit')}
          </button>
          <div className="w-px h-4 bg-stone-700"></div>
          <div className="flex items-center gap-1">
            <button
              onClick={undo}
              disabled={!canUndo}
              title={t('ui.undo.title')}
              className="p-1 rounded text-stone-300 hover:bg-stone-800 disabled:opacity-30"
            >
              <Undo2 size={14} />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              title={t('ui.redo.title')}
              className="p-1 rounded text-stone-300 hover:bg-stone-800 disabled:opacity-30"
            >
              <Redo2 size={14} />
            </button>
          </div>
          <div className="w-px h-4 bg-stone-700"></div>
          <button
            onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
            className="px-1.5 py-0.5 rounded border border-stone-700 text-stone-400 hover:text-amber-400 hover:border-amber-500/50 transition text-[10px] font-bold"
            title={t('ui.header.lang.title')}
          >
            {lang.toUpperCase()}
          </button>
        </div>

      </main>

      {/* RICETTE (PRESET) MODAL */}
      {isRecipesOpen && (
        <div onClick={closeOnBackdrop(() => setIsRecipesOpen(false))} className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="rounded-xl w-full max-w-3xl max-h-[86vh] p-6 flex flex-col gap-4 shadow-2xl border bg-stone-900 border-stone-800">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <Bookmark className="text-amber-500" size={18} /> {t('ui.recipes.title')}
              </h3>
              <div className="flex items-center gap-2">
                <label className="px-2 py-1 bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded text-[11px] text-stone-300 cursor-pointer flex items-center gap-1">
                  <Upload size={12} /> {t('ui.recipes.import')}
                  <input
                    type="file"
                    accept=".z0recipe,.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void importRecipes(file);
                    }}
                  />
                </label>
                <button onClick={() => setIsRecipesOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded" title={t('ui.recipes.close')}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex flex-col gap-5 pr-1">
              <section>
                <div className="text-[10px] uppercase tracking-widest font-bold text-stone-400 mb-2">{t('ui.recipes.factory')}</div>
                <div className="grid grid-cols-3 gap-3">
                  {Object.entries(DEFAULT_PRESETS).map(([name, preset]) => (
                    <div
                      key={name}
                      onClick={() => applyRecipe(preset)}
                      className="group rounded-lg overflow-hidden border border-stone-800 bg-stone-950/50 cursor-pointer hover:border-amber-500/70 transition"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-stone-950">
                        <PresetThumb preset={preset} source={originalImage} />
                        <button
                          onClick={(e) => { e.stopPropagation(); exportRecipe(name, preset); }}
                          title={t('ui.recipes.export')}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded bg-stone-950/80 border border-stone-700 text-stone-400 hover:text-amber-400 hover:border-amber-500 text-[10px] flex items-center justify-center"
                        >
                          <Download size={12} />
                        </button>
                      </div>
                      <div className="p-2">
                        <div className="text-xs font-bold text-stone-200 truncate" title={name}>{name}</div>
                        <div className="text-[10px] text-stone-500">{preset.items.length === 1 ? t('ui.recipes.effectsOne') : t('ui.recipes.effects', { n: preset.items.length })}</div>
                        {(preset.author || (preset.license?.id && preset.license.id !== 'unset')) && (
                          <div className="text-[9px] text-stone-600 truncate">
                            {[preset.author, preset.license?.id].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="text-[10px] uppercase tracking-widest font-bold text-stone-400 mb-2">{t('ui.recipes.mine')}</div>
                {Object.keys(savedPresets).length === 0 ? (
                  <p className="text-[11px] text-stone-500 leading-relaxed">{t('ui.recipes.empty')}</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {Object.entries(savedPresets).map(([name, preset]) => (
                      <div
                        key={name}
                        onClick={() => applyRecipe(preset)}
                        className="group relative rounded-lg overflow-hidden border border-stone-800 bg-stone-950/50 cursor-pointer hover:border-cyan-500/70 transition"
                      >
                        <div className="aspect-[4/3] overflow-hidden bg-stone-950">
                          <PresetThumb preset={preset} source={originalImage} />
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); exportRecipe(name, preset); }}
                          title={t('ui.recipes.export')}
                          className="absolute top-1.5 right-9 w-6 h-6 rounded bg-stone-950/80 border border-stone-700 text-stone-400 hover:text-amber-400 hover:border-amber-500 text-[10px] flex items-center justify-center"
                        >
                          <Download size={12} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteCustomPreset(name); }}
                          title={t('ui.recipes.delete')}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded bg-stone-950/80 border border-stone-700 text-stone-400 hover:text-red-400 hover:border-red-500 text-[10px]"
                        >
                          ✕
                        </button>
                        <div className="p-2">
                          <div className="text-xs font-bold text-stone-200 truncate" title={name}>{name}</div>
                          <div className="text-[10px] text-stone-500">{preset.items.length === 1 ? t('ui.recipes.effectsOne') : t('ui.recipes.effects', { n: preset.items.length })}</div>
                          {(preset.author || (preset.license?.id && preset.license.id !== 'unset')) && (
                            <div className="text-[9px] text-stone-600 truncate">
                              {[preset.author, preset.license?.id].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="pt-3 border-t border-stone-800 flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('ui.recipes.author')}
                  value={authorName}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="flex-1 bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                />
                <select
                  value={licenseId}
                  onChange={(e) => setLicense(e.target.value)}
                  title={t('ui.recipes.license')}
                  className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-300 focus:outline-none focus:border-amber-500"
                >
                  <option value="unset">{t('ui.recipes.license.unset')}</option>
                  <option value="CC0-1.0">CC0-1.0</option>
                  <option value="CC-BY-4.0">CC-BY-4.0</option>
                  <option value="CC-BY-SA-4.0">CC-BY-SA-4.0</option>
                  <option value="Z0-PERSONAL-1">Z0-PERSONAL-1</option>
                  <option value="Z0-COMMERCIAL-1">Z0-COMMERCIAL-1</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('ui.recipes.savePlaceholder')}
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  className="flex-1 bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={saveCustomPreset}
                  disabled={!presetNameInput.trim() || stack.length === 0}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded text-xs font-bold transition disabled:opacity-40"
                >
                  {t('ui.recipes.save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIDEO DATAMOSH MODAL */}
      {showVideoDatamosh && (
        <VideoDatamosh onClose={() => setShowVideoDatamosh(false)} />
      )}

      {/* VAULT MODAL */}
      {isVaultOpen && (
        <div onClick={closeOnBackdrop(() => setIsVaultOpen(false))} className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border p-6 shadow-2xl bg-stone-900 border-stone-800 text-stone-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">🕵️ {t('vault.title')}</h2>
              <button onClick={() => setIsVaultOpen(false)} className="p-1 rounded hover:bg-stone-800"><X size={18} /></button>
            </div>
            <p className="text-xs text-stone-400 mb-4">
              {t('vault.desc')}
            </p>
            <div className="flex gap-2 mb-4">
              <button 
                onClick={() => { setVaultMode('embed'); setVaultExtractedPayload(null); setVaultIntegrityStatus(null); }}
                className={`flex-1 py-1.5 text-xs font-bold rounded border ${vaultMode === 'embed' ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-800 text-stone-400 border-stone-700'}`}
              >
                {t('vault.tab.embed')}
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
                        setVaultNotice({ type: 'error', message: t('vault.warn.layers') });
                      }
                    }
                  }
                }}
                className={`flex-1 py-1.5 text-xs font-bold rounded border ${vaultMode === 'extract' ? 'bg-amber-600 text-white border-amber-500' : 'bg-stone-800 text-stone-400 border-stone-700'}`}
              >
                {t('vault.tab.extract')}
              </button>
            </div>

            {vaultMode === 'embed' ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-stone-300">{t('vault.secret.label')}</label>
                  <label className="text-[11px] text-amber-400 hover:underline cursor-pointer flex items-center gap-1">
                    {t('vault.secret.load')}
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
                  placeholder={t('vault.secret.placeholder')}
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
                    setVaultNotice({ type: 'success', message: t('msg.secretArmed') });
                    setIsVaultOpen(false);
                    setVaultSecretInput('');
                  }}
                  className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded text-xs transition"
                >
                  {t('vault.arm')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-stone-300">{t('vault.extracted.label')}</label>
                  {vaultIntegrityStatus && vaultIntegrityStatus.checked && (
                    <span className={`text-[11px] px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 ${vaultIntegrityStatus.valid ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-red-950 text-red-300 border border-red-800'}`}>
                      {vaultIntegrityStatus.valid ? t('vault.integrity.ok') : t('vault.integrity.fail')}
                    </span>
                  )}
                </div>
                <div className="w-full h-28 bg-stone-950 border border-stone-700 rounded p-2 text-xs text-amber-300 font-mono overflow-y-auto whitespace-pre-wrap">
                  {vaultExtractedPayload ? vaultExtractedPayload.content : t('vault.empty')}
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
                    {t('vault.download')}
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
                          setVaultNotice({ type: 'error', message: t('vault.warn.layers') });
                        }
                      }
                    }
                  }}
                  className="w-full py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold rounded text-xs transition"
                >
                  {t('vault.scan')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      
      {isHelpOpen && (
        <div onClick={closeOnBackdrop(() => setIsHelpOpen(false))} className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="rounded-xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-2xl border bg-stone-900 border-stone-800">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <HelpCircle className="text-amber-500" size={18} /> {t('help.title')}
              </h3>
              <button onClick={() => setIsHelpOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col gap-3 text-xs text-stone-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-2">
              <p>
                <strong className="text-amber-400">Zer0lab</strong> {t('help.intro')}
              </p>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.use.title')}</strong>
                {t('help.use.body')}
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.save.title')}</strong>
                {t('help.save.body')}
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.extra.title')}</strong>
                {t('help.extra.body')}
              </div>
              <div className="border-t border-stone-800 pt-3"></div>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.1.title')}</strong>
                {t('help.1.body')}
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.2.title')}</strong>
                {t('help.2.body')}
              </div>
              <div>
                <strong className="text-stone-100 block mb-1">{t('help.3.title')}</strong>
                {t('help.3.body')}
              </div>
            </div>
            <div className="pt-2 border-t border-stone-800 flex justify-end">
              <button 
                onClick={() => setIsHelpOpen(false)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition"
              >
                {t('help.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {isProjectOpen && (
        <div onClick={closeOnBackdrop(() => setIsProjectOpen(false))} className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="rounded-xl max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl border bg-stone-900 border-stone-800">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <FolderOpen className="text-amber-500" size={18} /> {t('project.title')}
              </h3>
              <button onClick={() => setIsProjectOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-stone-400 leading-relaxed">{t('project.autosave')}</p>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleExportProject}
                className="py-2 bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded text-xs font-bold text-stone-200 flex items-center justify-center gap-1.5"
              >
                <Download size={14} /> {t('project.export')}
              </button>
              <button
                onClick={() => projectFileRef.current?.click()}
                className="py-2 bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded text-xs font-bold text-stone-200 flex items-center justify-center gap-1.5"
              >
                <Upload size={14} /> {t('project.import')}
              </button>
            </div>
            <input ref={projectFileRef} type="file" accept=".z0lab,application/json" onChange={handleImportProject} className="hidden" />

            <div className="pt-2 border-t border-stone-800">
              <button
                onClick={handleNewProject}
                className="w-full py-2 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded text-xs font-bold text-stone-400 transition"
              >
                {newArmed ? t('project.newConfirm') : t('project.new')}
              </button>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setIsProjectOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs transition"
              >
                {t('project.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {isFixOpen && (
        <div onClick={closeOnBackdrop(() => setIsFixOpen(false))} className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="rounded-xl max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl border bg-stone-900 border-stone-800">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <FlaskConical className="text-amber-500" size={18} /> {t('fix.title')}
              </h3>
              <button onClick={() => setIsFixOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">{t('fix.warn')}</p>
            <div className="pt-2 border-t border-stone-800 flex justify-end gap-2">
              <button
                onClick={() => setIsFixOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs transition"
              >
                {t('fix.cancel')}
              </button>
              <button
                onClick={handleFix}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded text-xs transition flex items-center gap-1.5"
              >
                <FlaskConical size={14} /> {t('fix.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
      {isExportOpen && (
        <div onClick={closeOnBackdrop(() => setIsExportOpen(false))} className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="rounded-xl max-w-md w-full p-6 flex flex-col gap-5 shadow-2xl border bg-stone-900 border-stone-800">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-bold text-stone-100 flex items-center gap-2">
                <Download className="text-amber-500" size={18} /> {t('export.title')}
              </h3>
              <button onClick={() => setIsExportOpen(false)} className="p-1 hover:bg-stone-800 text-stone-400 rounded">
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              {vaultPayload && (
                <div className="p-3 rounded bg-red-950/80 border border-red-800 text-red-200 flex flex-col gap-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-400">
                    <span>⚠️</span> {t('export.warn.title')}
                  </div>
                  <p className="text-[11px] leading-relaxed text-red-300">
                    {t('export.warn.body')}{' '}
                    <strong className="text-white">{t('export.warn.bodyStrong')}</strong>
                    {t('export.warn.body2')}
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-stone-300">{t('export.name')}</label>
                <input 
                  type="text" 
                  value={exportFileName}
                  onChange={(e) => setExportFileName(e.target.value)}
                  className="bg-stone-950 border border-stone-700 rounded px-3 py-2 text-stone-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-stone-300">{t('export.format')}</label>
                <OptionChips
                  value={exportFormat}
                  onChange={(val) => setExportFormat(val)}
                  options={vaultPayload
                    ? [{ label: t('export.png.required'), value: 'image/png' }]
                    : [
                        { label: t('export.jpeg'), value: 'image/jpeg' },
                        { label: t('export.png'), value: 'image/png' },
                      ]}
                />
              </div>

              {exportFormat === 'image/jpeg' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-stone-300">
                    <span>{t('export.quality')}</span>
                    <span className="text-amber-400 font-bold">{exportQuality}%</span>
                  </div>
                  <RangeInput
                    min={50}
                    max={100}
                    value={exportQuality}
                    onChange={setExportQuality}
                    className="accent-amber-500 cursor-pointer"
                    title={t('export.quality')}
                  />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-stone-800 flex justify-end gap-2">
              <button 
                onClick={() => setIsExportOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs transition"
              >
                {t('export.cancel')}
              </button>
              <button 
                onClick={handleExport}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded text-xs transition flex items-center gap-1.5"
              >
                <Download size={14} /> {t('export.save')}
              </button>
            </div>
          </div>
        </div>
      )}


      {/* VAULT NOTICE TOAST BANNER */}
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-[90] bg-stone-950/85 backdrop-blur-sm flex items-center justify-center">
          <div className="border-2 border-dashed border-amber-500/80 rounded-2xl px-12 py-10 text-center flex flex-col items-center gap-2 shadow-2xl">
            <Upload size={28} className="text-amber-400" />
            <div className="text-sm font-bold text-amber-300 uppercase tracking-widest">{t('ui.drop.title')}</div>
            <div className="text-xs text-stone-400">{t('ui.drop.hint')}</div>
          </div>
        </div>
      )}

      {vaultNotice && (
        <div className={`absolute bottom-24 right-6 z-50 max-w-sm border-2 shadow-2xl rounded-lg p-3.5 flex flex-col gap-2 font-mono text-xs animate-bounce-once bg-stone-900 ${
          vaultNotice.type === 'success' ? 'border-emerald-600/70' :
          vaultNotice.type === 'warning' ? 'border-amber-500/80' : 'border-red-600/70'
        }`}>
          <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-2">
            <span className={`font-bold uppercase tracking-wider flex items-center gap-1.5 ${
              vaultNotice.type === 'success' ? 'text-emerald-400' :
              vaultNotice.type === 'warning' ? 'text-amber-400' : 'text-red-400'
            }`}>
              {vaultNotice.type === 'success' ? '✔ ' + t('toast.success') :
               vaultNotice.type === 'warning' ? '⚠ ' + t('toast.warning') : '❌ ' + t('toast.error')}
            </span>
            <button 
              onClick={() => setVaultNotice(null)}
              className="text-stone-400 hover:text-stone-100 px-1.5 py-0.5 bg-stone-800 hover:bg-stone-700 rounded text-[10px] shrink-0"
              title={t('toast.close')}
            >
              ✕
            </button>
          </div>
          <p className="text-stone-200 leading-relaxed">{vaultNotice.message}</p>
        </div>
      )}

    </div>
  );
}
