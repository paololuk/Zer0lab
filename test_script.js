<script type="text/babel">
    const { useState, useEffect, useRef } = React;

    // --- EFFECTS DEFINITIONS ---
    const EFFECTS = {
      recolor: {
        id: 'recolor',
        name: 'ReColor / Analog Tint',
        description: 'Adjust contrast, saturation, hue rotation and Board of Canada warm sepia/cyan toning.',
        category: 'color',
        parameters: {
          brightness: { label: 'Brightness', min: -100, max: 100, default: 0 },
          contrast: { label: 'Contrast', min: -100, max: 100, default: 10 },
          saturation: { label: 'Saturation', min: 0, max: 200, default: 85 },
          sepia: { label: 'Analog Sepia', min: 0, max: 100, default: 45 },
          hue: { label: 'Hue Rotate', min: 0, max: 360, default: 12 },
        },
        apply: (ctx, width, height, params) => {
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;
          const b = params.brightness * 1.2;
          const c = (params.contrast + 100) / 100;
          const sat = params.saturation / 100;
          const sep = params.sepia / 100;

          for (let i = 0; i < data.length; i += 4) {
            let r = data[i], g = data[i + 1], bl = data[i + 2];
            r = ((r - 128) * c) + 128 + b;
            g = ((g - 128) * c) + 128 + b;
            bl = ((bl - 128) * c) + 128 + b;

            const gray = 0.299 * r + 0.587 * g + 0.114 * bl;
            r = gray + sat * (r - gray);
            g = gray + sat * (g - gray);
            bl = gray + sat * (bl - gray);

            if (sep > 0) {
              const sr = (r * (1 - 0.393 * sep)) + (g * (0.769 * sep)) + (bl * (0.189 * sep));
              const sg = (r * (0.349 * sep)) + (g * (1 - 0.314 * sep)) + (bl * (0.168 * sep));
              const sb = (r * (0.272 * sep)) + (g * (0.534 * sep)) + (bl * (1 - 0.869 * sep));
              r = sr; g = sg; bl = sb;
            }
            data[i] = Math.min(255, Math.max(0, r));
            data[i + 1] = Math.min(255, Math.max(0, g));
            data[i + 2] = Math.min(255, Math.max(0, bl));
          }
          ctx.putImageData(imgData, 0, 0);
        }
      },
      scanline: {
        id: 'scanline',
        name: 'CRT Scanlines & Vignette',
        description: 'Simulate CRT tube display, horizontal scan lines, phosphor glow and optical vignette.',
        category: 'texture',
        parameters: {
          intensity: { label: 'Scanline Opacity', min: 0, max: 100, default: 40 },
          spacing: { label: 'Line Spacing', min: 2, max: 12, default: 4 },
          vignette: { label: 'Vignette Darkening', min: 0, max: 100, default: 65 },
        },
        apply: (ctx, width, height, params) => {
          const intensity = params.intensity / 100;
          const spacing = params.spacing;
          const vignette = params.vignette / 100;

          ctx.fillStyle = `rgba(0, 0, 0, ${intensity * 0.6})`;
          for (let y = 0; y < height; y += spacing) {
            ctx.fillRect(0, y, width, 1);
          }

          if (vignette > 0) {
            const grad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.25, width / 2, height / 2, Math.max(width, height) * 0.75);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, `rgba(0,0,0,${vignette})`);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, height);
          }
        }
      },
      ascii: {
        id: 'ascii',
        name: 'ASCII Terminal Art',
        description: 'Convert pixel luminance into monospace ASCII character matrices with custom density and phosphor glow.',
        category: 'retro',
        parameters: {
          fontSize: { label: 'Font Size (px)', min: 6, max: 24, default: 10, type: 'range' },
          contrast: { label: 'Luminance Contrast', min: 50, max: 200, default: 120, type: 'range' },
          charSet: { 
            label: 'Character Set', 
            type: 'select', 
            default: 'classic',
            options: [
              { label: 'Classic Standard ( .:-=+*#%@ )', value: 'classic' },
              { label: 'Blocks Shading (  ▂▃▄▅▆▇█ )', value: 'blocks' },
              { label: 'Minimal Clean ( .-+*#@ )', value: 'minimal' },
              { label: 'Matrix Hex ( 0123456789ABCDEF )', value: 'hex' },
              { label: 'Hacker Dense ( /\_#$@&%*+~ )', value: 'hacker' }
            ]
          }
        },
        apply: (ctx, width, height, params) => {
          const fontSize = params.fontSize;
          const charWidth = fontSize * 0.6; 
          const charHeight = fontSize;
          
          const charSets = {
            classic: ' .\`-_':,;^=+/\"|)\*?#$@',
            blocks: '  ▂▃▄▅▆▇█',
            minimal: ' .-+*#@',
            hex: ' 0123456789ABCDEF',
            hacker: ' /\_#$@&%*+~.-'
          };
          const chars = charSets[params.charSet] || charSets.classic;
          
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          ctx.fillStyle = '#0d0702';
          ctx.fillRect(0, 0, width, height);
          ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
          ctx.textBaseline = 'top';

          for (let y = 0; y < height; y += charHeight) {
            for (let x = 0; x < width; x += charWidth) {
              let rSum = 0, gSum = 0, bSum = 0, count = 0;
              const sampleH = Math.min(charHeight, height - y);
              const sampleW = Math.min(charWidth, width - x);

              for (let cy = 0; cy < sampleH; cy++) {
                for (let cx = 0; cx < sampleW; cx++) {
                  const px = Math.floor(x + cx);
                  const py = Math.floor(y + cy);
                  if (px < width && py < height) {
                    const idx = (py * width + px) * 4;
                    rSum += data[idx];
                    gSum += data[idx + 1];
                    bSum += data[idx + 2];
                    count++;
                  }
                }
              }

              if (count === 0) continue;
              let avg = (rSum + gSum + bSum) / (3 * count);
              avg = Math.min(255, Math.max(0, (avg - 128) * (params.contrast / 100) + 128));
              
              const charIdx = Math.floor((avg / 255) * (chars.length - 1));
              const char = chars[charIdx] || '.';

              const intensity = avg / 255;
              const rCol = Math.floor(255 * (0.8 + 0.2 * intensity));
              const gCol = Math.floor(180 * intensity + 40);
              const bCol = Math.floor(30 * intensity);

              ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
              ctx.fillText(char, x, y);
            }
          }
        }
      },
      grain: {
        id: 'grain',
        name: 'Analog Film & Tape Grain',
        description: 'Simulate high-ISO photographic silver halide grain and magnetic VHS tape static.',
        category: 'texture',
        parameters: {
          amount: { label: 'Grain Intensity', min: 5, max: 60, default: 25 },
          sepiaTone: { label: 'Nostalgic Warmth', min: 0, max: 100, default: 50 },
        },
        apply: (ctx, width, height, params) => {
          const amount = params.amount / 100;
          const warmth = params.sepiaTone / 100;
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          for (let i = 0; i < data.length; i += 4) {
            const noise = (Math.random() - 0.5) * amount * 255;
            let r = data[i] + noise;
            let g = data[i + 1] + noise;
            let b = data[i + 2] + noise;

            if (warmth > 0) {
              r += warmth * 15;
              b -= warmth * 10;
            }

            data[i] = Math.min(255, Math.max(0, r));
            data[i + 1] = Math.min(255, Math.max(0, g));
            data[i + 2] = Math.min(255, Math.max(0, b));
          }
          ctx.putImageData(imgData, 0, 0);
        }
      },
      halftone: {
        id: 'halftone',
        name: 'CMYK Halftone Dots',
        description: 'Newspaper print dot-screen frequency filter with vintage paper tone.',
        category: 'texture',
        parameters: {
          dotSize: { label: 'Max Dot Radius', min: 2, max: 10, default: 4 },
          frequency: { label: 'Grid Spacing', min: 4, max: 20, default: 8 },
        },
        apply: (ctx, width, height, params) => {
          const dotSize = params.dotSize;
          const freq = params.frequency;
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          ctx.fillStyle = '#f4f0eb';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#1a1816';

          for (let y = 0; y < height; y += freq) {
            for (let x = 0; x < width; x += freq) {
              let rSum = 0, gSum = 0, bSum = 0, count = 0;
              for (let cy = 0; cy < freq && y + cy < height; cy++) {
                for (let cx = 0; cx < freq && x + cx < width; cx++) {
                  const idx = ((y + cy) * width + (x + cx)) * 4;
                  rSum += data[idx]; gSum += data[idx + 1]; bSum += data[idx + 2];
                  count++;
                }
              }
              const avg = (rSum + gSum + bSum) / (3 * count);
              const radius = (1 - avg / 255) * dotSize;
              if (radius > 0.4) {
                ctx.beginPath();
                ctx.arc(x + freq / 2, y + freq / 2, radius, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      },
      glitch: {
        id: 'glitch',
        name: 'RGB Glitch & Shift',
        description: 'Chromatic aberration channel splitting and digital slice noise distortion.',
        category: 'distortion',
        parameters: {
          amount: { label: 'RGB Split Offset', min: 0, max: 35, default: 14 },
          slices: { label: 'Noise Slices', min: 0, max: 20, default: 8 },
        },
        apply: (ctx, width, height, params) => {
          const amount = params.amount;
          const slices = params.slices;
          if (amount > 0) {
            const imgData = ctx.getImageData(0, 0, width, height);
            const data = imgData.data;
            const copy = new Uint8ClampedArray(data);
            for (let y = 0; y < height; y++) {
              for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                const rIdx = (y * width + Math.min(width - 1, Math.max(0, x + amount))) * 4;
                const bIdx = (y * width + Math.min(width - 1, Math.max(0, x - amount))) * 4;
                data[i] = copy[rIdx];
                data[i + 2] = copy[bIdx + 2];
              }
            }
            ctx.putImageData(imgData, 0, 0);
          }
          if (slices > 0) {
            for (let s = 0; s < slices; s++) {
              const sy = Math.floor(Math.random() * height);
              const sh = Math.floor(Math.random() * 12) + 4;
              const sxOffset = (Math.random() - 0.5) * 45;
              try {
                const slice = ctx.getImageData(0, sy, width, sh);
                ctx.putImageData(slice, sxOffset, sy);
              } catch(e) {}
            }
          }
        }
      }
    };

    const PRESETS = [
      { name: 'Boards of Canada Warmth', effect: 'recolor', params: { brightness: 5, contrast: 25, saturation: 110, sepia: 65, hue: 15 } },
      { name: 'CRT Terminal Scanlines', effect: 'scanline', params: { intensity: 55, spacing: 4, vignette: 75 } },
      { name: 'Amber ASCII Matrix', effect: 'ascii', params: { cellSize: 7 } },
      { name: 'Vintage Newspaper Print', effect: 'halftone', params: { dotSize: 5, frequency: 9 } },
      { name: 'VHS Chromatic Glitch', effect: 'glitch', params: { amount: 20, slices: 12 } },
    ];

    function App() {
      const [view, setView] = useState('catalog'); // 'catalog' | 'editor'
      const [selectedEffectId, setSelectedEffectId] = useState('recolor');
      const [effectParams, setEffectParams] = useState({
        recolor: { brightness: 0, contrast: 15, saturation: 90, sepia: 40, hue: 12 },
        scanline: { intensity: 40, spacing: 4, vignette: 60 },
        ascii: { fontSize: 10, contrast: 120, charSet: 'classic' },
        halftone: { dotSize: 4, frequency: 8 },
        glitch: { amount: 14, slices: 6 },
        grain: { amount: 25, sepiaTone: 50 }
      });
      const [imageSrc, setImageSrc] = useState(null);
      const canvasRef = useRef(null);
      const originalImageRef = useRef(null);

      // Load default sample image on mount (synthetic Boards of Canada vibe gradient)
      useEffect(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 600;
        const ctx = canvas.getContext('2d');
        
        // Draw vintage gradient / sunset aesthetic
        const grad = ctx.createLinearGradient(0, 0, 0, 600);
        grad.addColorStop(0, '#2e1c14');
        grad.addColorStop(0.5, '#73432b');
        grad.addColorStop(1, '#c27842');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 800, 600);

        // Add some analog circles and horizon line
        ctx.fillStyle = '#e8c872';
        ctx.beginPath();
        ctx.arc(400, 250, 90, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#140c08';
        ctx.fillRect(0, 480, 800, 120);

        // Silhouette tree / figure
        ctx.fillStyle = '#0a0503';
        ctx.beginPath();
        ctx.moveTo(300, 480);
        ctx.lineTo(330, 360);
        ctx.lineTo(350, 480);
        ctx.fill();

        const dataUrl = canvas.toDataURL('image/png');
        const img = new Image();
        img.src = dataUrl;
        img.onload = () => {
          originalImageRef.current = img;
          setImageSrc(dataUrl);
        };
      }, []);

      // Re-render canvas when image or params change
      useEffect(() => {
        if (!imageSrc || !canvasRef.current || !originalImageRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const img = originalImageRef.current;

        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 600;

        ctx.drawImage(img, 0, 0);

        const currentEffect = EFFECTS[selectedEffectId];
        if (currentEffect && currentEffect.apply) {
          const currentParams = effectParams[selectedEffectId] || {};
          currentEffect.apply(ctx, canvas.width, canvas.height, currentParams);
        }
      }, [imageSrc, selectedEffectId, effectParams]);

      const handleParamChange = (paramKey, val) => {
        setEffectParams(prev => ({
          ...prev,
          [selectedEffectId]: {
            ...prev[selectedEffectId],
            [paramKey]: Number(val)
          }
        }));
      };

      const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const src = event.target.result;
          setImageSrc(src);
          const img = new Image();
          img.src = src;
          img.onload = () => {
            originalImageRef.current = img;
            setView('editor');
          };
        };
        reader.readAsDataURL(file);
      };

      const handleExport = () => {
        if (!canvasRef.current) return;
        const link = document.createElement('a');
        link.download = `zer0lab-${selectedEffectId}-${Date.now()}.png`;
        link.href = canvasRef.current.toDataURL('image/png');
        link.click();
      };

      const randomizeParams = () => {
        const effect = EFFECTS[selectedEffectId];
        const newP = {};
        Object.keys(effect.parameters).forEach(k => {
          const p = effect.parameters[k];
          newP[k] = Math.round(p.min + Math.random() * (p.max - p.min));
        });
        setEffectParams(prev => ({ ...prev, [selectedEffectId]: newP }));
      };

      const applyPreset = (preset) => {
        setSelectedEffectId(preset.effect);
        setEffectParams(prev => ({ ...prev, [preset.effect]: { ...preset.params } }));
        setView('editor');
      };

      return (
        <div className="flex h-screen overflow-hidden bg-[#0c0a09]">
          {/* SIDEBAR */}
          <aside className="w-72 bg-[#141210] border-r border-stone-800 flex flex-col justify-between shrink-0">
            <div>
              <div className="p-6 border-b border-stone-800">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-amber-600 flex items-center justify-center font-mono font-bold text-black text-lg">0</div>
                  <div>
                    <h1 className="font-bold text-lg tracking-wider text-stone-100">ZER0LAB</h1>
                    <p className="text-xs text-amber-500/80 font-mono">Volume 1 : Effect Lab</p>
                  </div>
                </div>
              </div>

              <nav className="p-4 space-y-1 font-mono text-sm">
                <button
                  onClick={() => setView('catalog')}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded transition ${view === 'catalog' ? 'bg-amber-600/20 text-amber-400 border border-amber-600/40' : 'text-stone-400 hover:bg-stone-800/60'}`}
                >
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  Effect Catalog
                </button>
                <button
                  onClick={() => setView('editor')}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded transition ${view === 'editor' ? 'bg-amber-600/20 text-amber-400 border border-amber-600/40' : 'text-stone-400 hover:bg-stone-800/60'}`}
                >
                  <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                  Canvas Workspace
                </button>
              </nav>

              <div className="px-6 py-4">
                <h3 className="text-xs font-mono tracking-widest uppercase text-stone-500 mb-3">Presets / Moods</h3>
                <div className="space-y-2">
                  {PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => applyPreset(p)}
                      className="w-full text-left text-xs px-3 py-2 rounded bg-stone-900/80 hover:bg-stone-800 text-stone-300 border border-stone-800/80 transition truncate"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-stone-800 text-xs text-stone-500 font-mono">
              <p>Boards of Canada Edition</p>
              <p className="text-amber-600/80 mt-1">v0.9.4 MVP Active</p>
            </div>
          </aside>

          {/* MAIN CONTENT AREA */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* TOP HEADER */}
            <header className="h-16 border-b border-stone-800 px-6 flex items-center justify-between bg-[#110f0d] shrink-0">
              <div className="flex items-center gap-4">
                <span className="text-xs font-mono bg-stone-800 text-stone-300 px-2.5 py-1 rounded">
                  {view === 'catalog' ? 'CATALOGUE' : `EDITING: ${EFFECTS[selectedEffectId].name.toUpperCase()}`}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <label className="cursor-pointer bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-mono px-4 py-2 rounded transition flex items-center gap-2">
                  <span>Upload Image</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {view === 'editor' && (
                  <button
                    onClick={handleExport}
                    className="bg-amber-600 hover:bg-amber-500 text-black font-semibold text-xs font-mono px-4 py-2 rounded transition flex items-center gap-2"
                  >
                    Export PNG
                  </button>
                )}
              </div>
            </header>

            {/* VIEW RENDERER */}
            {view === 'catalog' ? (
              <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-6xl mx-auto">
                  <div className="mb-8">
                    <h2 className="text-2xl font-bold tracking-tight mb-2">Micro-Tool Effect Catalog</h2>
                    <p className="text-stone-400 text-sm">Select an effect module to launch the canvas workspace with real-time parameter controls.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Object.values(EFFECTS).map((eff) => (
                      <div
                        key={eff.id}
                        onClick={() => { setSelectedEffectId(eff.id); setView('editor'); }}
                        className="bg-[#141210] border border-stone-800 hover:border-amber-600/50 rounded-xl p-6 cursor-pointer transition group flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-xs font-mono uppercase bg-amber-600/10 text-amber-400 px-2.5 py-1 rounded border border-amber-600/20">
                              {eff.category}
                            </span>
                            <span className="text-stone-600 group-hover:text-amber-500 font-mono text-sm transition">→</span>
                          </div>
                          <h3 className="text-lg font-bold text-stone-100 mb-2 group-hover:text-amber-400 transition">{eff.name}</h3>
                          <p className="text-stone-400 text-xs leading-relaxed">{eff.description}</p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-stone-800/80 flex items-center justify-between text-xs font-mono text-stone-500">
                          <span>{Object.keys(eff.parameters).length} Parameters</span>
                          <span className="text-amber-500">Launch Workspace</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex overflow-hidden">
                {/* CANVAS WORKSPACE */}
                <div className="flex-1 bg-[#080706] flex items-center justify-center p-8 relative overflow-auto">
                  <div className="border border-stone-800/80 shadow-2xl rounded-lg overflow-hidden max-h-full max-w-full flex items-center justify-center bg-black">
                    <canvas ref={canvasRef} className="max-w-full max-h-[80vh] object-contain shadow-2xl" />
                  </div>
                </div>

                {/* CONTROL PANEL */}
                <aside className="w-80 bg-[#141210] border-l border-stone-800 flex flex-col shrink-0">
                  <div className="p-4 border-b border-stone-800 flex items-center justify-between">
                    <h3 className="font-bold text-sm tracking-wide">Effect Parameters</h3>
                    <button
                      onClick={randomizeParams}
                      className="text-xs font-mono text-amber-400 hover:text-amber-300 bg-amber-600/10 px-2 py-1 rounded border border-amber-600/20"
                    >
                      Randomize
                    </button>
                  </div>

                  {/* Effect Switcher Tabs */}
                  <div className="p-3 border-b border-stone-800 grid grid-cols-6 gap-1 bg-[#100e0c]">
                    {Object.keys(EFFECTS).map(id => (
                      <button
                        key={id}
                        onClick={() => setSelectedEffectId(id)}
                        className={`py-2 text-xs font-mono rounded capitalize transition truncate px-1 ${selectedEffectId === id ? 'bg-amber-600 text-black font-bold' : 'text-stone-400 hover:bg-stone-800'}`}
                        title={EFFECTS[id].name}
                      >
                        {id.slice(0, 3)}
                      </button>
                    ))}
                  </div>

                  {/* Sliders / Controls */}
                  <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                    <div>
                      <h4 className="font-bold text-stone-200 text-sm mb-1">{EFFECTS[selectedEffectId].name}</h4>
                      <p className="text-stone-400 text-xs leading-relaxed">{EFFECTS[selectedEffectId].description}</p>
                    </div>

                    <div className="space-y-5 pt-2">
                      {Object.entries(EFFECTS[selectedEffectId].parameters).map(([paramKey, p]) => {
                        const val = (effectParams[selectedEffectId] || {})[paramKey] ?? p.default;
                        if (p.type === 'select') {
                          return (
                            <div key={paramKey} className="space-y-2">
                              <div className="flex justify-between text-xs font-mono">
                                <span className="text-stone-300">{p.label}</span>
                              </div>
                              <select
                                value={val}
                                onChange={(e) => handleParamChange(paramKey, e.target.value)}
                                className="w-full bg-stone-900 border border-stone-800 rounded px-3 py-2 text-xs font-mono text-amber-400 focus:outline-none focus:border-amber-600"
                              >
                                {p.options.map(opt => (
                                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                              </select>
                            </div>
                          );
                        }
                        return (
                          <div key={paramKey} className="space-y-2">
                            <div className="flex justify-between text-xs font-mono">
                              <span className="text-stone-300">{p.label}</span>
                              <span className="text-amber-400 font-bold">{val}</span>
                            </div>
                            <input
                              type="range"
                              min={p.min}
                              max={p.max}
                              step={1}
                              value={val}
                              onChange={(e) => handleParamChange(paramKey, e.target.value)}
                              className="w-full accent-amber-500 bg-stone-800 h-1.5 rounded cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </aside>
              </div>
            )}
          </main>
        </div>
      );
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(<App />);
  